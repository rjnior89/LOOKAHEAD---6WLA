(function () {
  "use strict";

  const STORAGE_KEY = "lookahead_6wla_miro_v1";
  const MAX_HISTORY = 40;

  // ==================== STATE ====================
  let state = loadInitialState();
  let undoStack = [];
  let redoStack = [];

  let ui = {
    viewMode: "all", // "all" | "single"
    focusedWeekId: state.weeks[0]?.id || "w1",
    tool: "select", // "select" | "pan" | "stamp" | "connect"
    stampLegendId: state.legends[0]?.id || "leg_abb",
    selectedNoteId: null,
    connectSourceId: null,
    activeLegendFilter: null,
    filterConstraintsOnly: false,
    filterDoneOnly: false,
    searchQuery: "",
    drawerOpen: true,
    presenting: false,
    laserOn: false,
    draggingNoteId: null,
    draggingDiscId: null,
    editingNoteId: null
  };

  let viewport = {
    x: 24,
    y: 20,
    scale: 0.65,
    isPanning: false,
    spacePressed: false,
    panStartX: 0,
    panStartY: 0,
    panOriginX: 0,
    panOriginY: 0
  };

  // ==================== DOM REFS ====================
  const $ = (id) => document.getElementById(id);

  const els = {
    topbar: $("topbar"),
    boardTitleInput: $("boardTitleInput"),
    boardSubtitleInput: $("boardSubtitleInput"),
    btnBoardMenu: $("btnBoardMenu"),
    boardMenuDropdown: $("boardMenuDropdown"),
    viewAllWeeksBtn: $("viewAllWeeksBtn"),
    viewSingleWeekBtn: $("viewSingleWeekBtn"),
    searchInput: $("searchInput"),
    clearSearchBtn: $("clearSearchBtn"),
    filterConstraintsBtn: $("filterConstraintsBtn"),
    filterDoneBtn: $("filterDoneBtn"),
    companyAvatars: $("companyAvatars"),
    btnUndo: $("btnUndo"),
    btnRedo: $("btnRedo"),
    btnSaveBoard: $("btnSaveBoard"),
    btnSaveLabel: $("btnSaveLabel"),
    btnRollWeek: $("btnRollWeek"),
    btnPresentMode: $("btnPresentMode"),
    btnToggleDrawer: $("btnToggleDrawer"),
    presentBar: $("presentBar"),
    presentWeeksNav: $("presentWeeksNav"),
    btnLaserToggle: $("btnLaserToggle"),
    btnPresentFit: $("btnPresentFit"),
    btnExitPresent: $("btnExitPresent"),
    leftToolbar: $("leftToolbar"),
    toolSelect: $("toolSelect"),
    toolPan: $("toolPan"),
    toolSticky: $("toolSticky"),
    stickyFlyout: $("stickyFlyout"),
    flyoutColors: $("flyoutColors"),
    toolConnect: $("toolConnect"),
    toolAddDiscipline: $("toolAddDiscipline"),
    btnToggleConnections: $("btnToggleConnections"),
    btnTogglePullLanes: $("btnTogglePullLanes"),
    btnToggleHandwriting: $("btnToggleHandwriting"),
    btnToggleStickyDisc: $("btnToggleStickyDisc"),
    canvasViewport: $("canvasViewport"),
    canvasStage: $("canvasStage"),
    boardFrame: $("boardFrame"),
    legendNotes: $("legendNotes"),
    btnAddLegend: $("btnAddLegend"),
    pullBannerText: $("pullBannerText"),
    bannerMilestoneChip: $("bannerMilestoneChip"),
    bannerStatsChip: $("bannerStatsChip"),
    weeksContainer: $("weeksContainer"),
    connectionsLayer: $("connectionsLayer"),
    connectionsGroup: $("connectionsGroup"),
    tempConnectionPath: $("tempConnectionPath"),
    modeBanner: $("modeBanner"),
    stickyContextBar: $("stickyContextBar"),
    ctxColors: $("ctxColors"),
    ctxToggleDone: $("ctxToggleDone"),
    ctxToggleConstraint: $("ctxToggleConstraint"),
    ctxConstraintDetails: $("ctxConstraintDetails"),
    ctxConnect: $("ctxConnect"),
    ctxEditDetails: $("ctxEditDetails"),
    ctxDuplicate: $("ctxDuplicate"),
    ctxDelete: $("ctxDelete"),
    btnOpenConstraintsReport: $("btnOpenConstraintsReport"),
    btnDrawerConstraintsReport: $("btnDrawerConstraintsReport"),
    constraintsReportModal: $("constraintsReportModal"),
    rescheduleModal: $("rescheduleModal"),
    laserDot: $("laserDot"),
    weekJumpBar: $("weekJumpBar"),
    btnFitBoard: $("btnFitBoard"),
    btnZoomOut: $("btnZoomOut"),
    btnZoomIn: $("btnZoomIn"),
    zoomLabel: $("zoomLabel"),
    rightDrawer: $("rightDrawer"),
    btnCloseDrawer: $("btnCloseDrawer"),
    milestoneTitleInput: $("milestoneTitleInput"),
    milestoneDateInput: $("milestoneDateInput"),
    milestoneBufferInput: $("milestoneBufferInput"),
    milestoneConditionsInput: $("milestoneConditionsInput"),
    mathGrid: $("mathGrid"),
    legendBreakdown: $("legendBreakdown"),
    disciplineBreakdown: $("disciplineBreakdown"),
    connCount: $("connCount"),
    connectionsList: $("connectionsList"),
    btnQuickConnect: $("btnQuickConnect"),
    noteModal: $("noteModal"),
    settingsModal: $("settingsModal"),
    helpModal: $("helpModal"),
    cloudShareModal: $("cloudShareModal"),
    activityLogModal: $("activityLogModal"),
    btnOpenActivityLog: $("btnOpenActivityLog"),
    btnCloudShare: $("btnCloudShare"),
    cloudBtnLabel: $("cloudBtnLabel"),
    jsonImportInput: $("jsonImportInput")
  };

  // ==================== PERSISTENCE & HISTORY ====================
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.weeks) && Array.isArray(parsed.disciplines)) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn("Erro ao carregar localStorage:", e);
    }
    return createRealPhotoBoardData();
  }

  let saveResetTimer = null;
  let cloudPushTimer = null;
  let pendingRemotePayload = null;

  function scheduleCloudPush() {
    if (!window.LookaheadCloud) return;
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => {
      window.LookaheadCloud.pushState(state);
    }, 120);
  }

  function isUserActivelyEditing() {
    if (ui.editingNoteId) return true;
    if (document.activeElement && document.activeElement.isContentEditable) return true;
    if (!els.noteModal.classList.contains("hidden")) return true;
    if (!els.settingsModal.classList.contains("hidden")) return true;
    if (!els.rescheduleModal.classList.contains("hidden")) return true;
    return false;
  }

  function applyPendingRemoteIfAny() {
    if (!pendingRemotePayload) return;
    if (isUserActivelyEditing()) return;
    const { remoteState, meta } = pendingRemotePayload;
    pendingRemotePayload = null;
    state = remoteState;
    saveToStorage();
    renderAll();
    if (meta && meta.updatedBy) {
      showModeBanner(`🔄 Atualizado ao vivo por ${meta.updatedBy}`);
      setTimeout(() => {
        if (ui.tool === "select") hideModeBanner();
      }, 2600);
    }
  }

  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      if (els.btnSaveBoard) {
        els.btnSaveBoard.title = `Último salvamento às ${hh}:${mm}:${ss} (Ctrl+S)`;
      }
      return true;
    } catch (e) {
      console.warn("Não foi possível salvar no localStorage:", e);
      return false;
    }
  }

  function saveBoardNow() {
    if (document.activeElement && document.activeElement.isContentEditable) {
      document.activeElement.blur();
    }
    const ok = saveToStorage();
    if (window.LookaheadCloud) {
      window.LookaheadCloud.pushState(state);
    }
    if (els.btnSaveBoard && els.btnSaveLabel) {
      els.btnSaveBoard.classList.remove("dirty");
      els.btnSaveBoard.classList.toggle("just-saved", ok);
      els.btnSaveLabel.textContent = ok ? "Salvo ✓" : "Erro";
      clearTimeout(saveResetTimer);
      saveResetTimer = setTimeout(() => {
        els.btnSaveBoard.classList.remove("just-saved");
        els.btnSaveLabel.textContent = "Salvar";
      }, 1800);
    }
  }

  function printBoardLandscape() {
    const prevMode = ui.viewMode;
    const prevSelected = ui.selectedNoteId;
    ui.selectedNoteId = null;

    if (prevMode === "single") {
      ui.viewMode = "all";
      renderWeeksGrid();
    }

    // Remove forced cross-week row minHeight during print so each week fits cleanly on 1 landscape sheet
    document.querySelectorAll("[data-row-key]").forEach((el) => {
      el.style.minHeight = "";
    });

    const restoreAfterPrint = () => {
      window.removeEventListener("afterprint", restoreAfterPrint);
      ui.viewMode = prevMode;
      ui.selectedNoteId = prevSelected;
      renderAll();
      if (prevMode === "single") fitBoard();
    };

    window.addEventListener("afterprint", restoreAfterPrint);
    setTimeout(() => {
      window.print();
    }, 60);
  }

  function pushHistory() {
    undoStack.push(deepClone(state));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }

  function commitState(mutator, skipRender = false) {
    pushHistory();
    mutator(state);
    saveToStorage();
    scheduleCloudPush();
    if (!skipRender) {
      renderAll();
    } else {
      updateStatsAndDrawer();
    }
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(deepClone(state));
    state = undoStack.pop();
    ui.selectedNoteId = null;
    saveToStorage();
    scheduleCloudPush();
    updateHistoryButtons();
    renderAll();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(deepClone(state));
    state = redoStack.pop();
    ui.selectedNoteId = null;
    saveToStorage();
    scheduleCloudPush();
    updateHistoryButtons();
    renderAll();
  }

  function updateHistoryButtons() {
    els.btnUndo.disabled = undoStack.length === 0;
    els.btnRedo.disabled = redoStack.length === 0;
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // ==================== CONSTRAINTS HELPERS ====================
  function todayIso() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function nowBrStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDateBr(iso) {
    if (!iso) return "—";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    return iso;
  }

  function formatShortDateBr(iso) {
    if (!iso) return "";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
    if (m) return `${m[3]}/${m[2]}`;
    return iso;
  }

  function isConstraintNote(note) {
    if (!note) return false;
    return !!(
      note.isConstraint ||
      note.status === "constraint" ||
      note.discId === "__constraints__" ||
      note.legendId === "leg_constraint" ||
      note.constraintData
    );
  }

  function getActorProfile() {
    if (window.LookaheadCloud && typeof window.LookaheadCloud.getUserProfile === "function") {
      return window.LookaheadCloud.getUserProfile();
    }
    return { name: "Participante", company: "Equipe", color: "#4262ff" };
  }

  function getActorLabel() {
    const p = getActorProfile();
    return p.company ? `${p.name} (${p.company})` : p.name;
  }

  function recordActivity(s, category, action, detail) {
    if (!Array.isArray(s.activityLog)) s.activityLog = [];
    const p = getActorProfile();
    s.activityLog.unshift({
      id: uid("log"),
      at: nowBrStamp(),
      actor: getActorLabel(),
      actorColor: p.color || "#4262ff",
      category: category || "note",
      action: action || "Alteração",
      detail: detail || ""
    });
    if (s.activityLog.length > 500) {
      s.activityLog.length = 500;
    }
  }

  function ensureConstraintData(note) {
    const cd = (note && note.constraintData) || {};
    return {
      mappedDate: cd.mappedDate || todayIso(),
      action: cd.action || "",
      dueDate: cd.dueDate || "",
      originalDueDate: cd.originalDueDate || cd.dueDate || "",
      resolvedDate: cd.resolvedDate || "",
      resolvedBy: cd.resolvedBy || "",
      resolutionObs: cd.resolutionObs || "",
      history: Array.isArray(cd.history) ? cd.history : []
    };
  }

  function getConstraintStatusInfo(note) {
    const cd = ensureConstraintData(note);
    const today = todayIso();
    if (note.status === "done" || note.col === "done" || cd.resolvedDate) {
      return {
        key: "resolved",
        label: cd.resolvedDate ? `Eliminada em ${formatDateBr(cd.resolvedDate)}` : "Eliminada"
      };
    }
    if (cd.dueDate && cd.dueDate < today) {
      const reprogTag = cd.history.length > 0 ? ` • Reprog. ${cd.history.length}x` : "";
      return {
        key: "overdue",
        label: `Atrasada (${formatShortDateBr(cd.dueDate)})${reprogTag}`
      };
    }
    if (cd.history.length > 0) {
      const progTag = note.status === "progress" ? " • Em Andamento" : "";
      return {
        key: "reprogrammed",
        label: `Reprogramada (${cd.history.length}x)${progTag}`
      };
    }
    if (note.status === "progress") {
      return { key: "progress", label: "Em Andamento" };
    }
    return { key: "open", label: "Em Aberto" };
  }

  function getAllConstraintEntries() {
    const active = state.notes.filter(isConstraintNote).map((note) => {
      const wk = state.weeks.find((w) => w.id === note.weekId);
      const disc = state.disciplines.find((d) => d.id === note.discId);
      const cd = ensureConstraintData(note);
      return {
        note,
        cd,
        isArchived: false,
        weekLabel: wk ? `Sem ${wk.weekNumber} (${wk.refDate})` : "—",
        discName: disc ? disc.name : (note.discId === "__constraints__" ? "RESTRIÇÕES" : (note.discId === "__handoffs__" ? "HAND-OFFS" : "Geral")),
        statusInfo: getConstraintStatusInfo(note)
      };
    });

    const archived = (state.archivedConstraints || []).map((note) => {
      const cd = ensureConstraintData(note);
      return {
        note,
        cd,
        isArchived: true,
        weekLabel: `Sem ${note.archivedFromWeek || "—"} (Arquivada)`,
        discName: note.archivedDiscName || "RESTRIÇÕES",
        statusInfo: getConstraintStatusInfo(note)
      };
    });

    return [...active, ...archived];
  }

  // ==================== HELPERS ====================
  function getLegend(legendId) {
    return state.legends.find((l) => l.id === legendId) || state.legends[0] || {
      id: "default",
      label: "GERAL",
      color: "#fef08a",
      ownerDefault: ""
    };
  }

  function getColumnsForWeek(weekIndex) {
    const cols = [];
    const showDiscInThisWeek = weekIndex === 0 || state.options.showDiscAllWeeks || ui.viewMode === "single";
    if (showDiscInThisWeek) {
      cols.push({ key: "__disc__", label: weekIndex === 0 ? "SEMANA PASSADA" : "DISCIPLINA", isDiscCol: true });
    } else {
      cols.push({ key: "prev", label: "SEMANA PASSADA" });
    }
    cols.push({ key: "mon", label: "SEGUNDA", hasDate: true });
    cols.push({ key: "tue", label: "TERÇA", hasDate: true });
    cols.push({ key: "wed", label: "QUARTA", hasDate: true });
    cols.push({ key: "thu", label: "QUINTA", hasDate: true });
    cols.push({ key: "fri", label: "SEXTA", hasDate: true });
    if (state.options.includeWeekends) {
      cols.push({ key: "sat", label: "SÁBADO", hasDate: true, weekend: true });
      cols.push({ key: "sun", label: "DOMINGO", hasDate: true, weekend: true });
    }
    cols.push({ key: "done", label: "CONCLUÍDO", isDoneCol: true });
    return cols;
  }

  function getColLabel(colKey) {
    const map = {
      prev: "Semana Passada",
      mon: "Segunda",
      tue: "Terça",
      wed: "Quarta",
      thu: "Quinta",
      fri: "Sexta",
      sat: "Sábado",
      sun: "Domingo",
      done: "Concluído"
    };
    return map[colKey] || colKey;
  }

  function noteMatchesFilter(note) {
    const hasFilter =
      ui.activeLegendFilter ||
      ui.filterConstraintsOnly ||
      ui.filterDoneOnly ||
      ui.searchQuery.trim() !== "";

    if (!hasFilter) return { active: false, matches: true };

    let matches = true;
    if (ui.activeLegendFilter && note.legendId !== ui.activeLegendFilter) {
      matches = false;
    }
    if (ui.filterConstraintsOnly && !isConstraintNote(note)) {
      matches = false;
    }
    if (ui.filterDoneOnly && note.status !== "done" && note.col !== "done") {
      matches = false;
    }
    if (ui.searchQuery.trim() !== "") {
      const q = ui.searchQuery.trim().toLowerCase();
      const disc = state.disciplines.find((d) => d.id === note.discId);
      const leg = getLegend(note.legendId);
      const hay = `${note.text} ${note.owner} ${note.obs} ${note.flag} ${disc?.name || ""} ${leg.label}`.toLowerCase();
      if (!hay.includes(q)) matches = false;
    }
    return { active: true, matches };
  }

  // ==================== RENDERING ====================
  function renderAll() {
    document.body.classList.toggle("handwriting-mode", !!state.options.handwriting);
    document.body.classList.toggle("drawer-open", ui.drawerOpen && !ui.presenting);
    els.rightDrawer.classList.toggle("collapsed", !ui.drawerOpen || ui.presenting);
    els.btnToggleDrawer.classList.toggle("active-toggle", ui.drawerOpen);

    // Header inputs
    if (document.activeElement !== els.boardTitleInput) {
      els.boardTitleInput.value = state.title || "";
    }
    if (document.activeElement !== els.boardSubtitleInput) {
      els.boardSubtitleInput.value = state.subtitle || "";
    }
    if (document.activeElement !== els.pullBannerText) {
      els.pullBannerText.textContent = state.pullBannerText || "";
    }

    // Toolbar toggles
    els.btnToggleConnections.classList.toggle("active-soft", !!state.options.showConnections);
    els.btnTogglePullLanes.classList.toggle("active-soft", !!state.options.showPullLanes);
    els.btnToggleHandwriting.classList.toggle("active-soft", !!state.options.handwriting);
    els.btnToggleStickyDisc.classList.toggle("active-soft", !!state.options.showDiscAllWeeks);

    els.viewAllWeeksBtn.classList.toggle("active", ui.viewMode === "all");
    els.viewSingleWeekBtn.classList.toggle("active", ui.viewMode === "single");
    els.filterConstraintsBtn.classList.toggle("active", ui.filterConstraintsOnly);
    els.filterDoneBtn.classList.toggle("active", ui.filterDoneOnly);

    renderCompaniesHeader();
    renderStickyFlyout();
    renderLegendsStrip();
    renderWeeksGrid();
    syncRowHeights();
    renderWeekJumpBar();
    updateStatsAndDrawer();
    updateHistoryButtons();

    requestAnimationFrame(() => {
      syncRowHeights();
      renderConnections();
      positionStickyContextBar();
    });
  }

  function syncRowHeights() {
    const panels = document.querySelectorAll(".week-panel");
    if (panels.length <= 1) {
      document.querySelectorAll("[data-row-key]").forEach((el) => {
        el.style.minHeight = "";
      });
      return;
    }

    const groups = new Map();
    document.querySelectorAll("[data-row-key]").forEach((el) => {
      el.style.minHeight = "";
      const key = el.dataset.rowKey;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(el);
    });

    groups.forEach((elements) => {
      let maxH = 0;
      elements.forEach((el) => {
        if (el.offsetHeight > maxH) maxH = el.offsetHeight;
      });
      if (maxH > 0) {
        elements.forEach((el) => {
          el.style.minHeight = `${maxH}px`;
        });
      }
    });
  }

  function renderCompaniesHeader() {
    els.companyAvatars.innerHTML = "";
    state.companies.forEach((comp) => {
      const pill = document.createElement("div");
      pill.className = "company-pill";
      pill.style.background = comp.color;
      pill.style.color = comp.textColor || "#0f172a";
      pill.innerHTML = `<span class="company-dot" style="background: rgba(15,23,42,0.45)"></span><span>${escapeHtml(comp.short || comp.name)}</span>`;
      pill.title = `${comp.name} — Clique para configurar empresas`;
      els.companyAvatars.appendChild(pill);
    });
    const addBadge = document.createElement("div");
    addBadge.className = "company-pill";
    addBadge.style.background = "#f8fafc";
    addBadge.textContent = "+ Equipes";
    els.companyAvatars.appendChild(addBadge);
  }

  function renderStickyFlyout() {
    els.flyoutColors.innerHTML = "";
    state.legends.forEach((leg) => {
      const btn = document.createElement("button");
      btn.className = "flyout-swatch";
      if (ui.tool === "stamp" && ui.stampLegendId === leg.id) {
        btn.classList.add("selected-stamp");
      }
      btn.style.background = leg.color;
      btn.draggable = true;
      btn.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(leg.label)}</span>`;
      btn.title = `Clique para carimbar ou arraste para uma célula (${leg.label})`;

      btn.addEventListener("click", () => {
        ui.stampLegendId = leg.id;
        setTool("stamp");
        renderStickyFlyout();
      });

      btn.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("application/x-new-legend", leg.id);
        e.dataTransfer.effectAllowed = "copy";
      });

      els.flyoutColors.appendChild(btn);
    });
  }

  function renderLegendsStrip() {
    els.legendNotes.innerHTML = "";
    state.legends.forEach((leg) => {
      const count = state.notes.filter((n) => n.legendId === leg.id).length;
      const item = document.createElement("div");
      item.className = "legend-sticky";
      if (ui.activeLegendFilter === leg.id) item.classList.add("active-filter");
      item.style.background = leg.color;
      item.title = "Clique para filtrar no quadro • Duplo clique para renomear";

      const labelSpan = document.createElement("span");
      labelSpan.textContent = leg.label;
      labelSpan.style.outline = "none";

      const countSpan = document.createElement("span");
      countSpan.className = "legend-sticky-count";
      countSpan.textContent = count;

      item.appendChild(labelSpan);
      item.appendChild(countSpan);

      item.addEventListener("click", () => {
        if (labelSpan.isContentEditable) return;
        ui.activeLegendFilter = ui.activeLegendFilter === leg.id ? null : leg.id;
        renderAll();
      });

      item.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        labelSpan.contentEditable = "true";
        labelSpan.focus();
        selectAllText(labelSpan);
        const finish = () => {
          labelSpan.contentEditable = "false";
          const next = labelSpan.textContent.trim();
          if (next && next !== leg.label) {
            commitState((s) => {
              const target = s.legends.find((x) => x.id === leg.id);
              if (target) target.label = next.toUpperCase();
            });
          } else {
            labelSpan.textContent = leg.label;
          }
        };
        labelSpan.addEventListener("blur", finish, { once: true });
        labelSpan.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") {
            ev.preventDefault();
            labelSpan.blur();
          }
        });
      });

      els.legendNotes.appendChild(item);
    });
  }

  function renderWeeksGrid() {
    els.weeksContainer.innerHTML = "";

    const weeksToRender =
      ui.viewMode === "single"
        ? state.weeks.filter((w) => w.id === ui.focusedWeekId)
        : state.weeks;

    const visibleWeeks = weeksToRender.length ? weeksToRender : [state.weeks[0]];

    visibleWeeks.forEach((week) => {
      const realWeekIndex = state.weeks.findIndex((w) => w.id === week.id);
      const cols = getColumnsForWeek(realWeekIndex);
      const gridTemplate = cols
        .map((c) => (c.isDiscCol ? "142px" : "minmax(128px, 134px)"))
        .join(" ");

      const panel = document.createElement("section");
      panel.className = "week-panel";
      if (ui.focusedWeekId === week.id && ui.viewMode === "single") {
        panel.classList.add("focused-week");
      }
      panel.dataset.weekId = week.id;

      // 1. Week Header
      const header = document.createElement("div");
      header.className = "week-header";
      header.dataset.rowKey = "__header__";

      const brand = document.createElement("div");
      brand.className = "week-brand";
      if (state.customLogoDataUrl) {
        brand.innerHTML = `
          <img class="week-brand-img" src="${state.customLogoDataUrl}" alt="Logo" />
          <div class="week-brand-text">
            <span class="week-brand-name">${escapeHtml(state.companyMain)}</span>
            <span class="week-brand-sub">${escapeHtml(state.companySub)}</span>
          </div>
        `;
      } else {
        brand.innerHTML = `
          <svg class="week-brand-svg" viewBox="0 0 40 36" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 32L18 4l7 11-9 17H4z" fill="#1e293b"/>
            <path d="M18 4l18 28H23l-5-9 5-9z" fill="#dc2626"/>
          </svg>
          <div class="week-brand-text">
            <span class="week-brand-name">${escapeHtml(state.companyMain)}</span>
            <span class="week-brand-sub">${escapeHtml(state.companySub)}</span>
          </div>
        `;
      }

      const mainTitle = document.createElement("div");
      mainTitle.className = "week-main-title";
      mainTitle.contentEditable = "true";
      mainTitle.spellcheck = false;
      mainTitle.textContent = state.panelTitle || "PLANEJAMENTO PUXADO";
      mainTitle.title = "Clique para editar o título do quadro";
      mainTitle.addEventListener("blur", () => {
        const val = mainTitle.textContent.trim();
        if (val && val !== state.panelTitle) {
          commitState((s) => { s.panelTitle = val; });
        }
      });
      mainTitle.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); mainTitle.blur(); }
      });

      const currentBox = document.createElement("div");
      currentBox.className = "week-current-box";
      currentBox.innerHTML = `<div class="week-current-label">SEMANA ATUAL</div>`;

      const currentSticky = document.createElement("div");
      currentSticky.className = "week-current-sticky";

      const wkNumInp = document.createElement("input");
      wkNumInp.className = "week-num-input";
      wkNumInp.value = week.weekNumber;
      wkNumInp.title = "Editar número da semana";
      wkNumInp.addEventListener("change", () => {
        commitState((s) => {
          const w = s.weeks.find((x) => x.id === week.id);
          if (w) w.weekNumber = wkNumInp.value.trim();
        });
      });

      const wkDateInp = document.createElement("input");
      wkDateInp.className = "week-date-input";
      wkDateInp.value = week.refDate;
      wkDateInp.title = "Editar data de referência da semana";
      wkDateInp.addEventListener("change", () => {
        commitState((s) => {
          const w = s.weeks.find((x) => x.id === week.id);
          if (w) w.refDate = wkDateInp.value.trim();
        });
      });

      currentSticky.appendChild(wkNumInp);
      currentSticky.appendChild(wkDateInp);
      currentBox.appendChild(currentSticky);

      header.appendChild(brand);
      header.appendChild(mainTitle);
      header.appendChild(currentBox);
      panel.appendChild(header);

      // Compact Legend Bar (visible only in PDF/Print mode)
      const printLegend = document.createElement("div");
      printLegend.className = "print-legend-bar";
      const legItemsHtml = state.legends
        .map((l) => `<span class="print-legend-chip" style="background:${l.color}">${escapeHtml(l.label)}</span>`)
        .join("");
      printLegend.innerHTML = `
        <div class="print-legend-items">${legItemsHtml}</div>
        <div class="print-milestone-note">Marco: ${escapeHtml(state.milestone.title || "—")} (${escapeHtml(state.milestone.date || "—")})</div>
      `;
      panel.appendChild(printLegend);

      // 2. Table Grid
      const table = document.createElement("div");
      table.className = "week-table";

      // Column headers row
      const colHeadersRow = document.createElement("div");
      colHeadersRow.className = "week-row week-col-headers";
      colHeadersRow.dataset.rowKey = "__col_headers__";
      colHeadersRow.style.setProperty("--day-cols", cols.length - 1);
      colHeadersRow.style.gridTemplateColumns = gridTemplate;
      cols.forEach((col) => {
        const cell = document.createElement("div");
        cell.className = "week-cell";
        if (col.isDiscCol) cell.classList.add("col-disc");
        if (col.isDoneCol) cell.classList.add("col-done");
        if (col.weekend) cell.classList.add("col-weekend");
        cell.textContent = col.label;
        colHeadersRow.appendChild(cell);
      });
      table.appendChild(colHeadersRow);

      // Date Post-its Row
      const datesRow = document.createElement("div");
      datesRow.className = "week-row week-dates-row";
      datesRow.dataset.rowKey = "__dates__";
      datesRow.style.setProperty("--day-cols", cols.length - 1);
      datesRow.style.gridTemplateColumns = gridTemplate;
      cols.forEach((col) => {
        const cell = document.createElement("div");
        cell.className = "week-cell";
        if (col.isDiscCol) cell.classList.add("col-disc");
        if (col.isDoneCol) cell.classList.add("col-done");
        if (col.weekend) cell.classList.add("col-weekend");

        if (col.hasDate) {
          const dateInp = document.createElement("input");
          dateInp.className = "date-postit";
          dateInp.value = week.dates[col.key] || "";
          dateInp.title = "Clique para editar a data";
          dateInp.addEventListener("change", () => {
            commitState((s) => {
              const w = s.weeks.find((x) => x.id === week.id);
              if (w) w.dates[col.key] = dateInp.value.trim();
            });
          });
          cell.appendChild(dateInp);
        } else if (col.isDiscCol) {
          const hint = document.createElement("span");
          hint.style.fontSize = "9.5px";
          hint.style.fontWeight = "700";
          hint.style.color = "#64748b";
          hint.textContent = "DISCIPLINAS / FRENTES";
          cell.appendChild(hint);
        }
        datesRow.appendChild(cell);
      });
      table.appendChild(datesRow);

      // Discipline Rows
      state.disciplines.forEach((disc) => {
        const row = document.createElement("div");
        row.className = "week-row";
        row.style.setProperty("--day-cols", cols.length - 1);
        row.style.gridTemplateColumns = gridTemplate;
        row.dataset.discId = disc.id;
        row.dataset.rowKey = disc.id;

        cols.forEach((col) => {
          const cell = document.createElement("div");
          cell.className = "week-cell";
          if (col.isDiscCol) cell.classList.add("col-disc");
          if (col.isDoneCol) cell.classList.add("col-done");
          if (col.weekend) cell.classList.add("col-weekend");

          if (col.isDiscCol) {
            cell.appendChild(createDisciplineCard(disc, realWeekIndex === 0));
          } else {
            setupDropCell(cell, week.id, col.key, disc.id);
            const cellNotes = state.notes.filter(
              (n) => n.weekId === week.id && n.col === col.key && n.discId === disc.id
            );
            cellNotes.forEach((note) => {
              cell.appendChild(createStickyNoteEl(note));
            });

            const addBtn = document.createElement("button");
            addBtn.className = "cell-add-btn";
            addBtn.textContent = "+";
            addBtn.title = "Adicionar post-it nesta célula";
            addBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              createAndEditNote(week.id, col.key, disc.id, ui.stampLegendId);
            });
            cell.appendChild(addBtn);
          }

          row.appendChild(cell);
        });

        table.appendChild(row);
      });

      // Pull Plan Lanes: HAND-OFFS & RESTRIÇÕES
      if (state.options.showPullLanes) {
        const specialLanes = [
          {
            id: "__handoffs__",
            cls: "lane-handoffs",
            badgeCls: "handoffs",
            title: "HAND-OFFS",
            sub: "Entregas entre equipes",
            defaultLegend: "leg_handoff"
          },
          {
            id: "__constraints__",
            cls: "lane-constraints",
            badgeCls: "constraints",
            title: "RESTRIÇÕES",
            sub: "Bloqueios a remover",
            defaultLegend: "leg_constraint"
          }
        ];

        specialLanes.forEach((lane) => {
          const row = document.createElement("div");
          row.className = `week-row ${lane.cls}`;
          row.dataset.rowKey = lane.id;
          row.style.setProperty("--day-cols", cols.length - 1);
          row.style.gridTemplateColumns = gridTemplate;

          cols.forEach((col) => {
            const cell = document.createElement("div");
            cell.className = "week-cell";
            if (col.isDiscCol) cell.classList.add("col-disc");
            if (col.isDoneCol) cell.classList.add("col-done");
            if (col.weekend) cell.classList.add("col-weekend");

            if (col.isDiscCol) {
              const badge = document.createElement("div");
              badge.className = `lane-badge ${lane.badgeCls}`;
              badge.innerHTML = `<span>${lane.title}</span><small>${lane.sub}</small>`;
              cell.appendChild(badge);
            } else {
              setupDropCell(cell, week.id, col.key, lane.id);
              const laneNotes = state.notes.filter(
                (n) => n.weekId === week.id && n.col === col.key && n.discId === lane.id
              );
              laneNotes.forEach((note) => {
                cell.appendChild(createStickyNoteEl(note));
              });

              const addBtn = document.createElement("button");
              addBtn.className = "cell-add-btn";
              addBtn.textContent = "+";
              addBtn.title = `Adicionar em ${lane.title}`;
              addBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                createAndEditNote(week.id, col.key, lane.id, lane.defaultLegend);
              });
              cell.appendChild(addBtn);
            }
            row.appendChild(cell);
          });

          table.appendChild(row);
        });
      }

      panel.appendChild(table);
      els.weeksContainer.appendChild(panel);
    });
  }

  function createDisciplineCard(disc, allowRowDrag) {
    const card = document.createElement("div");
    card.className = "disc-card";
    card.style.background = disc.color || "#fde047";

    if (allowRowDrag) {
      card.draggable = true;
      const grip = document.createElement("span");
      grip.className = "disc-grip";
      grip.textContent = "⋮⋮";
      grip.title = "Arraste para reordenar esta disciplina em todas as 6 semanas";
      card.appendChild(grip);

      card.addEventListener("dragstart", (e) => {
        ui.draggingDiscId = disc.id;
        e.dataTransfer.setData("application/x-disc-id", disc.id);
        e.dataTransfer.effectAllowed = "move";
        card.classList.add("disc-row-dragging");
      });
      card.addEventListener("dragend", () => {
        ui.draggingDiscId = null;
        card.classList.remove("disc-row-dragging");
        document.querySelectorAll(".disc-row-drop-target").forEach((el) => el.classList.remove("disc-row-drop-target"));
      });
    }

    card.addEventListener("dragover", (e) => {
      if (!ui.draggingDiscId || ui.draggingDiscId === disc.id) return;
      e.preventDefault();
      card.classList.add("disc-row-drop-target");
    });
    card.addEventListener("dragleave", () => {
      card.classList.remove("disc-row-drop-target");
    });
    card.addEventListener("drop", (e) => {
      const sourceId = e.dataTransfer.getData("application/x-disc-id");
      card.classList.remove("disc-row-drop-target");
      if (!sourceId || sourceId === disc.id) return;
      e.preventDefault();
      commitState((s) => {
        const fromIdx = s.disciplines.findIndex((d) => d.id === sourceId);
        const toIdx = s.disciplines.findIndex((d) => d.id === disc.id);
        if (fromIdx !== -1 && toIdx !== -1) {
          const [moved] = s.disciplines.splice(fromIdx, 1);
          s.disciplines.splice(toIdx, 0, moved);
          recordActivity(s, "board", "Reordenou disciplina", `"${moved.name}" movida para posição #${toIdx + 1}`);
        }
      });
    });

    const actions = document.createElement("div");
    actions.className = "disc-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "disc-mini-btn";
    editBtn.textContent = "✏️";
    editBtn.title = "Editar nome da disciplina";

    const colorBtn = document.createElement("button");
    colorBtn.className = "disc-mini-btn";
    colorBtn.textContent = "🎨";
    colorBtn.title = "Alternar cor da disciplina";
    colorBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const palette = ["#fde047", "#fef08a", "#bae6fd", "#bbf7d0", "#fed7aa", "#fbcfe8", "#ddd6fe"];
      const idx = palette.indexOf(disc.color);
      const nextColor = palette[(idx + 1) % palette.length];
      commitState((s) => {
        const d = s.disciplines.find((x) => x.id === disc.id);
        if (d) d.color = nextColor;
      });
    });

    const delBtn = document.createElement("button");
    delBtn.className = "disc-mini-btn";
    delBtn.textContent = "✕";
    delBtn.title = "Remover disciplina";
    delBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.disciplines.length <= 1) {
        alert("O quadro precisa de pelo menos 1 disciplina.");
        return;
      }
      const linkedNotes = state.notes.filter((n) => n.discId === disc.id).length;
      if (linkedNotes > 0 && !confirm(`A disciplina "${disc.name}" possui ${linkedNotes} post-it(s). Deseja removê-la junto com esses post-its?`)) {
        return;
      }
      commitState((s) => {
        recordActivity(s, "board", "Removeu disciplina", `"${disc.name}" (${linkedNotes} post-its)`);
        s.disciplines = s.disciplines.filter((x) => x.id !== disc.id);
        s.notes = s.notes.filter((n) => n.discId !== disc.id);
      });
    });

    actions.appendChild(editBtn);
    actions.appendChild(colorBtn);
    actions.appendChild(delBtn);
    card.appendChild(actions);

    const titleEl = document.createElement("div");
    titleEl.className = "disc-title-edit";
    titleEl.textContent = disc.name;
    titleEl.title = "Duplo clique ou clique em ✏️ para editar o nome da disciplina";

    const startDiscTitleEdit = (e) => {
      if (e) e.stopPropagation();
      if (titleEl.isContentEditable) return;
      card.draggable = false;
      titleEl.contentEditable = "true";
      titleEl.focus();
      selectAllText(titleEl);
      const onInput = () => { syncRowHeights(); renderConnections(); };
      const saveDisc = () => {
        titleEl.removeEventListener("input", onInput);
        titleEl.contentEditable = "false";
        card.draggable = allowRowDrag;
        const val = titleEl.textContent.trim();
        if (val && val !== disc.name) {
          const oldName = disc.name;
          commitState((s) => {
            const d = s.disciplines.find((x) => x.id === disc.id);
            if (d) {
              d.name = val.toUpperCase();
              recordActivity(s, "board", "Renomeou disciplina", `"${oldName}" → "${d.name}"`);
            }
          });
        } else {
          titleEl.textContent = disc.name;
        }
      };
      titleEl.addEventListener("input", onInput);
      titleEl.addEventListener("blur", saveDisc, { once: true });
      titleEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); titleEl.blur(); }
        if (ev.key === "Escape") {
          titleEl.textContent = disc.name;
          titleEl.blur();
        }
      });
    };

    editBtn.addEventListener("click", startDiscTitleEdit);
    titleEl.addEventListener("dblclick", startDiscTitleEdit);
    card.addEventListener("dblclick", (e) => {
      if (e.target.closest(".disc-owner-tag") || e.target.closest(".disc-actions")) return;
      startDiscTitleEdit(e);
    });
    card.appendChild(titleEl);

    const ownerTag = document.createElement("div");
    ownerTag.className = "disc-owner-tag";
    ownerTag.textContent = disc.owner || "Equipe";
    ownerTag.title = "Duplo clique para editar responsável da disciplina";
    ownerTag.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      card.draggable = false;
      ownerTag.contentEditable = "true";
      ownerTag.focus();
      selectAllText(ownerTag);
      const saveOwner = () => {
        ownerTag.contentEditable = "false";
        card.draggable = allowRowDrag;
        const val = ownerTag.textContent.trim();
        commitState((s) => {
          const d = s.disciplines.find((x) => x.id === disc.id);
          if (d) d.owner = val || "Equipe";
        });
      };
      ownerTag.addEventListener("blur", saveOwner, { once: true });
      ownerTag.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); ownerTag.blur(); }
        if (ev.key === "Escape") {
          ownerTag.textContent = disc.owner || "Equipe";
          ownerTag.blur();
        }
      });
    });
    card.appendChild(ownerTag);

    return card;
  }

  function createStickyNoteEl(note) {
    const leg = getLegend(note.legendId);
    const filterInfo = noteMatchesFilter(note);

    const el = document.createElement("div");
    el.className = "sticky-note";
    el.dataset.noteId = note.id;
    el.style.background = leg.color;

    if (ui.selectedNoteId === note.id) el.classList.add("selected");
    if (ui.connectSourceId === note.id) el.classList.add("connect-source");
    if (note.status === "done" || note.col === "done") el.classList.add("status-done");
    const isConst = isConstraintNote(note);
    if (isConst && note.status !== "done" && note.col !== "done") el.classList.add("status-constraint");
    if (filterInfo.active) {
      el.classList.add(filterInfo.matches ? "highlighted" : "dimmed");
    }

    // Optional Flag pill (INÍCIO / TÉRMINO / ENTREGA)
    if (note.flag) {
      const flagEl = document.createElement("span");
      flagEl.className = "sticky-flag";
      flagEl.textContent = note.flag;
      el.appendChild(flagEl);
    }

    // Status icon badge
    if (note.status === "done" || note.col === "done") {
      const st = document.createElement("span");
      st.className = "sticky-status-badge";
      st.textContent = "✅";
      el.appendChild(st);
    } else if (isConst) {
      const st = document.createElement("span");
      st.className = "sticky-status-badge";
      st.textContent = "🚧";
      el.appendChild(st);
    } else if (note.status === "progress") {
      const st = document.createElement("span");
      st.className = "sticky-status-badge";
      st.textContent = "⏳";
      el.appendChild(st);
    }

    const editNoteBtn = document.createElement("button");
    editNoteBtn.className = "sticky-edit-btn";
    editNoteBtn.textContent = "✏️";
    editNoteBtn.title = "Editar texto do post-it (ou dê duplo clique)";
    editNoteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      ui.selectedNoteId = note.id;
      startInlineEditNote(note.id);
    });
    el.appendChild(editNoteBtn);

    const textEl = document.createElement("div");
    textEl.className = "sticky-text";
    textEl.textContent = note.text;
    el.appendChild(textEl);

    if (isConst) {
      const cd = ensureConstraintData(note);
      const stInfo = getConstraintStatusInfo(note);
      const cMeta = document.createElement("div");
      cMeta.className = "sticky-constraint-meta";
      if (stInfo.key === "resolved") {
        cMeta.innerHTML += `<span class="c-pill resolved">Eliminada ${cd.resolvedDate ? formatShortDateBr(cd.resolvedDate) : ""}</span>`;
      } else if (cd.dueDate) {
        const pillCls = stInfo.key === "overdue" ? "overdue" : "due";
        cMeta.innerHTML += `<span class="c-pill ${pillCls}">Prev: ${formatShortDateBr(cd.dueDate)}</span>`;
      }
      if (cd.history.length > 0) {
        cMeta.innerHTML += `<span class="c-pill reprog">🔄 ${cd.history.length}x</span>`;
      }
      if (cMeta.children.length) el.appendChild(cMeta);

      el.title = [
        `Restrição (${stInfo.label})`,
        `Mapeamento: ${formatDateBr(cd.mappedDate)}`,
        `Responsável: ${note.owner || "—"}`,
        cd.action ? `Ação: ${cd.action}` : null,
        cd.dueDate ? `Prev. Conclusão: ${formatDateBr(cd.dueDate)}` : null,
        cd.history.length ? `Reprogramações: ${cd.history.length}` : null
      ].filter(Boolean).join("\n");
    }

    const footer = document.createElement("div");
    footer.className = "sticky-meta-footer";
    footer.innerHTML = `<span class="sticky-owner-pill">${escapeHtml(note.owner || leg.ownerDefault || "")}</span><span>${note.obs ? "📝" : ""}</span>`;
    el.appendChild(footer);

    // Dragging existing post-it
    el.draggable = true;
    el.addEventListener("dragstart", (e) => {
      if (ui.editingNoteId === note.id) {
        e.preventDefault();
        return;
      }
      ui.draggingNoteId = note.id;
      e.dataTransfer.setData("application/x-note-id", note.id);
      e.dataTransfer.effectAllowed = "move";
    });
    el.addEventListener("dragend", () => {
      ui.draggingNoteId = null;
      document.querySelectorAll(".drag-over").forEach((c) => c.classList.remove("drag-over"));
    });

    // Click: Select or Connect (WITHOUT rebuilding DOM so dblclick works reliably!)
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (ui.tool === "connect") {
        handleConnectClick(note.id);
        return;
      }
      if (ui.editingNoteId === note.id) return;
      selectNoteInDom(note.id);
    });

    // Double-click: Inline edit text directly on post-it!
    el.addEventListener("dblclick", (e) => {
      e.stopPropagation();
      startInlineEditNote(note.id);
    });

    return el;
  }

  function setupDropCell(cell, weekId, colKey, discId) {
    cell.addEventListener("click", (e) => {
      if (ui.tool === "stamp") {
        e.stopPropagation();
        createAndEditNote(weekId, colKey, discId, ui.stampLegendId);
      }
    });

    cell.addEventListener("dragover", (e) => {
      if (e.dataTransfer.types.includes("application/x-note-id") || e.dataTransfer.types.includes("application/x-new-legend")) {
        e.preventDefault();
        cell.classList.add("drag-over");
      }
    });

    cell.addEventListener("dragleave", () => {
      cell.classList.remove("drag-over");
    });

    cell.addEventListener("drop", (e) => {
      cell.classList.remove("drag-over");
      const movedNoteId = e.dataTransfer.getData("application/x-note-id");
      const newLegendId = e.dataTransfer.getData("application/x-new-legend");

      if (movedNoteId) {
        e.preventDefault();
        // Check if dropped onto another sticky note to insert before/after
        const targetNoteEl = e.target.closest(".sticky-note");
        const targetNoteId = targetNoteEl ? targetNoteEl.dataset.noteId : null;

        commitState((s) => {
          const idx = s.notes.findIndex((n) => n.id === movedNoteId);
          if (idx === -1) return;
          const note = s.notes[idx];
          const prevWk = s.weeks.find((w) => w.id === note.weekId);
          const nextWk = s.weeks.find((w) => w.id === weekId);
          const prevDisc = s.disciplines.find((d) => d.id === note.discId);
          const nextDisc = s.disciplines.find((d) => d.id === discId);
          const prevPos = `Sem ${prevWk?.weekNumber || "?"} (${getColLabel(note.col)}${prevDisc ? " • " + prevDisc.name : ""})`;
          const nextPos = `Sem ${nextWk?.weekNumber || "?"} (${getColLabel(colKey)}${nextDisc ? " • " + nextDisc.name : ""})`;

          const wasDoneCol = note.col === "done";
          const positionChanged = note.weekId !== weekId || note.col !== colKey || note.discId !== discId;
          note.weekId = weekId;
          note.col = colKey;
          note.discId = discId;

          if (colKey === "done") {
            note.status = "done";
            if (isConstraintNote(note)) {
              note.isConstraint = true;
              note.constraintData = ensureConstraintData(note);
              if (!note.constraintData.resolvedDate) {
                note.constraintData.resolvedDate = todayIso();
              }
              note.constraintData.resolvedBy = getActorLabel();
            }
          } else if (wasDoneCol && note.status === "done") {
            note.status = isConstraintNote(note) ? "constraint" : "planned";
            if (note.constraintData) {
              note.constraintData.resolvedDate = "";
              note.constraintData.resolvedBy = "";
            }
          }
          if (discId === "__constraints__") {
            if (note.status !== "done") note.status = "constraint";
            note.isConstraint = true;
            if (!note.constraintData) note.constraintData = ensureConstraintData(note);
          }

          // Reorder if dropped onto a sibling note
          if (targetNoteId && targetNoteId !== movedNoteId) {
            const [removed] = s.notes.splice(idx, 1);
            const targetIdx = s.notes.findIndex((n) => n.id === targetNoteId);
            s.notes.splice(targetIdx >= 0 ? targetIdx : s.notes.length, 0, removed);
          }

          if (positionChanged) {
            recordActivity(s, "move", "Moveu post-it", `"${note.text}" de ${prevPos} → ${nextPos}`);
          }
        });
      } else if (newLegendId) {
        e.preventDefault();
        createAndEditNote(weekId, colKey, discId, newLegendId);
      }
    });
  }

  function createAndEditNote(weekId, colKey, discId, legendId) {
    const leg = getLegend(legendId);
    const newId = uid("n");
    const isConst = discId === "__constraints__" || leg.id === "leg_constraint";
    commitState((s) => {
      const noteObj = {
        id: newId,
        weekId,
        col: colKey,
        discId,
        legendId: leg.id,
        text: isConst ? "NOVA RESTRIÇÃO" : "NOVA ATIVIDADE",
        owner: leg.ownerDefault || "",
        status: colKey === "done" ? "done" : (isConst ? "constraint" : "planned"),
        isConstraint: isConst,
        flag: "",
        obs: ""
      };
      if (isConst) {
        noteObj.constraintData = ensureConstraintData(noteObj);
      }
      s.notes.push(noteObj);
      const wk = s.weeks.find((w) => w.id === weekId);
      const disc = s.disciplines.find((d) => d.id === discId);
      recordActivity(
        s,
        isConst ? "constraint" : "note",
        isConst ? "Criou restrição" : "Criou post-it",
        `Sem ${wk?.weekNumber || "?"} (${getColLabel(colKey)}) • ${disc ? disc.name : discId}`
      );
    });
    ui.selectedNoteId = newId;
    startInlineEditNote(newId);
  }

  function selectNoteInDom(noteId) {
    ui.selectedNoteId = noteId;
    document.querySelectorAll(".sticky-note.selected").forEach((n) => n.classList.remove("selected"));
    if (noteId) {
      const target = document.querySelector(`.sticky-note[data-note-id="${noteId}"]`);
      if (target) target.classList.add("selected");
    }
    positionStickyContextBar();
  }

  function startInlineEditNote(noteId) {
    const noteEl = document.querySelector(`.sticky-note[data-note-id="${noteId}"]`);
    if (!noteEl) return;
    const textEl = noteEl.querySelector(".sticky-text");
    if (!textEl) return;

    ui.editingNoteId = noteId;
    noteEl.draggable = false;
    positionStickyContextBar();
    textEl.contentEditable = "true";
    textEl.focus();
    selectAllText(textEl);

    const onInput = () => {
      syncRowHeights();
      renderConnections();
    };

    const finish = () => {
      textEl.removeEventListener("input", onInput);
      ui.editingNoteId = null;
      noteEl.draggable = true;
      textEl.contentEditable = "false";
      const val = textEl.textContent.trim();
      const note = state.notes.find((n) => n.id === noteId);
      if (!note) return;
      if (val && val !== note.text) {
        const oldTxt = note.text;
        commitState((s) => {
          const target = s.notes.find((n) => n.id === noteId);
          if (target) {
            target.text = val;
            recordActivity(s, "note", "Editou post-it", `"${oldTxt}" → "${val}"`);
          }
        });
      } else {
        textEl.textContent = note.text;
        positionStickyContextBar();
      }
      setTimeout(applyPendingRemoteIfAny, 50);
    };

    textEl.addEventListener("input", onInput);
    textEl.addEventListener("blur", finish, { once: true });
    textEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        textEl.blur();
      } else if (e.key === "Escape") {
        const note = state.notes.find((n) => n.id === noteId);
        if (note) textEl.textContent = note.text;
        textEl.blur();
      }
    });
  }

  // ==================== DEPENDENCY CONNECTIONS (PULL PLAN ARROWS) ====================
  function handleConnectClick(noteId) {
    if (!ui.connectSourceId) {
      ui.connectSourceId = noteId;
      showModeBanner("Modo Conexão: agora clique no post-it de DESTINO para criar a seta Pull Plan (Esc cancela)");
      renderAll();
      return;
    }
    if (ui.connectSourceId === noteId) {
      ui.connectSourceId = null;
      renderAll();
      return;
    }
    const exists = state.connections.some(
      (c) => c.fromId === ui.connectSourceId && c.toId === noteId
    );
    if (!exists) {
      const fromId = ui.connectSourceId;
      commitState((s) => {
        s.connections.push({
          id: uid("conn"),
          fromId,
          toId: noteId,
          label: "Dependência"
        });
      });
    }
    ui.connectSourceId = null;
    setTool("select");
  }

  function renderConnections() {
    els.connectionsGroup.innerHTML = "";
    if (!state.options.showConnections) return;

    const stageRect = els.canvasStage.getBoundingClientRect();
    const scale = viewport.scale || 1;

    state.connections.forEach((conn) => {
      const fromEl = document.querySelector(`.sticky-note[data-note-id="${conn.fromId}"]`);
      const toEl = document.querySelector(`.sticky-note[data-note-id="${conn.toId}"]`);
      if (!fromEl || !toEl) return;

      const r1 = fromEl.getBoundingClientRect();
      const r2 = toEl.getBoundingClientRect();

      const x1 = (r1.right - stageRect.left) / scale;
      const y1 = (r1.top + r1.height / 2 - stageRect.top) / scale;
      const x2 = (r2.left - stageRect.left) / scale;
      const y2 = (r2.top + r2.height / 2 - stageRect.top) / scale;

      const dx = x2 >= x1
        ? Math.min(90, Math.max(10, (x2 - x1) * 0.45))
        : Math.max(55, Math.abs(x2 - x1) * 0.35);
      const arcY = x2 < x1 ? -32 : 0;
      const pathData = `M ${x1} ${y1} C ${x1 + dx} ${y1 + arcY}, ${x2 - dx} ${y2 + arcY}, ${x2} ${y2}`;

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", "conn-path");
      path.setAttribute("d", pathData);
      path.setAttribute("marker-end", "url(#arrowHead)");
      path.innerHTML = `<title>Clique para remover esta conexão</title>`;

      path.addEventListener("click", (e) => {
        e.stopPropagation();
        if (confirm("Remover esta seta de dependência?")) {
          commitState((s) => {
            s.connections = s.connections.filter((c) => c.id !== conn.id);
          });
        }
      });

      els.connectionsGroup.appendChild(path);
    });
  }

  // ==================== CONTEXT BAR FOR SELECTED NOTE ====================
  function positionStickyContextBar() {
    if (!ui.selectedNoteId || ui.presenting || ui.editingNoteId) {
      els.stickyContextBar.classList.add("hidden");
      return;
    }
    const noteEl = document.querySelector(`.sticky-note[data-note-id="${ui.selectedNoteId}"]`);
    const note = state.notes.find((n) => n.id === ui.selectedNoteId);
    if (!noteEl || !note) {
      els.stickyContextBar.classList.add("hidden");
      return;
    }

    // Populate color dots
    els.ctxColors.innerHTML = "";
    state.legends.forEach((leg) => {
      const dot = document.createElement("button");
      dot.className = "ctx-color-dot";
      if (note.legendId === leg.id) dot.classList.add("active");
      dot.style.background = leg.color;
      dot.title = leg.label;
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        commitState((s) => {
          const target = s.notes.find((n) => n.id === note.id);
          if (target) {
            target.legendId = leg.id;
            if (!target.owner) target.owner = leg.ownerDefault || "";
          }
        });
      });
      els.ctxColors.appendChild(dot);
    });

    els.stickyContextBar.classList.remove("hidden");
    const r = noteEl.getBoundingClientRect();
    const barW = els.stickyContextBar.offsetWidth || 290;
    const left = Math.max(70, Math.min(window.innerWidth - barW - 20, r.left + r.width / 2 - barW / 2));
    const top = Math.max(66, r.top - 48);
    els.stickyContextBar.style.left = `${left}px`;
    els.stickyContextBar.style.top = `${top}px`;
  }

  // ==================== RIGHT DRAWER & STATS ====================
  function updateStatsAndDrawer() {
    const total = state.notes.length;
    const doneCount = state.notes.filter((n) => n.status === "done" || n.col === "done").length;
    const allConst = getAllConstraintEntries();
    const openConstCount = allConst.filter((c) => c.statusInfo.key !== "resolved").length;
    const pct = total ? Math.round((doneCount / total) * 100) : 0;

    els.bannerMilestoneChip.textContent = `🎯 Marco: ${state.milestone.title || "Definir"} (${state.milestone.date || "—"})`;
    els.bannerStatsChip.textContent = `${total} atividades • ${doneCount} concluídas (${pct}%) • ${openConstCount} restrições abertas`;

    // Milestone fields
    if (document.activeElement !== els.milestoneTitleInput) {
      els.milestoneTitleInput.value = state.milestone.title || "";
    }
    if (document.activeElement !== els.milestoneDateInput) {
      els.milestoneDateInput.value = state.milestone.date || "";
    }
    if (document.activeElement !== els.milestoneBufferInput) {
      els.milestoneBufferInput.value = state.milestone.bufferDays ?? 0;
    }
    if (document.activeElement !== els.milestoneConditionsInput) {
      els.milestoneConditionsInput.value = state.milestone.conditions || "";
    }

    // Math Check
    els.mathGrid.innerHTML = `
      <div class="math-stat"><strong>${total}</strong><span>Total Post-its</span></div>
      <div class="math-stat"><strong>${pct}%</strong><span>Concluído (${doneCount})</span></div>
      <div class="math-stat"><strong>${openConstCount}</strong><span>Restrições Abertas</span></div>
      <div class="math-stat"><strong>${state.milestone.bufferDays || 0}d</strong><span>Buffer do Marco</span></div>
    `;

    // Breakdown by Legend / Company
    els.legendBreakdown.innerHTML = "";
    state.legends.forEach((leg) => {
      const count = state.notes.filter((n) => n.legendId === leg.id).length;
      const row = document.createElement("div");
      row.className = "breakdown-item";
      row.innerHTML = `
        <div class="breakdown-left">
          <span class="breakdown-swatch" style="background:${leg.color}"></span>
          <span class="breakdown-name">${escapeHtml(leg.label)}</span>
        </div>
        <span class="breakdown-count">${count}</span>
      `;
      row.addEventListener("click", () => {
        ui.activeLegendFilter = ui.activeLegendFilter === leg.id ? null : leg.id;
        renderAll();
      });
      els.legendBreakdown.appendChild(row);
    });

    // Breakdown by Discipline
    els.disciplineBreakdown.innerHTML = "";
    state.disciplines.forEach((disc) => {
      const discNotes = state.notes.filter((n) => n.discId === disc.id);
      const discDone = discNotes.filter((n) => n.status === "done" || n.col === "done").length;
      const row = document.createElement("div");
      row.className = "breakdown-item";
      row.innerHTML = `
        <div class="breakdown-left">
          <span class="breakdown-swatch" style="background:${disc.color}"></span>
          <span class="breakdown-name" title="${escapeHtml(disc.name)}">${escapeHtml(disc.name)}</span>
        </div>
        <span class="breakdown-count">${discDone}/${discNotes.length}</span>
      `;
      row.addEventListener("click", () => {
        els.searchInput.value = disc.name.split(" ")[0];
        ui.searchQuery = els.searchInput.value;
        els.clearSearchBtn.classList.remove("hidden");
        renderAll();
      });
      els.disciplineBreakdown.appendChild(row);
    });

    // Connections List
    els.connCount.textContent = state.connections.length;
    els.connectionsList.innerHTML = "";
    if (!state.connections.length) {
      els.connectionsList.innerHTML = `<div style="font-size:11.5px;color:#64748b;">Nenhuma dependência criada. Use 🔗 ou tecla <b>C</b> para ligar post-its.</div>`;
    } else {
      state.connections.forEach((c) => {
        const fromN = state.notes.find((n) => n.id === c.fromId);
        const toN = state.notes.find((n) => n.id === c.toId);
        if (!fromN || !toN) return;
        const item = document.createElement("div");
        item.className = "conn-item";
        item.innerHTML = `
          <span class="conn-item-text" title="${escapeHtml(fromN.text)} → ${escapeHtml(toN.text)}">
            ${escapeHtml(fromN.text.slice(0, 18))} → ${escapeHtml(toN.text.slice(0, 18))}
          </span>
        `;
        const delBtn = document.createElement("button");
        delBtn.className = "disc-mini-btn";
        delBtn.textContent = "✕";
        delBtn.title = "Remover conexão";
        delBtn.addEventListener("click", () => {
          commitState((s) => {
            s.connections = s.connections.filter((x) => x.id !== c.id);
          });
        });
        item.appendChild(delBtn);
        els.connectionsList.appendChild(item);
      });
    }
  }

  function renderWeekJumpBar() {
    els.weekJumpBar.innerHTML = "";
    els.presentWeeksNav.innerHTML = "";

    state.weeks.forEach((w, idx) => {
      const btn = document.createElement("button");
      btn.className = "week-jump-btn";
      if (ui.focusedWeekId === w.id) btn.classList.add("active");
      btn.textContent = `S${w.weekNumber}`;
      btn.title = `Ir para Semana ${w.weekNumber} (${w.refDate})`;
      btn.addEventListener("click", () => jumpToWeek(w.id));
      els.weekJumpBar.appendChild(btn);

      const pBtn = document.createElement("button");
      pBtn.className = "present-btn";
      if (ui.viewMode === "single" && ui.focusedWeekId === w.id) pBtn.classList.add("active");
      pBtn.textContent = `Sem ${w.weekNumber}`;
      pBtn.addEventListener("click", () => {
        ui.viewMode = "single";
        ui.focusedWeekId = w.id;
        renderAll();
        fitBoard();
        renderWeekJumpBar();
      });
      els.presentWeeksNav.appendChild(pBtn);
    });
  }

  // ==================== PAN & ZOOM (MIRO CANVAS) ====================
  function applyTransform() {
    els.canvasStage.style.transform = `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.scale})`;
    els.zoomLabel.textContent = `${Math.round(viewport.scale * 100)}%`;
    requestAnimationFrame(() => {
      renderConnections();
      positionStickyContextBar();
    });
  }

  function fitBoard() {
    const vpRect = els.canvasViewport.getBoundingClientRect();
    const frameW = els.boardFrame.offsetWidth + 120;
    const frameH = els.boardFrame.offsetHeight + 100;
    if (!frameW || !frameH) return;

    const scaleX = vpRect.width / frameW;
    const scaleY = vpRect.height / frameH;
    const nextScale = Math.max(0.22, Math.min(1.05, Math.min(scaleX, scaleY) * 0.94));

    viewport.scale = nextScale;
    viewport.x = Math.max(12, (vpRect.width - els.boardFrame.offsetWidth * nextScale) / 2 - 40 * nextScale);
    viewport.y = Math.max(12, (vpRect.height - els.boardFrame.offsetHeight * nextScale) / 2 - 15 * nextScale);
    applyTransform();
  }

  function jumpToWeek(weekId) {
    ui.focusedWeekId = weekId;
    if (ui.viewMode === "single") {
      renderAll();
      fitBoard();
      return;
    }
    const panel = document.querySelector(`.week-panel[data-week-id="${weekId}"]`);
    if (!panel) return;
    const vpRect = els.canvasViewport.getBoundingClientRect();
    const targetScale = Math.max(0.65, Math.min(0.95, (vpRect.width - 100) / (panel.offsetWidth + 40)));
    const panelOffsetLeft = panel.offsetLeft + 82;
    const panelOffsetTop = panel.offsetTop + 40;

    viewport.scale = targetScale;
    viewport.x = vpRect.width / 2 - (panelOffsetLeft + panel.offsetWidth / 2) * targetScale;
    viewport.y = 24 - panelOffsetTop * targetScale + 50;
    applyTransform();
    renderWeekJumpBar();
  }

  function zoomAt(factor, clientX, clientY) {
    const vpRect = els.canvasViewport.getBoundingClientRect();
    const cx = clientX ?? vpRect.left + vpRect.width / 2;
    const cy = clientY ?? vpRect.top + vpRect.height / 2;

    const prevScale = viewport.scale;
    const nextScale = Math.max(0.18, Math.min(2.0, prevScale * factor));
    const ratio = nextScale / prevScale;

    const mouseX = cx - vpRect.left;
    const mouseY = cy - vpRect.top;

    viewport.x = mouseX - (mouseX - viewport.x) * ratio;
    viewport.y = mouseY - (mouseY - viewport.y) * ratio;
    viewport.scale = nextScale;
    applyTransform();
  }

  // ==================== TOOLS & MODALS ====================
  function setTool(toolName) {
    ui.tool = toolName;
    if (toolName !== "connect") {
      ui.connectSourceId = null;
    }

    els.toolSelect.classList.toggle("active", toolName === "select");
    els.toolPan.classList.toggle("active", toolName === "pan");
    els.toolSticky.classList.toggle("active", toolName === "stamp");
    els.toolConnect.classList.toggle("active", toolName === "connect");

    els.canvasViewport.classList.toggle("tool-pan", toolName === "pan");
    els.canvasViewport.classList.toggle("tool-stamp", toolName === "stamp");

    if (toolName === "stamp") {
      const leg = getLegend(ui.stampLegendId);
      showModeBanner(`Modo Carimbo: clique em qualquer célula para criar post-it "${leg.label}" (Esc para sair)`);
    } else if (toolName === "connect") {
      showModeBanner("Modo Conexão Pull Plan: clique no post-it de ORIGEM e depois no de DESTINO (Esc cancela)");
    } else {
      hideModeBanner();
    }
  }

  function showModeBanner(text) {
    els.modeBanner.textContent = text;
    els.modeBanner.classList.remove("hidden");
  }

  function hideModeBanner() {
    els.modeBanner.classList.add("hidden");
  }

  // Note Detail Modal
  let editingModalNoteId = null;
  let editingModalIsArchived = false;
  let editingConstraintHistory = [];
  let editingOriginalDueDate = "";
  let editingInitialDueDate = "";

  function renderModalConstraintHistory() {
    const listEl = $("modalConstraintHistoryList");
    const countEl = $("modalConstraintHistoryCount");
    countEl.textContent = editingConstraintHistory.length;
    listEl.innerHTML = "";
    if (!editingConstraintHistory.length) {
      listEl.innerHTML = `<div style="font-size:11px;color:#64748b;">Nenhuma reprogramação registrada.</div>`;
      return;
    }
    editingConstraintHistory.forEach((h, idx) => {
      const div = document.createElement("div");
      div.className = "constraint-history-item";
      const who = h.changedBy ? ` • Por: <strong>${escapeHtml(h.changedBy)}</strong>` : "";
      div.innerHTML = `
        <div><strong>#${idx + 1}:</strong> ${formatDateBr(h.fromDate)} → <strong>${formatDateBr(h.toDate)}</strong></div>
        <div>Motivo: ${escapeHtml(h.reason || "Não informado")}</div>
        <div class="constraint-history-meta">Registrado em ${escapeHtml(h.changedAt || "—")}${who}</div>
      `;
      listEl.appendChild(div);
    });
  }

  function syncModalConstraintVisibility() {
    const checked = $("modalNoteIsConstraint").checked;
    $("constraintFieldsBox").classList.toggle("hidden", !checked);
    const resolved = $("modalConstraintResolved").checked;
    $("modalConstraintResolvedFields").classList.toggle("hidden", !resolved);
    if (editingOriginalDueDate && $("modalConstraintDueDate").value && editingOriginalDueDate !== $("modalConstraintDueDate").value) {
      $("modalConstraintOriginalBadge").textContent = `Prev. Inicial: ${formatDateBr(editingOriginalDueDate)}`;
      $("modalConstraintOriginalBadge").classList.remove("hidden");
    } else {
      $("modalConstraintOriginalBadge").classList.add("hidden");
    }
  }

  function openNoteModal(noteId, isArchived = false) {
    const note = isArchived
      ? (state.archivedConstraints || []).find((n) => n.id === noteId)
      : state.notes.find((n) => n.id === noteId);
    if (!note) return;
    editingModalNoteId = noteId;
    editingModalIsArchived = isArchived;

    $("noteModalTitle").textContent = isArchived ? "Editar Restrição Arquivada" : "Editar Post-it";
    $("modalNoteText").value = note.text;
    $("modalNoteOwner").value = note.owner || "";
    $("modalNoteStatus").value = note.status || "planned";
    $("modalNoteFlag").value = note.flag || "";
    $("modalNoteObs").value = note.obs || "";

    const catSel = $("modalNoteCategory");
    catSel.innerHTML = "";
    state.legends.forEach((l) => {
      const opt = document.createElement("option");
      opt.value = l.id;
      opt.textContent = l.label;
      catSel.appendChild(opt);
    });
    catSel.value = note.legendId;

    const wkSel = $("modalNoteWeek");
    wkSel.innerHTML = "";
    state.weeks.forEach((w) => {
      const opt = document.createElement("option");
      opt.value = w.id;
      opt.textContent = `Semana ${w.weekNumber} (${w.refDate})`;
      wkSel.appendChild(opt);
    });
    wkSel.disabled = isArchived;
    if (!isArchived) wkSel.value = note.weekId;

    const colSel = $("modalNoteCol");
    colSel.innerHTML = "";
    const colOpts = [
      { k: "prev", l: "Semana Passada" },
      { k: "mon", l: "Segunda" },
      { k: "tue", l: "Terça" },
      { k: "wed", l: "Quarta" },
      { k: "thu", l: "Quinta" },
      { k: "fri", l: "Sexta" },
      { k: "sat", l: "Sábado" },
      { k: "sun", l: "Domingo" },
      { k: "done", l: "Concluído ✅" }
    ];
    colOpts.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.k;
      opt.textContent = c.l;
      colSel.appendChild(opt);
    });
    colSel.disabled = isArchived;
    colSel.value = note.col;

    const discSel = $("modalNoteDisc");
    discSel.innerHTML = "";
    state.disciplines.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d.id;
      opt.textContent = d.name;
      discSel.appendChild(opt);
    });
    const hOpt = document.createElement("option");
    hOpt.value = "__handoffs__";
    hOpt.textContent = "HAND-OFFS (Pull Plan)";
    discSel.appendChild(hOpt);
    const cOpt = document.createElement("option");
    cOpt.value = "__constraints__";
    cOpt.textContent = "RESTRIÇÕES (Pull Plan)";
    discSel.appendChild(cOpt);
    discSel.disabled = isArchived;
    discSel.value = note.discId;

    // Constraint fields
    const isConst = isConstraintNote(note);
    const cd = ensureConstraintData(note);
    $("modalNoteIsConstraint").checked = isConst;
    $("modalConstraintMappedDate").value = cd.mappedDate || todayIso();
    $("modalConstraintDueDate").value = cd.dueDate || "";
    $("modalConstraintAction").value = cd.action || "";
    $("modalRescheduleNewDate").value = "";
    $("modalRescheduleReason").value = "";

    const isResolved = note.status === "done" || note.col === "done" || !!cd.resolvedDate;
    $("modalConstraintResolved").checked = isConst && isResolved;
    $("modalConstraintResolvedDate").value = cd.resolvedDate || (isResolved ? todayIso() : "");
    $("modalConstraintResolutionObs").value = cd.resolutionObs || "";

    editingConstraintHistory = deepClone(cd.history);
    editingOriginalDueDate = cd.originalDueDate || cd.dueDate || "";
    editingInitialDueDate = cd.dueDate || "";
    renderModalConstraintHistory();
    syncModalConstraintVisibility();

    els.noteModal.classList.remove("hidden");
  }

  // Settings Modal
  let tempCompanies = [];
  let tempLegends = [];
  let tempLogoUrl = "";

  function openSettingsModal() {
    $("setCompanyMain").value = state.companyMain || "";
    $("setPanelTitle").value = state.panelTitle || "PLANEJAMENTO PUXADO";
    $("setIncludeWeekends").checked = !!state.options.includeWeekends;
    $("setShowDiscAllWeeks").checked = !!state.options.showDiscAllWeeks;
    tempLogoUrl = state.customLogoDataUrl || "";
    tempCompanies = deepClone(state.companies);
    tempLegends = deepClone(state.legends);
    renderSettingsLists();
    els.settingsModal.classList.remove("hidden");
  }

  function renderSettingsLists() {
    const compList = $("settingsCompaniesList");
    compList.innerHTML = "";
    tempCompanies.forEach((c, idx) => {
      const row = document.createElement("div");
      row.className = "settings-row";
      row.innerHTML = `
        <input type="color" value="${c.color}" data-cidx="${idx}" class="c-color" />
        <input type="text" class="modal-input c-name" value="${escapeHtml(c.name)}" placeholder="Nome completo da empresa" data-cidx="${idx}" />
        <input type="text" class="modal-input c-short" style="max-width:110px" value="${escapeHtml(c.short)}" placeholder="Sigla" data-cidx="${idx}" />
        <button class="danger-btn c-del" data-cidx="${idx}" type="button">✕</button>
      `;
      compList.appendChild(row);
    });

    compList.querySelectorAll(".c-color").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempCompanies[+e.target.dataset.cidx].color = e.target.value; })
    );
    compList.querySelectorAll(".c-name").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempCompanies[+e.target.dataset.cidx].name = e.target.value; })
    );
    compList.querySelectorAll(".c-short").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempCompanies[+e.target.dataset.cidx].short = e.target.value; })
    );
    compList.querySelectorAll(".c-del").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        tempCompanies.splice(+e.target.dataset.cidx, 1);
        renderSettingsLists();
      })
    );

    const legList = $("settingsLegendsList");
    legList.innerHTML = "";
    tempLegends.forEach((l, idx) => {
      const row = document.createElement("div");
      row.className = "settings-row";
      row.innerHTML = `
        <input type="color" value="${l.color}" data-lidx="${idx}" class="l-color" />
        <input type="text" class="modal-input l-label" value="${escapeHtml(l.label)}" placeholder="Nome da legenda/pendência" data-lidx="${idx}" />
        <input type="text" class="modal-input l-owner" style="max-width:130px" value="${escapeHtml(l.ownerDefault || "")}" placeholder="Resp. padrão" data-lidx="${idx}" />
        <button class="danger-btn l-del" data-lidx="${idx}" type="button">✕</button>
      `;
      legList.appendChild(row);
    });

    legList.querySelectorAll(".l-color").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempLegends[+e.target.dataset.lidx].color = e.target.value; })
    );
    legList.querySelectorAll(".l-label").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempLegends[+e.target.dataset.lidx].label = e.target.value; })
    );
    legList.querySelectorAll(".l-owner").forEach((inp) =>
      inp.addEventListener("input", (e) => { tempLegends[+e.target.dataset.lidx].ownerDefault = e.target.value; })
    );
    legList.querySelectorAll(".l-del").forEach((btn) =>
      btn.addEventListener("click", (e) => {
        if (tempLegends.length <= 1) return;
        tempLegends.splice(+e.target.dataset.lidx, 1);
        renderSettingsLists();
      })
    );
  }

  // ==================== ROLLING WAVE (+1 SEMANA) ====================
  function parseDayMonth(str) {
    const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec((str || "").trim());
    if (!m) return null;
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10) - 1;
    let y = m[3] ? parseInt(m[3], 10) : new Date().getFullYear();
    if (y < 100) y += 2000;
    return new Date(y, mo, d);
  }

  function addDaysToStr(str, days, withYear = false) {
    const dt = parseDayMonth(str);
    if (!dt) return str;
    dt.setDate(dt.getDate() + days);
    const pad = (n) => String(n).padStart(2, "0");
    if (withYear) {
      return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${String(dt.getFullYear()).slice(-2)}`;
    }
    return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`;
  }

  function rollForwardOneWeek() {
    const w1 = state.weeks[0];
    if (!w1) return;
    if (!confirm(`Avançar o horizonte 6WLA em +1 semana?\n\nUm PDF automático da Semana ${w1.weekNumber} (${w1.refDate}) será baixado para histórico antes de arquivá-la e criar a nova 6ª semana.`)) {
      return;
    }

    if (window.LookaheadPdf && typeof window.LookaheadPdf.downloadWeekHistoryPdf === "function") {
      try {
        window.LookaheadPdf.downloadWeekHistoryPdf(state, w1);
      } catch (err) {
        console.warn("Falha ao gerar PDF automático:", err);
      }
    }

    commitState((s) => {
      const removedId = s.weeks[0].id;
      if (!Array.isArray(s.archivedConstraints)) s.archivedConstraints = [];
      s.notes
        .filter((n) => n.weekId === removedId && isConstraintNote(n))
        .forEach((n) => {
          const disc = s.disciplines.find((d) => d.id === n.discId);
          s.archivedConstraints.push({
            ...deepClone(n),
            isConstraint: true,
            constraintData: ensureConstraintData(n),
            archivedFromWeek: w1.weekNumber,
            archivedFromRefDate: w1.refDate,
            archivedDiscName: disc ? disc.name : (n.discId === "__constraints__" ? "RESTRIÇÕES" : n.discId)
          });
        });

      s.weeks.shift();
      s.notes = s.notes.filter((n) => n.weekId !== removedId);
      const validIds = new Set(s.notes.map((n) => n.id));
      s.connections = s.connections.filter((c) => validIds.has(c.fromId) && validIds.has(c.toId));

      const last = s.weeks[s.weeks.length - 1];
      const nextNum = ((parseInt(last.weekNumber, 10) || 1) % 52) + 1;
      const newWeek = {
        id: uid("w"),
        weekNumber: String(nextNum).padStart(2, "0"),
        refDate: addDaysToStr(last.refDate, 7, true),
        dates: {
          mon: addDaysToStr(last.dates.mon, 7),
          tue: addDaysToStr(last.dates.tue, 7),
          wed: addDaysToStr(last.dates.wed, 7),
          thu: addDaysToStr(last.dates.thu, 7),
          fri: addDaysToStr(last.dates.fri, 7),
          sat: addDaysToStr(last.dates.sat, 7),
          sun: addDaysToStr(last.dates.sun, 7)
        }
      };
      s.weeks.push(newWeek);
      ui.focusedWeekId = s.weeks[0].id;
      recordActivity(s, "board", "Avançou semana (+1)", `Arquivou Sem ${w1.weekNumber} e abriu Sem ${newWeek.weekNumber} (${newWeek.refDate})`);
    });

    showModeBanner(`📄 PDF de histórico da Semana ${w1.weekNumber} baixado e quadro avançado para a Semana ${state.weeks[0].weekNumber}!`);
    setTimeout(() => {
      if (ui.tool === "select") hideModeBanner();
    }, 4500);
  }

  // ==================== CONSTRAINTS REPORT & RESCHEDULE ====================
  let reportFilterKey = "all";
  let reportSearchQuery = "";
  let quickRescheduleTargetId = null;
  let quickRescheduleIsArchived = false;

  function openConstraintsReport() {
    renderConstraintsReport();
    els.constraintsReportModal.classList.remove("hidden");
  }

  function renderConstraintsReport() {
    const all = getAllConstraintEntries();
    const total = all.length;
    const openCount = all.filter((e) => e.statusInfo.key === "open" || e.statusInfo.key === "reprogrammed" || e.statusInfo.key === "overdue").length;
    const overdueCount = all.filter((e) => e.statusInfo.key === "overdue").length;
    const reprogCount = all.filter((e) => e.cd.history.length > 0).length;
    const resolvedCount = all.filter((e) => e.statusInfo.key === "resolved").length;
    const pct = total ? Math.round((resolvedCount / total) * 100) : 0;

    $("reportKpis").innerHTML = `
      <div class="kpi-card"><strong>${total}</strong><span>Total de Restrições</span></div>
      <div class="kpi-card"><strong>${openCount}</strong><span>Em Aberto</span></div>
      <div class="kpi-card kpi-danger"><strong>${overdueCount}</strong><span>Atrasadas</span></div>
      <div class="kpi-card kpi-warn"><strong>${reprogCount}</strong><span>Reprogramadas</span></div>
      <div class="kpi-card kpi-success"><strong>${resolvedCount} (${pct}%)</strong><span>Eliminadas</span></div>
    `;

    const filtered = all.filter((e) => {
      if (reportFilterKey === "open" && e.statusInfo.key === "resolved") return false;
      if (reportFilterKey === "progress" && e.note.status !== "progress") return false;
      if (reportFilterKey === "overdue" && e.statusInfo.key !== "overdue") return false;
      if (reportFilterKey === "reprogrammed" && e.cd.history.length === 0) return false;
      if (reportFilterKey === "resolved" && e.statusInfo.key !== "resolved") return false;
      if (reportSearchQuery.trim() !== "") {
        const q = reportSearchQuery.trim().toLowerCase();
        const hay = `${e.note.text} ${e.note.owner} ${e.cd.action} ${e.discName} ${e.weekLabel} ${e.statusInfo.label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = $("reportTableBody");
    tbody.innerHTML = "";
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b;">Nenhuma restrição encontrada para este filtro.</td></tr>`;
      return;
    }

    filtered.forEach((entry) => {
      const { note, cd, statusInfo, weekLabel, discName, isArchived } = entry;
      const tr = document.createElement("tr");

      const origDiff = cd.originalDueDate && cd.dueDate && cd.originalDueDate !== cd.dueDate;
      const dueHtml = `
        <div><strong>${formatDateBr(cd.dueDate)}</strong></div>
        ${origDiff ? `<div class="report-origin" style="text-decoration:line-through">Orig: ${formatDateBr(cd.originalDueDate)}</div>` : ""}
      `;

      let histHtml = "";
      if (cd.history.length) {
        histHtml += cd.history.map((h, i) => `
          <div class="history-entry">
            <strong>#${i + 1}:</strong> ${formatDateBr(h.fromDate)} → <strong>${formatDateBr(h.toDate)}</strong>
            <div style="color:#475569">${escapeHtml(h.reason || "Sem motivo")} (${escapeHtml(h.changedAt || "")}${h.changedBy ? " • " + escapeHtml(h.changedBy) : ""})</div>
          </div>
        `).join("");
      }
      if (statusInfo.key === "resolved") {
        const whoDone = cd.resolvedBy ? ` • por <strong>${escapeHtml(cd.resolvedBy)}</strong>` : "";
        histHtml += `
          <div class="history-entry done">
            <strong>Concluída:</strong> ${formatDateBr(cd.resolvedDate)}${whoDone}
            ${cd.resolutionObs ? `<div style="color:#166534">${escapeHtml(cd.resolutionObs)}</div>` : ""}
          </div>
        `;
      }
      if (!histHtml) {
        histHtml = `<span style="color:#94a3b8;font-size:11px;">Sem alterações</span>`;
      }

      tr.innerHTML = `
        <td>
          <strong>${escapeHtml(note.text)}</strong>
          <div class="report-origin">${escapeHtml(weekLabel)} • ${escapeHtml(discName)}</div>
        </td>
        <td style="white-space:nowrap">${formatDateBr(cd.mappedDate)}</td>
        <td><strong>${escapeHtml(note.owner || "—")}</strong></td>
        <td>${escapeHtml(cd.action || "—")}</td>
        <td style="white-space:nowrap">${dueHtml}</td>
        <td><span class="status-tag ${statusInfo.key}">${escapeHtml(statusInfo.label)}</span></td>
        <td><div class="history-timeline">${histHtml}</div></td>
        <td>
          <div class="report-row-actions">
            <button class="mini-action-btn r-edit" type="button">✏️ Editar</button>
            ${statusInfo.key !== "resolved" ? `<button class="mini-action-btn r-prog" type="button">${note.status === "progress" ? "📌 Em Aberto" : "⏳ Em Andamento"}</button>` : ""}
            ${statusInfo.key !== "resolved" ? `<button class="mini-action-btn r-reprog" type="button">🔄 Reprogramar</button>` : ""}
            ${statusInfo.key !== "resolved" ? `<button class="mini-action-btn r-done" type="button">✅ Eliminar</button>` : `<button class="mini-action-btn r-reopen" type="button">↩️ Reabrir</button>`}
          </div>
        </td>
      `;

      tr.querySelector(".r-edit").addEventListener("click", () => {
        openNoteModal(note.id, isArchived);
      });
      const progBtn = tr.querySelector(".r-prog");
      if (progBtn) {
        progBtn.addEventListener("click", () => toggleConstraintProgress(note.id, isArchived));
      }
      const reprogBtn = tr.querySelector(".r-reprog");
      if (reprogBtn) {
        reprogBtn.addEventListener("click", () => openQuickRescheduleModal(note.id, isArchived));
      }
      const doneBtn = tr.querySelector(".r-done");
      if (doneBtn) {
        doneBtn.addEventListener("click", () => resolveConstraintDirectly(note.id, isArchived));
      }
      const reopenBtn = tr.querySelector(".r-reopen");
      if (reopenBtn) {
        reopenBtn.addEventListener("click", () => reopenConstraintDirectly(note.id, isArchived));
      }

      tbody.appendChild(tr);
    });
  }

  function openQuickRescheduleModal(noteId, isArchived = false) {
    const note = isArchived
      ? (state.archivedConstraints || []).find((n) => n.id === noteId)
      : state.notes.find((n) => n.id === noteId);
    if (!note) return;
    const cd = ensureConstraintData(note);
    quickRescheduleTargetId = noteId;
    quickRescheduleIsArchived = isArchived;

    $("quickReschedulePreview").textContent = note.text;
    $("quickRescheduleCurrentDate").value = cd.dueDate || "";
    $("quickRescheduleNewDate").value = "";
    $("quickRescheduleReason").value = "";
    els.rescheduleModal.classList.remove("hidden");
  }

  function toggleConstraintProgress(noteId, isArchived = false) {
    commitState((s) => {
      const target = isArchived
        ? (s.archivedConstraints || []).find((n) => n.id === noteId)
        : s.notes.find((n) => n.id === noteId);
      if (!target) return;
      target.isConstraint = true;
      target.status = target.status === "progress" ? "constraint" : "progress";
      recordActivity(
        s,
        "constraint",
        target.status === "progress" ? "Restrição em andamento" : "Restrição em aberto",
        `"${target.text}"`
      );
    });
    renderConstraintsReport();
  }

  function reopenConstraintDirectly(noteId, isArchived = false) {
    commitState((s) => {
      const target = isArchived
        ? (s.archivedConstraints || []).find((n) => n.id === noteId)
        : s.notes.find((n) => n.id === noteId);
      if (!target) return;
      target.isConstraint = true;
      target.status = "constraint";
      target.constraintData = ensureConstraintData(target);
      target.constraintData.resolvedDate = "";
      target.constraintData.resolvedBy = "";
      target.constraintData.resolutionObs = "";
      recordActivity(s, "constraint", "Reabriu restrição", `"${target.text}"`);
    });
    renderConstraintsReport();
  }

  function resolveConstraintDirectly(noteId, isArchived = false) {
    const obs = prompt("Observação / evidência de eliminação da restrição (opcional):", "");
    if (obs === null) return;
    commitState((s) => {
      const target = isArchived
        ? (s.archivedConstraints || []).find((n) => n.id === noteId)
        : s.notes.find((n) => n.id === noteId);
      if (!target) return;
      target.isConstraint = true;
      target.status = "done";
      target.constraintData = ensureConstraintData(target);
      target.constraintData.resolvedDate = todayIso();
      target.constraintData.resolvedBy = getActorLabel();
      if (obs.trim()) target.constraintData.resolutionObs = obs.trim();
      recordActivity(
        s,
        "constraint",
        "Eliminou restrição",
        `"${target.text}"${obs.trim() ? " (" + obs.trim() + ")" : ""}`
      );
    });
    renderConstraintsReport();
  }

  function exportConstraintsCsv() {
    const entries = getAllConstraintEntries();
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = [
      "Restricao",
      "Semana",
      "Disciplina",
      "Data Mapeamento",
      "Responsavel",
      "Acao de Eliminacao",
      "Previsao Inicial",
      "Previsao Atual",
      "Status",
      "Data Conclusao Real",
      "Concluida Por",
      "Qtd Reprogramacoes",
      "Historico Reprogramacoes e Conclusao"
    ].map(esc).join(";");

    const rows = entries.map((e) => {
      const histText = e.cd.history.map((h, i) =>
        `#${i + 1}: ${formatDateBr(h.fromDate)} -> ${formatDateBr(h.toDate)} (${h.reason || "Sem motivo"} | ${h.changedAt}${h.changedBy ? " | por " + h.changedBy : ""})`
      ).join(" || ");
      const conclText = e.cd.resolvedDate
        ? `Eliminada em ${formatDateBr(e.cd.resolvedDate)}${e.cd.resolvedBy ? " por " + e.cd.resolvedBy : ""}${e.cd.resolutionObs ? " - " + e.cd.resolutionObs : ""}`
        : "";
      const fullHist = [histText, conclText].filter(Boolean).join(" || ");

      return [
        e.note.text,
        e.weekLabel,
        e.discName,
        formatDateBr(e.cd.mappedDate),
        e.note.owner || "",
        e.cd.action || "",
        formatDateBr(e.cd.originalDueDate || e.cd.dueDate),
        formatDateBr(e.cd.dueDate),
        e.statusInfo.label,
        formatDateBr(e.cd.resolvedDate),
        e.cd.resolvedBy || "",
        e.cd.history.length,
        fullHist
      ].map(esc).join(";");
    });

    const csvContent = "\uFEFF" + [header, ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `6WLA-Relatorio-Restricoes_${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ==================== ACTIVITY LOG (AUDITORIA) ====================
  let logFilterCat = "all";
  let logSearchQuery = "";

  function openActivityLogModal() {
    const prof = getActorProfile();
    $("logActorName").value = prof.name;
    $("logActorCompany").value = prof.company;
    renderActivityLog();
    els.activityLogModal.classList.remove("hidden");
  }

  function renderActivityLog() {
    const logs = Array.isArray(state.activityLog) ? state.activityLog : [];
    const filtered = logs.filter((entry) => {
      if (logFilterCat !== "all") {
        if (logFilterCat === "note" && entry.category !== "note" && entry.category !== "done") return false;
        if (logFilterCat !== "note" && entry.category !== logFilterCat) return false;
      }
      if (logSearchQuery.trim() !== "") {
        const q = logSearchQuery.trim().toLowerCase();
        const hay = `${entry.actor} ${entry.action} ${entry.detail} ${entry.at}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = $("activityLogTableBody");
    tbody.innerHTML = "";
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:24px;color:#64748b;">Nenhuma alteração registrada ainda. Conforme as equipes editarem o quadro, tudo aparecerá aqui com autor, data e hora.</td></tr>`;
      return;
    }

    filtered.forEach((entry) => {
      const tr = document.createElement("tr");
      const badgeCls = `cat-${entry.category || "note"}`;
      tr.innerHTML = `
        <td style="white-space:nowrap">${escapeHtml(entry.at)}</td>
        <td>
          <span class="online-user-chip">
            <span class="online-user-dot" style="background:${escapeHtml(entry.actorColor || "#4262ff")}"></span>
            <span>${escapeHtml(entry.actor)}</span>
          </span>
        </td>
        <td><span class="log-action-badge ${badgeCls}">${escapeHtml(entry.action)}</span></td>
        <td>${escapeHtml(entry.detail || "—")}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function exportActivityCsv() {
    const logs = Array.isArray(state.activityLog) ? state.activityLog : [];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["Data/Hora", "Autor (Pessoa/Empresa)", "Categoria", "Acao", "Detalhes"].map(esc).join(";");
    const rows = logs.map((e) => [e.at, e.actor, e.category, e.action, e.detail].map(esc).join(";"));
    const csvContent = "\uFEFF" + [header, ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `6WLA-Historico-Alteracoes_${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ==================== EXPORT / IMPORT ====================
  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (state.title || "lookahead-6wla").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importJsonFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || !Array.isArray(parsed.weeks) || !Array.isArray(parsed.disciplines)) {
          alert("Arquivo JSON inválido para este quadro 6WLA.");
          return;
        }
        pushHistory();
        state = parsed;
        ui.selectedNoteId = null;
        ui.focusedWeekId = state.weeks[0]?.id || "";
        saveToStorage();
        scheduleCloudPush();
        renderAll();
        fitBoard();
      } catch (err) {
        alert("Erro ao ler arquivo JSON: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Top bar inputs
    els.boardTitleInput.addEventListener("change", () => {
      commitState((s) => { s.title = els.boardTitleInput.value.trim() || "QUADRO 6WLA"; }, true);
    });
    els.boardSubtitleInput.addEventListener("change", () => {
      commitState((s) => { s.subtitle = els.boardSubtitleInput.value.trim(); }, true);
    });
    els.pullBannerText.addEventListener("blur", () => {
      const txt = els.pullBannerText.textContent.trim();
      if (txt && txt !== state.pullBannerText) {
        commitState((s) => { s.pullBannerText = txt; }, true);
      }
    });

    // Menu dropdown
    els.btnBoardMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      els.boardMenuDropdown.classList.toggle("hidden");
    });

    $("menuLoadSample").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      if (confirm("Carregar o quadro completo baseado nas fotos reais (AB&B / Vale)? As alterações atuais serão substituídas (pode desfazer com Ctrl+Z).")) {
        pushHistory();
        state = createRealPhotoBoardData();
        ui.focusedWeekId = state.weeks[0].id;
        saveToStorage();
        scheduleCloudPush();
        renderAll();
        fitBoard();
      }
    });

    $("menuBlankBoard").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      if (confirm("Criar um novo quadro 6WLA em branco? (Pode desfazer com Ctrl+Z)")) {
        pushHistory();
        state = createBlankBoardData();
        ui.focusedWeekId = state.weeks[0].id;
        saveToStorage();
        scheduleCloudPush();
        renderAll();
        fitBoard();
      }
    });

    $("menuSaveNow").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      saveBoardNow();
    });

    $("menuExportJson").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      exportJson();
    });

    $("menuImportJson").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      els.jsonImportInput.click();
    });

    els.jsonImportInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) importJsonFile(file);
      e.target.value = "";
    });

    $("menuPrintBoard").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      printBoardLandscape();
    });

    $("menuDownloadWeekPdf").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      const w1 = state.weeks[0];
      if (w1 && window.LookaheadPdf) {
        window.LookaheadPdf.downloadWeekHistoryPdf(state, w1);
      }
    });

    $("menuConstraintsReport").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      openConstraintsReport();
    });

    $("menuActivityLog").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      openActivityLogModal();
    });

    $("menuCloudShare").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      openCloudShareModal();
    });

    $("menuBoardSettings").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      openSettingsModal();
    });

    $("menuShortcuts").addEventListener("click", () => {
      els.boardMenuDropdown.classList.add("hidden");
      els.helpModal.classList.remove("hidden");
    });

    els.companyAvatars.addEventListener("click", openSettingsModal);

    // View mode
    els.viewAllWeeksBtn.addEventListener("click", () => {
      ui.viewMode = "all";
      renderAll();
      fitBoard();
    });

    els.viewSingleWeekBtn.addEventListener("click", () => {
      ui.viewMode = "single";
      if (!state.weeks.some((w) => w.id === ui.focusedWeekId)) {
        ui.focusedWeekId = state.weeks[0]?.id;
      }
      renderAll();
      fitBoard();
    });

    // Search & Filters
    els.searchInput.addEventListener("input", () => {
      ui.searchQuery = els.searchInput.value;
      els.clearSearchBtn.classList.toggle("hidden", !ui.searchQuery);
      renderAll();
    });

    els.clearSearchBtn.addEventListener("click", () => {
      els.searchInput.value = "";
      ui.searchQuery = "";
      els.clearSearchBtn.classList.add("hidden");
      renderAll();
    });

    els.filterConstraintsBtn.addEventListener("click", () => {
      ui.filterConstraintsOnly = !ui.filterConstraintsOnly;
      renderAll();
    });

    els.filterDoneBtn.addEventListener("click", () => {
      ui.filterDoneOnly = !ui.filterDoneOnly;
      renderAll();
    });

    // Undo / Redo / Save / Roll / Present / Drawer
    els.btnUndo.addEventListener("click", undo);
    els.btnRedo.addEventListener("click", redo);
    els.btnSaveBoard.addEventListener("click", saveBoardNow);
    els.btnRollWeek.addEventListener("click", rollForwardOneWeek);

    els.btnPresentMode.addEventListener("click", () => {
      ui.presenting = true;
      ui.selectedNoteId = null;
      document.body.classList.add("presenting");
      els.presentBar.classList.remove("hidden");
      renderAll();
      fitBoard();
    });

    els.btnExitPresent.addEventListener("click", exitPresentationMode);
    els.btnPresentFit.addEventListener("click", () => {
      ui.viewMode = "all";
      renderAll();
      fitBoard();
    });

    els.btnLaserToggle.addEventListener("click", () => {
      ui.laserOn = !ui.laserOn;
      els.btnLaserToggle.textContent = ui.laserOn ? "🔦 Laser: ON" : "🔦 Laser: OFF";
      els.btnLaserToggle.classList.toggle("active", ui.laserOn);
      if (!ui.laserOn) els.laserDot.classList.add("hidden");
    });

    els.btnToggleDrawer.addEventListener("click", () => {
      ui.drawerOpen = !ui.drawerOpen;
      renderAll();
    });
    els.btnCloseDrawer.addEventListener("click", () => {
      ui.drawerOpen = false;
      renderAll();
    });
    els.bannerMilestoneChip.addEventListener("click", () => {
      ui.drawerOpen = true;
      renderAll();
      els.milestoneTitleInput.focus();
    });

    // Left Toolbar
    els.toolSelect.addEventListener("click", () => {
      els.stickyFlyout.classList.add("hidden");
      setTool("select");
    });

    els.toolPan.addEventListener("click", () => {
      els.stickyFlyout.classList.add("hidden");
      setTool("pan");
    });

    els.toolSticky.addEventListener("click", (e) => {
      e.stopPropagation();
      els.stickyFlyout.classList.toggle("hidden");
    });

    els.toolConnect.addEventListener("click", () => {
      els.stickyFlyout.classList.add("hidden");
      setTool(ui.tool === "connect" ? "select" : "connect");
    });

    els.btnQuickConnect.addEventListener("click", () => {
      setTool("connect");
    });

    els.toolAddDiscipline.addEventListener("click", () => {
      const name = prompt("Nome da nova Disciplina / Frente de Trabalho:", "NOVA DISCIPLINA");
      if (!name || !name.trim()) return;
      commitState((s) => {
        const upName = name.trim().toUpperCase();
        s.disciplines.push({
          id: uid("d"),
          name: upName,
          owner: "Equipe",
          color: "#fde047"
        });
        recordActivity(s, "board", "Adicionou disciplina", `"${upName}"`);
      });
    });

    els.btnToggleConnections.addEventListener("click", () => {
      commitState((s) => { s.options.showConnections = !s.options.showConnections; });
    });

    els.btnTogglePullLanes.addEventListener("click", () => {
      commitState((s) => { s.options.showPullLanes = !s.options.showPullLanes; });
    });

    els.btnToggleHandwriting.addEventListener("click", () => {
      commitState((s) => { s.options.handwriting = !s.options.handwriting; });
    });

    els.btnToggleStickyDisc.addEventListener("click", () => {
      commitState((s) => { s.options.showDiscAllWeeks = !s.options.showDiscAllWeeks; });
    });

    els.btnAddLegend.addEventListener("click", () => {
      const label = prompt("Nome da nova categoria / empresa na legenda:", "NOVA PENDÊNCIA");
      if (!label || !label.trim()) return;
      const palette = ["#ddd6fe", "#a7f3d0", "#fed7aa", "#fbcfe8", "#cbd5e1"];
      const color = palette[state.legends.length % palette.length];
      commitState((s) => {
        s.legends.push({
          id: uid("leg"),
          label: label.trim().toUpperCase(),
          color,
          ownerDefault: label.trim()
        });
      });
    });

    // Contextual Sticky Bar Actions
    els.ctxToggleDone.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ui.selectedNoteId) return;
      commitState((s) => {
        const n = s.notes.find((x) => x.id === ui.selectedNoteId);
        if (!n) return;
        const becomingDone = n.status !== "done";
        if (isConstraintNote(n)) {
          n.isConstraint = true;
          n.constraintData = ensureConstraintData(n);
          n.status = becomingDone ? "done" : "constraint";
          n.constraintData.resolvedDate = becomingDone ? todayIso() : "";
          n.constraintData.resolvedBy = becomingDone ? getActorLabel() : "";
          recordActivity(s, "constraint", becomingDone ? "Eliminou restrição" : "Reabriu restrição", `"${n.text}"`);
        } else {
          n.status = becomingDone ? "done" : "planned";
          recordActivity(s, "done", becomingDone ? "Concluiu post-it" : "Reabriu post-it", `"${n.text}"`);
        }
      });
    });

    els.btnOpenConstraintsReport.addEventListener("click", openConstraintsReport);
    els.btnDrawerConstraintsReport.addEventListener("click", openConstraintsReport);
    els.btnOpenActivityLog.addEventListener("click", openActivityLogModal);

    els.ctxToggleConstraint.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ui.selectedNoteId) return;
      commitState((s) => {
        const n = s.notes.find((x) => x.id === ui.selectedNoteId);
        if (!n) return;
        const becomingConstraint = !isConstraintNote(n);
        if (becomingConstraint) {
          n.isConstraint = true;
          n.status = "constraint";
          n.constraintData = ensureConstraintData(n);
          recordActivity(s, "constraint", "Marcou como restrição", `"${n.text}"`);
        } else {
          n.isConstraint = false;
          if (n.status === "constraint") n.status = "planned";
          recordActivity(s, "constraint", "Desmarcou restrição", `"${n.text}"`);
        }
      });
    });

    els.ctxConstraintDetails.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ui.selectedNoteId) return;
      openNoteModal(ui.selectedNoteId);
      $("modalNoteIsConstraint").checked = true;
      syncModalConstraintVisibility();
    });

    els.ctxConnect.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!ui.selectedNoteId) return;
      const source = ui.selectedNoteId;
      setTool("connect");
      ui.connectSourceId = source;
      showModeBanner("Modo Conexão: clique no post-it de DESTINO (Esc cancela)");
      renderAll();
    });

    els.ctxEditDetails.addEventListener("click", (e) => {
      e.stopPropagation();
      if (ui.selectedNoteId) openNoteModal(ui.selectedNoteId);
    });

    els.ctxDuplicate.addEventListener("click", (e) => {
      e.stopPropagation();
      duplicateSelectedNote();
    });

    els.ctxDelete.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteSelectedNote();
    });

    // Drawer Milestone Inputs
    els.milestoneTitleInput.addEventListener("change", () => {
      commitState((s) => { s.milestone.title = els.milestoneTitleInput.value; }, true);
    });
    els.milestoneDateInput.addEventListener("change", () => {
      commitState((s) => { s.milestone.date = els.milestoneDateInput.value; }, true);
    });
    els.milestoneBufferInput.addEventListener("change", () => {
      commitState((s) => { s.milestone.bufferDays = parseInt(els.milestoneBufferInput.value, 10) || 0; }, true);
    });
    els.milestoneConditionsInput.addEventListener("change", () => {
      commitState((s) => { s.milestone.conditions = els.milestoneConditionsInput.value; }, true);
    });

    // Note Modal Constraint Handlers
    $("modalNoteIsConstraint").addEventListener("change", syncModalConstraintVisibility);
    $("modalConstraintResolved").addEventListener("change", () => {
      if ($("modalConstraintResolved").checked) {
        if (!$("modalConstraintResolvedDate").value) {
          $("modalConstraintResolvedDate").value = todayIso();
        }
        $("modalNoteStatus").value = "done";
      } else if ($("modalNoteStatus").value === "done") {
        $("modalNoteStatus").value = "constraint";
      }
      syncModalConstraintVisibility();
    });
    $("modalNoteStatus").addEventListener("change", () => {
      if ($("modalNoteStatus").value === "constraint") {
        $("modalNoteIsConstraint").checked = true;
        $("modalConstraintResolved").checked = false;
        syncModalConstraintVisibility();
      } else if ($("modalNoteStatus").value === "done" && $("modalNoteIsConstraint").checked) {
        $("modalConstraintResolved").checked = true;
        if (!$("modalConstraintResolvedDate").value) {
          $("modalConstraintResolvedDate").value = todayIso();
        }
        syncModalConstraintVisibility();
      }
    });
    $("modalNoteDisc").addEventListener("change", () => {
      if ($("modalNoteDisc").value === "__constraints__") {
        $("modalNoteIsConstraint").checked = true;
        syncModalConstraintVisibility();
      }
    });
    $("modalNoteCategory").addEventListener("change", () => {
      if ($("modalNoteCategory").value === "leg_constraint") {
        $("modalNoteIsConstraint").checked = true;
        syncModalConstraintVisibility();
      }
    });

    $("btnAddReschedule").addEventListener("click", () => {
      const newDate = $("modalRescheduleNewDate").value;
      const reason = $("modalRescheduleReason").value.trim();
      const currentDue = $("modalConstraintDueDate").value;
      if (!newDate) {
        alert("Informe a Nova Data Prevista para registrar a reprogramação.");
        return;
      }
      if (!editingOriginalDueDate) {
        editingOriginalDueDate = currentDue || newDate;
      }
      editingConstraintHistory.push({
        id: uid("rh"),
        changedAt: nowBrStamp(),
        changedBy: getActorLabel(),
        fromDate: currentDue || "",
        toDate: newDate,
        reason: reason || "Reprogramação de conclusão"
      });
      $("modalConstraintDueDate").value = newDate;
      $("modalRescheduleNewDate").value = "";
      $("modalRescheduleReason").value = "";
      $("modalConstraintResolved").checked = false;
      $("modalNoteStatus").value = "constraint";
      renderModalConstraintHistory();
      syncModalConstraintVisibility();
    });

    // Note Modal Save & Delete
    $("modalNoteSave").addEventListener("click", () => {
      if (!editingModalNoteId) return;
      commitState((s) => {
        const n = editingModalIsArchived
          ? (s.archivedConstraints || []).find((x) => x.id === editingModalNoteId)
          : s.notes.find((x) => x.id === editingModalNoteId);
        if (!n) return;
        const prevPos = `${n.weekId}|${n.col}|${n.discId}`;
        n.text = $("modalNoteText").value.trim() || "SEM TÍTULO";
        n.legendId = $("modalNoteCategory").value;
        n.owner = $("modalNoteOwner").value.trim();
        n.status = $("modalNoteStatus").value;
        n.flag = $("modalNoteFlag").value;
        if (!editingModalIsArchived) {
          n.weekId = $("modalNoteWeek").value;
          n.col = $("modalNoteCol").value;
          n.discId = $("modalNoteDisc").value;
        }
        n.obs = $("modalNoteObs").value.trim();
        if (n.col === "done") n.status = "done";

        const isConst = $("modalNoteIsConstraint").checked;
        n.isConstraint = isConst;
        let reprogAdded = false;
        if (isConst) {
          let dueVal = $("modalConstraintDueDate").value;
          const pendingNewDate = $("modalRescheduleNewDate").value;
          const pendingReason = $("modalRescheduleReason").value.trim();

          // Se preencheu Nova Data Prevista de reprogramação e clicou direto em Salvar
          if (pendingNewDate) {
            if (!editingOriginalDueDate) editingOriginalDueDate = dueVal || pendingNewDate;
            editingConstraintHistory.push({
              id: uid("rh"),
              changedAt: nowBrStamp(),
              changedBy: getActorLabel(),
              fromDate: dueVal || "",
              toDate: pendingNewDate,
              reason: pendingReason || "Reprogramação de conclusão"
            });
            dueVal = pendingNewDate;
            reprogAdded = true;
          } else if (
            editingInitialDueDate &&
            dueVal &&
            dueVal !== editingInitialDueDate &&
            !editingConstraintHistory.some((h) => h.toDate === dueVal)
          ) {
            // Se alterou diretamente a Data Prev. Conclusão já existente
            if (!editingOriginalDueDate) editingOriginalDueDate = editingInitialDueDate;
            editingConstraintHistory.push({
              id: uid("rh"),
              changedAt: nowBrStamp(),
              changedBy: getActorLabel(),
              fromDate: editingInitialDueDate,
              toDate: dueVal,
              reason: "Alteração da previsão de conclusão"
            });
            reprogAdded = true;
          }

          const resolvedChecked = $("modalConstraintResolved").checked || n.status === "done";
          const prevResolved = !!(n.constraintData && n.constraintData.resolvedDate);
          if (resolvedChecked) n.status = "done";
          n.constraintData = {
            mappedDate: $("modalConstraintMappedDate").value || todayIso(),
            action: $("modalConstraintAction").value.trim(),
            dueDate: dueVal,
            originalDueDate: editingOriginalDueDate || dueVal,
            resolvedDate: resolvedChecked ? ($("modalConstraintResolvedDate").value || todayIso()) : "",
            resolvedBy: resolvedChecked ? ((n.constraintData && n.constraintData.resolvedBy) || getActorLabel()) : "",
            resolutionObs: resolvedChecked ? $("modalConstraintResolutionObs").value.trim() : "",
            history: deepClone(editingConstraintHistory)
          };
          if (reprogAdded) {
            recordActivity(s, "constraint", "Reprogramou restrição", `"${n.text}" → ${formatDateBr(dueVal)}`);
          } else if (resolvedChecked && !prevResolved) {
            recordActivity(s, "constraint", "Eliminou restrição", `"${n.text}"`);
          } else {
            recordActivity(s, "constraint", "Editou restrição", `"${n.text}"`);
          }
        } else {
          delete n.constraintData;
          const nextPos = `${n.weekId}|${n.col}|${n.discId}`;
          if (!editingModalIsArchived && prevPos !== nextPos) {
            const wk = s.weeks.find((w) => w.id === n.weekId);
            recordActivity(s, "move", "Moveu post-it", `"${n.text}" → Sem ${wk?.weekNumber || "?"} (${getColLabel(n.col)})`);
          } else {
            recordActivity(s, "note", "Editou post-it", `"${n.text}"`);
          }
        }
      });
      els.noteModal.classList.add("hidden");
      if (!els.constraintsReportModal.classList.contains("hidden")) {
        renderConstraintsReport();
      }
      setTimeout(applyPendingRemoteIfAny, 50);
    });

    $("modalNoteDelete").addEventListener("click", () => {
      if (!editingModalNoteId) return;
      commitState((s) => {
        if (editingModalIsArchived) {
          const rm = (s.archivedConstraints || []).find((n) => n.id === editingModalNoteId);
          if (rm) recordActivity(s, "constraint", "Excluiu restrição", `"${rm.text}"`);
          s.archivedConstraints = (s.archivedConstraints || []).filter((n) => n.id !== editingModalNoteId);
        } else {
          const rm = s.notes.find((n) => n.id === editingModalNoteId);
          if (rm) recordActivity(s, isConstraintNote(rm) ? "constraint" : "note", "Excluiu post-it", `"${rm.text}"`);
          s.notes = s.notes.filter((n) => n.id !== editingModalNoteId);
          s.connections = s.connections.filter((c) => c.fromId !== editingModalNoteId && c.toId !== editingModalNoteId);
        }
      });
      ui.selectedNoteId = null;
      els.noteModal.classList.add("hidden");
      if (!els.constraintsReportModal.classList.contains("hidden")) {
        renderConstraintsReport();
      }
      setTimeout(applyPendingRemoteIfAny, 50);
    });

    // Constraints Report Modal Events
    $("reportFilterTabs").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("reportFilterTabs").querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        reportFilterKey = btn.dataset.rfilter;
        renderConstraintsReport();
      });
    });

    $("reportSearchInput").addEventListener("input", (e) => {
      reportSearchQuery = e.target.value;
      renderConstraintsReport();
    });

    $("btnExportConstraintsCsv").addEventListener("click", exportConstraintsCsv);
    $("btnExportConstraintsPdf").addEventListener("click", () => {
      const entries = getAllConstraintEntries();
      if (window.LookaheadPdf && typeof window.LookaheadPdf.downloadConstraintsReportPdf === "function") {
        window.LookaheadPdf.downloadConstraintsReportPdf(state, entries);
      }
    });

    $("btnConfirmQuickReschedule").addEventListener("click", () => {
      if (!quickRescheduleTargetId) return;
      const newDate = $("quickRescheduleNewDate").value;
      const reason = $("quickRescheduleReason").value.trim();
      if (!newDate) {
        alert("Selecione a Nova Data Prevista.");
        return;
      }
      commitState((s) => {
        const target = quickRescheduleIsArchived
          ? (s.archivedConstraints || []).find((n) => n.id === quickRescheduleTargetId)
          : s.notes.find((n) => n.id === quickRescheduleTargetId);
        if (!target) return;
        target.isConstraint = true;
        target.status = "constraint";
        const cd = ensureConstraintData(target);
        if (!cd.originalDueDate) cd.originalDueDate = cd.dueDate || newDate;
        cd.history.push({
          id: uid("rh"),
          changedAt: nowBrStamp(),
          changedBy: getActorLabel(),
          fromDate: cd.dueDate || "",
          toDate: newDate,
          reason: reason || "Reprogramação de conclusão"
        });
        cd.dueDate = newDate;
        cd.resolvedDate = "";
        cd.resolvedBy = "";
        target.constraintData = cd;
        recordActivity(s, "constraint", "Reprogramou restrição", `"${target.text}": ${formatDateBr(cd.history[cd.history.length - 1].fromDate)} → ${formatDateBr(newDate)} (${reason || "Sem motivo"})`);
      });
      els.rescheduleModal.classList.add("hidden");
      renderConstraintsReport();
    });

    // Activity Log Modal Events
    $("logFilterTabs").querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("logFilterTabs").querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        logFilterCat = btn.dataset.lfilter;
        renderActivityLog();
      });
    });

    $("logSearchInput").addEventListener("input", (e) => {
      logSearchQuery = e.target.value;
      renderActivityLog();
    });

    $("btnExportActivityCsv").addEventListener("click", exportActivityCsv);

    $("btnSaveLogActor").addEventListener("click", () => {
      if (window.LookaheadCloud) {
        window.LookaheadCloud.setUserProfile({
          name: $("logActorName").value,
          company: $("logActorCompany").value,
          color: getActorProfile().color
        });
      }
      $("btnSaveLogActor").textContent = "Atualizado ✓";
      setTimeout(() => { $("btnSaveLogActor").textContent = "Atualizar Nome"; }, 1600);
    });

    // Settings Modal
    $("setLogoUpload").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { tempLogoUrl = reader.result; };
      reader.readAsDataURL(file);
    });

    $("btnClearLogo").addEventListener("click", () => {
      tempLogoUrl = "";
      $("setLogoUpload").value = "";
    });

    $("btnAddCompanyRow").addEventListener("click", () => {
      tempCompanies.push({ id: uid("comp"), name: "Nova Empresa", short: "EMP", color: "#e2e8f0", textColor: "#0f172a" });
      renderSettingsLists();
    });

    $("btnAddLegendRow").addEventListener("click", () => {
      tempLegends.push({ id: uid("leg"), label: "NOVA CATEGORIA", color: "#e9d5ff", ownerDefault: "" });
      renderSettingsLists();
    });

    $("btnSaveSettings").addEventListener("click", () => {
      commitState((s) => {
        s.companyMain = $("setCompanyMain").value.trim() || "EMPRESA";
        s.panelTitle = $("setPanelTitle").value.trim() || "PLANEJAMENTO PUXADO";
        s.customLogoDataUrl = tempLogoUrl;
        s.options.includeWeekends = $("setIncludeWeekends").checked;
        s.options.showDiscAllWeeks = $("setShowDiscAllWeeks").checked;
        s.companies = tempCompanies.filter((c) => c.name.trim() || c.short.trim());
        s.legends = tempLegends.filter((l) => l.label.trim());
        recordActivity(s, "board", "Alterou configurações", `Empresa: ${s.companyMain} • Painel: ${s.panelTitle}`);
      });
      els.settingsModal.classList.add("hidden");
      setTimeout(applyPendingRemoteIfAny, 50);
    });

    // Close Modal buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $(btn.dataset.closeModal).classList.add("hidden");
        setTimeout(applyPendingRemoteIfAny, 50);
      });
    });

    // Cloud Real-Time Share Modal
    els.btnCloudShare.addEventListener("click", openCloudShareModal);

    $("cloudUserName").addEventListener("change", saveCloudProfileInputs);
    $("cloudUserCompany").addEventListener("change", saveCloudProfileInputs);
    $("cloudUserColor").addEventListener("change", saveCloudProfileInputs);
    $("cloudBoardIdInput").addEventListener("input", () => {
      if (!window.LookaheadCloud) return;
      $("cloudShareUrlInput").value = window.LookaheadCloud.buildShareLink($("cloudBoardIdInput").value);
    });

    $("btnCopyShareLink").addEventListener("click", async () => {
      const url = $("cloudShareUrlInput").value;
      if (!url) return;
      try {
        await navigator.clipboard.writeText(url);
        $("btnCopyShareLink").textContent = "Copiado ✓";
        setTimeout(() => { $("btnCopyShareLink").textContent = "Copiar"; }, 1800);
      } catch (err) {
        $("cloudShareUrlInput").select();
        document.execCommand("copy");
      }
    });

    $("btnCloudConnect").addEventListener("click", () => {
      if (!window.LookaheadCloud) return;
      saveCloudProfileInputs();
      const rawCfg = $("cloudConfigTextarea").value.trim();
      const setup = window.LookaheadCloud.getActiveSetup();
      const parsedCfg = rawCfg ? window.LookaheadCloud.parseFirebaseInput(rawCfg) : setup.config;
      if (!parsedCfg || !parsedCfg.databaseURL) {
        alert("Cole um firebaseConfig válido (com databaseURL) ou apenas a URL https://...-rtdb.firebaseio.com do seu Firebase Realtime Database.");
        return;
      }
      const boardId = $("cloudBoardIdInput").value.trim() || setup.boardId;
      window.LookaheadCloud.connect(parsedCfg, boardId, () => state);
      $("cloudShareUrlInput").value = window.LookaheadCloud.buildShareLink(boardId);
    });

    $("btnCloudPushCurrent").addEventListener("click", () => {
      if (!window.LookaheadCloud) return;
      const st = window.LookaheadCloud.getStatus();
      if (st.status !== "online") {
        alert("Conecte primeiro na nuvem para enviar o quadro atual.");
        return;
      }
      if (confirm("Substituir o quadro salvo na nuvem pelo quadro que está na sua tela agora?")) {
        window.LookaheadCloud.pushState(state, true);
        showModeBanner("⬆️ Quadro local enviado para a nuvem!");
        setTimeout(() => { if (ui.tool === "select") hideModeBanner(); }, 2600);
      }
    });

    $("btnCloudDisconnect").addEventListener("click", () => {
      if (!window.LookaheadCloud) return;
      window.LookaheadCloud.disconnect();
    });

    // Zoom Controls
    els.btnFitBoard.addEventListener("click", fitBoard);
    els.btnZoomIn.addEventListener("click", () => zoomAt(1.18));
    els.btnZoomOut.addEventListener("click", () => zoomAt(1 / 1.18));

    // Canvas Pan & Zoom interactions
    els.canvasViewport.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (e.shiftKey) {
        viewport.x -= e.deltaY * 0.8;
        applyTransform();
      } else {
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        zoomAt(factor, e.clientX, e.clientY);
      }
    }, { passive: false });

    els.canvasViewport.addEventListener("mousedown", (e) => {
      if (e.target.closest("button, input, textarea, select, [contenteditable='true']")) {
        return;
      }
      const shouldPan =
        (ui.tool === "pan" && !e.target.closest(".sticky-note, .disc-card")) ||
        viewport.spacePressed ||
        e.button === 1 ||
        e.button === 2 ||
        (e.button === 0 && (e.target === els.canvasViewport || e.target === els.canvasStage));

      if (shouldPan) {
        viewport.isPanning = true;
        viewport.panStartX = e.clientX;
        viewport.panStartY = e.clientY;
        viewport.panOriginX = viewport.x;
        viewport.panOriginY = viewport.y;
        els.canvasViewport.classList.add("panning");
      } else if (e.target === els.canvasViewport || e.target === els.canvasStage) {
        selectNoteInDom(null);
      }
    });

    els.canvasViewport.addEventListener("contextmenu", (e) => {
      if (e.target === els.canvasViewport || e.target === els.canvasStage) {
        e.preventDefault();
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (ui.presenting && ui.laserOn) {
        els.laserDot.classList.remove("hidden");
        els.laserDot.style.left = `${e.clientX}px`;
        els.laserDot.style.top = `${e.clientY}px`;
      }
      if (!viewport.isPanning) return;
      viewport.x = viewport.panOriginX + (e.clientX - viewport.panStartX);
      viewport.y = viewport.panOriginY + (e.clientY - viewport.panStartY);
      applyTransform();
    });

    window.addEventListener("mouseup", () => {
      if (viewport.isPanning) {
        viewport.isPanning = false;
        els.canvasViewport.classList.remove("panning");
      }
    });

    // Global clicks to dismiss popovers
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".menu-dropdown-wrap")) {
        els.boardMenuDropdown.classList.add("hidden");
      }
      if (!e.target.closest(".sticky-palette-wrap")) {
        els.stickyFlyout.classList.add("hidden");
      }
      if (!e.target.closest(".sticky-note") && !e.target.closest(".sticky-context-bar") && !e.target.closest(".modal-card")) {
        if (ui.selectedNoteId) {
          ui.selectedNoteId = null;
          positionStickyContextBar();
          document.querySelectorAll(".sticky-note.selected").forEach((n) => n.classList.remove("selected"));
        }
      }
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      const isTyping =
        document.activeElement &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) ||
          document.activeElement.isContentEditable);

      if (e.code === "Space" && !isTyping) {
        e.preventDefault();
        viewport.spacePressed = true;
        els.canvasViewport.classList.add("panning");
      }

      if (e.key === "Escape") {
        if (ui.presenting) {
          exitPresentationMode();
          return;
        }
        setTool("select");
        els.stickyFlyout.classList.add("hidden");
        els.boardMenuDropdown.classList.add("hidden");
        document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
        ui.selectedNoteId = null;
        renderAll();
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveBoardNow();
        return;
      }

      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelectedNote();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (ui.selectedNoteId) {
          e.preventDefault();
          deleteSelectedNote();
        }
      } else if (e.key.toLowerCase() === "v") {
        setTool("select");
      } else if (e.key.toLowerCase() === "h") {
        setTool("pan");
      } else if (e.key.toLowerCase() === "n") {
        setTool("stamp");
        els.stickyFlyout.classList.remove("hidden");
      } else if (e.key.toLowerCase() === "c") {
        setTool("connect");
      } else if (e.key === "=" || e.key === "+") {
        zoomAt(1.15);
      } else if (e.key === "-") {
        zoomAt(1 / 1.15);
      } else if (e.shiftKey && e.key === "!") {
        fitBoard();
      }
    });

    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") {
        viewport.spacePressed = false;
        els.canvasViewport.classList.remove("panning");
      }
    });

    window.addEventListener("beforeprint", () => {
      document.querySelectorAll("[data-row-key]").forEach((el) => {
        el.style.minHeight = "";
      });
    });

    window.addEventListener("afterprint", () => {
      syncRowHeights();
      renderConnections();
    });

    window.addEventListener("resize", () => {
      syncRowHeights();
      renderConnections();
      positionStickyContextBar();
    });
  }

  function exitPresentationMode() {
    ui.presenting = false;
    ui.laserOn = false;
    els.laserDot.classList.add("hidden");
    els.btnLaserToggle.textContent = "🔦 Laser: OFF";
    els.btnLaserToggle.classList.remove("active");
    document.body.classList.remove("presenting");
    els.presentBar.classList.add("hidden");
    renderAll();
    fitBoard();
  }

  function duplicateSelectedNote() {
    if (!ui.selectedNoteId) return;
    const orig = state.notes.find((n) => n.id === ui.selectedNoteId);
    if (!orig) return;
    const copyId = uid("n");
    commitState((s) => {
      const copy = { ...deepClone(orig), id: copyId, text: orig.text + " (Cópia)" };
      s.notes.push(copy);
      recordActivity(s, "note", "Duplicou post-it", `"${orig.text}"`);
    });
    ui.selectedNoteId = copyId;
    renderAll();
  }

  function deleteSelectedNote() {
    if (!ui.selectedNoteId) return;
    const targetId = ui.selectedNoteId;
    commitState((s) => {
      const rm = s.notes.find((n) => n.id === targetId);
      if (rm) recordActivity(s, isConstraintNote(rm) ? "constraint" : "note", "Excluiu post-it", `"${rm.text}"`);
      s.notes = s.notes.filter((n) => n.id !== targetId);
      s.connections = s.connections.filter((c) => c.fromId !== targetId && c.toId !== targetId);
    });
    ui.selectedNoteId = null;
  }

  function selectAllText(el) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== CLOUD REAL-TIME SYNC UI ====================
  function saveCloudProfileInputs() {
    if (!window.LookaheadCloud) return;
    window.LookaheadCloud.setUserProfile({
      name: $("cloudUserName").value,
      company: $("cloudUserCompany").value,
      color: $("cloudUserColor").value
    });
  }

  function updateCloudUiState(info) {
    if (!els.btnCloudShare || !els.cloudBtnLabel) return;
    const st = info.status || "offline";
    const users = info.onlineUsers || [];

    els.btnCloudShare.classList.remove("online", "connecting", "error");
    if (st === "online") {
      els.btnCloudShare.classList.add("online");
      els.cloudBtnLabel.textContent = `Ao Vivo (${users.length || 1})`;
    } else if (st === "connecting") {
      els.btnCloudShare.classList.add("connecting");
      els.cloudBtnLabel.textContent = "Conectando...";
    } else if (st === "error") {
      els.btnCloudShare.classList.add("error");
      els.cloudBtnLabel.textContent = "Erro Nuvem";
    } else {
      els.cloudBtnLabel.textContent = "Compartilhar Link";
    }

    const banner = $("cloudStatusBanner");
    const msgEl = $("cloudBannerMsg");
    const statusText = $("cloudModalStatusText");
    const usersListEl = $("cloudOnlineUsersList");
    if (banner && msgEl) {
      banner.classList.remove("offline", "online", "connecting", "error");
      banner.classList.add(st);
      msgEl.textContent = info.message || "Modo Local";
    }
    if (statusText) {
      statusText.textContent = st === "online"
        ? "Conectado ao vivo! Todas as edições sincronizam automaticamente entre participantes."
        : "Modo Local — conecte um banco Firebase gratuito para editar por link ao vivo.";
    }
    if (usersListEl) {
      usersListEl.innerHTML = "";
      users.forEach((u) => {
        const chip = document.createElement("span");
        chip.className = "online-user-chip";
        chip.innerHTML = `<span class="online-user-dot" style="background:${escapeHtml(u.color || "#10b981")}"></span><span>${escapeHtml(u.name)} (${escapeHtml(u.company || "Equipe")})</span>`;
        usersListEl.appendChild(chip);
      });
    }
  }

  function openCloudShareModal() {
    if (!window.LookaheadCloud) return;
    const prof = window.LookaheadCloud.getUserProfile();
    const setup = window.LookaheadCloud.getActiveSetup();
    const st = window.LookaheadCloud.getStatus();

    $("cloudUserName").value = prof.name;
    $("cloudUserCompany").value = prof.company;
    $("cloudUserColor").value = prof.color;
    $("cloudBoardIdInput").value = setup.boardId;
    $("cloudShareUrlInput").value = window.LookaheadCloud.buildShareLink(setup.boardId);
    $("cloudConfigTextarea").value = setup.config ? JSON.stringify(setup.config, null, 2) : "";
    $("cloudFileProtocolWarn").classList.toggle("hidden", window.location.protocol !== "file:");

    updateCloudUiState(st);
    els.cloudShareModal.classList.remove("hidden");
  }

  // ==================== INIT ====================
  bindEvents();
  renderAll();

  if (window.LookaheadCloud) {
    window.LookaheadCloud.init(
      {
        onStatusChange: (info) => updateCloudUiState(info),
        onPresenceChange: () => updateCloudUiState(window.LookaheadCloud.getStatus()),
        onRemoteState: (remoteState, meta) => {
          if (isUserActivelyEditing()) {
            pendingRemotePayload = { remoteState, meta };
            showModeBanner("📥 Atualização recebida da equipe (será aplicada ao concluir edição)");
            return;
          }
          state = remoteState;
          if (!state.weeks.some((w) => w.id === ui.focusedWeekId)) {
            ui.focusedWeekId = state.weeks[0]?.id || "w1";
          }
          saveToStorage();
          renderAll();
          if (meta && meta.updatedBy) {
            showModeBanner(`🔄 Atualizado ao vivo por ${meta.updatedBy}`);
            setTimeout(() => {
              if (ui.tool === "select") hideModeBanner();
            }, 2500);
          }
        }
      },
      () => state
    );
  }

  requestAnimationFrame(() => {
    const vpRect = els.canvasViewport.getBoundingClientRect();
    if (vpRect.width > 900) {
      viewport.scale = 0.68;
      viewport.x = 18;
      viewport.y = 14;
      applyTransform();
    } else {
      fitBoard();
    }
  });
})();

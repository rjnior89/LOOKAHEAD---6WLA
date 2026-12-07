// Motor de Sincronização em Tempo Real (Firebase Realtime Database) + Presença Online
// Funciona com fallback 100% offline/local quando não conectado.

(function (global) {
  "use strict";

  const CLOUD_PREFS_KEY = "lookahead_6wla_cloud_prefs_v1";

  let fbApp = null;
  let fbDb = null;
  let stateRef = null;
  let presenceRef = null;
  let presenceListRef = null;
  let connectedRef = null;

  let clientId = "cli_" + Math.random().toString(36).slice(2, 10);
  let status = "offline"; // "offline" | "connecting" | "online" | "error"
  let statusMessage = "Modo Local (sem nuvem)";
  let onlineUsers = [];
  let lastPushedRev = 0;

  let callbacks = {
    onStatusChange: () => {},
    onPresenceChange: () => {},
    onRemoteState: () => {}
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(CLOUD_PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(CLOUD_PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }

  function getUserProfile() {
    const prefs = loadPrefs();
    return {
      name: prefs.userName || "Participante",
      company: prefs.userCompany || "Equipe",
      color: prefs.userColor || "#4262ff"
    };
  }

  function setUserProfile(profile) {
    const prefs = loadPrefs();
    prefs.userName = (profile.name || "").trim() || "Participante";
    prefs.userCompany = (profile.company || "").trim() || "Equipe";
    prefs.userColor = profile.color || "#4262ff";
    savePrefs(prefs);
    updatePresenceRecord();
  }

  // Lê configuração colada como JSON, trecho JS do Firebase Console ou apenas databaseURL
  function parseFirebaseInput(raw) {
    const text = String(raw || "").trim();
    if (!text) return null;

    // Caso 1: apenas URL do Realtime Database
    if (/^https:\/\/[a-z0-9-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(text)) {
      return { databaseURL: text.replace(/\/$/, "") };
    }

    // Caso 2: JSON válido direto
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.databaseURL) return parsed;
    } catch (e) {}

    // Caso 3: Snippet JS do Firebase Console (const firebaseConfig = { apiKey: "...", ... };)
    const keys = ["apiKey", "authDomain", "databaseURL", "projectId", "storageBucket", "messagingSenderId", "appId"];
    const extracted = {};
    keys.forEach((k) => {
      const re = new RegExp(`${k}\\s*:\\s*["']([^"']+)["']`);
      const m = re.exec(text);
      if (m) extracted[k] = m[1].trim();
    });

    if (extracted.databaseURL) return extracted;
    // Se tiver projectId sem databaseURL, tenta inferir URL padrão antiga
    if (extracted.projectId && !extracted.databaseURL) {
      extracted.databaseURL = `https://${extracted.projectId}-default-rtdb.firebaseio.com`;
      return extracted;
    }
    return null;
  }

  function encodeConfigBase64(cfg) {
    const json = JSON.stringify(cfg);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeConfigBase64(b64) {
    try {
      const norm = b64.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(norm);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const json = new TextDecoder().decode(bytes);
      return JSON.parse(json);
    } catch (e) {
      return null;
    }
  }

  // Firebase RTDB remove arrays vazios; normaliza o estado para evitar undefined
  function normalizeBoardState(raw) {
    if (!raw || typeof raw !== "object") return raw;
    const s = JSON.parse(JSON.stringify(raw));
    if (!Array.isArray(s.weeks)) s.weeks = [];
    if (!Array.isArray(s.disciplines)) s.disciplines = [];
    if (!Array.isArray(s.companies)) s.companies = [];
    if (!Array.isArray(s.legends)) s.legends = [];
    if (!Array.isArray(s.connections)) s.connections = [];
    if (!Array.isArray(s.archivedConstraints)) s.archivedConstraints = [];
    if (!Array.isArray(s.activityLog)) s.activityLog = [];
    if (!Array.isArray(s.notes)) s.notes = [];

    s.notes = s.notes.map((n) => {
      if (n && n.constraintData && !Array.isArray(n.constraintData.history)) {
        n.constraintData.history = [];
      }
      return n;
    });
    s.archivedConstraints = s.archivedConstraints.map((n) => {
      if (n && n.constraintData && !Array.isArray(n.constraintData.history)) {
        n.constraintData.history = [];
      }
      return n;
    });
    if (!s.options || typeof s.options !== "object") s.options = {};
    if (!s.milestone || typeof s.milestone !== "object") {
      s.milestone = { title: "", date: "", bufferDays: 0, conditions: "" };
    }
    return s;
  }

  function sanitizeBoardId(id) {
    return String(id || "lookahead-6wla-principal")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "lookahead-6wla-principal";
  }

  function getActiveSetup() {
    const prefs = loadPrefs();
    const urlParams = new URLSearchParams(window.location.search);
    const urlBoard = urlParams.get("quadro");
    const hash = window.location.hash || "";
    const cfgMatch = /cfg=([A-Za-z0-9_-]+)/.exec(hash);
    const urlCfg = cfgMatch ? decodeConfigBase64(cfgMatch[1]) : null;

    if (urlCfg && urlCfg.databaseURL) {
      prefs.firebaseConfig = urlCfg;
      if (urlBoard) prefs.boardId = sanitizeBoardId(urlBoard);
      prefs.enabled = true;
      savePrefs(prefs);
    } else if (urlBoard) {
      prefs.boardId = sanitizeBoardId(urlBoard);
      savePrefs(prefs);
    }

    const defaultCfg = global.LOOKAHEAD_CLOUD_DEFAULT || {};
    const config = prefs.firebaseConfig || defaultCfg.firebaseConfig || null;
    const boardId = sanitizeBoardId(urlBoard || prefs.boardId || defaultCfg.boardId || "lookahead-6wla-principal");
    const enabled = prefs.enabled !== false && !!(config && config.databaseURL);

    return { config, boardId, enabled, hasDefaultFileConfig: !!(defaultCfg.firebaseConfig && defaultCfg.firebaseConfig.databaseURL) };
  }

  function setStatus(nextStatus, msg) {
    status = nextStatus;
    statusMessage = msg || "";
    callbacks.onStatusChange({ status, message: statusMessage, onlineUsers });
  }

  function disconnect() {
    try {
      if (stateRef) stateRef.off();
      if (presenceListRef) presenceListRef.off();
      if (connectedRef) connectedRef.off();
      if (presenceRef) presenceRef.remove().catch(() => {});
    } catch (e) {}
    stateRef = null;
    presenceRef = null;
    presenceListRef = null;
    connectedRef = null;
    onlineUsers = [];

    const prefs = loadPrefs();
    prefs.enabled = false;
    savePrefs(prefs);
    setStatus("offline", "Desconectado (Modo Local)");
  }

  function updatePresenceRecord() {
    if (!presenceRef || status !== "online") return;
    const prof = getUserProfile();
    presenceRef.set({
      clientId,
      name: prof.name,
      company: prof.company,
      color: prof.color,
      lastSeen: Date.now()
    }).catch(() => {});
  }

  function connect(customConfig, customBoardId, getCurrentLocalState) {
    if (typeof global.firebase === "undefined" || !global.firebase.database) {
      setStatus("error", "SDK do Firebase não carregou (verifique internet).");
      return false;
    }

    const setup = getActiveSetup();
    const cfg = customConfig || setup.config;
    const boardId = sanitizeBoardId(customBoardId || setup.boardId);

    if (!cfg || !cfg.databaseURL) {
      setStatus("offline", "Configure o Firebase para ativar colaboração ao vivo.");
      return false;
    }

    // Limpa listeners antigos sem desabilitar prefs
    try {
      if (stateRef) stateRef.off();
      if (presenceListRef) presenceListRef.off();
      if (connectedRef) connectedRef.off();
      if (presenceRef) presenceRef.remove().catch(() => {});
    } catch (e) {}

    const prefs = loadPrefs();
    prefs.firebaseConfig = cfg;
    prefs.boardId = boardId;
    prefs.enabled = true;
    savePrefs(prefs);

    setStatus("connecting", `Conectando à sala "${boardId}"...`);

    try {
      const appName = "lookahead_" + btoa(cfg.databaseURL).replace(/[^a-zA-Z0-9]/g, "").slice(0, 14);
      const existing = global.firebase.apps.find((a) => a.name === appName);
      fbApp = existing || global.firebase.initializeApp(cfg, appName);
      fbDb = fbApp.database();
    } catch (err) {
      setStatus("error", "Erro ao iniciar Firebase: " + err.message);
      return false;
    }

    const basePath = `boards/${boardId}`;
    stateRef = fbDb.ref(`${basePath}/payload`);
    presenceListRef = fbDb.ref(`${basePath}/presence`);
    presenceRef = fbDb.ref(`${basePath}/presence/${clientId}`);
    connectedRef = fbDb.ref(".info/connected");

    connectedRef.on("value", (snap) => {
      if (snap.val() === true) {
        presenceRef.onDisconnect().remove();
        setStatus("online", `Conectado • Sala: ${boardId}`);
        updatePresenceRecord();
      } else if (status === "online") {
        setStatus("connecting", "Reconectando...");
      }
    });

    presenceListRef.on("value", (snap) => {
      const val = snap.val() || {};
      onlineUsers = Object.values(val).filter((u) => u && u.name);
      callbacks.onPresenceChange(onlineUsers);
      callbacks.onStatusChange({ status, message: statusMessage, onlineUsers });
    });

    let firstSnapshot = true;
    stateRef.on("value", (snap) => {
      const payload = snap.val();
      if (!payload || !payload.state) {
        if (firstSnapshot && typeof getCurrentLocalState === "function") {
          // Sala vazia na nuvem -> publica estado local inicial
          pushState(getCurrentLocalState(), true);
        }
        firstSnapshot = false;
        return;
      }
      firstSnapshot = false;

      if (payload.clientId === clientId && payload.rev === lastPushedRev) {
        return;
      }
      const normalized = normalizeBoardState(payload.state);
      callbacks.onRemoteState(normalized, {
        updatedBy: payload.updatedBy || "Outro participante",
        updatedAt: payload.updatedAt || Date.now(),
        isInitial: false
      });
    }, (err) => {
      setStatus("error", "Sem permissão ou erro no banco: " + err.message);
    });

    return true;
  }

  function pushState(boardState, force = false) {
    if (!stateRef) return;
    if (status !== "online" && !force) return;
    const prof = getUserProfile();
    lastPushedRev += 1;
    const rev = lastPushedRev;
    stateRef.set({
      clientId,
      rev,
      updatedBy: `${prof.name} (${prof.company})`,
      updatedAt: Date.now(),
      state: normalizeBoardState(boardState)
    }).catch((err) => {
      console.warn("Erro ao enviar estado para nuvem:", err);
    });
  }

  function buildShareLink(boardIdOverride) {
    const setup = getActiveSetup();
    const boardId = sanitizeBoardId(boardIdOverride || setup.boardId);
    const base = window.location.origin === "null"
      ? window.location.href.split("?")[0].split("#")[0]
      : `${window.location.origin}${window.location.pathname}`;

    const url = `${base}?quadro=${encodeURIComponent(boardId)}`;
    if (setup.hasDefaultFileConfig) {
      return url;
    }
    if (setup.config && setup.config.databaseURL) {
      return `${url}#cfg=${encodeConfigBase64(setup.config)}`;
    }
    return url;
  }

  function init(cbs, getCurrentLocalState) {
    callbacks = { ...callbacks, ...cbs };
    const setup = getActiveSetup();
    if (setup.enabled && setup.config) {
      connect(setup.config, setup.boardId, getCurrentLocalState);
    } else {
      setStatus("offline", "Modo Local");
    }
  }

  global.LookaheadCloud = {
    init,
    connect,
    disconnect,
    pushState,
    parseFirebaseInput,
    buildShareLink,
    getActiveSetup,
    getUserProfile,
    setUserProfile,
    normalizeBoardState,
    getStatus: () => ({ status, message: statusMessage, onlineUsers })
  };
})(window);

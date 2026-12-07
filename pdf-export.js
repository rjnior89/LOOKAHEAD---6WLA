// Gerador de PDF Vetorial em Paisagem (A4 Landscape, PDF 1.4 sem dependências externas)
// Gera histórico automático da semana que sai ao clicar em "Avançar Semana"

(function (global) {
  "use strict";

  const PAGE_W = 841.89; // A4 Landscape (297mm)
  const PAGE_H = 595.28; // A4 Landscape (210mm)

  function hexToRgbNorm(hex) {
    const clean = String(hex || "#fef08a").replace("#", "").trim();
    const full = clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return [0.99, 0.94, 0.54];
    return [
      ((num >> 16) & 255) / 255,
      ((num >> 8) & 255) / 255,
      (num & 255) / 255
    ];
  }

  function sanitizeWinAnsi(str) {
    return String(str || "")
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2022/g, "*")
      .replace(/\u2192/g, "->")
      .replace(/\u2190/g, "<-")
      .replace(/✅/g, "[OK]")
      .replace(/🚧/g, "[RESTR]")
      .replace(/⏳/g, "[AND]")
      .replace(/🎯/g, "")
      .replace(/[\r\n]+/g, " ");
  }

  // Converte string para bytes WinAnsi (ISO-8859-1 / Windows-1252) e escapa parênteses/barras
  function encodePdfText(str) {
    const clean = sanitizeWinAnsi(str);
    const win1252Extras = {
      0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84,
      0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88,
      0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C,
      0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93,
      0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
      0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B,
      0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F
    };
    let out = "";
    for (let i = 0; i < clean.length; i++) {
      const code = clean.charCodeAt(i);
      let byte = 0x20;
      if (code <= 0xFF) {
        byte = code;
      } else if (win1252Extras[code] !== undefined) {
        byte = win1252Extras[code];
      } else {
        byte = 0x3F; // '?'
      }
      if (byte === 0x28 || byte === 0x29 || byte === 0x5C) {
        out += "\\" + String.fromCharCode(byte);
      } else {
        out += String.fromCharCode(byte);
      }
    }
    return out;
  }

  function stringToByteArray(str) {
    const arr = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
      arr[i] = str.charCodeAt(i) & 0xFF;
    }
    return arr;
  }

  function wrapText(text, maxWidthPt, fontSize) {
    const clean = sanitizeWinAnsi(text).trim();
    if (!clean) return [""];
    // Largura média aproximada para Helvetica Bold/Regular em caixa alta/mista
    const avgCharW = fontSize * 0.56;
    const maxChars = Math.max(6, Math.floor(maxWidthPt / avgCharW));
    const words = clean.split(/\s+/);
    const lines = [];
    let current = "";

    words.forEach((word) => {
      if (word.length > maxChars) {
        if (current) {
          lines.push(current);
          current = "";
        }
        for (let i = 0; i < word.length; i += maxChars) {
          lines.push(word.slice(i, i + maxChars));
        }
        return;
      }
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length <= maxChars) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    });
    if (current) lines.push(current);
    return lines.length ? lines : [""];
  }

  function estimateTextWidth(str, fontSize) {
    return sanitizeWinAnsi(str).length * fontSize * 0.54;
  }

  function buildPdfBinary(pageStreams) {
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    const pageIds = [];
    const pagesPlaceholderIdx = objects.length;
    objects.push(""); // placeholder para /Pages

    pageStreams.forEach((streamText) => {
      const contentId = addObj(`<< /Length ${streamText.length} >>\nstream\n${streamText}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesPlaceholderIdx + 1} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    });

    objects[pagesPlaceholderIdx] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderIdx + 1} 0 R >>`);

    let pdf = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets = [0];

    for (let i = 0; i < objects.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }

    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i++) {
      pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }

    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return stringToByteArray(pdf);
  }

  function createWeekPdfStream(boardState, week) {
    const ops = [];
    const f = (n) => Number(n).toFixed(2);
    const toY = (topPt) => PAGE_H - topPt;

    const setFill = (rgb) => ops.push(`${f(rgb[0])} ${f(rgb[1])} ${f(rgb[2])} rg`);
    const setStroke = (rgb, lw = 0.7) => {
      ops.push(`${f(lw)} w`);
      ops.push(`${f(rgb[0])} ${f(rgb[1])} ${f(rgb[2])} RG`);
    };
    const drawRect = (x, top, w, h, fillRgb, strokeRgb = null, lw = 0.7) => {
      const y = toY(top + h);
      if (fillRgb && strokeRgb) {
        setFill(fillRgb);
        setStroke(strokeRgb, lw);
        ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re B`);
      } else if (fillRgb) {
        setFill(fillRgb);
        ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re f`);
      } else if (strokeRgb) {
        setStroke(strokeRgb, lw);
        ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re S`);
      }
    };
    const drawLine = (x1, top1, x2, top2, strokeRgb, lw = 0.7) => {
      setStroke(strokeRgb, lw);
      ops.push(`${f(x1)} ${f(toY(top1))} m ${f(x2)} ${f(toY(top2))} l S`);
    };
    const drawText = (text, x, topBaseline, fontSize, bold = false, rgb = [0.06, 0.09, 0.16]) => {
      const encoded = encodePdfText(text);
      setFill(rgb);
      ops.push(`BT /${bold ? "F2" : "F1"} ${f(fontSize)} Tf 1 0 0 1 ${f(x)} ${f(toY(topBaseline))} Tm (${encoded}) Tj ET`);
    };
    const drawCenteredText = (text, cx, topBaseline, fontSize, bold = false, rgb = [0.06, 0.09, 0.16]) => {
      const w = estimateTextWidth(text, fontSize);
      drawText(text, cx - w / 2, topBaseline, fontSize, bold, rgb);
    };

    const marginX = 20;
    const marginTop = 18;
    const usableW = PAGE_W - marginX * 2;
    const borderRgb = [0.2, 0.25, 0.33];
    const textDark = [0.06, 0.09, 0.16];
    const textMuted = [0.39, 0.45, 0.55];

    // 1. Moldura externa e Cabeçalho da Semana
    const headerH = 42;
    drawRect(marginX, marginTop, usableW, headerH, [0.98, 0.99, 1.0], borderRgb, 1.1);

    // Logo / Empresa principal à esquerda
    drawText(boardState.companyMain || "AB&B", marginX + 12, marginTop + 19, 13, true, textDark);
    drawText(boardState.companySub || "ENGENHARIA", marginX + 12, marginTop + 31, 7.5, true, textMuted);

    // Título centralizado
    drawCenteredText(
      boardState.panelTitle || "PLANEJAMENTO PUXADO",
      marginX + usableW / 2,
      marginTop + 19,
      14,
      true,
      textDark
    );
    drawCenteredText(
      `${boardState.title || "6WLA"}  |  ${boardState.subtitle || ""}`.slice(0, 88),
      marginX + usableW / 2,
      marginTop + 32,
      7.2,
      false,
      textMuted
    );

    // Caixa SEMANA ATUAL (canto direito)
    const boxW = 104;
    const boxX = marginX + usableW - boxW - 8;
    const boxY = marginTop + 4;
    drawRect(boxX, boxY, boxW, 11, [0.95, 0.96, 0.98], borderRgb, 0.8);
    drawCenteredText("SEMANA ATUAL", boxX + boxW / 2, boxY + 8.5, 6.8, true, textDark);
    drawRect(boxX, boxY + 11, boxW, 23, [0.996, 0.941, 0.541], borderRgb, 0.8);
    drawCenteredText(`Sem ${week.weekNumber || ""}`, boxX + boxW / 2, boxY + 21, 9.5, true, textDark);
    drawCenteredText(week.refDate || "", boxX + boxW / 2, boxY + 31, 7.5, true, textDark);

    // 2. Faixa de Legenda + Marco
    const legTop = marginTop + headerH;
    const legH = 20;
    drawRect(marginX, legTop, usableW, legH, [0.97, 0.98, 0.99], borderRgb, 0.9);
    let lx = marginX + 8;
    (boardState.legends || []).forEach((leg) => {
      const chipW = Math.min(110, estimateTextWidth(leg.label, 6.2) + 12);
      if (lx + chipW < marginX + usableW - 220) {
        drawRect(lx, legTop + 4, chipW, 12, hexToRgbNorm(leg.color), [0.55, 0.6, 0.68], 0.5);
        drawCenteredText(leg.label, lx + chipW / 2, legTop + 12.2, 6.0, true, textDark);
        lx += chipW + 5;
      }
    });
    const marcoTxt = `Marco: ${boardState.milestone?.title || "-"} (${boardState.milestone?.date || "-"})`;
    drawText(marcoTxt.slice(0, 56), marginX + usableW - 215, legTop + 12.5, 6.5, true, textDark);

    // 3. Definição das colunas
    const cols = [
      { key: "__disc__", label: "DISCIPLINAS", isDisc: true },
      { key: "mon", label: "SEGUNDA", date: week.dates?.mon },
      { key: "tue", label: "TERÇA", date: week.dates?.tue },
      { key: "wed", label: "QUARTA", date: week.dates?.wed },
      { key: "thu", label: "QUINTA", date: week.dates?.thu },
      { key: "fri", label: "SEXTA", date: week.dates?.fri }
    ];
    if (boardState.options?.includeWeekends) {
      cols.push({ key: "sat", label: "SÁBADO", date: week.dates?.sat });
      cols.push({ key: "sun", label: "DOMINGO", date: week.dates?.sun });
    }
    cols.push({ key: "done", label: "CONCLUÍDO", isDone: true });

    const discColW = 116;
    const otherColW = (usableW - discColW) / (cols.length - 1);
    const getColX = (idx) => (idx === 0 ? marginX : marginX + discColW + (idx - 1) * otherColW);
    const getColW = (idx) => (idx === 0 ? discColW : otherColW);

    // Cabeçalho das colunas
    const colHdrTop = legTop + legH;
    const colHdrH = 16;
    cols.forEach((c, idx) => {
      const bg = c.isDone ? [0.86, 0.99, 0.91] : [0.96, 0.97, 0.98];
      drawRect(getColX(idx), colHdrTop, getColW(idx), colHdrH, bg, borderRgb, 0.8);
      drawCenteredText(c.label, getColX(idx) + getColW(idx) / 2, colHdrTop + 11, 7.2, true, textDark);
    });

    // Linha de datas
    const datesTop = colHdrTop + colHdrH;
    const datesH = 22;
    cols.forEach((c, idx) => {
      const bg = c.isDone ? [0.94, 0.99, 0.96] : [0.99, 0.99, 1.0];
      drawRect(getColX(idx), datesTop, getColW(idx), datesH, bg, borderRgb, 0.8);
      if (c.date) {
        const dw = Math.min(54, getColW(idx) - 12);
        const dx = getColX(idx) + (getColW(idx) - dw) / 2;
        drawRect(dx, datesTop + 3, dw, 16, [0.996, 0.941, 0.541], [0.65, 0.65, 0.65], 0.5);
        drawCenteredText(c.date, dx + dw / 2, datesTop + 13.5, 8.2, true, textDark);
      } else if (c.isDisc) {
        drawCenteredText("FRENTES", getColX(idx) + getColW(idx) / 2, datesTop + 13.5, 6.8, true, textMuted);
      }
    });

    // 4. Linhas de Disciplinas + Faixas Pull Plan
    const rows = (boardState.disciplines || []).map((d) => ({
      id: d.id,
      name: d.name,
      owner: d.owner || "",
      color: d.color || "#fde047",
      type: "disc"
    }));
    if (boardState.options?.showPullLanes) {
      rows.push({ id: "__handoffs__", name: "HAND-OFFS", owner: "Entregas", color: "#0d9488", type: "handoff" });
      rows.push({ id: "__constraints__", name: "RESTRIÇÕES", owner: "Bloqueios", color: "#dc2626", type: "constraint" });
    }

    const weekNotes = (boardState.notes || []).filter((n) => n.weekId === week.id);
    const getLegend = (id) => (boardState.legends || []).find((l) => l.id === id) || { color: "#fef08a", label: "" };

    const gridStartTop = datesTop + datesH;
    const availGridH = PAGE_H - gridStartTop - 22;

    // Medir altura necessária para tentar encaixar tudo em 1 página
    let fontSize = 6.6;
    let lineH = 7.8;

    const computeLayout = (fs, lh) => {
      return rows.map((row) => {
        const discLines = wrapText(row.name, discColW - 14, fs);
        let maxH = Math.max(30, discLines.length * lh + 16);

        const cellLayouts = cols.map((col) => {
          if (col.isDisc) return null;
          const notes = weekNotes.filter((n) => n.discId === row.id && (n.col === col.key || (col.key === "mon" && n.col === "prev")));
          if (!notes.length) return { notes: [], height: 0 };

          const perRow = notes.length >= 2 ? 2 : 1;
          const cardW = perRow === 2 ? (otherColW - 9) / 2 : (otherColW - 8);
          const cards = notes.map((n) => {
            const lines = wrapText(n.text, cardW - 6, fs);
            const cardH = Math.max(24, lines.length * lh + 12);
            return { note: n, lines, cardW, cardH };
          });

          // Agrupar em linhas de 1 ou 2 cards
          let totalCellH = 4;
          for (let i = 0; i < cards.length; i += perRow) {
            const rowCards = cards.slice(i, i + perRow);
            const rowH = Math.max(...rowCards.map((c) => c.cardH));
            totalCellH += rowH + 3;
          }
          if (totalCellH > maxH) maxH = totalCellH;
          return { cards, perRow };
        });

        return { row, discLines, cellLayouts, height: maxH };
      });
    };

    let layout = computeLayout(fontSize, lineH);
    let totalH = layout.reduce((acc, r) => acc + r.height, 0);

    if (totalH > availGridH) {
      fontSize = 5.7;
      lineH = 6.7;
      layout = computeLayout(fontSize, lineH);
      totalH = layout.reduce((acc, r) => acc + r.height, 0);
    }

    // Se sobrar espaço vertical, distribui suavemente ou mantém compacto; se exceder pouco, comprime proporcionalmente
    const scaleY = totalH > availGridH ? availGridH / totalH : 1;

    let curTop = gridStartTop;
    layout.forEach((item) => {
      const rowH = item.height * scaleY;
      const row = item.row;

      cols.forEach((col, cIdx) => {
        const cx = getColX(cIdx);
        const cw = getColW(cIdx);
        let cellBg = [1, 1, 1];
        if (col.isDisc) cellBg = [0.97, 0.98, 0.99];
        else if (col.isDone) cellBg = [0.94, 0.99, 0.96];
        else if (row.type === "handoff") cellBg = [0.93, 0.99, 0.98];
        else if (row.type === "constraint") cellBg = [1.0, 0.95, 0.95];

        drawRect(cx, curTop, cw, rowH, cellBg, borderRgb, 0.75);

        if (col.isDisc) {
          const pad = 4;
          const cardRgb = hexToRgbNorm(row.color);
          drawRect(cx + pad, curTop + pad, cw - pad * 2, rowH - pad * 2, cardRgb, [0.45, 0.48, 0.55], 0.5);
          const txtRgb = row.type === "disc" ? textDark : [1, 1, 1];
          const textBlockH = item.discLines.length * (lineH * scaleY);
          let ty = curTop + (rowH - textBlockH) / 2 + fontSize * scaleY * 0.85;
          item.discLines.forEach((ln) => {
            drawCenteredText(ln, cx + cw / 2, ty, fontSize * Math.min(1, scaleY + 0.1), true, txtRgb);
            ty += lineH * scaleY;
          });
          if (row.owner && rowH > 26) {
            drawCenteredText(row.owner.slice(0, 22), cx + cw / 2, curTop + rowH - 6.5, 5.4, false, row.type === "disc" ? textMuted : [0.95, 0.95, 0.95]);
          }
        } else {
          const cellData = item.cellLayouts[cIdx];
          if (!cellData || !cellData.cards || !cellData.cards.length) return;
          let cy = curTop + 3 * scaleY;
          for (let i = 0; i < cellData.cards.length; i += cellData.perRow) {
            const slice = cellData.cards.slice(i, i + cellData.perRow);
            const sliceH = Math.max(...slice.map((c) => c.cardH)) * scaleY;
            slice.forEach((card, k) => {
              const cardX = cx + 3 + k * (card.cardW + 3);
              const cardH = Math.max(16, card.cardH * scaleY - 1);
              const leg = getLegend(card.note.legendId);
              const noteRgb = hexToRgbNorm(leg.color);
              // Sombra sutil
              drawRect(cardX + 1.2, cy + 1.2, card.cardW, cardH, [0.85, 0.87, 0.9], null);
              // Post-it
              const borderCol = card.note.status === "constraint" ? [0.86, 0.15, 0.15] : [0.45, 0.48, 0.55];
              drawRect(cardX, cy, card.cardW, cardH, noteRgb, borderCol, card.note.status === "constraint" ? 1.0 : 0.45);

              // Flag opcional
              if (card.note.flag && cardH > 18) {
                const fw = Math.min(card.cardW - 4, estimateTextWidth(card.note.flag, 4.8) + 6);
                drawRect(cardX + 2, cy - 2, fw, 7, [0.06, 0.09, 0.16], null);
                drawText(card.note.flag, cardX + 4, cy + 3.5, 4.6, true, [1, 1, 1]);
              }

              // Texto do post-it
              const effFs = fontSize * Math.min(1, scaleY + 0.08);
              const effLh = lineH * scaleY;
              const blockH = card.lines.length * effLh;
              let ny = cy + Math.max(effFs + 2, (cardH - blockH) / 2 + effFs * 0.7);
              card.lines.forEach((ln) => {
                if (ny < cy + cardH - 3) {
                  drawCenteredText(ln, cardX + card.cardW / 2, ny, effFs, true, textDark);
                }
                ny += effLh;
              });

              // Rodapé do post-it (responsável / status)
              if (cardH >= 20) {
                const stTag = card.note.status === "done" || card.note.col === "done"
                  ? "[OK]"
                  : (card.note.status === "constraint" ? "[!]" : "");
                const ownerTxt = [card.note.owner, stTag].filter(Boolean).join(" ").slice(0, 18);
                if (ownerTxt) {
                  drawText(ownerTxt, cardX + 3, cy + cardH - 2.5, 4.8, false, textMuted);
                }
              }
            });
            cy += sliceH + 2.5 * scaleY;
          }
        }
      });

      curTop += rowH;
    });

    // Rodapé de histórico automático
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    drawText(
      `Historico 6WLA gerado automaticamente ao avancar semana • Semana ${week.weekNumber} (${week.refDate}) • Emissao: ${stamp}`,
      marginX,
      PAGE_H - 7,
      6.8,
      false,
      textMuted
    );

    return ops.join("\n");
  }

  function downloadWeekHistoryPdf(boardState, week) {
    const stream = createWeekPdfStream(boardState, week);
    const bytes = buildPdfBinary([stream]);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeWk = String(week.weekNumber || "sem").replace(/[^a-zA-Z0-9_-]+/g, "");
    const safeDate = String(week.refDate || "").replace(/[\/\\]+/g, "-");
    a.href = url;
    a.download = `6WLA-Historico-Semana-${safeWk}${safeDate ? "_" + safeDate : ""}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function fmtBr(iso) {
    if (!iso) return "-";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso).trim());
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso);
  }

  function createConstraintsReportStreams(boardState, entries) {
    const marginX = 20;
    const marginTop = 18;
    const usableW = PAGE_W - marginX * 2;
    const borderRgb = [0.22, 0.27, 0.35];
    const textDark = [0.06, 0.09, 0.16];
    const textMuted = [0.39, 0.45, 0.55];

    const colDefs = [
      { title: "Restrição / Origem", w: 145 },
      { title: "Mapeam.", w: 56 },
      { title: "Responsável", w: 76 },
      { title: "Ação de Eliminação", w: 155 },
      { title: "Prev. Concl.", w: 72 },
      { title: "Status", w: 84 },
      { title: "Histórico de Reprogramações & Conclusão", w: usableW - (145 + 56 + 76 + 155 + 72 + 84) }
    ];

    const total = entries.length;
    const resolvedCnt = entries.filter((e) => e.statusInfo.key === "resolved").length;
    const overdueCnt = entries.filter((e) => e.statusInfo.key === "overdue").length;
    const reprogCnt = entries.filter((e) => e.cd.history.length > 0).length;
    const openCnt = total - resolvedCnt;
    const pct = total ? Math.round((resolvedCnt / total) * 100) : 0;

    const fs = 6.8;
    const lh = 8.4;

    const preparedRows = entries.map((e) => {
      const origin = `${e.weekLabel} | ${e.discName}`;
      const c1 = [...wrapText(e.note.text, colDefs[0].w - 8, fs), ...wrapText(origin, colDefs[0].w - 8, 5.8).map((l) => `(${l})`)];
      const c2 = [fmtBr(e.cd.mappedDate)];
      const c3 = wrapText(e.note.owner || "-", colDefs[2].w - 8, fs);
      const c4 = wrapText(e.cd.action || "-", colDefs[3].w - 8, fs);
      const c5 = [fmtBr(e.cd.dueDate)];
      if (e.cd.originalDueDate && e.cd.dueDate && e.cd.originalDueDate !== e.cd.dueDate) {
        c5.push(`Orig: ${fmtBr(e.cd.originalDueDate)}`);
      }
      const c6 = wrapText(e.statusInfo.label, colDefs[5].w - 8, fs);

      const histLines = [];
      e.cd.history.forEach((h, idx) => {
        const who = h.changedBy ? ` | por ${h.changedBy}` : "";
        const line = `#${idx + 1}: ${fmtBr(h.fromDate)} -> ${fmtBr(h.toDate)} (${h.reason || "Sem motivo"} | ${h.changedAt || ""}${who})`;
        histLines.push(...wrapText(line, colDefs[6].w - 8, fs));
      });
      if (e.statusInfo.key === "resolved") {
        const whoDone = e.cd.resolvedBy ? ` por ${e.cd.resolvedBy}` : "";
        const concl = `Eliminada em ${fmtBr(e.cd.resolvedDate)}${whoDone}${e.cd.resolutionObs ? " - " + e.cd.resolutionObs : ""}`;
        histLines.push(...wrapText(concl, colDefs[6].w - 8, fs));
      }
      if (!histLines.length) histLines.push("Sem reprogramações registradas.");

      const maxLines = Math.max(c1.length, c2.length, c3.length, c4.length, c5.length, c6.length, histLines.length);
      const rowH = Math.max(24, maxLines * lh + 10);
      return { entry: e, cols: [c1, c2, c3, c4, c5, c6, histLines], rowH };
    });

    if (!preparedRows.length) {
      preparedRows.push({
        entry: { statusInfo: { key: "open" } },
        cols: [["Nenhuma restrição rastreada."], ["-"], ["-"], ["-"], ["-"], ["-"], ["-"]],
        rowH: 28
      });
    }

    // Paginar linhas
    const pagesRows = [];
    let curPage = [];
    let curY = marginTop + 42 + 34 + 18; // header + KPIs + colHeader na pág 1
    const maxY = PAGE_H - 22;

    preparedRows.forEach((r) => {
      if (curY + r.rowH > maxY && curPage.length > 0) {
        pagesRows.push(curPage);
        curPage = [];
        curY = marginTop + 42 + 18; // páginas seguintes sem KPIs
      }
      curPage.push(r);
      curY += r.rowH;
    });
    if (curPage.length) pagesRows.push(curPage);

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

    return pagesRows.map((pageRows, pageIdx) => {
      const ops = [];
      const f = (n) => Number(n).toFixed(2);
      const toY = (topPt) => PAGE_H - topPt;
      const setFill = (rgb) => ops.push(`${f(rgb[0])} ${f(rgb[1])} ${f(rgb[2])} rg`);
      const setStroke = (rgb, lw = 0.7) => {
        ops.push(`${f(lw)} w`);
        ops.push(`${f(rgb[0])} ${f(rgb[1])} ${f(rgb[2])} RG`);
      };
      const drawRect = (x, top, w, h, fillRgb, strokeRgb = null, lw = 0.7) => {
        const y = toY(top + h);
        if (fillRgb && strokeRgb) {
          setFill(fillRgb); setStroke(strokeRgb, lw);
          ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re B`);
        } else if (fillRgb) {
          setFill(fillRgb);
          ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re f`);
        } else if (strokeRgb) {
          setStroke(strokeRgb, lw);
          ops.push(`${f(x)} ${f(y)} ${f(w)} ${f(h)} re S`);
        }
      };
      const drawText = (text, x, topBaseline, fontSize, bold = false, rgb = textDark) => {
        const encoded = encodePdfText(text);
        setFill(rgb);
        ops.push(`BT /${bold ? "F2" : "F1"} ${f(fontSize)} Tf 1 0 0 1 ${f(x)} ${f(toY(topBaseline))} Tm (${encoded}) Tj ET`);
      };

      // Cabeçalho
      drawRect(marginX, marginTop, usableW, 38, [0.98, 0.99, 1.0], borderRgb, 1.0);
      drawText(boardState.companyMain || "AB&B", marginX + 10, marginTop + 16, 11.5, true, textDark);
      drawText(boardState.companySub || "ENGENHARIA", marginX + 10, marginTop + 27, 6.8, true, textMuted);
      drawText("RELATÓRIO DE CONTROLE DE RESTRIÇÕES (6WLA)", marginX + 135, marginTop + 17, 12.5, true, [0.62, 0.07, 0.22]);
      drawText(`${boardState.title || "6WLA"}  •  ${boardState.subtitle || ""}`.slice(0, 95), marginX + 135, marginTop + 29, 7.2, false, textMuted);
      drawText(`Emissão: ${stamp}`, marginX + usableW - 110, marginTop + 22, 7.2, true, textMuted);

      let topCursor = marginTop + 42;

      // KPIs na página 1
      if (pageIdx === 0) {
        const kpis = [
          { label: "Total Rastreadas", val: String(total), bg: [0.97, 0.98, 0.99], fg: textDark },
          { label: "Em Aberto", val: String(openCnt), bg: [0.996, 0.95, 0.78], fg: [0.57, 0.25, 0.05] },
          { label: "Atrasadas", val: String(overdueCnt), bg: [0.996, 0.89, 0.89], fg: [0.73, 0.11, 0.11] },
          { label: "Reprogramadas", val: String(reprogCnt), bg: [1.0, 0.93, 0.83], fg: [0.60, 0.20, 0.07] },
          { label: "Eliminadas", val: `${resolvedCnt} (${pct}%)`, bg: [0.86, 0.99, 0.91], fg: [0.09, 0.40, 0.20] }
        ];
        const kw = (usableW - 24) / 5;
        kpis.forEach((k, idx) => {
          const kx = marginX + idx * (kw + 6);
          drawRect(kx, topCursor, kw, 28, k.bg, [0.8, 0.84, 0.88], 0.6);
          drawText(k.val, kx + 8, topCursor + 14, 11, true, k.fg);
          drawText(k.label, kx + 8, topCursor + 23.5, 6.8, true, textMuted);
        });
        topCursor += 34;
      }

      // Cabeçalho da Tabela
      let cx = marginX;
      colDefs.forEach((col) => {
        drawRect(cx, topCursor, col.w, 18, [0.94, 0.96, 0.98], borderRgb, 0.8);
        drawText(col.title, cx + 4, topCursor + 11.5, 7.0, true, textDark);
        cx += col.w;
      });
      topCursor += 18;

      // Linhas da Tabela
      pageRows.forEach((r, rIdx) => {
        let rx = marginX;
        const stKey = r.entry.statusInfo.key;
        const baseBg = rIdx % 2 === 0 ? [1, 1, 1] : [0.985, 0.99, 0.995];

        colDefs.forEach((col, cIdx) => {
          let cellBg = baseBg;
          if (cIdx === 5) {
            if (stKey === "resolved") cellBg = [0.88, 0.99, 0.92];
            else if (stKey === "overdue") cellBg = [0.996, 0.90, 0.90];
            else if (stKey === "reprogrammed") cellBg = [1.0, 0.94, 0.85];
            else if (stKey === "progress") cellBg = [0.86, 0.92, 1.0];
            else cellBg = [0.996, 0.96, 0.82];
          }
          drawRect(rx, topCursor, col.w, r.rowH, cellBg, [0.75, 0.80, 0.86], 0.6);

          let ty = topCursor + 10;
          r.cols[cIdx].forEach((ln, lIdx) => {
            const isSubOrigin = cIdx === 0 && ln.startsWith("(");
            const bold = (cIdx === 0 && !isSubOrigin) || cIdx === 2 || cIdx === 5;
            const color = isSubOrigin ? textMuted : textDark;
            drawText(ln, rx + 4, ty, isSubOrigin ? 5.8 : fs, bold, color);
            ty += lh;
          });
          rx += col.w;
        });

        topCursor += r.rowH;
      });

      drawText(
        `Relatorio de Restricoes 6WLA • Pagina ${pageIdx + 1} de ${pagesRows.length}`,
        marginX,
        PAGE_H - 7,
        6.8,
        false,
        textMuted
      );

      return ops.join("\n");
    });
  }

  function downloadConstraintsReportPdf(boardState, entries) {
    const streams = createConstraintsReportStreams(boardState, entries);
    const bytes = buildPdfBinary(streams);
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const dateTag = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    a.href = url;
    a.download = `6WLA-Relatorio-Restricoes_${dateTag}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  global.LookaheadPdf = {
    downloadWeekHistoryPdf,
    downloadConstraintsReportPdf,
    createConstraintsReportStreams,
    buildPdfBinary,
    createWeekPdfStream
  };
})(window);

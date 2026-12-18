// ============================================================================
// SAU UNViMe — Mapa EDT Guiado (Spotlight), Buscador Colapsable y Tema Proyector
// ============================================================================

const DOCS = window.SAU_DOCS || [];
const FLOWS = window.SAU_FLOWS || [];
const EDT_BRANCHES = window.SAU_EDT_BRANCHES || [];

const state = {
  mode: 'edt', // 'edt' | 'flow' | 'search' | 'reader'
  theme: localStorage.getItem('sau_theme') || 'dark',
  fontSizePx: Number(localStorage.getItem('sau_font_px')) || 18,
  readerSidebarOpen: true,
  query: '',
  lastSearchQuery: '',
  expandedSearchDocs: new Set(),
  selectedBranchId: EDT_BRANCHES[0] ? EDT_BRANCHES[0].id : '1.1',
  selectedPdtCode: null, // null = Toda la Rama | '1.1.2' = enfocado en ese paquete EDT
  pdtFilterActive: true,
  selectedEdtNodeKey: EDT_BRANCHES[0] && EDT_BRANCHES[0].pdts[0] ? `pdt-${EDT_BRANCHES[0].pdts[0].code}` : 'center',
  spotlightOpen: false,
  selectedFlowId: FLOWS[0] ? FLOWS[0].id : null,
  selectedStepIndex: 0,
  activeDocId: DOCS[1] ? DOCS[1].id : (DOCS[0] ? DOCS[0].id : null),
  highlightTerm: '',
  targetSectionTitle: '',
  currentHitIndex: 0,
};

// ---------------- TEMA OSCURO (PROYECTOR) / CLARO + TAMAÑO LETRA ----------------

function applyFontSize() {
  document.documentElement.style.fontSize = `${state.fontSizePx}px`;
  if (state.mode === 'edt') requestAnimationFrame(drawEdtConnectors);
}

window.changeFontSize = (delta) => {
  state.fontSizePx = Math.max(15, Math.min(24, state.fontSizePx + delta * 1.5));
  localStorage.setItem('sau_font_px', String(state.fontSizePx));
  applyFontSize();
};

function applyTheme() {
  const isLight = state.theme === 'light';
  document.documentElement.classList.toggle('theme-light', isLight);
  const icon = document.getElementById('theme-icon');
  const label = document.getElementById('theme-label');
  if (icon) icon.textContent = isLight ? '☾' : '☀';
  if (label) label.textContent = isLight ? 'Oscuro' : 'Claro';
  if (state.mode === 'edt') requestAnimationFrame(drawEdtConnectors);
}

window.toggleTheme = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('sau_theme', state.theme);
  applyTheme();
};

window.toggleReaderSidebar = () => {
  state.readerSidebarOpen = !state.readerSidebarOpen;
  renderReaderView();
};

// ---------------- HISTORIAL SINCRONIZADO CON BOTONES DEL MOUSE ----------------

const navStack = [];
let navIndex = -1;
let ignoreNextHistoryEvent = false;

function snapshotState() {
  return {
    mode: state.mode,
    query: state.query,
    selectedBranchId: state.selectedBranchId,
    selectedPdtCode: state.selectedPdtCode,
    selectedEdtNodeKey: state.selectedEdtNodeKey,
    spotlightOpen: state.spotlightOpen,
    selectedFlowId: state.selectedFlowId,
    selectedStepIndex: state.selectedStepIndex,
    activeDocId: state.activeDocId,
    highlightTerm: state.highlightTerm,
    targetSectionTitle: state.targetSectionTitle,
  };
}

function sameSnapshot(a, b) {
  if (!a || !b) return false;
  return (
    a.mode === b.mode &&
    a.query === b.query &&
    a.selectedBranchId === b.selectedBranchId &&
    a.selectedPdtCode === b.selectedPdtCode &&
    a.selectedEdtNodeKey === b.selectedEdtNodeKey &&
    a.spotlightOpen === b.spotlightOpen &&
    a.selectedFlowId === b.selectedFlowId &&
    a.selectedStepIndex === b.selectedStepIndex &&
    a.activeDocId === b.activeDocId &&
    a.highlightTerm === b.highlightTerm &&
    a.targetSectionTitle === b.targetSectionTitle
  );
}

function syncBrowserHistory(idx, replace = false) {
  const hash = `#nav=${idx}`;
  try {
    if (replace) window.history.replaceState({ sauIdx: idx }, '', hash);
    else window.history.pushState({ sauIdx: idx }, '', hash);
  } catch {
    ignoreNextHistoryEvent = true;
    window.location.hash = hash;
    setTimeout(() => { ignoreNextHistoryEvent = false; }, 30);
  }
}

function pushNav(replace = false) {
  const snap = snapshotState();
  if (navIndex >= 0 && sameSnapshot(navStack[navIndex], snap)) {
    updateNavButtons();
    return;
  }
  if (replace && navIndex >= 0) {
    navStack[navIndex] = snap;
    syncBrowserHistory(navIndex, true);
  } else {
    navStack.splice(navIndex + 1);
    navStack.push(snap);
    navIndex = navStack.length - 1;
    syncBrowserHistory(navIndex, navIndex === 0);
  }
  updateNavButtons();
}

function applySnapshot(snap) {
  if (!snap) return;
  state.mode = snap.mode;
  state.query = snap.query;
  state.selectedBranchId = snap.selectedBranchId;
  state.selectedPdtCode = snap.selectedPdtCode || null;
  state.selectedEdtNodeKey = snap.selectedEdtNodeKey || 'center';
  state.spotlightOpen = Boolean(snap.spotlightOpen);
  state.selectedFlowId = snap.selectedFlowId;
  state.selectedStepIndex = snap.selectedStepIndex;
  state.activeDocId = snap.activeDocId;
  state.highlightTerm = snap.highlightTerm;
  state.targetSectionTitle = snap.targetSectionTitle || '';
  state.currentHitIndex = 0;

  const searchInput = document.getElementById('global-search');
  if (searchInput && searchInput.value !== state.query) searchInput.value = state.query;
  updateNavButtons();
  render();
  if (state.mode === 'reader') scrollToReaderTarget();
}

function updateNavButtons() {
  const backBtn = document.getElementById('btn-back');
  const fwdBtn = document.getElementById('btn-forward');
  if (backBtn) backBtn.disabled = navIndex <= 0;
  if (fwdBtn) fwdBtn.disabled = navIndex < 0 || navIndex >= navStack.length - 1;
}

function handleHistoryIndexChange(targetIdx) {
  if (ignoreNextHistoryEvent) return;
  if (Number.isInteger(targetIdx) && targetIdx >= 0 && targetIdx < navStack.length && targetIdx !== navIndex) {
    navIndex = targetIdx;
    applySnapshot(navStack[navIndex]);
  }
}

function parseNavHash() {
  const m = String(window.location.hash || '').match(/#nav=(\d+)/);
  return m ? Number(m[1]) : null;
}

window.addEventListener('popstate', (e) => {
  const idx = e.state && Number.isInteger(e.state.sauIdx) ? e.state.sauIdx : parseNavHash();
  if (idx !== null) handleHistoryIndexChange(idx);
});

window.addEventListener('hashchange', () => {
  const idx = parseNavHash();
  if (idx !== null) handleHistoryIndexChange(idx);
});

window.navBack = () => {
  if (navIndex <= 0) return;
  try { window.history.back(); } catch { navIndex -= 1; applySnapshot(navStack[navIndex]); }
};

window.navForward = () => {
  if (navIndex >= navStack.length - 1) return;
  try { window.history.forward(); } catch { navIndex += 1; applySnapshot(navStack[navIndex]); }
};

const QUICK_CHIPS = [
  { label: 'Geofencing (RS-02)', q: 'RS-02' },
  { label: 'QR 10 segundos (RS-01)', q: 'RS-01' },
  { label: 'Ley 25.326 / Justificaciones', q: 'Ley 25.326' },
  { label: 'Riesgo R05 (GPS)', q: 'R05' },
  { label: 'Contingencia Manual (RS-11)', q: 'RS-11' },
  { label: 'Presupuesto US$ 5.447', q: '5.447' },
  { label: 'Hostinger / Adquisiciones', q: 'Hostinger' },
  { label: 'ISO 25010 / 20000-1 / 33000', q: 'ISO' },
  { label: 'NFC diferido v1.1', q: 'NFC' },
  { label: 'Encuesta SUS / UAT', q: 'SUS' },
  { label: 'Latencia 30s (RS-07)', q: 'RS-07' },
  { label: 'Aislamiento (RS-03)', q: 'RS-03' },
];

// ---------------- UTILITIES ----------------

function norm(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function cleanPlainText(md) {
  return String(md || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\\([.\-_])/g, '$1').replace(/[#*`>|]/g, ' ').replace(/\s+/g, ' ').trim();
}

function buildAccentInsensitiveRegex(rawTerm) {
  const map = { a: '[aáàäâ]', e: '[eéèëê]', i: '[iíìïî]', o: '[oóòöô]', u: '[uúùüû]', n: '[nñ]' };
  const base = norm(rawTerm).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = base.replace(/[aeioun]/g, (ch) => map[ch] || ch);
  return new RegExp(`(${pattern})`, 'gi');
}

const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'y', 'o', 'a', 'por', 'para', 'con', 'sin', 'un', 'una', 'unos', 'unas', 'que', 'se', 'su', 'sus', 'al', 'es', 'son']);

function highlightHtmlText(html, rawQuery) {
  const cleanQ = String(rawQuery || '').trim();
  if (cleanQ.length < 2) return html;
  const rawTerms = cleanQ.split(/\s+/).filter(Boolean);
  let terms = [];
  if (rawTerms.length > 1) terms = [cleanQ];
  else if (!STOPWORDS.has(norm(cleanQ))) terms = [cleanQ];
  if (!terms.length) return html;

  const regexes = terms.map(buildAccentInsensitiveRegex);
  return html.replace(/(<[^>]+>)|([^<]+)/g, (match, tag, text) => {
    if (tag) return tag;
    let out = text;
    for (const rx of regexes) out = out.replace(rx, '<mark class="sau-hit">$1</mark>');
    return out;
  });
}

function renderMarkdown(mdText, highlightTerm = '') {
  const cleaned = String(mdText || '').replace(/^>\s*\[!(INFO|NOTE|WARNING|EXPAND)\]\s*(.*)$/gim, '> **$1** $2');
  let html = '';
  if (window.marked && typeof window.marked.parse === 'function') {
    html = window.marked.parse(cleaned, { gfm: true, breaks: false });
  } else {
    html = `<pre class="whitespace-pre-wrap text-sm">${escapeHtml(cleaned)}</pre>`;
  }
  if (highlightTerm && highlightTerm.trim().length >= 2) {
    html = highlightHtmlText(html, highlightTerm.trim());
  }
  return html;
}

// ---------------- NORMALIZADOR Y ADAPTADOR DE TABLAS (COLSPAN, ROWSPAN Y CERO SCROLL) ----------------

const SUMMARY_ROW_RX = /^(puntaje|total|subtotal|promedio|resumen)/i;
const COMPACT_VALUE_RX = /^([X✓✔—\-]|US\$\s*[\d.,]+|[\d.,]+(\s*%|h|\s*h)?|[A-Z]{1,4}|[\d.,]+\s*[–\-/]\s*[\d.,]+)$/i;

function enhanceWideTables(rootEl) {
  if (!rootEl) return;
  const tables = Array.from(rootEl.querySelectorAll('table'));

  tables.forEach((table, tIdx) => {
    const thead = table.querySelector('thead');
    const tbody = table.querySelector('tbody');
    const theadRow = thead ? thead.querySelector('tr') : null;
    const rawBodyRows = tbody ? Array.from(tbody.querySelectorAll('tr')) : [];
    const colCount = theadRow ? theadRow.children.length : (rawBodyRows[0] ? rawBodyRows[0].children.length : 0);
    if (colCount === 0 || rawBodyRows.length === 0) return;

    // ==================== 1. TABLAS NORMALES (< 8 columnas) ====================
    if (colCount < 8) {
      let bodyRows = rawBodyRows.slice();
      let headerCells = theadRow ? Array.from(theadRow.children) : [];

      // 1a. Encabezado combinado de Confluence (ej. "CONTROL DE VERSIONES | | | | |" o tablas de Cambios)
      if (thead && theadRow && headerCells.length === colCount && colCount >= 2) {
        const firstH = headerCells[0].textContent.trim();
        const restEmpty = headerCells.slice(1).every((th) => th.textContent.trim() === '');
        if (firstH && restEmpty) {
          headerCells[0].colSpan = colCount;
          headerCells.slice(1).forEach((th) => th.remove());
          theadRow.classList.add('table-banner-row');

          // Si la primera fila del tbody contiene los encabezados reales de columna (>= 3 cols todas con texto), promoverla al thead
          if (colCount >= 3 && bodyRows.length > 1) {
            const firstBodyCells = Array.from(bodyRows[0].children);
            const allNonEmpty =
              firstBodyCells.length === colCount &&
              firstBodyCells.every((td) => td.textContent.trim() !== '');
            if (allNonEmpty) {
              const subTr = document.createElement('tr');
              subTr.className = 'table-sub-row';
              firstBodyCells.forEach((td) => {
                const th = document.createElement('th');
                th.innerHTML = td.innerHTML;
                subTr.appendChild(th);
              });
              thead.appendChild(subTr);
              bodyRows[0].remove();
              bodyRows = bodyRows.slice(1);
              headerCells = Array.from(subTr.children);
            } else {
              headerCells = [];
            }
          } else {
            headerCells = [];
          }
        }
      }

      // 1b. Filas divisoras de sección (solo col 0 con texto y el resto vacío: "1. INICIATIVA", "H1: Requisitos", "Rama 1.1", etc.)
      if (colCount >= 3) {
        bodyRows.forEach((tr) => {
          const cells = Array.from(tr.children);
          if (cells.length !== colCount) return;
          const firstText = cells[0].textContent.trim();
          const restEmpty = cells.slice(1).every((td) => td.textContent.trim() === '');
          if (firstText && restEmpty) {
            cells[0].colSpan = colCount;
            cells.slice(1).forEach((td) => td.remove());
            tr.classList.add('table-section-row');
          }
        });
      }

      // 1c. Calcular largo típico por columna (solo sobre filas regulares sin resumen/divisores)
      const regularRows = bodyRows.filter((tr) => {
        if (tr.children.length !== colCount) return false;
        const firstText = tr.children[0].textContent.trim();
        return !SUMMARY_ROW_RX.test(firstText);
      });
      const colRegularMax = Array(colCount).fill(0);
      regularRows.forEach((tr) => {
        for (let c = 0; c < colCount; c++) {
          const len = tr.children[c].textContent.trim().length;
          if (len > colRegularMax[c]) colRegularMax[c] = len;
        }
      });

      // 1d. Filas de resumen/totales con celdas combinadas exportadas en una sola columna (ej. "Puntaje total / promedio | 69/75... | | | |")
      bodyRows.forEach((tr) => {
        const cells = Array.from(tr.children);
        if (cells.length !== colCount) return;
        const firstText = cells[0].textContent.trim();
        const isSummary = SUMMARY_ROW_RX.test(firstText);
        if (isSummary) tr.classList.add('table-summary-row');

        let lastNonEmpty = -1;
        for (let c = colCount - 1; c >= 0; c--) {
          if (cells[c].textContent.trim() !== '') {
            lastNonEmpty = c;
            break;
          }
        }
        const trailingEmpty = colCount - 1 - lastNonEmpty;
        if (lastNonEmpty >= 1 && trailingEmpty >= 1) {
          const valLen = cells[lastNonEmpty].textContent.trim().length;
          const isWideMergedSummary = isSummary && valLen > 14 && colRegularMax[lastNonEmpty] <= 10;
          const isWideMergedCell = trailingEmpty >= 2 && valLen > 20 && colRegularMax[lastNonEmpty] <= 6;
          if (isWideMergedSummary || isWideMergedCell) {
            cells[lastNonEmpty].colSpan = colCount - lastNonEmpty;
            cells.slice(lastNonEmpty + 1).forEach((td) => td.remove());
          }
        }
      });

      // 1e. Anchos compactos y centrado de columnas numéricas / matrices de puntaje (1..5, JV/FB/MA/VN, X, etc.)
      if (colCount >= 3 && headerCells.length === colCount) {
        const alignedRows = bodyRows.filter((tr) => tr.children.length === colCount);
        for (let c = 0; c < colCount; c++) {
          const hText = headerCells[c].textContent.trim();
          const colTds = alignedRows.map((tr) => tr.children[c]);
          const nonEmptyVals = colTds.map((td) => td.textContent.trim()).filter(Boolean);
          const maxDataLen = nonEmptyVals.length ? Math.max(...nonEmptyVals.map((s) => s.length)) : 0;
          const maxLen = Math.max(hText.length, maxDataLen);

          if (maxLen > 0 && maxLen <= 16) {
            headerCells[c].classList.add('col-nowrap');
            colTds.forEach((td) => td.classList.add('col-nowrap'));
          }

          if (c > 0 && hText.length > 0 && hText.length <= 4 && colRegularMax[c] <= 4 && maxDataLen <= 12) {
            headerCells[c].classList.add('col-matrix-cell');
            colTds.forEach((td) => td.classList.add('col-matrix-cell'));
          } else if (
            c > 0 &&
            maxLen <= 16 &&
            maxDataLen > 0 &&
            maxDataLen <= 10 &&
            nonEmptyVals.every((v) => COMPACT_VALUE_RX.test(v))
          ) {
            headerCells[c].classList.add('col-center');
            colTds.forEach((td) => td.classList.add('col-center'));
          }
        }
      }
      return;
    }

    // ==================== 2. TABLAS ANCHAS (>= 8 columnas) ====================
    const rawH0 = theadRow ? Array.from(theadRow.children).map((th) => th.textContent.trim()) : Array(colCount).fill('');
    const groups = [];
    let gi = 0;
    while (gi < colCount) {
      const text = rawH0[gi] || '';
      let span = 1;
      while (gi + span < colCount && !rawH0[gi + span]) span++;
      groups.push({ start: gi, span, text });
      gi += span;
    }
    const groupedSpanTotal = groups.reduce((acc, g) => acc + (g.span >= 2 ? g.span : 0), 0);

    let headers = rawH0.slice();
    let subHeaders = Array(colCount).fill('');
    let dataStartIdx = 0;
    let hasGroupedSubheader = false;

    // Resolver corrimiento por rowspan de Confluence (TP8, Tiempo, Costo, Adquisiciones)
    if (groupedSpanTotal > 0 && rawBodyRows.length > 1) {
      const r0NonEmpty = Array.from(rawBodyRows[0].children)
        .map((td) => td.textContent.trim())
        .filter(Boolean);
      if (r0NonEmpty.length === groupedSpanTotal) {
        hasGroupedSubheader = true;
        let cursor = 0;
        headers = Array(colCount).fill('');
        groups.forEach((g) => {
          if (g.span === 1) {
            headers[g.start] = g.text;
          } else {
            for (let k = 0; k < g.span; k++) {
              const sub = r0NonEmpty[cursor++] || '';
              subHeaders[g.start + k] = sub;
              headers[g.start + k] = g.text && sub ? `${g.text} · ${sub}` : (sub || g.text);
            }
          }
        });
        dataStartIdx = 1;

        // Tercer fila auxiliar tipo "Del – al" en Adquisiciones
        if (rawBodyRows.length > 2) {
          const r1NonEmpty = Array.from(rawBodyRows[1].children)
            .map((td) => td.textContent.trim())
            .filter(Boolean);
          if (r1NonEmpty.length === groupedSpanTotal && r1NonEmpty.every((s) => /Del – al/i.test(s))) {
            dataStartIdx = 2;
          }
        }
      }
    }

    // Fallback por si hubiera subheader sin grupos detectados
    if (!hasGroupedSubheader && rawBodyRows.length > 1) {
      const firstCells = Array.from(rawBodyRows[0].children).map((td) => td.textContent.trim());
      const looksLikeSubHeader =
        firstCells.some((c) => /^(Código WBS|Responsables|Recursos|Planif\.|Del – al)$/i.test(c)) ||
        (rawH0.filter(Boolean).length < colCount - 2 && firstCells.filter(Boolean).length >= 3);
      if (looksLikeSubHeader) {
        headers = rawH0.map((h, i) => {
          const sub = firstCells[i] || '';
          if (h && sub && h !== sub) return `${h} · ${sub}`;
          return sub || h || `Col ${i + 1}`;
        });
        dataStartIdx = 1;
      }
    }
    headers = headers.map((h, i) => h || `Campo ${i + 1}`);

    // Reconstruir el thead real del DOM (con rowspan/colspan correctos) para que "Ver como tabla compacta" también quede alineada
    if (hasGroupedSubheader && thead) {
      const trTop = document.createElement('tr');
      const trSub = document.createElement('tr');
      trSub.className = 'table-sub-row';
      groups.forEach((g) => {
        const th = document.createElement('th');
        th.textContent = g.text;
        if (g.span === 1) {
          th.rowSpan = 2;
        } else {
          th.colSpan = g.span;
          th.classList.add('col-center');
          for (let k = 0; k < g.span; k++) {
            const subTh = document.createElement('th');
            subTh.textContent = subHeaders[g.start + k] || '';
            trSub.appendChild(subTh);
          }
        }
        trTop.appendChild(th);
      });
      thead.innerHTML = '';
      thead.appendChild(trTop);
      thead.appendChild(trSub);
      for (let d = 0; d < dataStartIdx; d++) rawBodyRows[d].remove();
    }

    // Construir Vista Fichas (sin scroll horizontal) con encabezados 100% alineados
    const wrapper = document.createElement('div');
    wrapper.className = 'wide-table-box';

    const toolbar = document.createElement('div');
    toolbar.className = 'wide-table-toolbar';
    toolbar.innerHTML = `
      <div class="flex items-center gap-2 text-xs font-semibold tx-sec">
        <span class="badge-blue px-2 py-0.5 rounded-md font-bold">${colCount} columnas</span>
        <span data-wide-mode-label>Vista tabla compacta</span>
      </div>
      <button type="button" data-toggle-wide="${tIdx}" class="btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold transition">
        Ver como fichas (sin scroll)
      </button>
    `;

    const cardsList = document.createElement('div');
    cardsList.className = 'wide-cards-list hidden';

    let lastFirstCol = '';
    for (let r = dataStartIdx; r < rawBodyRows.length; r++) {
      const rowEl = rawBodyRows[r];
      const cells = Array.from(rowEl.children);
      const nonEmpty = cells
        .map((td, idx) => ({ idx, label: headers[idx] || `Col ${idx + 1}`, html: td.innerHTML.trim(), text: td.textContent.trim() }))
        .filter((c) => c.text && c.text !== '-' && c.text !== '—');
      if (!nonEmpty.length) continue;

      const isSectionDivider =
        nonEmpty.length === 1 &&
        nonEmpty[0].idx === 0 &&
        (cells[0]?.querySelector('strong') || /^(Rama |\d+\.\d+\.\d+)/i.test(nonEmpty[0].text));

      const isSubtotalRow = SUMMARY_ROW_RX.test(cells[0]?.textContent.trim() || '');

      // En la tabla compacta también formatear filas divisoras y subtotales
      if (isSectionDivider) {
        cells[0].colSpan = colCount;
        cells.slice(1).forEach((td) => td.remove());
        rowEl.classList.add('table-section-row');

        const card = document.createElement('div');
        card.className = 'wide-row-card section-divider flex flex-wrap items-center justify-between gap-2';
        card.innerHTML = `<span>${nonEmpty[0].html}</span>`;
        cardsList.appendChild(card);
        continue;
      }

      if (isSubtotalRow) {
        rowEl.classList.add('table-summary-row');
      }

      const card = document.createElement('div');
      card.className = isSubtotalRow ? 'wide-row-card section-divider' : 'wide-row-card';
      if (cells[0] && cells[0].textContent.trim() && !isSubtotalRow) lastFirstCol = cells[0].textContent.trim();

      const headItems = isSubtotalRow ? nonEmpty.slice(0, 1) : nonEmpty.slice(0, 2);
      const restItems = isSubtotalRow ? nonEmpty.slice(1) : nonEmpty.slice(2);
      const contextPrefix =
        !isSubtotalRow && !cells[0]?.textContent.trim() && lastFirstCol
          ? `<span class="badge-blue px-2 py-0.5 rounded text-xs font-bold">${escapeHtml(lastFirstCol)}</span>`
          : '';

      card.innerHTML = `
        <div class="wide-row-header">
          ${contextPrefix}
          ${headItems
            .map((c, idx) =>
              idx === 0
                ? `<span class="text-base font-bold tx-main">${c.html}</span>`
                : `<span class="text-sm font-semibold tx-accent">${c.html}</span>`
            )
            .join('<span class="tx-muted">·</span>')}
        </div>
        ${
          restItems.length
            ? `<div class="wide-row-grid">
                ${restItems
                  .map(
                    (c) => `
                  <div>
                    <div class="wide-field-label">${escapeHtml(c.label)}</div>
                    <div class="wide-field-val">${c.html}</div>
                  </div>`
                  )
                  .join('')}
              </div>`
            : ''
        }
      `;
      cardsList.appendChild(card);
    }

    const tableHolder = document.createElement('div');
    tableHolder.className = 'p-3 overflow-x-auto';
    table.classList.add('compact-grid');
    table.parentNode.insertBefore(wrapper, table);
    tableHolder.appendChild(table);
    wrapper.appendChild(toolbar);
    wrapper.appendChild(cardsList);
    wrapper.appendChild(tableHolder);

    const btn = toolbar.querySelector('button');
    const modeLabel = toolbar.querySelector('[data-wide-mode-label]');
    btn.addEventListener('click', () => {
      const showingCards = !cardsList.classList.contains('hidden');
      if (showingCards) {
        cardsList.classList.add('hidden');
        tableHolder.classList.remove('hidden');
        btn.textContent = 'Ver como fichas (sin scroll)';
        if (modeLabel) modeLabel.textContent = 'Vista tabla compacta';
      } else {
        cardsList.classList.remove('hidden');
        tableHolder.classList.add('hidden');
        btn.textContent = 'Ver como tabla compacta';
        if (modeLabel) modeLabel.textContent = 'Vista fichas (sin scroll horizontal)';
      }
    });
  });
}

function getDocById(id) {
  return DOCS.find((d) => d.id === String(id)) || DOCS[0];
}

function findBestSection(doc, sectionHint, highlight) {
  if (!doc || !doc.sections.length) return null;
  if (sectionHint) {
    const h = norm(sectionHint);
    const byTitle = doc.sections.find((s) => norm(s.title).includes(h));
    if (byTitle) return byTitle;
  }
  if (highlight) {
    const hl = norm(highlight);
    const byTitle = doc.sections.find((s) => norm(s.title).includes(hl));
    if (byTitle) return byTitle;
    const byText = doc.sections.find((s) => norm(s.text).includes(hl));
    if (byText) return byText;
  }
  return doc.sections[0];
}

function makePdtRegex(pdtCode) {
  const escaped = String(pdtCode || '').replace(/\./g, '\\.');
  return new RegExp(`(^|[^\\d.])${escaped}(?!\\d)`);
}

function findBestSectionForItem(doc, item, pdtCode) {
  if (!doc || !doc.sections.length) return null;
  if (item.isPdt && item.pdtCode) {
    return findBestSection(doc, item.pdtCode, item.pdtCode);
  }
  const defaultSec = findBestSection(doc, item.sectionHint, item.highlight);
  if (pdtCode) {
    const rx = makePdtRegex(pdtCode);
    if (defaultSec && rx.test(defaultSec.text)) return defaultSec;
    const byPdtTitle = doc.sections.find((s) => rx.test(s.title));
    if (byPdtTitle) return byPdtTitle;
    const byPdtText = doc.sections.find((s) => rx.test(s.text));
    if (byPdtText) return byPdtText;
  }
  return defaultSec;
}

// Orden lógico de exposición para recorrer toda una rama EDT o enfocarse en un PDT puntual (ej. 1.1.2)
function getBranchSequence(branch, pdtCode = state.selectedPdtCode) {
  const seq = [];
  const activePdt = pdtCode ? branch.pdts.find((p) => p.code === pdtCode) : null;
  const scopeLabel = activePdt ? `el PDT ${activePdt.code} (${activePdt.name})` : branch.code;

  branch.origin.forEach((n, i) => seq.push({
    key: `origin-${i}`,
    ...n,
    stageLabel: '1. Origen y Definición',
    stageCue: `Dónde nace y qué exige ${scopeLabel} antes de planificarlo.`,
  }));

  const pdtsToShow = activePdt ? [activePdt] : branch.pdts;
  pdtsToShow.forEach((p) => seq.push({
    key: `pdt-${p.code}`,
    isPdt: true,
    pdtCode: p.code,
    docId: '1179649',
    docCode: 'TP5 · EDT',
    label: `${p.code} — ${p.name}`,
    sectionHint: p.code,
    highlight: p.code,
    detail: `Paquete ${p.code} (${p.hours} · ${p.dates}). Responsable de ${branch.code}: ${branch.owner}.`,
    stageLabel: '2. Eje Central — Ficha PDT (EDT)',
    stageCue: activePdt
      ? `Ficha oficial del paquete ${p.code} en el Diccionario EDT (objetivo, actividades, fechas y criterios de aceptación).`
      : `Paquete ${p.code} dentro de ${branch.code} (total rama: ${branch.hoursBase} h + ${branch.hoursRisk} h riesgo · ${branch.budget}).`,
  }));

  branch.planning.forEach((n, i) => seq.push({
    key: `planning-${i}`,
    ...n,
    stageLabel: '3. Planificación y Matrices',
    stageCue: `Cómo se baja ${scopeLabel} a actividades, riesgos, horas, costos y compras.`,
  }));

  branch.governance.forEach((n, i) => seq.push({
    key: `governance-${i}`,
    ...n,
    stageLabel: '4. Calidad, Cambios y Personas',
    stageCue: `Cómo se controla la calidad, los cambios, las competencias y el desempeño en ${scopeLabel}.`,
  }));

  return seq;
}

// ---------------- GROUPED FULL-TEXT SEARCH ENGINE ----------------

function searchGroupedByDoc(rawQuery) {
  const q = rawQuery.trim();
  if (!q) return [];
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const wordRegexes = terms.map((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'));
  const docGroups = [];

  for (const doc of DOCS) {
    const matches = [];
    let docScore = 0;

    for (let sIdx = 0; sIdx < doc.sections.length; sIdx++) {
      const sec = doc.sections[sIdx];
      const plain = cleanPlainText(sec.text);
      const hayTitle = norm(`${doc.code} ${doc.title} ${sec.title}`);
      const hayPlain = norm(plain);
      const hayFull = `${hayTitle} ${hayPlain}`;

      if (!terms.every((t) => hayFull.includes(t))) continue;

      let score = 0;
      let hasWordMatch = false;
      for (let i = 0; i < terms.length; i++) {
        const t = terms[i];
        const rx = wordRegexes[i];
        if (rx.test(hayTitle)) { score += 20; hasWordMatch = true; }
        else if (hayTitle.includes(t)) { score += 6; }
        if (rx.test(hayPlain)) { score += 12; hasWordMatch = true; }
        else if (hayPlain.includes(t)) { score += 2; }
      }
      if (q.length <= 4 && !hasWordMatch) continue;

      let matchPos = -1;
      for (let i = 0; i < terms.length; i++) {
        const wm = hayPlain.match(wordRegexes[i]);
        if (wm && wm.index != null) { matchPos = wm.index; break; }
      }
      if (matchPos === -1) matchPos = hayPlain.indexOf(terms[0]);

      let snippet;
      if (matchPos > 70) {
        const start = Math.max(0, matchPos - 65);
        snippet = '…' + plain.slice(start, start + 210);
        if (start + 210 < plain.length) snippet += '…';
      } else {
        snippet = plain.slice(0, 210) + (plain.length > 210 ? '…' : '');
      }

      matches.push({ sectionIndex: sIdx, sectionTitle: sec.title, snippet, score });
      docScore += score;
    }

    if (matches.length > 0) {
      matches.sort((a, b) => b.score - a.score);
      docGroups.push({ doc, matches, totalMatches: matches.length, score: docScore + matches[0].score });
    }
  }

  return docGroups.sort((a, b) => b.score - a.score);
}

// ---------------- NAVIGATION ACTIONS ----------------

window.setMode = (mode) => {
  state.mode = mode;
  state.spotlightOpen = false;
  pushNav();
  render();
};

window.selectEdtBranch = (branchId) => {
  const branch = EDT_BRANCHES.find((b) => b.id === branchId) || EDT_BRANCHES[0];
  state.selectedBranchId = branch.id;
  state.selectedPdtCode = null;
  state.pdtFilterActive = true;
  state.selectedEdtNodeKey = branch.pdts[0] ? `pdt-${branch.pdts[0].code}` : 'center';
  state.spotlightOpen = false;
  state.mode = 'edt';
  pushNav();
  render();
};

window.selectEdtPdt = (pdtCode) => {
  const branch = EDT_BRANCHES.find((b) => b.id === state.selectedBranchId) || EDT_BRANCHES[0];
  state.selectedPdtCode = pdtCode || null;
  state.pdtFilterActive = true;
  if (pdtCode) {
    state.selectedEdtNodeKey = `pdt-${pdtCode}`;
  } else if (branch.pdts[0]) {
    state.selectedEdtNodeKey = `pdt-${branch.pdts[0].code}`;
  }
  pushNav();
  render();
};

window.focusSpotlightPdt = (pdtCode) => {
  state.selectedPdtCode = pdtCode || null;
  state.pdtFilterActive = true;
  if (pdtCode && state.selectedEdtNodeKey.startsWith('pdt-')) {
    state.selectedEdtNodeKey = `pdt-${pdtCode}`;
  }
  pushNav();
  render();
};

window.togglePdtFilter = () => {
  state.pdtFilterActive = !state.pdtFilterActive;
  renderSpotlight();
};

// Cada clic en una carta abre el Modo Exposición (Spotlight) directamente para mostrarle al profesor
window.openEdtCard = (nodeKey) => {
  if (nodeKey.startsWith('pdt-') && state.selectedPdtCode) {
    const clickedCode = nodeKey.slice(4);
    if (clickedCode !== state.selectedPdtCode) {
      state.selectedPdtCode = clickedCode;
    }
  }
  state.selectedEdtNodeKey = nodeKey;
  state.pdtFilterActive = true;
  state.spotlightOpen = true;
  pushNav();
  render();
};

window.startBranchTour = () => {
  const branch = EDT_BRANCHES.find((b) => b.id === state.selectedBranchId) || EDT_BRANCHES[0];
  const seq = getBranchSequence(branch, state.selectedPdtCode);
  if (!seq.length) return;
  state.selectedEdtNodeKey = seq[0].key;
  state.pdtFilterActive = true;
  state.spotlightOpen = true;
  pushNav();
  render();
};

window.stepBranchSpotlight = (delta) => {
  const branch = EDT_BRANCHES.find((b) => b.id === state.selectedBranchId) || EDT_BRANCHES[0];
  const seq = getBranchSequence(branch, state.selectedPdtCode);
  const idx = seq.findIndex((s) => s.key === state.selectedEdtNodeKey);
  const nextIdx = Math.max(0, Math.min(seq.length - 1, (idx === -1 ? 0 : idx) + delta));
  state.selectedEdtNodeKey = seq[nextIdx].key;
  state.pdtFilterActive = true;
  state.spotlightOpen = true;
  pushNav();
  render();
};

window.closeSpotlight = () => {
  if (!state.spotlightOpen) return;
  state.spotlightOpen = false;
  pushNav();
  render();
};

window.runQuickSearch = (q) => {
  state.query = q;
  document.getElementById('global-search').value = q;
  state.mode = 'search';
  state.spotlightOpen = false;
  pushNav();
  render();
};

window.toggleSearchDoc = (docId) => {
  const id = String(docId);
  if (state.expandedSearchDocs.has(id)) state.expandedSearchDocs.delete(id);
  else state.expandedSearchDocs.add(id);
  renderSearchView();
};

window.expandAllSearchDocs = () => {
  const groups = searchGroupedByDoc(state.query);
  groups.forEach((g) => state.expandedSearchDocs.add(g.doc.id));
  renderSearchView();
};

window.collapseAllSearchDocs = () => {
  state.expandedSearchDocs.clear();
  renderSearchView();
};

window.openDocAt = (docId, highlightTerm = '', sectionTitle = '') => {
  state.activeDocId = String(docId);
  state.highlightTerm = highlightTerm || '';
  state.targetSectionTitle = sectionTitle || '';
  state.currentHitIndex = 0;
  state.spotlightOpen = false;
  state.mode = 'reader';
  pushNav();
  render();
  scrollToReaderTarget();
};

function scrollToReaderTarget() {
  setTimeout(() => {
    const container = document.getElementById('reader-content');
    if (!container) return;
    if (state.targetSectionTitle) {
      const targetNorm = norm(state.targetSectionTitle);
      const headings = Array.from(container.querySelectorAll('h1, h2, h3'));
      const matchedHeading = headings.find((h) => norm(h.textContent).includes(targetNorm));
      if (matchedHeading) {
        matchedHeading.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    const marks = container.querySelectorAll('mark.sau-hit');
    if (marks.length) marks[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 60);
}

window.jumpToHit = (delta) => {
  const container = document.getElementById('reader-content');
  if (!container) return;
  const marks = container.querySelectorAll('mark.sau-hit');
  if (!marks.length) return;
  state.currentHitIndex = (state.currentHitIndex + delta + marks.length) % marks.length;
  marks.forEach((m, i) => { m.style.outline = i === state.currentHitIndex ? '2px solid #38bdf8' : 'none'; });
  marks[state.currentHitIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
  const counter = document.getElementById('hit-counter');
  if (counter) counter.textContent = `${state.currentHitIndex + 1} / ${marks.length}`;
};

window.selectFlow = (flowId) => {
  state.selectedFlowId = flowId;
  state.selectedStepIndex = 0;
  pushNav();
  render();
};

window.selectFlowStep = (idx) => {
  const flow = FLOWS.find((f) => f.id === state.selectedFlowId) || FLOWS[0];
  if (!flow) return;
  state.selectedStepIndex = Math.max(0, Math.min(flow.nodes.length - 1, idx));
  pushNav();
  render();
  setTimeout(() => {
    const panel = document.getElementById('flow-evidence-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 40);
};

// ---------------- RENDER ROUTER ----------------

function render() {
  document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === state.mode));
  renderSpotlight();
  if (state.mode === 'edt') return renderEdtDiagramView();
  if (state.mode === 'search') return renderSearchView();
  if (state.mode === 'flow') return renderFlowView();
  return renderReaderView();
}

// ---------------- SPOTLIGHT / MODO EXPOSICIÓN DE CARTA EDT ----------------

function applyPdtFocusToSpotlight(mdEl, pdtCode, item) {
  const banner = document.getElementById('spotlight-filter-banner');
  if (!mdEl || !banner) return;
  if (!pdtCode || item.isPdt) {
    banner.innerHTML = '';
    return;
  }

  const rx = makePdtRegex(pdtCode);
  let totalItems = 0;
  let shownItems = 0;
  let didFilter = false;

  if (state.pdtFilterActive) {
    // 1. Filtrar tablas anchas (Vista Fichas + Tabla Compacta)
    mdEl.querySelectorAll('.wide-table-box').forEach((box) => {
      const cards = Array.from(box.querySelectorAll('.wide-cards-list > .wide-row-card'));
      if (cards.length <= 1) return;

      const headerMatched = cards.filter((c) => {
        const hdr = c.querySelector('.wide-row-header') || c;
        return rx.test(hdr.textContent);
      });
      const matchedSet = new Set(
        headerMatched.length > 0 ? headerMatched : cards.filter((c) => rx.test(c.textContent))
      );

      if (matchedSet.size > 0 && matchedSet.size < cards.length) {
        cards.forEach((c) => {
          if (!matchedSet.has(c)) c.style.display = 'none';
        });

        // Filtrar también la tabla compacta interna
        const compactRows = Array.from(box.querySelectorAll('table tbody tr'));
        let inMatchedBlock = false;
        compactRows.forEach((tr) => {
          if (tr.classList.contains('table-section-row')) {
            inMatchedBlock = rx.test(tr.textContent);
            if (!inMatchedBlock) tr.style.display = 'none';
            return;
          }
          const primaryText = headerMatched.length > 0
            ? Array.from(tr.children).slice(0, 3).map((td) => td.textContent).join(' ')
            : tr.textContent;
          const rowHit = rx.test(primaryText) || (inMatchedBlock && !tr.children[0]?.textContent.trim());
          if (!rowHit) tr.style.display = 'none';
        });

        didFilter = true;
        totalItems += cards.length;
        shownItems += matchedSet.size;
      }
    });

    // 2. Filtrar tablas normales (< 8 cols) que no están dentro de .wide-table-box
    mdEl.querySelectorAll('table').forEach((table) => {
      if (table.closest('.wide-table-box')) return;
      const rows = Array.from(table.querySelectorAll('tbody tr'));
      const dataRows = rows.filter((tr) => !tr.classList.contains('table-section-row'));
      if (dataRows.length <= 1) return;

      const matchedRows = dataRows.filter((tr) => rx.test(tr.textContent));
      if (matchedRows.length > 0 && matchedRows.length < dataRows.length) {
        const matchedSet = new Set(matchedRows);
        dataRows.forEach((tr) => {
          if (!matchedSet.has(tr)) tr.style.display = 'none';
        });
        // Ocultar encabezados divisores vacíos
        let currentSection = null;
        let sectionHasVisible = false;
        rows.forEach((tr) => {
          if (tr.classList.contains('table-section-row')) {
            if (currentSection && !sectionHasVisible) currentSection.style.display = 'none';
            currentSection = tr;
            sectionHasVisible = false;
          } else if (tr.style.display !== 'none') {
            sectionHasVisible = true;
          }
        });
        if (currentSection && !sectionHasVisible) currentSection.style.display = 'none';

        didFilter = true;
        totalItems += dataRows.length;
        shownItems += matchedRows.length;
      }
    });
  }

  if (didFilter) {
    banner.innerHTML = `
      <div class="mt-4 px-4 py-2.5 rounded-xl surface-elevated border bd-main flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="tx-sec">
          Enfoque <strong class="tx-accent">${escapeHtml(pdtCode)}</strong>: mostrando <strong class="tx-main">${shownItems} de ${totalItems}</strong> registros de esta sección.
        </span>
        <button onclick="togglePdtFilter()" class="btn-ghost px-3 py-1 rounded-lg font-semibold tx-main">
          Mostrar sección completa
        </button>
      </div>`;
  } else if (!state.pdtFilterActive) {
    banner.innerHTML = `
      <div class="mt-4 px-4 py-2.5 rounded-xl surface-elevated border bd-main flex flex-wrap items-center justify-between gap-2 text-xs">
        <span class="tx-sec">Mostrando sección completa (filtro <strong class="tx-main">${escapeHtml(pdtCode)}</strong> desactivado).</span>
        <button onclick="togglePdtFilter()" class="btn-primary px-3 py-1 rounded-lg font-semibold">
          Filtrar solo ${escapeHtml(pdtCode)}
        </button>
      </div>`;
  } else {
    banner.innerHTML = '';
  }
}

window.jumpToSpotlightSection = (secIdx) => {
  const el = document.getElementById(`spotlight-sec-${secIdx}`);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

function getSpotlightBundle(doc, matchedSection) {
  if (!doc || !doc.sections.length) return { sections: [], summaryTitle: doc ? doc.title : '' };

  const pickByTitle = (hints) => {
    const picked = [];
    hints.forEach(([hint, shortLabel]) => {
      const h = norm(hint);
      const sec = doc.sections.find((s) => norm(s.title).includes(h) && !picked.some((p) => p.sec === s));
      if (sec) picked.push({ sec, shortLabel });
    });
    return picked;
  };

  // ISII-011: mostrar siempre la historia completa (Matriz + Roles externos + Brechas + Plan de Mejora + Eficacia + A10/A13 + Matriz v1.1)
  if (doc.id === '21463042') {
    const picked = pickByTitle([
      ['Alcance y criterios', 'Alcance'],
      ['1. Competencia necesaria', '4 Pilares'],
      ['Matriz de competencias del equipo', 'Matriz Equipo'],
      ['Matriz de competencias de roles externos', 'Roles Externos'],
      ['Brechas detectadas', 'Brechas'],
      ['2. Plan de Mejora', 'Plan A01–A12'],
      ['Evaluación de la eficacia', 'Eficacia'],
      ['Resultado de la evaluación', 'Resultado'],
      ['Acciones condicionales y nuevas', 'A10/A13 y Costo'],
      ['Matriz reevaluada', 'Matriz v1.1'],
      ['Conclusión', 'Conclusión'],
    ]);
    if (picked.length) {
      return {
        sections: picked,
        summaryTitle: 'Matriz de Competencia, Brechas, Plan de Mejora y Eficacia (v1.1)',
      };
    }
  }

  // TP2 Bis (Comunicaciones): mostrar canales + tabla de partes interesadas juntas
  if (doc.id === '426002') {
    const picked = pickByTitle([
      ['Comunicaciones', 'Canales de Comunicación'],
      ['partes interesadas', 'Partes Interesadas'],
    ]);
    if (picked.length > 1) {
      return { sections: picked, summaryTitle: 'Canales de Comunicación y Partes Interesadas' };
    }
  }

  // TP2 Acta en Rama 1.1: Director + Responsabilidades/Autoridad + Sponsor
  if (doc.id === '360455' && matchedSection && norm(matchedSection.title).includes('1 - director')) {
    const slice = doc.sections.slice(2, 7);
    if (slice.length > 1) {
      const labels = ['Director', 'Responsabilidades', 'Autoridad PM', 'Sponsor', 'Autoridad Sponsor'];
      return {
        sections: slice.map((sec, i) => ({ sec, shortLabel: labels[i] || sec.title })),
        summaryTitle: '1. Director del Proyecto y 2. Patrocinador (Sponsor)',
      };
    }
  }

  // ISII-012 en Rama 1.6: Transición, Operación, Mantenimiento (ISO 12207) + ISO 20000-1
  if (doc.id === '21495810' && matchedSection && norm(matchedSection.title).includes('3. procesos de transicion')) {
    const picked = pickByTitle([
      ['3. Procesos de Transición', 'ISO 12207'],
      ['Transición del software', 'Transición'],
      ['Operación del software', 'Operación'],
      ['Mantenimiento del software', 'Mantenimiento'],
      ['2. Operación y gobernanza', 'ISO 20000-1'],
    ]);
    if (picked.length > 1) {
      return { sections: picked, summaryTitle: 'ISO/IEC 12207 (Transición, Operación, Mantenimiento) e ISO 20000-1' };
    }
  }

  return {
    sections: matchedSection ? [{ sec: matchedSection, shortLabel: matchedSection.title }] : [],
    summaryTitle: matchedSection ? matchedSection.title : doc.title,
  };
}

function renderSpotlight() {
  const root = document.getElementById('spotlight-root');
  if (!root) return;
  if (!state.spotlightOpen || state.mode !== 'edt') {
    root.innerHTML = '';
    document.body.style.overflow = '';
    return;
  }

  const branch = EDT_BRANCHES.find((b) => b.id === state.selectedBranchId) || EDT_BRANCHES[0];
  const seq = getBranchSequence(branch, state.selectedPdtCode);
  const idx = Math.max(0, seq.findIndex((s) => s.key === state.selectedEdtNodeKey));
  const item = seq[idx] || seq[0];
  const prevItem = idx > 0 ? seq[idx - 1] : null;
  const nextItem = idx < seq.length - 1 ? seq[idx + 1] : null;

  const doc = getDocById(item.docId);
  const matchedSection = findBestSectionForItem(doc, item, state.selectedPdtCode);
  const bundle = getSpotlightBundle(doc, matchedSection);
  const isMultiSection = bundle.sections.length > 1;

  const renderedSectionsHtml = isMultiSection
    ? bundle.sections
        .map(
          (entry, sIdx) => `
          <section id="spotlight-sec-${sIdx}" class="${sIdx > 0 ? 'mt-8 pt-6 border-t bd-main' : ''}">
            <h2 class="!mt-0">${escapeHtml(entry.sec.title)}</h2>
            ${renderMarkdown(entry.sec.text, '')}
          </section>`
        )
        .join('')
    : renderMarkdown(matchedSection ? matchedSection.text : doc.markdown, '');

  const jumpBarHtml = isMultiSection
    ? `
      <div class="mt-4 flex flex-wrap items-center gap-1.5">
        <span class="text-xs font-bold uppercase tracking-wider tx-muted mr-1">Ir a:</span>
        ${bundle.sections
          .map(
            (entry, sIdx) => `
          <button onclick="jumpToSpotlightSection(${sIdx})"
            class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold transition">
            ${escapeHtml(entry.shortLabel)}
          </button>`
          )
          .join('')}
      </div>`
    : '';

  document.body.style.overflow = 'hidden';
  root.innerHTML = `
    <div class="spotlight-backdrop" onclick="if (event.target === this) closeSpotlight()">
      <div class="spotlight-card">
        <!-- Header barra de exposición -->
        <div class="surface-elevated border-x-0 border-t-0 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${branch.code}</span>
            ${
              state.selectedPdtCode
                ? `<span class="px-2.5 py-1 rounded-lg badge-green text-xs font-bold">PDT ${escapeHtml(state.selectedPdtCode)}</span>
                   <button onclick="focusSpotlightPdt(null)" class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold">Ver toda la rama</button>`
                : item.isPdt
                  ? `<button onclick="focusSpotlightPdt('${item.pdtCode}')" class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold tx-accent">Enfocar secuencia en ${item.pdtCode}</button>`
                  : ''
            }
            <span class="px-2.5 py-1 rounded-lg badge-blue text-xs font-bold">${doc.code}</span>
            <span class="text-xs font-semibold tx-muted">Paso ${idx + 1} de ${seq.length} · ${item.stageLabel}</span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button onclick="stepBranchSpotlight(-1)" ${!prevItem ? 'disabled' : ''}
              class="btn-ghost px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-35 transition">
              ← Anterior
            </button>
            <button onclick="stepBranchSpotlight(1)" ${!nextItem ? 'disabled' : ''}
              class="btn-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-35 transition">
              Siguiente →
            </button>
            <button onclick="closeSpotlight()" title="Volver al diagrama (Esc o botón Atrás del mouse)"
              class="btn-ghost px-3 py-1.5 rounded-xl text-xs font-bold transition ml-1">
              ✕ Diagrama
            </button>
          </div>
        </div>

        <!-- Contenido scrolleable -->
        <div id="spotlight-scroll-body" class="spotlight-scroll">
          <div class="flex flex-wrap items-start justify-between gap-4 pb-4 border-b bd-main">
            <div>
              <h2 class="text-2xl sm:text-3xl font-bold tx-main leading-tight">${item.label}</h2>
              <p class="text-sm tx-sec mt-1">
                Documento: <strong class="tx-main">${doc.title}</strong> · Sección: <strong class="tx-accent">${escapeHtml(bundle.summaryTitle)}</strong>
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="openDocAt('${doc.id}', '', '${escapeHtml(matchedSection ? matchedSection.title : '').replace(/'/g, "\\'")}')"
                class="btn-primary px-4 py-2 rounded-xl text-sm font-semibold transition">
                Documento completo →
              </button>
              <a href="${doc.url}" target="_blank" class="btn-ghost px-3.5 py-2 rounded-xl text-sm font-semibold transition">
                Confluence ↗
              </a>
            </div>
          </div>

          <!-- Guía rápida para el expositor -->
          <div class="mt-4 p-4 rounded-xl surface-elevated border-l-4" style="border-left-color: var(--accent);">
            <div class="text-xs font-bold uppercase tracking-wider tx-accent mb-1">Qué explicar en este punto</div>
            <div class="text-base font-semibold tx-main">${escapeHtml(item.detail || item.label)}</div>
            <div class="text-sm tx-sec mt-1">${escapeHtml(item.stageCue)}</div>
          </div>

          ${jumpBarHtml}
          <div id="spotlight-filter-banner"></div>

          <!-- Sección teórica real de Confluence -->
          <div id="spotlight-md" class="md-body mt-5">
            ${renderedSectionsHtml}
          </div>
        </div>

        <!-- Footer: siguiente paso conectado -->
        <div class="surface-subtle border-x-0 border-b-0 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="tx-muted">
            ${prevItem ? `Anterior: <button onclick="stepBranchSpotlight(-1)" class="tx-sec hover:underline font-semibold">${prevItem.docCode} — ${prevItem.label}</button>` : 'Inicio del recorrido'}
          </div>
          <div>
            ${
              nextItem
                ? `<button onclick="stepBranchSpotlight(1)" class="tx-accent hover:underline font-bold">Siguiente conexión: ${nextItem.docCode} — ${nextItem.label} →</button>`
                : `<button onclick="closeSpotlight()" class="tx-accent hover:underline font-bold">✓ Fin del recorrido · Volver al diagrama</button>`
            }
          </div>
        </div>
      </div>
    </div>
  `;

  const mdEl = document.getElementById('spotlight-md');
  enhanceWideTables(mdEl);
  applyPdtFocusToSpotlight(mdEl, state.selectedPdtCode, item);
  const scrollEl = document.getElementById('spotlight-scroll-body');
  if (scrollEl) scrollEl.scrollTop = 0;
}

// ---------------- VIEW 0: DIAGRAMA INTERACTIVO DE LAS 6 RAMAS EDT ----------------

function drawEdtConnectors() {
  const wrap = document.getElementById('edt-diagram-wrap');
  const svg = document.getElementById('edt-svg-lines');
  if (!wrap || !svg) return;
  if (window.innerWidth < 1024) { svg.innerHTML = ''; return; }

  const styles = getComputedStyle(document.documentElement);
  const idleColor = styles.getPropertyValue('--line-idle').trim() || '#475569';
  const activeColor = styles.getPropertyValue('--line-active').trim() || '#38bdf8';

  const wrapRect = wrap.getBoundingClientRect();
  svg.setAttribute('width', wrapRect.width);
  svg.setAttribute('height', wrapRect.height);

  const centerEl = document.getElementById('edt-node-center');
  if (!centerEl) return;

  const rel = (r) => ({
    left: r.left - wrapRect.left,
    right: r.right - wrapRect.left,
    top: r.top - wrapRect.top,
    bottom: r.bottom - wrapRect.top,
    cy: r.top - wrapRect.top + r.height / 2,
  });

  const c = rel(centerEl.getBoundingClientRect());
  const activeKey = state.selectedEdtNodeKey || 'center';
  const isCenterActive = activeKey === 'center' || activeKey.startsWith('pdt-');
  const paths = [];

  const addCurve = (x1, y1, x2, y2, isActive) => {
    const dx = Math.abs(x2 - x1) * 0.48;
    const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
    paths.push(
      `<path d="${d}" fill="none" stroke="${isActive ? activeColor : idleColor}" stroke-width="${isActive ? 2.8 : 1.7}" stroke-linecap="round" opacity="${isActive ? 1 : 0.75}" />`
    );
  };

  wrap.querySelectorAll('[data-edt-group="origin"]').forEach((el) => {
    const r = rel(el.getBoundingClientRect());
    addCurve(r.right, r.cy, c.left, c.cy, activeKey === el.dataset.edtKey || isCenterActive);
  });

  const planningEls = Array.from(wrap.querySelectorAll('[data-edt-group="planning"]'));
  planningEls.forEach((el) => {
    const r = rel(el.getBoundingClientRect());
    addCurve(c.right, c.cy, r.left, r.cy, activeKey === el.dataset.edtKey || isCenterActive);
  });

  const govEls = Array.from(wrap.querySelectorAll('[data-edt-group="governance"]'));
  if (planningEls.length && govEls.length) {
    const planRightX = rel(planningEls[0].getBoundingClientRect()).right;
    const planTop = rel(planningEls[0].getBoundingClientRect()).top;
    const planBottom = rel(planningEls[planningEls.length - 1].getBoundingClientRect()).bottom;
    const planMidY = (planTop + planBottom) / 2;
    govEls.forEach((el) => {
      const r = rel(el.getBoundingClientRect());
      addCurve(planRightX, planMidY, r.left, r.cy, activeKey === el.dataset.edtKey);
    });
  }

  svg.innerHTML = paths.join('');
}

function renderEdtDiagramView() {
  const main = document.getElementById('app-main');
  const branch = EDT_BRANCHES.find((b) => b.id === state.selectedBranchId) || EDT_BRANCHES[0];
  const activePdt = state.selectedPdtCode ? branch.pdts.find((p) => p.code === state.selectedPdtCode) : null;
  const seq = getBranchSequence(branch, state.selectedPdtCode);
  const defaultPdtKey = `pdt-${activePdt ? activePdt.code : branch.pdts[0].code}`;
  const isCenterActive = state.selectedEdtNodeKey === 'center' || state.selectedEdtNodeKey.startsWith('pdt-');

  main.innerHTML = `
    <div class="space-y-5">
      <!-- 6-Branch Selector + Sub-rama / PDT Filter -->
      <div class="surface rounded-2xl p-5 sm:p-6">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-wider tx-accent">Presentación Interactiva · 6 Ramas y 19 Paquetes EDT</span>
            <h1 class="text-2xl sm:text-3xl font-bold tx-main tracking-tight mt-0.5">Elegí una rama o un paquete puntual y exponelo paso a paso</h1>
          </div>
          <button onclick="startBranchTour()"
            class="btn-primary px-5 py-2.5 rounded-xl text-sm font-bold shadow transition flex items-center gap-2 shrink-0">
            <span>▶ Exponer ${activePdt ? `PDT ${activePdt.code}` : branch.code} paso a paso (${seq.length} cartas)</span>
          </button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          ${EDT_BRANCHES.map((b) => {
            const active = b.id === branch.id;
            return `
            <button onclick="selectEdtBranch('${b.id}')"
              class="text-left p-3.5 rounded-xl border-2 transition ${
                active
                  ? 'border-sky-400 bg-blue-700 text-white shadow-md'
                  : 'surface-elevated hover:border-sky-400 tx-main'
              }">
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-bold uppercase ${active ? 'text-sky-200' : 'tx-accent'}">${b.code}</span>
                <span class="text-xs font-semibold ${active ? 'text-blue-100' : 'tx-muted'}">${b.hoursBase} h</span>
              </div>
              <div class="text-sm font-bold leading-snug mt-1 line-clamp-2">${b.title}</div>
              <div class="text-xs mt-1.5 ${active ? 'text-blue-100' : 'tx-sec'}">${b.budget}</div>
            </button>`;
          }).join('')}
        </div>

        <!-- Selector rápido de paquete específico dentro de la rama (ej. 1.1.1 / 1.1.2 / 1.1.3) -->
        <div class="mt-4 pt-3.5 border-t bd-main flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold uppercase tracking-wider tx-muted mr-1">Enfoque secuencial:</span>
          <button onclick="selectEdtPdt(null)"
            class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${!activePdt ? 'btn-primary' : 'btn-ghost'}">
            Toda la ${branch.code} (${branch.pdts.length} PDTs)
          </button>
          ${branch.pdts
            .map((p) => {
              const isSel = activePdt && activePdt.code === p.code;
              return `
              <button onclick="selectEdtPdt('${p.code}')"
                class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${isSel ? 'btn-primary' : 'btn-ghost'}">
                ${p.code} · ${p.name}
              </button>`;
            })
            .join('')}
        </div>
      </div>

      <!-- INTERACTIVE 4-STAGE VISUAL DIAGRAM -->
      <div class="surface rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div class="flex flex-wrap items-center gap-2.5">
            <span class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${activePdt ? `PDT ${activePdt.code}` : branch.code}</span>
            <h2 class="text-xl font-bold tx-main">${activePdt ? activePdt.name : branch.title}</h2>
          </div>
          <div class="text-sm tx-sec">
            ${
              activePdt
                ? `Paquete <strong class="tx-main">${activePdt.code}</strong> · ${activePdt.hours} · ${activePdt.dates} · Responsable rama: <strong class="tx-main">${branch.owner}</strong>`
                : `Responsable: <strong class="tx-main">${branch.owner}</strong> · ${branch.hoursBase} h (+${branch.hoursRisk} h riesgo) · ${branch.budget}`
            }
          </div>
        </div>

        <div id="edt-diagram-wrap" class="relative">
          <svg id="edt-svg-lines" class="hidden lg:block absolute inset-0 pointer-events-none z-0"></svg>

          <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <!-- Col 1: Origen -->
            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">1. Origen y Definición</div>
              ${branch.origin
                .map((n, i) => {
                  const key = `origin-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="origin" data-edt-key="${key}" onclick="openEdtCard('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-amber">${n.docCode}</span>
                      <span class="text-xs tx-accent font-semibold">Exponer ↗</span>
                    </div>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>

            <!-- Col 2: Center Hub — Rama EDT -->
            <div class="lg:col-span-3">
              <div class="text-xs font-bold uppercase tracking-wider tx-accent px-1 mb-2.5">2. Rama EDT (Eje)</div>
              <div id="edt-node-center" onclick="openEdtCard('${defaultPdtKey}')"
                style="background: var(--hub-bg);"
                class="cursor-pointer rounded-2xl border-2 p-5 text-white transition ${
                  isCenterActive ? 'border-sky-400 shadow-lg ring-4 ring-sky-400/20' : 'border-slate-600 hover:border-sky-400'
                }">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-sky-300">${branch.code} · TP5</span>
                  <span class="text-xs font-semibold bg-white/15 px-2.5 py-0.5 rounded-full">${branch.hoursBase} h</span>
                </div>
                <h3 class="text-lg font-bold mt-1.5 leading-snug">${branch.title}</h3>
                <div class="text-xs text-slate-300 mt-1">Presupuesto: <strong class="text-white">${branch.budget}</strong></div>

                <div class="mt-4 pt-3 border-t border-white/15 space-y-2">
                  <div class="text-xs font-semibold text-slate-300">Paquetes (clic para exponer en secuencia):</div>
                  ${branch.pdts
                    .map((p) => {
                      const isFocused = activePdt && activePdt.code === p.code;
                      const isDimmed = activePdt && activePdt.code !== p.code;
                      const isCurrentCard = state.selectedEdtNodeKey === `pdt-${p.code}`;
                      return `
                    <div onclick="event.stopPropagation(); openEdtCard('pdt-${p.code}')"
                      style="background: ${isFocused ? 'rgba(29, 78, 216, 0.45)' : 'var(--hub-card)'};"
                      class="p-2.5 rounded-xl border transition text-left ${
                        isFocused || isCurrentCard
                          ? 'border-sky-400'
                          : 'border-transparent hover:border-sky-400/70'
                      } ${isDimmed ? 'opacity-55 hover:opacity-100' : ''}">
                      <div class="flex items-center justify-between text-xs font-bold gap-2">
                        <span class="text-sky-200">${p.code}</span>
                        <span class="text-sky-300 font-semibold">${p.hours} · Exponer ↗</span>
                      </div>
                      <div class="text-xs text-slate-100 mt-0.5 leading-snug font-medium">${p.name}</div>
                      <div class="text-[11px] text-slate-300 mt-0.5">${p.dates}</div>
                    </div>`;
                    })
                    .join('')}
                </div>
              </div>
            </div>

            <!-- Col 3: Planificación -->
            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">3. Planificación y Matrices</div>
              ${branch.planning
                .map((n, i) => {
                  const key = `planning-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="planning" data-edt-key="${key}" onclick="openEdtCard('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-blue">${n.docCode}</span>
                      <span class="text-xs tx-accent font-semibold">Exponer ↗</span>
                    </div>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>

            <!-- Col 4: Calidad, Cambios y Personas -->
            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">4. Calidad, Cambios y Personas</div>
              ${branch.governance
                .map((n, i) => {
                  const key = `governance-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="governance" data-edt-key="${key}" onclick="openEdtCard('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-green">${n.docCode}</span>
                      <span class="text-xs tx-accent font-semibold">Exponer ↗</span>
                    </div>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  requestAnimationFrame(drawEdtConnectors);
}

// ---------------- VIEW 1: BUSCADOR CON BARRAS COLAPSABLES POR DOCUMENTO ----------------

function renderSearchView() {
  const main = document.getElementById('app-main');
  const groups = searchGroupedByDoc(state.query);
  const totalSections = groups.reduce((acc, g) => acc + g.totalMatches, 0);

  // Cuando cambia la búsqueda: si hay 1 solo documento se abre; si hay varios arrancan colapsados en barras para ver todos de un vistazo
  if (state.query !== state.lastSearchQuery) {
    state.lastSearchQuery = state.query;
    state.expandedSearchDocs.clear();
    if (groups.length === 1) {
      state.expandedSearchDocs.add(groups[0].doc.id);
    }
  }

  main.innerHTML = `
    <div class="space-y-5">
      <div class="surface rounded-2xl p-6">
        <h1 class="text-2xl sm:text-3xl font-bold tx-main tracking-tight">Buscador rápido para defensa del proyecto</h1>
        <p class="text-sm tx-sec mt-1">Cada documento aparece como una <strong class="tx-main">barra desplegable</strong> para ver de un vistazo en qué documentos aparece tu búsqueda y abrir solo el que necesitás.</p>

        <div class="mt-4 flex flex-wrap gap-2">
          ${QUICK_CHIPS.map(
            (c) => `<button onclick="runQuickSearch('${c.q}')"
              class="px-3.5 py-1.5 rounded-full text-sm font-medium transition ${
                norm(state.query) === norm(c.q) ? 'btn-primary' : 'btn-ghost'
              }">${c.label}</button>`
          ).join('')}
        </div>
      </div>

      ${
        !state.query.trim()
          ? `
        <div class="surface rounded-2xl p-6">
          <h2 class="text-lg font-bold tx-main mb-4">Mapa completo de los ${DOCS.length} documentos de Confluence</h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            ${DOCS.map(
              (d) => `
              <button onclick="openDocAt('${d.id}', '', '')" class="btn-ghost text-left p-4 rounded-xl transition">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold tx-accent uppercase tracking-wider">${d.code}</span>
                  <span class="text-xs tx-muted">${d.sections.length} secciones</span>
                </div>
                <div class="text-base font-semibold tx-main mt-1">${d.shortTitle}</div>
                <div class="text-xs tx-sec mt-0.5">${d.phase}</div>
              </button>`
            ).join('')}
          </div>
        </div>`
          : `
        <div class="space-y-3">
          <!-- Barra de control: Expandir / Contraer todos -->
          <div class="surface-elevated rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-sm sm:text-base font-semibold tx-sec">
              Encontrado en <span class="tx-main font-bold">${groups.length} documento(s)</span> (${totalSections} secciones) para <span class="tx-accent font-bold">"${escapeHtml(state.query)}"</span>
            </h2>
            <div class="flex flex-wrap items-center gap-2">
              ${
                groups.length > 0
                  ? `<button onclick="expandAllSearchDocs()" class="btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold">Expandir todos</button>
                     <button onclick="collapseAllSearchDocs()" class="btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold">Ocultar todos</button>`
                  : ''
              }
              <button onclick="runQuickSearch('')" class="text-xs tx-accent hover:underline font-semibold ml-1">Limpiar</button>
            </div>
          </div>

          ${
            groups.length === 0
              ? '<div class="surface rounded-2xl p-8 text-center tx-sec">No se encontraron coincidencias. Probá con otro término o código (ej. <code>RS-01</code>, <code>geofencing</code>, <code>Hostinger</code>).</div>'
              : groups
                  .map((g) => {
                    const isOpen = state.expandedSearchDocs.has(g.doc.id);
                    return `
                <div class="surface rounded-2xl overflow-hidden">
                  <!-- Barra colapsable del documento -->
                  <div onclick="toggleSearchDoc('${g.doc.id}')"
                    class="surface-elevated border-0 px-5 py-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:brightness-110 transition">
                    <div class="flex flex-wrap items-center gap-3">
                      <svg class="w-4 h-4 tx-accent accordion-chevron ${isOpen ? 'open' : ''}" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
                      </svg>
                      <span class="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${g.doc.code}</span>
                      <span class="text-base sm:text-lg font-bold tx-main">${g.doc.shortTitle}</span>
                      <span class="px-2.5 py-0.5 rounded-full badge-blue text-xs font-semibold">
                        ${g.totalMatches} ${g.totalMatches === 1 ? 'coincidencia' : 'coincidencias'}
                      </span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="text-xs tx-muted font-medium">${isOpen ? 'Ocultar coincidencias' : 'Ver coincidencias'}</span>
                      <button onclick="event.stopPropagation(); openDocAt('${g.doc.id}', '${escapeHtml(state.query).replace(/'/g, "\\'")}', '')"
                        class="btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold tx-accent">
                        Abrir doc →
                      </button>
                    </div>
                  </div>

                  <!-- Lista de coincidencias dentro de este documento (oculta hasta expandir) -->
                  ${
                    isOpen
                      ? `<div class="divide-y bd-main border-t bd-main">
                          ${g.matches
                            .map(
                              (m) => `
                            <div onclick="openDocAt('${g.doc.id}', '${escapeHtml(state.query).replace(/'/g, "\\'")}', '${escapeHtml(m.sectionTitle).replace(/'/g, "\\'")}')"
                              class="px-6 py-4 hover:bg-sky-500/10 cursor-pointer transition">
                              <div class="flex items-center justify-between gap-2 mb-1">
                                <span class="text-sm font-semibold tx-main">${highlightHtmlText(escapeHtml(m.sectionTitle), state.query)}</span>
                                <span class="text-xs font-semibold tx-accent shrink-0">Ir a sección →</span>
                              </div>
                              <p class="text-sm tx-sec leading-relaxed">${highlightHtmlText(escapeHtml(m.snippet), state.query)}</p>
                            </div>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>`;
                  })
                  .join('')
          }
        </div>`
      }
    </div>
  `;
}

// ---------------- VIEW 2: CASOS PUNTUALES POR PDT ----------------

function renderFlowView() {
  const main = document.getElementById('app-main');
  const flow = FLOWS.find((f) => f.id === state.selectedFlowId) || FLOWS[0];
  const node = flow.nodes[state.selectedStepIndex] || flow.nodes[0];
  const doc = getDocById(node.docId);
  const matchedSection = findBestSection(doc, '', node.highlight);

  main.innerHTML = `
    <div class="space-y-6">
      <div class="surface rounded-2xl p-6">
        <div class="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-wider tx-accent">${flow.badge}</span>
            <h1 class="text-2xl sm:text-3xl font-bold tx-main tracking-tight mt-0.5">${flow.title}</h1>
            <p class="text-sm tx-sec mt-1">${flow.subtitle}</p>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="selectFlowStep(${state.selectedStepIndex - 1})" ${state.selectedStepIndex === 0 ? 'disabled' : ''}
              class="btn-ghost px-4 py-2 rounded-xl disabled:opacity-40 text-sm font-semibold">← Anterior</button>
            <span class="text-sm font-semibold tx-sec px-2 tabular-nums">${state.selectedStepIndex + 1} / ${flow.nodes.length}</span>
            <button onclick="selectFlowStep(${state.selectedStepIndex + 1})" ${state.selectedStepIndex === flow.nodes.length - 1 ? 'disabled' : ''}
              class="btn-primary px-4 py-2 rounded-xl disabled:opacity-40 text-sm font-semibold">Siguiente →</button>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 pt-3 border-t bd-main">
          ${FLOWS.map(
            (f) => `<button onclick="selectFlow('${f.id}')"
              class="px-4 py-2 rounded-xl text-sm font-semibold transition ${f.id === flow.id ? 'btn-primary' : 'btn-ghost'}">${f.title}</button>`
          ).join('')}
        </div>
      </div>

      <div class="surface rounded-2xl p-6">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          ${flow.nodes
            .map((n, idx) => {
              const isActive = idx === state.selectedStepIndex;
              return `
              <button onclick="selectFlowStep(${idx})"
                class="flow-node w-full text-left p-4 rounded-2xl transition flex flex-col justify-between ${isActive ? 'active' : ''}">
                <div>
                  <div class="flex items-center justify-between gap-2 mb-2">
                    <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold ${
                      isActive ? 'bg-blue-600 text-white' : 'badge-blue'
                    }">${String(n.step).padStart(2, '0')}</span>
                    <span class="text-xs font-semibold badge-blue px-2 py-0.5 rounded-md truncate">${n.docCode}</span>
                  </div>
                  <div class="text-sm font-bold tx-main leading-snug">${n.title}</div>
                  <p class="text-xs tx-sec mt-1.5 leading-relaxed">${n.summary}</p>
                </div>
                <div class="mt-3 pt-2 border-t bd-main flex items-center justify-between text-xs">
                  <span class="tx-muted font-medium">${n.tag}</span>
                  <span class="font-semibold ${isActive ? 'tx-accent' : 'tx-sec'}">${isActive ? 'Viendo abajo ↓' : 'Ver teoría →'}</span>
                </div>
              </button>`;
            })
            .join('')}
        </div>
      </div>

      <div id="flow-evidence-panel" class="surface rounded-2xl p-6 sm:p-8" style="border-width: 2px; border-color: var(--accent-border);">
        <div class="flex flex-wrap items-start justify-between gap-4 pb-5 border-b bd-main">
          <div>
            <div class="flex items-center gap-2.5">
              <span class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">Paso ${String(node.step).padStart(2, '0')}</span>
              <span class="px-3 py-1 rounded-lg badge-blue text-xs font-bold">${doc.code}</span>
              <span class="text-sm font-semibold tx-sec">${doc.title}</span>
            </div>
            <h2 class="text-2xl sm:text-3xl font-bold tx-main mt-2">${node.title}</h2>
            <p class="text-sm tx-sec mt-1">Sección exacta en Confluence: <strong class="tx-accent">${escapeHtml(matchedSection ? matchedSection.title : doc.title)}</strong></p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button onclick="openDocAt('${doc.id}', '', '${escapeHtml(matchedSection ? matchedSection.title : '').replace(/'/g, "\\'")}')"
              class="btn-primary px-4 py-2.5 rounded-xl text-sm font-semibold transition">
              Abrir documento completo →
            </button>
            <a href="${doc.url}" target="_blank" class="btn-ghost px-4 py-2.5 rounded-xl text-sm font-semibold transition">
              Confluence ↗
            </a>
          </div>
        </div>

        <div id="flow-evidence-md" class="md-body mt-6">
          ${renderMarkdown(matchedSection ? matchedSection.text : doc.markdown, '')}
        </div>
      </div>
    </div>
  `;

  enhanceWideTables(document.getElementById('flow-evidence-md'));
}

// ---------------- VIEW 3: LECTOR COMPLETO DE DOCUMENTOS ----------------

function renderReaderView() {
  const main = document.getElementById('app-main');
  const doc = getDocById(state.activeDocId);

  const phases = [];
  for (const d of DOCS) {
    let g = phases.find((p) => p.phase === d.phase);
    if (!g) { g = { phase: d.phase, items: [] }; phases.push(g); }
    g.items.push(d);
  }

  const renderedBody = renderMarkdown(doc.markdown, state.highlightTerm);
  const sidebarCol = state.readerSidebarOpen ? 'lg:col-span-3' : 'hidden';
  const articleCol = state.readerSidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12';

  main.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <aside class="${sidebarCol} surface rounded-2xl p-4 lg:sticky lg:top-24 max-h-[82vh] overflow-y-auto space-y-5">
        ${phases
          .map(
            (g) => `
          <div>
            <div class="text-xs font-bold tx-muted uppercase tracking-wider px-2.5 mb-2">${g.phase}</div>
            <div class="space-y-1">
              ${g.items
                .map(
                  (d) => `
                <button onclick="openDocAt('${d.id}', '', '')"
                  class="doc-item w-full text-left px-3 py-2 rounded-xl text-sm transition ${d.id === doc.id ? 'active' : ''}">
                  <span class="block text-xs font-bold ${d.id === doc.id ? 'tx-accent' : 'tx-muted'}">${d.code}</span>
                  <span class="block truncate">${d.shortTitle}</span>
                </button>`
                )
                .join('')}
            </div>
          </div>`
          )
          .join('')}
      </aside>

      <article class="${articleCol} surface rounded-2xl p-6 sm:p-8 min-w-0">
        <div class="flex flex-wrap items-start justify-between gap-4 pb-5 border-b bd-main">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg badge-blue text-xs font-bold">${doc.code}</span>
              <span class="text-xs tx-muted">${doc.phase} · ID ${doc.id}</span>
            </div>
            <h1 class="text-3xl sm:text-4xl font-bold tx-main tracking-tight mt-2">${doc.title}</h1>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="toggleReaderSidebar()" class="btn-ghost px-3.5 py-2 rounded-xl text-sm font-semibold transition">
              ${state.readerSidebarOpen ? '◧ Pantalla completa' : '◧ Mostrar índice'}
            </button>
            ${navIndex > 0 ? `<button onclick="navBack()" class="btn-ghost px-3.5 py-2 rounded-xl text-sm font-semibold transition">← Volver</button>` : ''}
            <a href="${doc.url}" target="_blank" class="btn-ghost px-4 py-2 rounded-xl text-sm font-semibold transition">
              Confluence ↗
            </a>
          </div>
        </div>

        ${
          state.highlightTerm
            ? `<div class="mt-4 px-4 py-2.5 rounded-xl badge-amber border bd-main text-sm flex flex-wrap items-center justify-between gap-2">
                <span>Resaltando: <strong>"${escapeHtml(state.highlightTerm)}"</strong> <span id="hit-counter" class="ml-2 font-mono text-xs"></span></span>
                <div class="flex items-center gap-2">
                  <button onclick="jumpToHit(-1)" class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold">↑ Anterior</button>
                  <button onclick="jumpToHit(1)" class="btn-ghost px-2.5 py-1 rounded-lg text-xs font-semibold">↓ Siguiente</button>
                  <button onclick="state.highlightTerm=''; state.targetSectionTitle=''; renderReaderView()" class="text-xs font-semibold underline ml-1">Quitar</button>
                </div>
              </div>`
            : ''
        }

        <div id="reader-content" class="md-body mt-6">
          ${renderedBody}
        </div>
      </article>
    </div>
  `;

  enhanceWideTables(document.getElementById('reader-content'));

  if (state.highlightTerm) {
    const count = document.querySelectorAll('#reader-content mark.sau-hit').length;
    const counter = document.getElementById('hit-counter');
    if (counter) counter.textContent = count > 0 ? `(1 / ${count})` : '(0 coincidencias)';
  }
}

// ---------------- GLOBAL EVENTS ----------------

let searchDebounce = null;
const searchInput = document.getElementById('global-search');
searchInput.addEventListener('input', (e) => {
  state.query = e.target.value;
  state.spotlightOpen = false;
  const wasSearch = state.mode === 'search';
  state.mode = 'search';
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => pushNav(wasSearch), 350);
  render();
});

window.addEventListener('resize', () => {
  if (state.mode === 'edt') drawEdtConnectors();
});

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchInput.focus();
    searchInput.select();
    return;
  }
  if (e.key === 'Escape' && state.spotlightOpen) {
    e.preventDefault();
    closeSpotlight();
    return;
  }
  if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); navBack(); return; }
  if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); navForward(); return; }

  if (document.activeElement !== searchInput) {
    if (state.mode === 'edt' && state.spotlightOpen) {
      if (e.key === 'ArrowRight') { e.preventDefault(); stepBranchSpotlight(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBranchSpotlight(-1); }
    } else if (state.mode === 'flow') {
      if (e.key === 'ArrowRight') selectFlowStep(state.selectedStepIndex + 1);
      if (e.key === 'ArrowLeft') selectFlowStep(state.selectedStepIndex - 1);
    }
  }
});

// Init font size, theme, history, and view
applyFontSize();
applyTheme();
pushNav();
render();

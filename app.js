// ============================================================================
// SAU UNViMe — Mapa EDT, Buscador Agrupado, Tema Proyector y Tablas Sin Scroll
// ============================================================================

const DOCS = window.SAU_DOCS || [];
const FLOWS = window.SAU_FLOWS || [];
const EDT_BRANCHES = window.SAU_EDT_BRANCHES || [];

const state = {
  mode: 'edt', // 'edt' | 'flow' | 'search' | 'reader'
  theme: localStorage.getItem('sau_theme') || 'dark', // 'dark' (default proyector) | 'light'
  fontSizePx: Number(localStorage.getItem('sau_font_px')) || 18,
  readerSidebarOpen: true,
  query: '',
  selectedBranchId: EDT_BRANCHES[0] ? EDT_BRANCHES[0].id : '1.1',
  selectedEdtNodeKey: 'center',
  selectedFlowId: FLOWS[0] ? FLOWS[0].id : null,
  selectedStepIndex: 0,
  activeDocId: DOCS[1] ? DOCS[1].id : (DOCS[0] ? DOCS[0].id : null),
  highlightTerm: '',
  targetSectionTitle: '',
  currentHitIndex: 0,
};

// ---------------- TEMA OSCURO (PROYECTOR) / CLARO ----------------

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
    selectedEdtNodeKey: state.selectedEdtNodeKey,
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
    a.selectedEdtNodeKey === b.selectedEdtNodeKey &&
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
  state.selectedEdtNodeKey = snap.selectedEdtNodeKey || 'center';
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

// ---------------- ADAPTADOR DE TABLAS ANCHAS (CERO SCROLL HORIZONTAL) ----------------

function enhanceWideTables(rootEl) {
  if (!rootEl) return;
  const tables = Array.from(rootEl.querySelectorAll('table'));

  tables.forEach((table, tIdx) => {
    const theadRow = table.querySelector('thead tr');
    const bodyRows = Array.from(table.querySelectorAll('tbody tr'));
    const colCount = theadRow ? theadRow.children.length : (bodyRows[0] ? bodyRows[0].children.length : 0);

    // En tablas normales (<= 7 columnas): evitar que columnas cortas (ID, Tipo, Prioridad, Estado, Costo, Fecha) se corten en varias líneas
    if (colCount < 8 && bodyRows.length > 0) {
      const ths = theadRow ? Array.from(theadRow.children) : [];
      for (let c = 0; c < colCount; c++) {
        const hText = ths[c] ? ths[c].textContent.trim() : '';
        const maxLen = Math.max(
          hText.length,
          ...bodyRows.map((tr) => (tr.children[c] ? tr.children[c].textContent.trim().length : 0))
        );
        if (maxLen > 0 && maxLen <= 16) {
          if (ths[c]) ths[c].classList.add('col-nowrap');
          bodyRows.forEach((tr) => {
            if (tr.children[c]) tr.children[c].classList.add('col-nowrap');
          });
        }
      }
      // Si igual desborda el ancho del contenedor (ej. con A+ muy grande), convertirla también a Vista Fichas
      const containerW = rootEl.clientWidth || window.innerWidth;
      if (table.scrollWidth <= containerW + 6) return;
    }
    if (bodyRows.length === 0) return;

    // Extraer encabezados combinando sub-encabezados si la primera fila del tbody es un subheader de Confluence
    let headers = theadRow ? Array.from(theadRow.children).map((th) => th.textContent.trim()) : [];
    let dataStartIdx = 0;

    // Detectar fila subheader típica (ej. TP8 / Tiempo / Costo / Adquisiciones)
    if (bodyRows.length > 1) {
      const firstCells = Array.from(bodyRows[0].children).map((td) => td.textContent.trim());
      const looksLikeSubHeader =
        firstCells.some((c) => /^(Código WBS|Responsables|Recursos|Planif\.|Del – al)$/i.test(c)) ||
        (headers.filter(Boolean).length < colCount - 2 && firstCells.filter(Boolean).length >= 3);
      if (looksLikeSubHeader) {
        headers = headers.map((h, i) => {
          const sub = firstCells[i] || '';
          if (h && sub && h !== sub) return `${h} · ${sub}`;
          return sub || h || `Col ${i + 1}`;
        });
        dataStartIdx = 1;
        // Verificar segunda subfila ("Del – al") en Adquisiciones
        if (bodyRows.length > 2) {
          const secondCells = Array.from(bodyRows[1].children).map((td) => td.textContent.trim());
          if (secondCells.some((c) => /Del – al/i.test(c))) dataStartIdx = 2;
        }
      }
    }
    headers = headers.map((h, i) => h || `Campo ${i + 1}`);

    // Construir contenedor adaptable con vista Fichas (default, sin scroll) + toggle a Tabla Compacta
    const wrapper = document.createElement('div');
    wrapper.className = 'wide-table-box';

    const toolbar = document.createElement('div');
    toolbar.className = 'wide-table-toolbar';
    toolbar.innerHTML = `
      <div class="flex items-center gap-2 text-xs font-semibold tx-sec">
        <span class="badge-blue px-2 py-0.5 rounded-md font-bold">${colCount} columnas</span>
        <span>Vista adaptada a pantalla completa (sin scroll horizontal)</span>
      </div>
      <button type="button" data-toggle-wide="${tIdx}"
        class="btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold transition">
        Ver como tabla compacta
      </button>
    `;

    const cardsList = document.createElement('div');
    cardsList.className = 'wide-cards-list';

    let lastFirstCol = '';
    for (let r = dataStartIdx; r < bodyRows.length; r++) {
      const cells = Array.from(bodyRows[r].children);
      const nonEmpty = cells
        .map((td, idx) => ({ idx, label: headers[idx] || `Col ${idx + 1}`, html: td.innerHTML.trim(), text: td.textContent.trim() }))
        .filter((c) => c.text && c.text !== '-' && c.text !== '—');

      if (!nonEmpty.length) continue;

      // Si solo tiene 1 o 2 celdas con texto y la primera está en negrita (ej. "1.4.2 Módulo Fichado QR" o "Subtotal"), es divisor de sección
      const isDivider =
        nonEmpty.length <= 2 &&
        (cells[0]?.querySelector('strong') || /^(Subtotal|TOTAL|Rama )/i.test(nonEmpty[0].text));

      const card = document.createElement('div');
      if (isDivider) {
        card.className = 'wide-row-card section-divider flex flex-wrap items-center justify-between gap-2';
        card.innerHTML = nonEmpty.map((c) => `<span>${c.html}</span>`).join(' <span class="tx-muted">·</span> ');
        cardsList.appendChild(card);
        continue;
      }

      card.className = 'wide-row-card';
      // Llevar el código WBS de fila anterior si está vacío (como en TP8)
      if (cells[0] && cells[0].textContent.trim()) {
        lastFirstCol = cells[0].textContent.trim();
      }

      // Cabecera de la ficha con los 2 primeros campos relevantes
      const headItems = nonEmpty.slice(0, 2);
      const restItems = nonEmpty.slice(2);
      const contextPrefix = !cells[0]?.textContent.trim() && lastFirstCol ? `<span class="badge-blue px-2 py-0.5 rounded text-xs font-bold">${escapeHtml(lastFirstCol)}</span>` : '';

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

    // Mover la tabla original dentro del wrapper (oculta inicialmente, con estilo compacto)
    const tableHolder = document.createElement('div');
    tableHolder.className = 'hidden p-3';
    table.classList.add('compact-grid');
    table.parentNode.insertBefore(wrapper, table);
    tableHolder.appendChild(table);
    wrapper.appendChild(toolbar);
    wrapper.appendChild(cardsList);
    wrapper.appendChild(tableHolder);

    const btn = toolbar.querySelector('button');
    btn.addEventListener('click', () => {
      const showingCards = !cardsList.classList.contains('hidden');
      if (showingCards) {
        cardsList.classList.add('hidden');
        tableHolder.classList.remove('hidden');
        btn.textContent = 'Ver como fichas (sin scroll)';
      } else {
        cardsList.classList.remove('hidden');
        tableHolder.classList.add('hidden');
        btn.textContent = 'Ver como tabla compacta';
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
  pushNav();
  render();
};

window.selectEdtBranch = (branchId) => {
  state.selectedBranchId = branchId;
  state.selectedEdtNodeKey = 'center';
  state.mode = 'edt';
  pushNav();
  render();
};

window.selectEdtNode = (nodeKey) => {
  state.selectedEdtNodeKey = nodeKey;
  pushNav();
  render();
  setTimeout(() => {
    const panel = document.getElementById('edt-evidence-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 40);
};

window.runQuickSearch = (q) => {
  state.query = q;
  document.getElementById('global-search').value = q;
  state.mode = 'search';
  pushNav();
  render();
};

window.openDocAt = (docId, highlightTerm = '', sectionTitle = '') => {
  state.activeDocId = String(docId);
  state.highlightTerm = highlightTerm || '';
  state.targetSectionTitle = sectionTitle || '';
  state.currentHitIndex = 0;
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
  if (state.mode === 'edt') return renderEdtDiagramView();
  if (state.mode === 'search') return renderSearchView();
  if (state.mode === 'flow') return renderFlowView();
  return renderReaderView();
}

// ---------------- VIEW 0: DIAGRAMA INTERACTIVO DE LAS 6 RAMAS EDT ----------------

function resolveSelectedEdtNode(branch) {
  const key = state.selectedEdtNodeKey || 'center';
  if (key === 'center') {
    return { ...branch.center, stageLabel: 'Paquetes de Trabajo (EDT)', detail: `${branch.hoursBase} h de desarrollo (+ ${branch.hoursRisk} h de riesgo) · Presupuesto ${branch.budget}` };
  }
  const [group, idxStr] = key.split('-');
  const idx = Number(idxStr);
  const list = branch[group];
  if (list && list[idx]) {
    const stageMap = { origin: 'Origen y Definición', planning: 'Planificación y Control', governance: 'Gobierno, Calidad y Personas' };
    return { ...list[idx], stageLabel: stageMap[group] || 'Documento relacionado' };
  }
  return { ...branch.center, stageLabel: 'Paquetes de Trabajo (EDT)', detail: '' };
}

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
    addCurve(r.right, r.cy, c.left, c.cy, activeKey === el.dataset.edtKey || activeKey === 'center');
  });

  const planningEls = Array.from(wrap.querySelectorAll('[data-edt-group="planning"]'));
  planningEls.forEach((el) => {
    const r = rel(el.getBoundingClientRect());
    addCurve(c.right, c.cy, r.left, r.cy, activeKey === el.dataset.edtKey || activeKey === 'center');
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
  const selected = resolveSelectedEdtNode(branch);
  const doc = getDocById(selected.docId);
  const matchedSection = findBestSection(doc, selected.sectionHint, selected.highlight);

  main.innerHTML = `
    <div class="space-y-6">
      <div class="surface rounded-2xl p-5 sm:p-6">
        <div class="mb-4">
          <span class="text-xs font-bold uppercase tracking-wider tx-accent">Mapa Integral de Relaciones · 6 Ramas EDT</span>
          <h1 class="text-2xl sm:text-3xl font-bold tx-main tracking-tight mt-0.5">Elegí una rama de la EDT y navegá toda su documentación</h1>
          <p class="text-sm tx-sec mt-1">Hacé clic en cualquier cuadrado del diagrama para ver su respaldo teórico abajo. Navegá atrás y adelante con los botones laterales del mouse.</p>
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
      </div>

      <div class="surface rounded-2xl p-5 sm:p-6 overflow-hidden">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div class="flex items-center gap-2.5">
            <span class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${branch.code}</span>
            <h2 class="text-lg font-bold tx-main">${branch.title}</h2>
          </div>
          <div class="text-sm tx-sec">
            Responsable: <strong class="tx-main">${branch.owner}</strong> · ${branch.hoursBase} h (+${branch.hoursRisk} h riesgo) · ${branch.budget}
          </div>
        </div>

        <div id="edt-diagram-wrap" class="relative">
          <svg id="edt-svg-lines" class="hidden lg:block absolute inset-0 pointer-events-none z-0"></svg>

          <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">1. Origen y Definición</div>
              ${branch.origin
                .map((n, i) => {
                  const key = `origin-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="origin" data-edt-key="${key}" onclick="selectEdtNode('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-amber">${n.docCode}</span>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>

            <div class="lg:col-span-3">
              <div class="text-xs font-bold uppercase tracking-wider tx-accent px-1 mb-2.5">2. Rama EDT (Eje)</div>
              <div id="edt-node-center" onclick="selectEdtNode('center')"
                style="background: var(--hub-bg);"
                class="cursor-pointer rounded-2xl border-2 p-5 text-white transition ${
                  state.selectedEdtNodeKey === 'center' ? 'border-sky-400 shadow-lg ring-4 ring-sky-400/20' : 'border-slate-600 hover:border-sky-400'
                }">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold uppercase tracking-wider text-sky-300">${branch.code} · TP5</span>
                  <span class="text-xs font-semibold bg-white/15 px-2.5 py-0.5 rounded-full">${branch.hoursBase} h</span>
                </div>
                <h3 class="text-lg font-bold mt-1.5 leading-snug">${branch.title}</h3>
                <div class="text-xs text-slate-300 mt-1">Presupuesto: <strong class="text-white">${branch.budget}</strong></div>

                <div class="mt-4 pt-3 border-t border-white/15 space-y-2">
                  <div class="text-xs font-semibold text-slate-300">Paquetes (clic para abrir PDT):</div>
                  ${branch.pdts
                    .map(
                      (p) => `
                    <div onclick="event.stopPropagation(); openDocAt('1179649', '', '${p.code}')"
                      style="background: var(--hub-card);"
                      class="p-2.5 rounded-xl hover:bg-blue-600 transition text-left">
                      <div class="flex items-center justify-between text-xs font-bold">
                        <span class="text-sky-200">${p.code}</span>
                        <span class="text-white">${p.hours}</span>
                      </div>
                      <div class="text-xs text-slate-100 mt-0.5 leading-snug">${p.name}</div>
                      <div class="text-[11px] text-slate-300 mt-0.5">${p.dates}</div>
                    </div>`
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">3. Planificación y Matrices</div>
              ${branch.planning
                .map((n, i) => {
                  const key = `planning-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="planning" data-edt-key="${key}" onclick="selectEdtNode('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-blue">${n.docCode}</span>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>

            <div class="lg:col-span-3 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wider tx-muted px-1">4. Calidad, Cambios y Personas</div>
              ${branch.governance
                .map((n, i) => {
                  const key = `governance-${i}`;
                  const act = state.selectedEdtNodeKey === key;
                  return `
                  <button data-edt-group="governance" data-edt-key="${key}" onclick="selectEdtNode('${key}')"
                    class="edt-node w-full text-left p-3.5 rounded-xl transition ${act ? 'active' : ''}">
                    <span class="inline-block text-xs font-bold px-2 py-0.5 rounded badge-green">${n.docCode}</span>
                    <div class="text-sm font-bold tx-main mt-1.5 leading-snug">${n.label}</div>
                    <p class="text-xs tx-sec mt-1 leading-relaxed">${n.detail}</p>
                  </button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      </div>

      <div id="edt-evidence-panel" class="surface rounded-2xl p-6 sm:p-8" style="border-width: 2px; border-color: var(--accent-border);">
        <div class="flex flex-wrap items-start justify-between gap-4 pb-5 border-b bd-main">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-3 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${branch.code}</span>
              <span class="px-3 py-1 rounded-lg badge-blue text-xs font-bold">${doc.code}</span>
              <span class="text-xs font-medium tx-muted">${selected.stageLabel}</span>
            </div>
            <h2 class="text-2xl sm:text-3xl font-bold tx-main mt-2">${selected.label}</h2>
            <p class="text-sm tx-sec mt-1">
              Documento: <strong class="tx-main">${doc.title}</strong> · Sección enfocada: <strong class="tx-accent">${escapeHtml(matchedSection ? matchedSection.title : doc.title)}</strong>
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2.5">
            <button onclick="openDocAt('${doc.id}', '', '${escapeHtml(matchedSection ? matchedSection.title : '').replace(/'/g, "\\'")}')"
              class="btn-primary px-4 py-2.5 rounded-xl text-sm font-semibold transition">
              Abrir documento completo →
            </button>
            <a href="${doc.url}" target="_blank"
              class="btn-ghost px-4 py-2.5 rounded-xl text-sm font-semibold transition">
              Confluence ↗
            </a>
          </div>
        </div>

        <div id="edt-evidence-md" class="md-body mt-6">
          ${renderMarkdown(matchedSection ? matchedSection.text : doc.markdown, '')}
        </div>
      </div>
    </div>
  `;

  enhanceWideTables(document.getElementById('edt-evidence-md'));
  requestAnimationFrame(drawEdtConnectors);
}

// ---------------- VIEW 1: BUSCADOR AGRUPADO POR DOCUMENTO ----------------

function renderSearchView() {
  const main = document.getElementById('app-main');
  const groups = searchGroupedByDoc(state.query);
  const totalSections = groups.reduce((acc, g) => acc + g.totalMatches, 0);

  main.innerHTML = `
    <div class="space-y-6">
      <div class="surface rounded-2xl p-6">
        <h1 class="text-2xl font-bold tx-main tracking-tight">Buscador rápido para defensa del proyecto</h1>
        <p class="text-sm tx-sec mt-1">Los resultados se agrupan en <strong class="tx-main">una tarjeta por documento</strong> con todas sus secciones coincidentes adentro.</p>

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
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base font-semibold tx-sec">
              Encontrado en <span class="tx-main font-bold">${groups.length} documento(s)</span> (${totalSections} secciones) para <span class="tx-accent font-bold">"${escapeHtml(state.query)}"</span>
            </h2>
            <button onclick="runQuickSearch('')" class="text-sm tx-accent hover:underline font-medium">Limpiar búsqueda</button>
          </div>

          ${
            groups.length === 0
              ? '<div class="surface rounded-2xl p-8 text-center tx-sec">No se encontraron coincidencias. Probá con otro término o código (ej. <code>RS-01</code>, <code>geofencing</code>, <code>Hostinger</code>).</div>'
              : groups
                  .map(
                    (g) => `
                <div class="surface rounded-2xl overflow-hidden">
                  <div class="surface-elevated border-x-0 border-t-0 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2.5">
                      <span class="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold">${g.doc.code}</span>
                      <span class="text-lg font-bold tx-main">${g.doc.shortTitle}</span>
                      <span class="px-2.5 py-0.5 rounded-full badge-blue text-xs font-semibold">
                        ${g.totalMatches} ${g.totalMatches === 1 ? 'sección' : 'secciones'}
                      </span>
                    </div>
                    <button onclick="openDocAt('${g.doc.id}', '${escapeHtml(state.query).replace(/'/g, "\\'")}', '')"
                      class="text-sm font-semibold tx-accent hover:underline">Abrir documento →</button>
                  </div>

                  <div class="divide-y bd-main">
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
                  </div>
                </div>`
                  )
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
            <h1 class="text-2xl font-bold tx-main tracking-tight mt-0.5">${flow.title}</h1>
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
            <h2 class="text-xl sm:text-2xl font-bold tx-main mt-2">${node.title}</h2>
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

// ---------------- VIEW 3: LECTOR COMPLETO DE DOCUMENTOS (ANCHO COMPLETO + SIN SCROLL HORIZONTAL) ----------------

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
  }
  if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); navBack(); return; }
  if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); navForward(); return; }
  if (state.mode === 'flow' && document.activeElement !== searchInput) {
    if (e.key === 'ArrowRight') selectFlowStep(state.selectedStepIndex + 1);
    if (e.key === 'ArrowLeft') selectFlowStep(state.selectedStepIndex - 1);
  }
});

// Init theme, font size, history, and view
applyFontSize();
applyTheme();
pushNav();
render();

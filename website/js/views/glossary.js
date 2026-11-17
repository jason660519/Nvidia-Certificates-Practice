// 專業詞彙庫：可搜尋、可依單元篩選、依字母分組；每列點擊展開，每個詞有固定網址 #/glossary?term=<id>
import { Data } from '../data.js';
import { I18N, t } from '../i18n.js';
import { Glossary, linkify, termLinks, termWhere, glossaryHref, docsSearchUrl, MissingTerms } from '../glossary.js';
import { esc, qs, qsa, toast } from '../ui.js';

// 首字母 A–Z；數字、符號開頭的詞歸入 #
const letterOf = (term) => {
  const c = term.charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
};
const groupSlug = (key) => (key === '#' ? 'sym' : key);

export async function renderGlossary(root, params) {
  const idx = await Data.loadIndex();
  const showZh = I18N.showZh();
  const items = Glossary.all().slice().sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
  const focusId = params.term && Glossary.get(params.term) ? params.term : '';
  const state = { q: params.q || '', filter: 'ALL' };
  // 使用者展開過的列要在搜尋、切換單元時保留展開狀態
  const openIds = new Set(focusId ? [focusId] : []);

  const filters = [
    ['ALL', t('gl_all'), items.length],
    ...idx.tracks.map((tr) => [tr.id, tr.name, items.filter((x) => x.track === tr.id).length]),
    ['EXTRA', t('gl_extra_only'), items.filter((x) => x.extra).length],
  ];

  root.innerHTML = `
    <div class="page-head"><h1>${esc(t('gl_title'))}</h1><span class="faint" id="gl-count"></span></div>
    <div class="card toolbar">
      <input type="search" class="input" id="gl-q" placeholder="${esc(t('gl_search_ph'))}" autocomplete="off" />
      <div class="seg sm" id="gl-filter" role="group">
        ${filters.map(([v, l, n]) => `<button type="button" data-v="${v}">${esc(l)} <span class="n">${n}</span></button>`).join('')}
      </div>
    </div>
    <nav class="gl-az" id="gl-az" aria-label="A–Z"></nav>
    <div class="gl-list" id="gl-list"></div>
    <section class="card gl-missing" id="gl-missing" hidden></section>
  `;

  const input = qs('#gl-q', root);
  input.value = state.q;
  const missingEl = qs('#gl-missing', root);
  const list = qs('#gl-list', root);
  const azEl = qs('#gl-az', root);
  const seg = qs('#gl-filter', root);

  const haystack = new Map(items.map((x) => [x.id, [
    x.term, x.termEn, x.meaningEn, ...(x.aliases || []), showZh ? x.keywordZh : '', showZh ? x.meaningZh : '',
  ].join(' ').toLowerCase()]));

  function rowHtml(tm) {
    const ctx = { track: tm.track, seen: new Set(), exclude: tm.id };
    const sub = tm.termEn && tm.termEn !== tm.term ? tm.termEn : '';
    const zh = showZh && tm.keywordZh ? tm.keywordZh : '';
    return `
      <details class="gl-row${tm.id === focusId ? ' focus' : ''}" id="gl-${esc(tm.id)}" data-id="${esc(tm.id)}"${openIds.has(tm.id) ? ' open' : ''}>
        <summary class="gl-sum">
          <span class="gl-sum-name">${esc(tm.term)}</span>
          <span class="gl-sum-sub">${sub ? `<span class="gl-term-en">${esc(sub)}</span>` : ''}${zh ? `<span class="gl-term-zh">${esc(zh)}</span>` : ''}</span>
        </summary>
        <div class="gl-body">
          ${tm.meaningEn ? `<p class="gl-mean">${linkify(tm.meaningEn, ctx)}</p>` : ''}
          ${showZh && tm.meaningZh ? `<p class="gl-mean-zh">${linkify(tm.meaningZh, ctx)}</p>` : ''}
          ${showZh && tm.note ? `<p class="gl-note">${esc(tm.note)}</p>` : ''}
          <footer class="gl-row-foot">
            <span class="gl-where">${esc(termWhere(tm))}</span>
            <div class="gl-actions">
              ${termLinks(tm, { inGlossary: true })}
              <button type="button" class="btn ghost sm" data-copy="${esc(tm.id)}">${esc(t('gl_copy'))}</button>
            </div>
          </footer>
        </div>
      </details>`;
  }

  function render() {
    const q = state.q.trim().toLowerCase();
    const shown = items.filter((x) => {
      if (state.filter === 'EXTRA' && !x.extra) return false;
      if (state.filter !== 'ALL' && state.filter !== 'EXTRA' && x.track !== state.filter) return false;
      return !q || haystack.get(x.id).includes(q);
    });
    // 名稱命中排前面，解釋內文命中排後面
    if (q) {
      const rank = (x) => ((`${x.term} ${x.termEn}`).toLowerCase().includes(q) ? 0 : 1);
      shown.sort((a, b) => rank(a) - rank(b));
    }
    qs('#gl-count', root).textContent = t('gl_count', { n: shown.length });

    if (!shown.length) {
      azEl.innerHTML = '';
      list.innerHTML = `<div class="card empty">${esc(t('gl_none'))}</div>`;
      return;
    }

    // 搜尋時結果已改為命中排序，不再是字母序，所以分組後要重新排 key
    const groups = new Map();
    for (const x of shown) {
      const k = letterOf(x.term);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(x);
    }
    const keys = [...groups.keys()].sort((a, b) => (a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b)));

    azEl.innerHTML = keys.map((k) => `<button type="button" data-g="${groupSlug(k)}">${k}</button>`).join('');
    list.innerHTML = keys.map((k) => `
      <section class="gl-group" id="gl-group-${groupSlug(k)}">
        <h2>${k}</h2>
        ${groups.get(k).map(rowHtml).join('')}
      </section>`).join('');
  }

  function renderMissing() {
    const entries = Object.entries(MissingTerms.all()).sort((x, y) => y[1].at - x[1].at);
    missingEl.hidden = !entries.length;
    if (!entries.length) return;
    missingEl.innerHTML = `
      <div class="row-between">
        <h3>${esc(t('gl_missing_title'))}</h3>
        <button type="button" class="btn ghost sm" id="gl-copy-missing">${esc(t('gl_copy_list'))}</button>
      </div>
      <p class="faint">${esc(t('gl_missing_hint'))}</p>
      <ul class="gl-missing-list">
        ${entries.map(([term, v]) => `
          <li>
            <b>${esc(term)}</b>${v.n > 1 ? ` <span class="faint">×${v.n}</span>` : ''}
            <a href="${esc(docsSearchUrl({ term }))}" target="_blank" rel="noopener">${esc(t('gl_search_docs'))} ↗</a>
            <button type="button" class="btn ghost sm" data-remove="${esc(term)}" aria-label="${esc(t('gl_remove'))}">✕</button>
          </li>`).join('')}
      </ul>`;
  }

  missingEl.addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { MissingTerms.remove(rm.dataset.remove); renderMissing(); return; }
    if (e.target.closest('#gl-copy-missing')) {
      const text = Object.keys(MissingTerms.all()).join('\n');
      try { await navigator.clipboard.writeText(text); toast(t('gl_list_copied')); } catch (_) { toast(text); }
    }
  });

  // 按 Enter 仍查不到時記入「還沒有的詞」；逐字輸入的過程不記，避免記到半個字
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    state.q = input.value;
    render();
    if (state.q.trim().length >= 2 && !list.querySelector('.gl-row')) {
      MissingTerms.add(state.q.trim());
      renderMissing();
    }
  });

  function syncSeg() {
    qsa('button', seg).forEach((b) => b.classList.toggle('active', b.dataset.v === state.filter));
  }

  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { state.q = input.value; render(); }, 120);
  });
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.filter = b.dataset.v;
    syncSeg();
    render();
  });
  // toggle 事件不冒泡，需在捕獲階段監聽
  list.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d.classList || !d.classList.contains('gl-row')) return;
    if (d.open) openIds.add(d.dataset.id); else openIds.delete(d.dataset.id);
  }, true);
  list.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const url = `${location.origin}${location.pathname}${glossaryHref(b.dataset.copy)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast(t('gl_copied'));
    } catch (_) {
      toast(url);
    }
  });
  azEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    document.getElementById(`gl-group-${b.dataset.g}`)?.scrollIntoView({ block: 'start' });
  });

  syncSeg();
  render();
  renderMissing();

  if (focusId) {
    const el = document.getElementById(`gl-${focusId}`);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
  }
}

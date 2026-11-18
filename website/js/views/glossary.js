// 專業詞彙庫：可搜尋、多維分面篩選的索引頁＋獨立圖文詞條頁。
// 資料：Glossary（Sheet 自建詞彙）＋ Official（official-glossary.json 官方同步詞條）
//      ＋ Meta（glossary-meta.json 的分類與圖文設定）＋ Content（Nvidia_Terminology/<slug>-<ID>/）
// 自建詞與官方詞雙軌並存：官方詞使用 NVG-<slug> 為 ID、kind=official，永不刪除或覆寫自建詞。
// 網址沿用 #/glossary?term=<id>，索引狀態（搜尋／篩選／頁碼）以查詢字串分享與還原。
import { Glossary } from '../glossary.js';
import { Data } from '../data.js';
import { Meta } from '../glossary-meta.js';
import { Content, renderMarkdown } from '../glossary-content.js';
import { I18N, t } from '../i18n.js';
import { esc, qs } from '../ui.js';

const TAG_DIMENSIONS = ['exams', 'types', 'topics', 'products', 'otopics'];
const DIMENSION_KEYS = [...TAG_DIMENSIONS, 'kind', 'review'];
const LETTERS = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

const ICON_SEARCH = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg>';
const ICON_GRID = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>';
const ICON_LIST = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h3v3H3zM10 6h11M3 11h3v3H3zM10 12h11M3 17h3v3H3zM10 18h11"/></svg>';
const ICON_FILTER = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18M6 12h12M9 18h6"/></svg>';

let terms = [];
let defs = {};
let state = null;
let officialTopics = {};   // 官方主題分類：slug -> 顯示名稱
let savedIndex = { url: '', y: 0 };

const isEn = () => I18N.isEn();
const showZh = () => I18N.showZh();
const pick = (pair, fallback = '') => (pair ? (isEn() ? pair.en || fallback : pair.zh || pair.en || fallback) : fallback);
const normalize = (text) => String(text || '').normalize('NFKC').toLocaleLowerCase().trim();
const hasCjk = (text) => /[\u3400-\u9fff]/.test(String(text || ''));
const displayTerm = (x) => isEn() && hasCjk(x.term) && x.termEn && !hasCjk(x.termEn) ? x.termEn : x.term;
// 與 tools/fetch-official-glossary.py 的 slugify 一致，用於官方主題分類的鍵
const slugify = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'term';
const initial = (x) => (/^[a-z]/i.test(x.term) ? x.term[0].toUpperCase() : '#');
const shortMeaning = (x) => (isEn() ? (x.shortEn || x.meaningEn) : (x.shortZh || x.meaningZh)) || '';
const statusLabel = (x) => (x.review === 'verified' ? t('gl_verified') : t('gl_pending'));
const figureLabelOf = (x) => (x.figureLabel ? pick(x.figureLabel) : t('gl_illustrated'));
const isOfficial = (x) => x.kind === 'official';

function kindLabel(kind) {
  return kind === 'exam' ? t('gl_kind_exam')
    : kind === 'extension' ? t('gl_kind_extension')
      : kind === 'official' ? t('gl_kind_official')
        : t('gl_kind_extra');
}

// ---------- 分面維度 ----------
function buildDimensions() {
  const out = {};
  const meta = Meta.dimensions();
  for (const key of TAG_DIMENSIONS) {
    if (key === 'otopics') continue;   // 官方主題分類由官方資料動態產生（見下）
    const d = meta[key];
    if (!d) continue;
    out[key] = {
      key,
      title: pick(d.title, key),
      advanced: !!d.advanced,
      values: Object.entries(d.values).map(([k, v]) => ({ key: k, label: pick(v, k) })),
    };
  }
  // 官方主題分類（來自 official-glossary.json，僅官方詞條有值）
  if (Object.keys(officialTopics).length) {
    out.otopics = {
      key: 'otopics',
      title: t('gl_dim_otopics'),
      advanced: true,
      values: Object.entries(officialTopics).map(([k, v]) => ({ key: k, label: v })),
    };
  }
  out.kind = {
    key: 'kind',
    title: t('gl_dim_kind'),
    advanced: true,
    values: [
      { key: 'exam', label: t('gl_kind_exam') },
      { key: 'extra', label: t('gl_kind_extra') },
      { key: 'extension', label: t('gl_kind_extension') },
      { key: 'official', label: t('gl_kind_official') },
    ],
  };
  out.review = {
    key: 'review',
    title: t('gl_dim_review'),
    advanced: true,
    values: [
      { key: 'pending', label: t('gl_pending') },
      { key: 'verified', label: t('gl_verified') },
    ],
  };
  return out;
}

function labelOf(dimension, value) {
  const d = defs[dimension];
  const hit = d && d.values.find((v) => v.key === value);
  return hit ? hit.label : value;
}

// 卡片／詞條頁上顯示的標籤（考試、類型、主題、產品）
function tagPairs(x) {
  return TAG_DIMENSIONS.flatMap((dimension) => (x.dims[dimension] || []).map((key) => ({ dimension, key, label: labelOf(dimension, key) })));
}

// ---------- 詞彙資料 ----------
// 合併「自建詞彙」（Sheet）與「官方同步詞條」（official-glossary.json）；兩者互不覆寫。
function buildTerms(officialItems) {
  const metaDims = Meta.dimensions();
  const tagText = (x) => TAG_DIMENSIONS.flatMap((dimension) => (x.dims[dimension] || []).flatMap((key) => {
    const v = metaDims[dimension] && metaDims[dimension].values[key];
    if (v) return [v.en, v.zh, key];
    return officialTopics[key] ? [officialTopics[key], key] : [key];
  })).join(' ');

  const hayOf = (x) => normalize([
    x.term, x.termEn, x.keywordZh, x.meaningEn, x.meaningZh, x.shortZh, x.shortEn,
    ...x.aliases, tagText(x),
  ].join(' '));

  const local = Glossary.all().map((tm) => {
    const m = Meta.term(tm.id) || {};
    const exams = Array.isArray(m.exams) ? m.exams : (tm.track ? [`NCP-${tm.track}`] : []);
    const x = {
      ...tm,
      aliases: tm.aliases || [],
      exams,
      types: m.types || [],
      topics: m.topics || [],
      products: m.products || [],
      otopics: [],
      kind: tm.kind || 'extra',
      review: tm.status || 'pending',
      related: m.related || [],
      article: !!m.article,
      slug: m.slug || '',
      figure: m.figure || '',
      figureLabel: m.figureLabel || null,
      scope: m.scope || null,
      verifiedAt: m.verifiedAt || '',
      sources: Array.isArray(m.sources) ? m.sources : [],
      shortZh: m.shortZh || tm.meaningZh || '',
      shortEn: m.shortEn || tm.meaningEn || '',
      officialUrl: tm.officialUrl || '',
      official: false,
      localMatch: '',
      officialRef: '',   // 若本身與官方詞重疊，指向官方詞條 id（交叉連結）
    };
    x.dims = {
      exams: x.exams,
      types: x.types,
      topics: x.topics,
      products: x.products,
      otopics: x.otopics,
      kind: [x.kind],
      review: [x.review],
    };
    x.hay = hayOf(x);
    x.featureRank = x.article ? 0 : (x.figure ? 1 : 2);
    return x;
  });

  const official = (officialItems || []).map((o) => {
    const m = Meta.term(o.id) || {};   // 可在 glossary-meta.json 以 NVG-<slug> 補充中文短定義／相關詞
    const x = {
      id: o.id,
      term: o.title,
      termEn: o.title,
      keywordZh: '',
      meaningEn: o.summary || '',
      meaningZh: '',
      note: '',
      track: '',
      aliases: [],
      exams: [],
      types: [],
      topics: [],
      products: [],
      otopics: (o.topics || []).map(slugify),
      kind: 'official',
      review: 'verified',
      related: Array.isArray(m.related) ? m.related : (o.localMatch ? [o.localMatch] : []),
      article: !!m.article,
      slug: m.slug || o.slug || '',
      figure: m.figure || '',
      figureLabel: m.figureLabel || null,
      scope: m.scope || null,
      verifiedAt: m.verifiedAt || '',
      sources: Array.isArray(m.sources) ? m.sources : (o.url ? [[o.url, 'NVIDIA Glossary']] : []),
      shortZh: m.shortZh || o.summary || '',
      shortEn: m.shortEn || o.summary || '',
      officialUrl: o.url || '',
      official: true,
      localMatch: o.localMatch || '',
      officialRef: '',
      updatedAt: o.updatedAt || '',
      bodyMd: o.bodyMd || '',
      images: Array.isArray(o.images) ? o.images : [],
    };
    x.dims = {
      exams: x.exams,
      types: x.types,
      topics: x.topics,
      products: x.products,
      otopics: x.otopics,
      kind: [x.kind],
      review: [x.review],
    };
    x.hay = hayOf(x);
    x.featureRank = x.article ? 0 : (x.figure ? 1 : 2);
    return x;
  });

  // 交叉連結：官方詞指向重疊的自建詞，自建詞也回指官方詞（兩邊都保留）
  const byId = new Map([...local, ...official].map((x) => [x.id, x]));
  for (const o of official) {
    const mate = o.localMatch && byId.get(o.localMatch);
    if (mate && !mate.officialRef) mate.officialRef = o.id;
  }

  return [...local, ...official];
}

// ---------- 網址狀態 ----------
const DEFAULTS = () => {
  const st = { q: '', letter: '', sort: 'featured', view: 'grid', page: 1, size: 24 };
  for (const key of DIMENSION_KEYS) st[key] = [];
  return st;
};

function readState(params) {
  const st = DEFAULTS();
  st.q = String(params.q || '').slice(0, 120);
  st.letter = /^[A-Z#]$/.test(params.letter || '') ? params.letter : '';
  st.sort = ['featured', 'az', 'updated'].includes(params.sort) ? params.sort : 'featured';
  st.view = params.view === 'list' ? 'list' : 'grid';
  st.size = params.size === '48' ? 48 : 24;
  st.page = Math.max(1, Math.min(999, Number.parseInt(params.page, 10) || 1));
  for (const key of DIMENSION_KEYS) {
    st[key] = [...new Set(String(params[key] || '').split(',').filter(Boolean))];
  }
  return st;
}

function serialize(st) {
  const parts = [];
  const add = (k, v) => { if (v !== '' && v != null) parts.push(`${k}=${encodeURIComponent(v)}`); };
  if (st.q) add('q', st.q);
  if (st.letter) add('letter', st.letter);
  if (st.sort !== 'featured') add('sort', st.sort);
  if (st.view !== 'grid') add('view', st.view);
  if (st.size !== 24) add('size', st.size);
  if (st.page > 1) add('page', st.page);
  for (const key of DIMENSION_KEYS) if (st[key].length) add(key, st[key].join(','));
  return parts.join('&');
}

function hashFor(st, termId) {
  const seq = [];
  if (termId) seq.push(`term=${encodeURIComponent(termId)}`);
  const query = serialize(st);
  if (query) seq.push(query);
  return `#/glossary${seq.length ? `?${seq.join('&')}` : ''}`;
}

// ---------- 篩選邏輯 ----------
function searchScore(x) {
  const q = normalize(state.q);
  if (!q) return 0;
  const names = [x.term, x.termEn, x.keywordZh, ...x.aliases].filter(Boolean).map(normalize);
  if (names.some((n) => n === q)) return 100;
  if (names.some((n) => n.startsWith(q))) return 80;
  if (names.some((n) => n.includes(q))) return 60;
  return x.hay.includes(q) ? 20 : -1;
}

function matches(x, omit = '') {
  if (searchScore(x) < 0) return false;
  if (omit !== 'letter' && state.letter && initial(x) !== state.letter) return false;
  return DIMENSION_KEYS.every((key) => key === omit || !state[key].length || state[key].some((v) => x.dims[key].includes(v)));
}

function sortedMatches() {
  return terms.filter((x) => matches(x)).sort((a, b) => {
    if (state.q) { const rank = searchScore(b) - searchScore(a); if (rank) return rank; }
    if (state.sort === 'featured') { const rank = a.featureRank - b.featureRank; if (rank) return rank; }
    if (state.sort === 'updated') { const rank = (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0); if (rank) return rank; }
    return a.term.localeCompare(b.term, 'en', { sensitivity: 'base', numeric: true });
  });
}

function selectedCount() {
  return DIMENSION_KEYS.reduce((n, key) => n + state[key].length, 0) + (state.letter ? 1 : 0);
}

// ---------- 共用片段 ----------
function facetMarkup(prefix) {
  const alphaTerms = terms.filter((x) => matches(x, 'letter'));
  const alphabet = `<section class="gl-facet"><h3>${esc(t('gl_az_title'))}</h3><div class="gl-alphabet" role="group" aria-label="${esc(t('gl_az_aria'))}">${LETTERS.map((L) => {
    const active = state.letter === L;
    const has = alphaTerms.some((x) => initial(x) === L);
    return `<button type="button" data-letter="${L}" aria-pressed="${active}" aria-label="${esc(L === '#' ? t('gl_az_all') : t('gl_az_initial', { x: L }))}" ${!has && !active ? 'disabled' : ''}>${L}</button>`;
  }).join('')}</div></section>`;

  const groups = DIMENSION_KEYS.map((key) => {
    const definition = defs[key];
    if (!definition) return '';
    const possible = terms.filter((x) => matches(x, key));
    const choices = definition.values.map((v) => {
      const count = possible.filter((x) => x.dims[key].includes(v.key)).length;
      const checked = state[key].includes(v.key);
      return `<label class="gl-option"><input id="${prefix}-${key}-${v.key}" type="checkbox" data-dimension="${key}" value="${esc(v.key)}" ${checked ? 'checked' : ''} ${!count && !checked ? 'disabled' : ''}><span>${esc(v.label)}</span><span class="gl-count">${count}</span></label>`;
    }).join('');
    return definition.advanced
      ? `<details class="gl-facet" data-facet="${key}" ${state[key].length ? 'open' : ''}><summary>${esc(definition.title)}</summary><div class="gl-options">${choices}</div></details>`
      : `<section class="gl-facet"><h3>${esc(definition.title)}</h3><div class="gl-options">${choices}</div></section>`;
  }).join('');

  return alphabet + groups;
}

function renderFacets() {
  const focusId = document.activeElement && document.activeElement.id;
  for (const [id, prefix] of [['gl-facets', 'd'], ['gl-mobile-facets', 'm']]) {
    const host = qs(`#${id}`);
    if (!host) continue;
    const open = [...host.querySelectorAll('details[open]')].map((d) => d.dataset.facet);
    host.innerHTML = facetMarkup(prefix);
    for (const key of open) {
      const d = host.querySelector(`details[data-facet="${key}"]`);
      if (d) d.open = true;
    }
  }
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el) el.focus({ preventScroll: true });
  }
  const badge = qs('#gl-filter-count');
  if (badge) badge.textContent = selectedCount() || '';
}

function cardMarkup(x) {
  const tags = tagPairs(x);
  const category = tags.length
    ? tags.slice(0, 3).map((tag) => esc(tag.label)).join(' / ') + (tags.length > 3 ? ` <span class="gl-tag-extra">${esc(t('gl_more_tags', { n: tags.length - 3 }))}</span>` : '')
    : esc(kindLabel(x.kind));
  const zh = showZh() && x.keywordZh ? `<p class="gl-card-zh">${esc(x.keywordZh)}</p>` : '';
  const figure = x.figure
    ? `<div class="gl-card-figure"><img src="${esc(x.figure)}" alt="" loading="lazy"><span class="gl-figure-label">${esc(figureLabelOf(x))}</span></div>`
    : '';
  const foot = isOfficial(x)
    ? esc(t('gl_kind_official'))
    : esc(statusLabel(x)) + (x.figure ? ` · ${esc(t('gl_illustrated'))}` : '');
  return `<article class="gl-card${isOfficial(x) ? ' gl-card-official' : ''}">${figure}<div class="gl-card-body"><p class="gl-card-cat">${category}</p><h3><a class="gl-card-title" href="${esc(hashFor(state, x.id))}">${esc(displayTerm(x))}</a>${isOfficial(x) ? `<span class="gl-official-badge">${esc(t('gl_official_short'))}</span>` : ''}</h3>${zh}<p class="gl-card-desc">${esc(shortMeaning(x))}</p><div class="gl-card-foot"><span>${foot}</span><span class="gl-arrow" aria-hidden="true">↗</span></div></div></article>`;
}

function renderResults() {
  const results = sortedMatches();
  const pages = Math.max(1, Math.ceil(results.length / state.size));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * state.size;

  const total = qs('#gl-total');
  if (total) total.textContent = String(terms.length);
  const count = qs('#gl-result-count');
  if (count) count.textContent = t('gl_result_count', { n: results.length });
  const apply = qs('#gl-apply');
  if (apply) apply.textContent = t('gl_show_n', { n: results.length });

  const grid = qs('#gl-results');
  grid.className = `gl-grid${state.view === 'list' ? ' gl-list-view' : ''}`;
  grid.innerHTML = results.length
    ? results.slice(start, start + state.size).map(cardMarkup).join('')
    : `<div class="gl-empty"><h3>${esc(t('gl_empty_title'))}</h3><p>${esc(t('gl_empty_hint'))}</p><button class="gl-primary gl-reset-all" type="button">${esc(t('gl_clear_all'))}</button></div>`;

  const chips = DIMENSION_KEYS.flatMap((key) => state[key].map((v) => ({ dimension: key, key: v, label: labelOf(key, v) })));
  if (state.letter) chips.unshift({ dimension: 'letter', key: state.letter, label: t('gl_letter_chip', { x: state.letter }) });
  if (state.q) chips.unshift({ dimension: 'q', key: state.q, label: t('gl_search_chip', { q: state.q }) });
  qs('#gl-chips').innerHTML = chips.map((chip) => `<button class="gl-chip" type="button" data-remove="${chip.dimension}" data-key="${esc(chip.key)}" aria-label="${esc(t('gl_remove_chip', { label: chip.label }))}">${esc(chip.label)}<span aria-hidden="true">×</span></button>`).join('')
    + (chips.length ? `<button class="gl-text-btn gl-reset-all" type="button">${esc(t('gl_clear_all'))}</button>` : '');

  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
  const sortSel = qs('#gl-sort'); if (sortSel) sortSel.value = state.sort;
  const sizeSel = qs('#gl-page-size'); if (sizeSel) sizeSel.value = String(state.size);

  const pageButtons = [];
  for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - state.page) <= 1) pageButtons.push(p);
  let last = 0;
  const pageMarks = pageButtons.map((p) => {
    const gap = p - last > 1 ? '<span class="gl-ellipsis" aria-hidden="true">…</span>' : '';
    last = p;
    return `${gap}<button type="button" data-page="${p}" aria-label="${esc(t('gl_page_n', { n: p }))}" ${p === state.page ? 'aria-current="page"' : ''}>${p}</button>`;
  }).join('');
  qs('#gl-pagination').innerHTML = `<div class="gl-page-info"><label>${esc(t('gl_per_page'))} <select id="gl-page-size"><option value="24" ${state.size === 24 ? 'selected' : ''}>24</option><option value="48" ${state.size === 48 ? 'selected' : ''}>48</option></select></label><span>${results.length ? start + 1 : 0}–${Math.min(start + state.size, results.length)} / ${results.length}</span></div><nav class="gl-page-buttons" aria-label="${esc(t('gl_results_heading'))}"><button type="button" data-page="${state.page - 1}" aria-label="${esc(t('gl_prev'))}" ${state.page === 1 ? 'disabled' : ''}>←</button>${pageMarks}<button type="button" data-page="${state.page + 1}" aria-label="${esc(t('gl_next'))}" ${state.page === pages ? 'disabled' : ''}>→</button></nav>`;

  history.replaceState(null, '', hashFor(state, ''));
}

function refresh() { renderFacets(); renderResults(); }

function clearFilters() {
  const keep = { view: state.view };
  state = DEFAULTS();
  state.view = keep.view;
  refresh();
}

// ---------- 索引頁 ----------
function renderIndex(root) {
  root.innerHTML = `
    <div class="gl-page">
      <section class="gl-hero" aria-labelledby="gl-title">
        <div class="gl-hero-inner">
          <p class="gl-eyebrow">AI &amp; ACCELERATED COMPUTING</p>
          <h1 id="gl-title">${esc(t('gl_title'))}</h1>
          <p class="gl-hero-sub">${esc(t('gl_hero_sub'))}</p>
          <p class="gl-hero-desc">${esc(t('gl_hero_desc'))}</p>
          <a class="gl-hero-link" href="#gl-explore">${esc(t('gl_explore_terms'))} <span aria-hidden="true">↓</span></a>
        </div>
        <img class="gl-hero-art" src="assets/glossary/hero.svg" width="680" height="360" alt="" fetchpriority="high">
      </section>
      <div class="gl-wrap gl-explorer" id="gl-explore">
        <aside class="gl-sidebar" aria-label="${esc(t('gl_filter_heading'))}">
          <div class="gl-sidebar-head"><h2>${esc(t('gl_filter_heading'))}</h2><button class="gl-text-btn gl-reset-all" type="button">${esc(t('gl_reset'))}</button></div>
          <label class="gl-search-label" for="gl-search">${esc(t('gl_search_label'))}</label>
          <div class="gl-search">${ICON_SEARCH}<input id="gl-search" type="search" autocomplete="off" placeholder="${esc(t('gl_search_broad_ph'))}" aria-controls="gl-results"></div>
          <div id="gl-facets"></div>
          <p class="gl-sidebar-note">${esc(t('gl_meta_note'))}<br><a href="https://www.nvidia.com/en-au/glossary/" target="_blank" rel="noopener noreferrer">NVIDIA ${esc(t('gl_title'))} ↗</a></p>
        </aside>
        <section class="gl-results" aria-label="${esc(t('gl_results_heading'))}">
          <div class="gl-results-head">
            <div><p class="gl-eyebrow">${esc(t('gl_results_eyebrow'))}</p><h2>${esc(t('gl_results_heading'))} <span id="gl-total"></span></h2></div>
          </div>
          <div class="gl-mobile-search"><label class="gl-sr" for="gl-mobile-search">${esc(t('gl_search_label'))}</label><div class="gl-search">${ICON_SEARCH}<input id="gl-mobile-search" type="search" autocomplete="off" placeholder="${esc(t('gl_search_broad_ph'))}" aria-controls="gl-results"></div></div>
          <div class="gl-toolbar">
            <div class="gl-toolbar-lead"><button id="gl-open-filters" class="gl-outline-btn" type="button">${ICON_FILTER}${esc(t('gl_filter_open'))} <span id="gl-filter-count"></span></button><p id="gl-result-count" role="status" aria-live="polite"></p></div>
            <div class="gl-toolbar-controls">
              <label><span class="gl-sr">${esc(t('gl_sort_label'))}</span><select id="gl-sort"><option value="featured">${esc(t('gl_sort_featured'))}</option><option value="az">${esc(t('gl_sort_az'))}</option><option value="updated">${esc(t('gl_sort_updated'))}</option></select></label>
              <div class="gl-view-toggle" role="group" aria-label="${esc(t('gl_view_label'))}">
                <button type="button" data-view="grid" aria-label="${esc(t('gl_view_grid'))}" aria-pressed="true">${ICON_GRID}</button>
                <button type="button" data-view="list" aria-label="${esc(t('gl_view_list'))}" aria-pressed="false">${ICON_LIST}</button>
              </div>
            </div>
          </div>
          <div id="gl-chips" class="gl-chips"></div>
          <div id="gl-results" class="gl-grid"></div>
          <div id="gl-pagination" class="gl-pagination"></div>
        </section>
      </div>
    </div>
    <dialog id="gl-filter-dialog" aria-labelledby="gl-filter-dialog-title"><div class="gl-dialog-head"><h2 id="gl-filter-dialog-title">${esc(t('gl_filter_title'))}</h2><button class="gl-icon-btn" type="button" data-close="gl-filter-dialog" aria-label="${esc(t('gl_close'))}">×</button></div><div id="gl-mobile-facets"></div><div class="gl-dialog-foot"><button class="gl-text-btn gl-reset-all" type="button">${esc(t('gl_reset'))}</button><button class="gl-primary" type="button" data-close="gl-filter-dialog" id="gl-apply">${esc(t('gl_show_n', { n: 0 }))}</button></div></dialog>
    <dialog id="gl-image-dialog" class="gl-image-dialog" aria-labelledby="gl-image-title"><div class="gl-dialog-head"><h2 id="gl-image-title">${esc(t('gl_illustrated'))}</h2><button class="gl-icon-btn" type="button" data-close="gl-image-dialog" aria-label="${esc(t('gl_close'))}">×</button></div><img id="gl-enlarged" alt=""><p id="gl-image-caption"></p></dialog>
  `;

  const search = qs('#gl-search', root);
  const mobileSearch = qs('#gl-mobile-search', root);
  search.value = state.q;
  mobileSearch.value = state.q;

  let timer = null;
  const onSearch = (value) => {
    clearTimeout(timer);
    state.q = value;
    state.page = 1;
    timer = setTimeout(refresh, 140);
  };
  root.addEventListener('input', (e) => {
    if (e.target.id === 'gl-search' || e.target.id === 'gl-mobile-search') {
      if (e.target.id === 'gl-search') mobileSearch.value = e.target.value;
      else search.value = e.target.value;
      onSearch(e.target.value);
    }
  });

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset && el.dataset.dimension) {
      const key = el.dataset.dimension;
      state[key] = el.checked ? [...state[key], el.value] : state[key].filter((v) => v !== el.value);
      state.page = 1;
      refresh();
    } else if (el.id === 'gl-sort') { state.sort = el.value; state.page = 1; renderResults(); }
    else if (el.id === 'gl-page-size') { state.size = Number(el.value); state.page = 1; renderResults(); }
  });

  root.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    const anchor = e.target.closest('a');
    if (anchor && anchor.classList.contains('gl-card-title')) savedIndex = { url: hashFor(state, ''), y: window.scrollY };
    if (!button) return;
    clearTimeout(timer);
    if (button.dataset.close) { const d = document.getElementById(button.dataset.close); if (d) d.close(); }
    else if (button.classList.contains('gl-reset-all')) clearFilters();
    else if (button.dataset.view) { state.view = button.dataset.view; renderResults(); }
    else if (button.dataset.letter) { state.letter = state.letter === button.dataset.letter ? '' : button.dataset.letter; state.page = 1; refresh(); }
    else if (button.dataset.remove) {
      const key = button.dataset.remove;
      if (key === 'q' || key === 'letter') state[key] = '';
      else state[key] = state[key].filter((v) => v !== button.dataset.key);
      state.page = 1;
      refresh();
    } else if (button.dataset.page) {
      state.page = Number(button.dataset.page);
      renderResults();
      qs('#gl-explore')?.scrollIntoView({ behavior: 'auto' });
    } else if (button.id === 'gl-open-filters') { const d = qs('#gl-filter-dialog'); if (d) d.showModal(); }
    else if (button.classList.contains('figure-button')) {
      const d = qs('#gl-image-dialog');
      if (!d) return;
      qs('#gl-image-title').textContent = button.dataset.title;
      qs('#gl-image-caption').textContent = button.dataset.caption;
      const img = qs('#gl-enlarged');
      img.src = button.dataset.image;
      img.alt = button.dataset.title;
      d.showModal();
    }
  });

  refresh();

  if (savedIndex.url === location.hash && savedIndex.y > 0) {
    const y = savedIndex.y;
    savedIndex = { url: '', y: 0 };
    requestAnimationFrame(() => window.scrollTo(0, y));
  }
}

// ---------- 詞條頁 ----------
function sourceLink(url, label) {
  const text = isEn() && hasCjk(label) ? (() => {
    try { return new URL(url).hostname; } catch (_) { return t('gl_sources'); }
  })() : label;
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
}

function sourcesHtml(x) {
  if (!x.sources.length) return `<p class="gl-basic-note">${esc(t('gl_no_sources'))}</p>`;
  const list = `<ol class="gl-source-list">${x.sources.map(([url, label]) => `<li>${sourceLink(url, label)}</li>`).join('')}</ol>`;
  const date = x.verifiedAt || '';
  return list + (date ? `<p class="gl-scope">${esc(t('gl_scope_checked', { date }))}</p>` : '');
}

function relatedHtml(x) {
  const links = x.related
    .map((id) => terms.find((y) => y.id === id))
    .filter(Boolean)
    .map((y) => {
      const sub = showZh() ? y.keywordZh : (!hasCjk(y.termEn) ? y.termEn : '');
      return `<a href="${esc(hashFor(state, y.id))}">${esc(displayTerm(y))} <span>${esc(sub)} ↗</span></a>`;
    })
    .join('');
  return links ? `<div class="gl-related">${links}</div>` : '';
}

async function renderDetail(root, params) {
  const id = params.term;
  const x = terms.find((y) => y.id === id);
  const back = hashFor(state, '');

  const crumbs = `<div class="gl-wrap gl-crumbs"><a href="${esc(back)}">${esc(t('gl_title'))}</a><span aria-hidden="true">/</span><span>${esc(x ? displayTerm(x) : id)}</span></div>`;

  if (!x) {
    root.innerHTML = `<div class="gl-page">${crumbs}<div class="gl-wrap gl-notfound"><h1>${esc(t('gl_not_found_title'))}</h1><p>${esc(t('gl_not_found_hint'))}</p><a class="gl-primary" href="${esc(back)}">${esc(t('gl_back'))}</a></div></div>`;
    document.title = `${t('gl_not_found_title')} · ${t('gl_title')}`;
    return;
  }

  // 同一詞條依語言載入資料夾中的 article.zh-TW.md（繁中）或 article.en.md（英文）；
  // 官方同步詞條（kind=official）若無本機覆寫長文，直接渲染同步自 NVIDIA 內頁的完整 Markdown 與配圖。
  const hasArticle = !!x.article;
  const article = hasArticle
    ? await Content.article(x.slug ? `${x.slug}-${x.id}` : x.id, isEn() ? 'en' : 'zh')
    : (isOfficial(x) && x.bodyMd ? renderMarkdown(x.bodyMd) : null);
  const tags = tagPairs(x);
  const zhLine = showZh() ? x.keywordZh : (x.termEn && x.termEn !== x.term && !hasCjk(x.termEn) ? x.termEn : '');
  const relatedBody = relatedHtml(x);

  // 內容分節與目錄
  const toc = [];
  let body = '';
  if (article) {
    body = article.html;
    toc.push(...article.toc);
  } else if (isOfficial(x)) {
    // 官方詞條若無內頁長文時的回退：顯示官方一句定義
    toc.push({ id: 'sec-1', title: t('gl_official_definition') });
    body = `<section id="sec-1" aria-labelledby="heading-sec-1"><h2 id="heading-sec-1">${esc(t('gl_official_definition'))}</h2><p class="gl-callout">${esc(shortMeaning(x))}</p></section>`;
  } else {
    toc.push({ id: 'sec-1', title: t('gl_short_definition') });
    body = `<section id="sec-1" aria-labelledby="heading-sec-1"><h2 id="heading-sec-1">${esc(t('gl_short_definition'))}</h2><p class="gl-callout">${esc(shortMeaning(x))}</p>${showZh() && x.note ? `<p>${esc(x.note)}</p>` : ''}<p class="gl-basic-note">${esc(t('gl_basic_note'))}</p></section>`;
  }
  if (relatedBody) toc.push({ id: 'sec-related', title: t('gl_related') });
  toc.push({ id: 'sec-sources', title: t('gl_sources') });

  const eyebrow = isOfficial(x) ? t('gl_kind_official') : (hasArticle ? t('gl_illustrated_glossary') : t('gl_technical_glossary'));
  const tocNav = toc.map((item) => `<a href="#${item.id}" data-section="${item.id}">${esc(item.title)}</a>`).join('');
  const noticeParts = [eyebrow];
  if (x.scope) noticeParts.push(pick(x.scope));
  // 官方詞條：單一提示框明示來源與同步關係（避免重複兩層提示框）；自建詞與官方詞重疊時顯示雙向交叉連結
  const noticeHtml = isOfficial(x) && !x.scope
    ? ''
    : `<div class="gl-notice">${esc(noticeParts.join(' · '))}</div>`;
  const crossHtml = x.officialRef
    ? `<p class="gl-crosslink">${esc(t('gl_official_note'))} <a href="${esc(hashFor(state, x.officialRef))}">${esc(t('gl_official_related'))} ↗</a></p>`
    : (isOfficial(x)
      ? `<p class="gl-crosslink">${esc(t('gl_official_note'))}${x.localMatch ? ` <a href="${esc(hashFor(state, x.localMatch))}">${esc(t('gl_local_related'))} ↗</a>` : ''}</p>`
      : '');
  const enSummary = showZh() && x.meaningEn && !isOfficial(x)
    ? `<details class="gl-summary-toggle"><summary>${esc(t('gl_english_summary'))}</summary><p lang="en">${esc(x.shortEn || x.meaningEn)}</p></details>`
    : '';

  root.innerHTML = `
    <div class="gl-page">
      ${crumbs}
      <header class="gl-detail-head"><div class="gl-wrap">
        <div>
          <p class="gl-eyebrow">${esc(eyebrow)}</p>
          <h1 tabindex="-1">${esc(displayTerm(x))}</h1>
          ${zhLine ? `<p class="gl-detail-zh">${esc(zhLine)}</p>` : ''}
          <p class="gl-detail-summary">${esc(shortMeaning(x))}</p>
          <div class="gl-detail-tags">${tags.map((tag) => `<button type="button" data-tag-dimension="${tag.dimension}" data-tag-key="${esc(tag.key)}" aria-label="${esc(t('gl_tag_terms_aria', { label: tag.label }))}">${esc(tag.label)}</button>`).join('')}</div>
          <p class="gl-detail-meta">${esc(statusLabel(x))} · ${esc(kindLabel(x.kind))} · ${esc(x.id)}${(() => {
            const aliases = (x.aliases || []).filter((alias) => showZh() || !hasCjk(alias)).map((alias) => alias.replaceAll('、', ', '));
            return aliases.length ? ` · ${esc(t('gl_aliases'))}: ${esc(aliases.join(', '))}` : '';
          })()}</p>
        </div>
        <div class="gl-detail-actions">${isOfficial(x) && x.officialUrl ? `<a class="gl-primary" href="${esc(x.officialUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('gl_view_official'))} ↗</a>` : ''}<button type="button" id="gl-copy-link">${esc(t('gl_copy'))}</button></div>
      </div></header>
      <div class="gl-wrap gl-article-layout">
        <aside class="gl-toc" aria-label="${esc(t('gl_on_this_page'))}"><p>${esc(t('gl_on_this_page'))}</p><nav>${tocNav}</nav><a class="gl-toc-back" href="${esc(back)}">${esc(t('gl_back'))}</a></aside>
        <article class="gl-article">
          ${noticeHtml}
          ${crossHtml}
          <details class="gl-mobile-toc"><summary>${esc(t('gl_on_this_page'))}</summary><nav>${tocNav}</nav></details>
          ${enSummary}
          ${body}
          ${relatedBody ? `<section id="sec-related" aria-labelledby="heading-sec-related"><h2 id="heading-sec-related">${esc(t('gl_related'))}</h2>${relatedBody}</section>` : ''}
          <section id="sec-sources" aria-labelledby="heading-sec-sources"><h2 id="heading-sec-sources">${esc(t('gl_sources'))}</h2>${sourcesHtml(x)}</section>
        </article>
      </div>
    </div>
    <dialog id="gl-image-dialog" class="gl-image-dialog" aria-labelledby="gl-image-title"><div class="gl-dialog-head"><h2 id="gl-image-title">${esc(t('gl_illustrated'))}</h2><button class="gl-icon-btn" type="button" data-close="gl-image-dialog" aria-label="${esc(t('gl_close'))}">×</button></div><img id="gl-enlarged" alt=""><p id="gl-image-caption"></p></dialog>
  `;

  root.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    const anchor = e.target.closest('a');
    if (anchor && anchor.dataset.section) {
      e.preventDefault();
      const target = document.getElementById(anchor.dataset.section);
      if (target) {
        target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        const heading = target.querySelector('h2') || target;
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
      }
      return;
    }
    if (!button) return;
    if (button.dataset.close) { const d = document.getElementById(button.dataset.close); if (d) d.close(); }
    else if (button.dataset.tagDimension) {
      const fresh = DEFAULTS();
      fresh[button.dataset.tagDimension] = [button.dataset.tagKey];
      savedIndex = { url: '', y: 0 };
      location.hash = hashFor(fresh, '');
    } else if (button.classList.contains('figure-button')) {
      const d = qs('#gl-image-dialog');
      if (!d) return;
      qs('#gl-image-title').textContent = button.dataset.title;
      qs('#gl-image-caption').textContent = button.dataset.caption;
      const img = qs('#gl-enlarged');
      img.src = button.dataset.image;
      img.alt = button.dataset.title;
      d.showModal();
    } else if (button.id === 'gl-copy-link') {
      navigator.clipboard.writeText(location.href)
        .then(() => { button.textContent = t('gl_copied'); setTimeout(() => { button.textContent = t('gl_copy'); }, 1800); })
        .catch(() => { button.textContent = location.href; });
    }
  });

  document.title = `${displayTerm(x)} · ${t('gl_title')}`;
  const h1 = root.querySelector('.gl-detail-head h1');
  if (h1) requestAnimationFrame(() => h1.focus({ preventScroll: true }));
}

// ---------- 入口 ----------
export async function renderGlossary(root, params) {
  await Meta.load();
  const officialItems = await Data.loadOfficialGlossary();
  officialTopics = {};
  for (const o of officialItems) for (const label of (o.topics || [])) officialTopics[slugify(label)] = label;
  terms = buildTerms(officialItems);
  defs = buildDimensions();
  state = readState(params);

  if (params.term) return renderDetail(root, params);
  return renderIndex(root);
}

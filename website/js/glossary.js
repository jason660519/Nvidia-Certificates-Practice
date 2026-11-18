// 專業詞彙：在題目、選項、解析中標出字典內的詞，點選即顯示解釋。
// 字典來源：terminology.json（由 Google Sheet 的 Terminology 與 Glossary 工作表轉檔產生）。
import { Data } from './data.js';
import { I18N, t, sectionLabel } from './i18n.js';
import { esc } from './ui.js';

// 由複合詞名拆出的單字若是一般英文字，連結會誤判，直接排除
const STOP = new Set([
  'active', 'armed', 'init', 'sorting', 'final qa', 'gating router', 'calibration',
  'levels 1', 'alpha', 'rank r', 'nfd', 'pre-ln', 'sdg', 'dora',
  'design docs', 'staging area', 'link testing', 'slack management', 'weight bearing',
  'facility capacity', 'readiness verification', 'abandoned cables', 'equipment accessibility',
  'tension control', 'snug straps', 'tray support', 'intermediate wraps', 'cosine similarity',
  'catastrophic forgetting', 'hallucination mitigation', 'loss masking', 'virtual media',
]);

// 一般英文字型的詞（如 Temperature）只在同單元題目中連結，避免跨領域誤判
const TRACK_ONLY_MAX_LEN = 2;

let entries = null;   // id -> term
let matcher = null;   // { re, byLower }

function isGenericWord(x) {
  return /^[A-Z]?[a-z]+$/.test(x);
}

// 太泛用、標出來只會干擾閱讀的縮寫
const GENERIC = new Set(['GPU', 'GPUs', 'CPU', 'AI', 'OS', 'API', 'CLI', 'TCP', 'IP', 'KV', 'AC', 'DC', 'NIC', 'LLM']);
// 由複合詞拆出、但本身是產品／工具名稱的單字
const ALLOW_WORDS = new Set(['Slurm', 'Pyxis', 'Enroot', 'Cumulus', 'Safetensors', 'Redfish', 'Ansible', 'Medusa', 'Colang', 'Garak', 'Nsight']);

const clean = (raw) => (raw || '').replace(/`/g, '').replace(/[.,;:]+$/, '').replace(/\s+/g, ' ').trim();
const valid = (x) => x.length >= 2 && x.length <= 60 && /[A-Za-z]/.test(x)
  && !/^[\d\s./]+$/.test(x) && !STOP.has(x.toLowerCase()) && !GENERIC.has(x);
const noParen = (s) => s.replace(/\s*\([^()]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();

// 拆解出的片段必須像專有名詞：小寫單字、一般首字大寫單字一律不收
function validPiece(x) {
  if (!valid(x)) return false;
  if (/^[a-z][a-z-]*$/.test(x)) return false;
  if (/^[A-Z][a-z]+$/.test(x) && !ALLOW_WORDS.has(x)) return false;
  return true;
}

function namesOf(term) {
  const set = new Set();
  const addFull = (raw) => { const x = clean(raw); if (valid(x)) set.add(x); };
  const addPiece = (raw) => { const x = clean(raw); if (validPiece(x)) set.add(x); };

  // 短名稱（Sheet 的 abbv / teacher 欄）：本身、去括號、依 & / + vs. 拆開、括號內各項
  const short = term.term || '';
  addFull(short);
  addFull(noParen(short));
  noParen(short).split(/\s+(?:&|\/|\+|vs\.?)\s+/).forEach(addPiece);
  for (const m of short.matchAll(/\(([^()]+)\)/g)) m[1].split(/\s*(?:\/|&|\+|,|\bvs\.?)\s*/).forEach(addPiece);

  // 英文全稱是描述性長名稱，只收完整名稱與括號內的縮寫
  const full = term.termEn || '';
  if (full) {
    addFull(full);
    addFull(noParen(full));
    for (const m of full.matchAll(/\(([^()]+)\)/g)) {
      const inner = clean(m[1]);
      if (/^[A-Za-z0-9-]{2,12}$/.test(inner) && /[A-Z]/.test(inner)) addPiece(inner);
    }
  }
  (term.aliases || []).forEach(addFull);
  return [...set];
}

function build(items) {
  entries = new Map();
  const byLower = new Map();
  for (const raw of items) {
    const it = { ...raw, extra: raw.extra || raw.kind !== 'exam' };
    entries.set(it.id, it);
    for (const name of namesOf(it)) {
      const acronym = /^[A-Z0-9][A-Z0-9-]{1,6}$/.test(name) && /[A-Z].*[A-Z]|[A-Z]\d|\d[A-Z]/.test(name);
      // ZeRO、NVLink 這類大小寫混合的專名，小寫出現時通常是一般英文（如 zero）
      const mixedCase = /[a-z][A-Z]|[A-Z]{2}[a-z]/.test(name);
      const rec = {
        id: it.id,
        name,
        caseSensitive: acronym || mixedCase,
        allowUpper: mixedCase,
        trackOnly: name.length <= TRACK_ONLY_MAX_LEN || isGenericWord(name),
        track: it.track || '',
        // 名稱越接近詞條本身越優先（如 ECC 優先對應名稱較短的詞條）
        weight: (it.term === name ? 0 : 1) + (it.term || '').length / 1000,
      };
      const key = name.toLowerCase();
      if (!byLower.has(key)) byLower.set(key, []);
      byLower.get(key).push(rec);
    }
  }
  for (const list of byLower.values()) list.sort((a, b) => a.weight - b.weight);
  matcher = { re: buildRegex([...byLower.keys()]), byLower, byExclude: new Map() };
}

function buildRegex(names) {
  const alt = names.slice().sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?<![A-Za-z0-9_])(${alt})(s?)(?![A-Za-z0-9_])`, 'gi');
}

// 排除某詞條時，連它的名稱也要從比對中拿掉；否則「PDU Capacity Check」會整段吃掉，
// 裡面的「PDU」就無法另外標示
function regexFor(exclude) {
  if (!exclude) return matcher.re;
  if (!matcher.byExclude.has(exclude)) {
    const names = [...matcher.byLower].filter(([, list]) => list.some((r) => r.id !== exclude)).map(([k]) => k);
    matcher.byExclude.set(exclude, buildRegex(names));
  }
  return matcher.byExclude.get(exclude);
}

export const Glossary = {
  _loading: null,

  load() {
    if (!this._loading) {
      this._loading = (async () => {
        const items = await Data.loadAllTerms();
        build(items);
      })();
    }
    return this._loading;
  },

  get(id) { return entries ? entries.get(id) : null; },

  all() { return entries ? [...entries.values()] : []; },

  // 測試與工具用：直接以陣列建立字典
  _buildForTest(items) { build(items); },
};

function resolve(word, ctx) {
  const list = matcher.byLower.get(word.toLowerCase());
  if (!list) return null;
  for (const rec of list) {
    if (rec.caseSensitive && rec.name !== word && !(rec.allowUpper && word === word.toUpperCase())) continue;
    if (rec.trackOnly && rec.track && ctx.track && rec.track !== ctx.track) continue;
    if (rec.trackOnly && rec.track && !ctx.track) continue;
    if (ctx.exclude && rec.id === ctx.exclude) continue;
    return rec;
  }
  return null;
}

/**
 * 純文字 → HTML，字典內的詞包成可點選的按鈕。
 * ctx: { track, seen: Set（同一畫面只標第一次出現）, exclude: 不標示的詞條 id }
 */
export function linkify(text, ctx = {}) {
  if (!text) return '';
  if (!matcher) return esc(text);
  let out = '';
  let last = 0;
  for (const m of text.matchAll(regexFor(ctx.exclude))) {
    const rec = resolve(m[1], ctx);
    if (!rec || (ctx.seen && ctx.seen.has(rec.id))) continue;
    if (ctx.seen) ctx.seen.add(rec.id);
    out += esc(text.slice(last, m.index));
    // 用 inline span 而非 button：button 是 inline-block，跨行時會整塊置中換行
    out += `<span class="term" role="button" tabindex="0" data-term="${esc(rec.id)}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

// ---------- 詞彙小卡（popover / 手機底部面板） ----------

let pop = null;
let anchor = null;

function close() {
  if (!pop) return;
  pop.hidden = true;
  if (anchor) anchor.classList.remove('open');
  anchor = null;
}

function place(el) {
  if (window.matchMedia('(max-width: 640px)').matches) {
    pop.classList.add('sheet');
    pop.style.left = '';
    pop.style.top = '';
    return;
  }
  pop.classList.remove('sheet');
  const r = el.getBoundingClientRect();
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  let left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), window.innerWidth - w - 12);
  let top = r.bottom + 8;
  if (top + h > window.innerHeight - 12 && r.top - h - 8 > 12) top = r.top - h - 8;
  pop.style.left = `${left}px`;
  pop.style.top = `${Math.max(12, top)}px`;
}

// 詞條出處：Sheet 詞彙顯示單元與章節，補充詞彙另外標示
export function termWhere(tm) {
  return [tm.kind === 'extension' ? t('gl_extension') : tm.extra ? t('gl_supplement') : tm.subjectName || tm.track, sectionLabel(tm.topic)].filter(Boolean).join(' · ');
}

// 資料沒有逐詞的官方網址時，改用 Google 限定 docs.nvidia.com 搜尋，避免猜測深層網址
export function docsSearchUrl(tm) {
  const name = (tm.term || '').replace(/\s*\([^()]*\)\s*/g, ' ').trim() || tm.termEn;
  const domain = /^[a-z0-9.-]+$/i.test(tm.docsDomain || '') ? `site:${tm.docsDomain} ` : '';
  return `https://www.google.com/search?q=${encodeURIComponent(`${domain}${name}`)}`;
}

export const glossaryHref = (id) => `#/glossary?term=${encodeURIComponent(id)}`;

// 小卡與詞彙庫共用的連結列
export function termLinks(tm, { inGlossary = false } = {}) {
  const links = [];
  if (tm.officialUrl) {
    links.push(`<a href="${esc(tm.officialUrl)}" target="_blank" rel="noopener">${esc(t('gl_official'))} ↗</a>`);
  }
  links.push(`<a href="${esc(docsSearchUrl(tm))}" target="_blank" rel="noopener">${esc(t('gl_search_docs'))} ↗</a>`);
  if (!inGlossary) links.push(`<a href="${glossaryHref(tm.id)}">${esc(t('gl_open'))} →</a>`);
  return `<div class="gl-links">${links.join('')}</div>`;
}

function open(id, el) {
  const tm = Glossary.get(id);
  if (!tm) return;
  const showZh = I18N.showZh();
  const seen = new Set([id]);
  const ctx = { track: tm.track, seen };
  const title = tm.term;
  const sub = tm.termEn && tm.termEn !== tm.term ? tm.termEn : '';
  const where = termWhere(tm);

  pop.innerHTML = `
    <div class="gl-head">
      <div>
        <div class="gl-term">${esc(title)}</div>
        ${sub ? `<div class="gl-term-en">${esc(sub)}</div>` : ''}
        ${showZh && tm.keywordZh ? `<div class="gl-term-zh">${esc(tm.keywordZh)}</div>` : ''}
      </div>
      <button type="button" class="gl-close" aria-label="${esc(t('gl_close'))}">✕</button>
    </div>
    ${tm.meaningEn ? `<p class="gl-mean">${linkify(tm.meaningEn, ctx)}</p>` : ''}
    ${showZh && tm.meaningZh ? `<p class="gl-mean-zh">${linkify(tm.meaningZh, ctx)}</p>` : ''}
    ${showZh && tm.note ? `<p class="gl-note">${esc(tm.note)}</p>` : ''}
    ${termLinks(tm)}
    ${where ? `<div class="gl-where">${esc(where)}</div>` : ''}`;
  pop.hidden = false;
  if (anchor) anchor.classList.remove('open');
  anchor = el;
  el.classList.add('open');
  place(el);
  pop.querySelector('.gl-close').focus({ preventScroll: true });
}

// 全站只需呼叫一次
export function initGlossaryPopover() {
  if (pop) return;
  pop = document.createElement('div');
  pop.className = 'gl-pop';
  pop.setAttribute('role', 'dialog');
  pop.hidden = true;
  document.body.appendChild(pop);

  // capture 階段攔截，避免點詞彙時同時選到選項或翻動詞卡
  document.addEventListener('click', (e) => {
    const termEl = e.target.closest && e.target.closest('.term');
    if (termEl) {
      e.preventDefault();
      e.stopPropagation();
      if (anchor === termEl && !pop.hidden) close();
      else open(termEl.dataset.term, termEl);
      return;
    }
    if (e.target.closest && e.target.closest('.gl-close')) { close(); return; }
    if (!pop.hidden && !pop.contains(e.target)) close();
  }, true);

  document.addEventListener('keydown', (e) => {
    const termEl = e.target.closest && e.target.closest('span.term');
    if (termEl && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      e.stopPropagation();
      open(termEl.dataset.term, termEl);
      return;
    }
    if (e.key === 'Escape' && !pop.hidden) {
      const back = anchor;
      close();
      if (back) back.focus({ preventScroll: true });
      e.stopPropagation();
    }
  }, true);
  window.addEventListener('hashchange', close);
  window.addEventListener('resize', close);
}

export function glossaryIsOpen() { return !!pop && !pop.hidden; }

// ---------- 查不到的詞（只存在這台瀏覽器，供補充詞彙時參考） ----------

const MISSING_KEY = 'ncp_missing_terms';

export const MissingTerms = {
  all() {
    try { return JSON.parse(localStorage.getItem(MISSING_KEY) || '{}'); } catch (_) { return {}; }
  },
  add(term) {
    const t2 = (term || '').trim();
    if (t2.length < 2) return;
    const data = this.all();
    const cur = data[t2] || { n: 0, at: 0 };
    data[t2] = { n: cur.n + 1, at: Date.now() };
    try { localStorage.setItem(MISSING_KEY, JSON.stringify(data)); } catch (_) { /* 忽略 */ }
  },
  remove(term) {
    const data = this.all();
    delete data[term];
    try { localStorage.setItem(MISSING_KEY, JSON.stringify(data)); } catch (_) { /* 忽略 */ }
  },
};

// 依名稱或別名找詞條（選字查詢用）；找不到回傳 null
export function findTerm(text) {
  if (!matcher) return null;
  const word = (text || '').trim().replace(/^[\s"'“”(（\[]+|[\s"'“”)）\].,;:!?。，；：]+$/g, '');
  if (!word) return null;
  const tryWord = (w) => {
    const list = matcher.byLower.get(w.toLowerCase());
    return list && list.length ? list[0].id : null;
  };
  return tryWord(word) || (/s$/i.test(word) ? tryWord(word.slice(0, -1)) : null);
}

// ---------- 選字查詢：反白任何文字 → 「查詢」按鈕 ----------

let lookupBtn = null;
let lookupText = '';

function hideLookup() {
  if (lookupBtn) lookupBtn.hidden = true;
}

function selectionInfo() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const text = String(sel).replace(/\s+/g, ' ').trim();
  if (text.length < 2 || text.length > 60) return null;
  const view = document.getElementById('view');
  const node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  if (!view || !node || !view.contains(node)) return null;
  if (node.closest('input, textarea, select, .gl-pop')) return null;
  const rect = sel.getRangeAt(0).getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  return { text, rect };
}

function showLookup() {
  const info = selectionInfo();
  if (!info) { hideLookup(); return; }
  lookupText = info.text;
  lookupBtn.hidden = false;
  const w = lookupBtn.offsetWidth;
  const left = Math.min(Math.max(8, info.rect.left + info.rect.width / 2 - w / 2), window.innerWidth - w - 8);
  // 放在選取範圍下方，避開手機原生的複製選單（通常在上方）
  let top = info.rect.bottom + 8;
  if (top + 40 > window.innerHeight) top = info.rect.top - 44;
  lookupBtn.style.left = `${left}px`;
  lookupBtn.style.top = `${top}px`;
}

export function initSelectionLookup() {
  if (lookupBtn) return;
  lookupBtn = document.createElement('button');
  lookupBtn.type = 'button';
  lookupBtn.className = 'lookup-btn';
  lookupBtn.hidden = true;
  document.body.appendChild(lookupBtn);

  let timer = null;
  document.addEventListener('selectionchange', () => {
    clearTimeout(timer);
    timer = setTimeout(showLookup, 220);
  });
  // 按下按鈕時不要讓瀏覽器清掉選取範圍
  lookupBtn.addEventListener('pointerdown', (e) => e.preventDefault());
  lookupBtn.addEventListener('click', () => {
    const text = lookupText;
    const id = findTerm(text);
    if (id) {
      open(id, lookupBtn);
    } else {
      MissingTerms.add(text);
      location.hash = `#/glossary?q=${encodeURIComponent(text)}`;
    }
    window.getSelection().removeAllRanges();
    hideLookup();
  });
  window.addEventListener('scroll', hideLookup, { passive: true });
  window.addEventListener('hashchange', hideLookup);
}

export function refreshLookupLabel() {
  if (lookupBtn) lookupBtn.textContent = t('gl_lookup');
}

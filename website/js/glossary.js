// 專業詞彙：在題目、選項、解析中標出字典內的詞，點選即顯示解釋。
// 字典 = Sheet 的 Terminology（terminology.json）+ 補充詞彙（glossary-extra.json）。
import { Data } from './data.js';
import { I18N, t, sectionLabel } from './i18n.js';
import { esc } from './ui.js';

// 由複合詞名拆出的單字若是一般英文字，連結會誤判，直接排除
const STOP = new Set([
  'active', 'armed', 'init', 'sorting', 'final qa', 'gating router', 'calibration',
  'levels 1', 'alpha', 'rank r', 'nfd', 'ppe', 'loto', 'pre-ln', 'sdg', 'dora',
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
  for (const it of items) {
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
  const names = [...byLower.keys()].sort((a, b) => b.length - a.length);
  const alt = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  matcher = {
    re: new RegExp(`(?<![A-Za-z0-9_])(${alt})(s?)(?![A-Za-z0-9_])`, 'gi'),
    byLower,
  };
}

export const Glossary = {
  _loading: null,

  load() {
    if (!this._loading) {
      this._loading = (async () => {
        const [terms, extra] = await Promise.all([Data.loadTerms(), Data.loadGlossaryExtra()]);
        const aliasMap = extra.aliases || {};
        const sheet = terms.map((x) => ({ ...x, aliases: aliasMap[x.term] || [] }));
        const extras = (extra.items || []).map((x) => ({ ...x, extra: true }));
        build(sheet.concat(extras));
      })();
    }
    return this._loading;
  },

  get(id) { return entries ? entries.get(id) : null; },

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
  for (const m of text.matchAll(matcher.re)) {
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

function open(id, el) {
  const tm = Glossary.get(id);
  if (!tm) return;
  const showZh = I18N.showZh();
  const seen = new Set([id]);
  const ctx = { track: tm.track, seen };
  const title = tm.term;
  const sub = tm.termEn && tm.termEn !== tm.term ? tm.termEn : '';
  const where = tm.extra ? t('gl_supplement') : [tm.track && `NCP-${tm.track}`, sectionLabel(tm.topic)].filter(Boolean).join(' · ');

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

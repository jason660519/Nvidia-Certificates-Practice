// 各單元測驗：設定 → 作答（共用 runner）→ 成績
import { Data, shuffle, catalogCountOfGroup, catalogCountOfTrack } from '../data.js';
import { runQuiz } from '../runner.js';
import { I18N, t, groupLabel } from '../i18n.js';
import { enLabel } from '../bilingual.js';
import { esc, qs, qsa, toast } from '../ui.js';

const PREF_KEY = 'ncp_quiz_prefs';
const COUNTS = ['10', '20', '30', '50', 'all'];
const GROUP_DESC = { 精選版: 'quiz_grp_core', 大量版: 'quiz_grp_bulk', 標準版: 'quiz_grp_std' };

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch (_) { return {}; }
}
function savePrefs(p) {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) { /* 忽略 */ }
}

const fmt = (n) => Number(n).toLocaleString('en-US');

export async function renderQuiz(root, params) {
  const idx = await Data.loadIndex();
  const showZh = I18N.showZh();
  const L = (s) => (showZh ? s : enLabel(s));

  if (!idx.tracks.length) {
    root.innerHTML = `<h1>${esc(t('quiz_title'))}</h1><div class="card">${esc(t('quiz_pending'))}</div>`;
    return;
  }

  const prefs = Object.assign({ track: idx.tracks[0].id, group: '', set: 'ALL', count: '20', domain: 'ALL' }, loadPrefs());
  if (params.track && idx.tracks.some((x) => x.id === params.track)) {
    if (prefs.track !== params.track) Object.assign(prefs, { group: '', set: 'ALL', domain: 'ALL' });
    prefs.track = params.track;
  }
  if (!idx.tracks.some((x) => x.id === prefs.track)) prefs.track = idx.tracks[0].id;
  if (!COUNTS.includes(prefs.count)) prefs.count = '20';

  let pool = [];       // 目前範圍內（不含重複題）的題目
  let poolToken = 0;

  root.innerHTML = `
    <div class="page-head"><h1>${esc(t('quiz_title'))}</h1></div>
    <div id="quiz-setup" class="setup">
      <section class="card setup-step">
        <h3 class="step-title"><span class="step-n">1</span>${esc(t('quiz_step_track'))}</h3>
        <div class="choice-grid" id="q-tracks"></div>
      </section>
      <section class="card setup-step">
        <h3 class="step-title"><span class="step-n">2</span>${esc(t('quiz_step_bank'))}</h3>
        <div class="choice-grid" id="q-groups"></div>
      </section>
      <section class="card setup-step">
        <h3 class="step-title"><span class="step-n">3</span>${esc(t('quiz_step_scope'))}</h3>
        <div class="chip-grid" id="q-sets"></div>
        <label class="inline-field mt">
          <span>${esc(t('quiz_domain'))}</span>
          <select class="input" id="q-domain"></select>
        </label>
      </section>
      <section class="card setup-step">
        <h3 class="step-title"><span class="step-n">4</span>${esc(t('quiz_step_count'))}</h3>
        <div class="seg" id="q-count" role="group"></div>
      </section>
      <div class="start-bar">
        <div class="start-summary">
          <b id="q-sum-n"></b>
          <span class="muted" id="q-sum-scope"></span>
        </div>
        <button type="button" class="btn primary lg" id="q-start">${esc(t('quiz_start'))}</button>
      </div>
    </div>
    <div id="quiz-area"></div>
  `;

  const setup = qs('#quiz-setup', root);
  const area = qs('#quiz-area', root);
  const tracksEl = qs('#q-tracks', root);
  const groupsEl = qs('#q-groups', root);
  const setsEl = qs('#q-sets', root);
  const domainSel = qs('#q-domain', root);
  const countEl = qs('#q-count', root);
  const startBtn = qs('#q-start', root);

  const track = () => idx.tracks.find((x) => x.id === prefs.track);
  const group = () => track().groups.find((g) => g.group === prefs.group) || track().groups[0];
  const groupCount = (g) => g.sets.reduce((a, x) => a + x.uniqueCount, 0);
  const setReady = (x) => Number(x?.uniqueCount) || 0;

  function renderTracks() {
    tracksEl.innerHTML = idx.tracks.map((tr) => `
      <button type="button" class="choice ${tr.id === prefs.track ? 'active' : ''}" data-v="${tr.id}" aria-pressed="${tr.id === prefs.track}">
        <span class="choice-title">${esc(tr.name)}</span>
        <span class="choice-sub">${esc(tr.full)}${showZh && tr.fullZh ? ` · ${esc(tr.fullZh)}` : ''}</span>
        <span class="choice-n">${esc(t('quiz_ready_bank', { ready: fmt(tr.uniqueQuestionCount), bank: fmt(catalogCountOfTrack(tr)) }))}</span>
      </button>`).join('');
  }

  function renderGroups() {
    const tr = track();
    if (!tr.groups.length) {
      prefs.group = '';
      groupsEl.innerHTML = `<p class="muted">${esc(t('quiz_pending'))}</p>`;
      return;
    }
    if (!tr.groups.some((g) => g.group === prefs.group)) prefs.group = tr.groups[0].group;
    groupsEl.innerHTML = tr.groups.map((g) => `
      <button type="button" class="choice ${g.group === prefs.group ? 'active' : ''}" data-v="${g.group}" aria-pressed="${g.group === prefs.group}">
        <span class="choice-title">${esc(groupLabel(g.label, g.labelEn))}</span>
        <span class="choice-sub">${esc(t(GROUP_DESC[g.label] || 'quiz_grp_std'))} · ${esc(t('quiz_n_tests', { n: g.sets.length }))}</span>
        <span class="choice-n">${esc(t('quiz_ready_bank', { ready: fmt(groupCount(g)), bank: fmt(catalogCountOfGroup(g)) }))}</span>
      </button>`).join('');
  }

  function renderSets() {
    const g = group();
    if (!g) { setsEl.innerHTML = ''; return; }
    const selected = g.sets.find((x) => x.id === prefs.set);
    if (prefs.set !== 'ALL' && (!selected || !setReady(selected))) prefs.set = 'ALL';
    const allDisabled = !groupCount(g);
    setsEl.innerHTML = `
      <button type="button" class="pick ${prefs.set === 'ALL' ? 'active' : ''}" data-v="ALL" aria-pressed="${prefs.set === 'ALL'}" ${allDisabled ? 'disabled' : ''}>
        <b>${esc(t('quiz_random_scope'))}</b>
        <span>${allDisabled
          ? `${esc(t('quiz_awaiting'))} · ${esc(t('quiz_bank_n', { n: fmt(catalogCountOfGroup(g)) }))}`
          : `${esc(t('quiz_random_desc'))} · ${esc(t('quiz_ready_bank', { ready: fmt(groupCount(g)), bank: fmt(catalogCountOfGroup(g)) }))}`}</span>
      </button>
      ${g.sets.map((x) => {
        const empty = !setReady(x);
        return `
        <button type="button" class="pick ${prefs.set === x.id ? 'active' : ''}" data-v="${x.id}" aria-pressed="${prefs.set === x.id}" ${empty ? 'disabled' : ''}>
          <b>${esc(x.label)}</b>
          <span>${empty
            ? `${esc(t('quiz_awaiting'))} · ${esc(t('quiz_bank_n', { n: fmt(x.catalogCount) }))}`
            : esc(t('quiz_n_short', { n: x.uniqueCount }))}</span>
        </button>`;
      }).join('')}`;
  }

  function renderCounts() {
    countEl.innerHTML = COUNTS.map((c) => `
      <button type="button" data-v="${c}" class="${c === prefs.count ? 'active' : ''}" aria-pressed="${c === prefs.count}">
        ${c === 'all' ? esc(t('quiz_all')) : c}
      </button>`).join('');
  }

  async function refreshPool() {
    const token = ++poolToken;
    startBtn.disabled = true;
    qs('#q-sum-n', root).textContent = t('loading');
    const raw = group() ? await Data.poolFor(prefs.track, group().group, prefs.set === 'ALL' ? null : prefs.set) : [];
    if (token !== poolToken) return;
    const uniq = raw.filter((x) => !x.dupOf);
    const domains = Array.from(new Set(uniq.map((x) => x.domain).filter(Boolean))).sort();
    if (prefs.domain !== 'ALL' && !domains.includes(prefs.domain)) prefs.domain = 'ALL';
    domainSel.innerHTML = `<option value="ALL">${esc(t('quiz_all_domains'))} (${fmt(uniq.length)})</option>` +
      domains.map((d) => `<option value="${esc(d)}">${esc(L(d))} (${uniq.filter((x) => x.domain === d).length})</option>`).join('');
    domainSel.value = prefs.domain;
    pool = prefs.domain === 'ALL' ? uniq : uniq.filter((x) => x.domain === prefs.domain);
    updateSummary();
  }

  function scopeLabel() {
    const tr = track();
    const g = group();
    if (!g) return `${tr.name} · ${t('quiz_pending')}`;
    const setLbl = prefs.set === 'ALL'
      ? t('quiz_random_desc')
      : (g.sets.find((x) => x.id === prefs.set) || {}).label;
    const parts = [tr.name];
    if (tr.groups.length > 1) parts.push(groupLabel(g.label, g.labelEn));
    parts.push(setLbl);
    if (prefs.domain !== 'ALL') parts.push(L(prefs.domain));
    return parts.join(' · ');
  }

  function quizSize() {
    return prefs.count === 'all' ? pool.length : Math.min(parseInt(prefs.count, 10), pool.length);
  }

  function updateSummary() {
    qs('#q-sum-n', root).textContent = t('quiz_summary', { n: fmt(quizSize()) });
    qs('#q-sum-scope', root).textContent = scopeLabel();
    startBtn.disabled = !pool.length;
  }

  function changed(level) {
    savePrefs(prefs);
    if (level <= 1) renderTracks();
    if (level <= 2) renderGroups();
    if (level <= 3) renderSets();
    renderCounts();
    if (level <= 3) refreshPool(); else updateSummary();
  }

  tracksEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b || b.dataset.v === prefs.track) return;
    Object.assign(prefs, { track: b.dataset.v, group: '', set: 'ALL', domain: 'ALL' });
    changed(1);
  });
  groupsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b || b.dataset.v === prefs.group) return;
    Object.assign(prefs, { group: b.dataset.v, set: 'ALL', domain: 'ALL' });
    changed(2);
  });
  setsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b || b.disabled || b.dataset.v === prefs.set) return;
    prefs.set = b.dataset.v;
    changed(3);
  });
  domainSel.addEventListener('change', () => { prefs.domain = domainSel.value; changed(3); });
  countEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    prefs.count = b.dataset.v;
    changed(4);
  });

  function showSetup() {
    setup.hidden = false;
    area.innerHTML = '';
    refreshPool();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startBtn.addEventListener('click', () => {
    if (!pool.length) { toast(t('quiz_no_questions')); return; }
    const items = shuffle(pool).slice(0, quizSize());
    setup.hidden = true;
    runQuiz(area, items, scopeLabel(), {
      track: prefs.track, group: group().group,
      testId: prefs.set === 'ALL' ? null : prefs.set,
    }, { onRetry: showSetup });
    window.scrollTo({ top: 0 });
  });

  changed(1);
}

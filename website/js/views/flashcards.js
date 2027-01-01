// 專業詞彙 Flashcards（含 Leitner 排程）
import { Data, shuffle } from '../data.js';
import { Store } from '../store.js';
import { I18N, t, sectionLabel } from '../i18n.js';
import { linkify, glossaryIsOpen } from '../glossary.js';
import { esc, qs, qsa } from '../ui.js';

const MAX_BOX = 5;
const PREF_KEY = 'ncp_fc_prefs';

function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); } catch (_) { return {}; }
}
function savePrefs(p) {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) { /* 忽略 */ }
}

function dots(box) {
  return `<span class="dots" aria-hidden="true">${Array.from({ length: MAX_BOX }, (_, i) =>
    `<i class="${i < box ? 'on' : ''}"></i>`).join('')}</span>`;
}

export async function renderFlashcards(root, params) {
  const idx = await Data.loadIndex();
  const all = [];
  for (const tr of idx.tracks) {
    const questions = await Data.loadTrackQuestions(tr.id);
    for (const q of questions) {
      const keys = Array.isArray(q.answer) ? q.answer : [q.answer];
      const picked = (q.options || []).filter((opt) => keys.includes(opt.k));
      all.push({
        id: q.id,
        track: q.track,
        section: q.domain,
        topic: q.topic || q.domain,
        term: q.qEn,
        termEn: '',
        keywordZh: q.qZh,
        meaningEn: picked.map((opt) => `${opt.k}. ${opt.en}`).join(' · ') + (q.explanation ? `\n${q.explanation}` : ''),
        meaningZh: picked.map((opt) => `${opt.k}. ${opt.zh || opt.en}`).join(' · '),
      });
    }
  }
  const trackCounts = Object.fromEntries(idx.tracks.map((tr) => [tr.id, all.filter((x) => x.track === tr.id).length]));
  const showZh = I18N.showZh();
  const prefs = Object.assign({ track: 'ALL', section: 'ALL', scope: 'all', shuffled: false }, loadPrefs());
  if (params.track && idx.tracks.some((tr) => tr.id === params.track)) {
    prefs.track = params.track;
    prefs.section = 'ALL';
  }

  const session = { queue: [], pos: 0, flipped: false, known: 0, missed: [] };

  const scopes = [
    ['all', t('fc_scope_all')], ['due', t('fc_scope_due')],
    ['new', t('fc_scope_new')], ['fav', t('fc_scope_fav')],
  ];

  root.innerHTML = `
    <div class="page-head">
      <h1>${esc(t('fc_title'))}</h1>
    </div>
    <div class="card toolbar">
      <div class="seg" id="fc-track" role="group" aria-label="${esc(t('fc_track'))}">
        <button type="button" data-v="ALL">${esc(t('fc_all_tracks'))} <span class="n">${all.length}</span></button>
        ${idx.tracks.map((tr) => `<button type="button" data-v="${tr.id}">${esc(tr.name)} <span class="n">${trackCounts[tr.id] || 0}</span></button>`).join('')}
      </div>
      <div class="toolbar-row">
        <label class="inline-field">
          <span>${esc(t('fc_section'))}</span>
          <select class="input" id="fc-section"></select>
        </label>
        <div class="seg sm" id="fc-scope" role="group" aria-label="${esc(t('fc_scope'))}">
          ${scopes.map(([v, l]) => `<button type="button" data-v="${v}">${esc(l)}</button>`).join('')}
        </div>
        <span class="spacer"></span>
        <button type="button" class="btn ghost sm" id="fc-shuffle" aria-pressed="false">${esc(t('fc_shuffle'))}</button>
      </div>
    </div>
    <div id="fc-area"></div>
  `;

  const trackSeg = qs('#fc-track', root);
  const sectionSel = qs('#fc-section', root);
  const scopeSeg = qs('#fc-scope', root);
  const shuffleBtn = qs('#fc-shuffle', root);
  const area = qs('#fc-area', root);

  function syncControls() {
    qsa('button', trackSeg).forEach((b) => b.classList.toggle('active', b.dataset.v === prefs.track));
    qsa('button', scopeSeg).forEach((b) => b.classList.toggle('active', b.dataset.v === prefs.scope));
    shuffleBtn.classList.toggle('active', prefs.shuffled);
    shuffleBtn.setAttribute('aria-pressed', String(prefs.shuffled));
    shuffleBtn.textContent = prefs.shuffled ? t('fc_shuffle_on') : t('fc_shuffle');
  }

  function fillSections() {
    const secs = Array.from(new Set(all
      .filter((x) => prefs.track === 'ALL' || x.track === prefs.track)
      .map((x) => x.section).filter(Boolean)));
    if (!secs.includes(prefs.section)) prefs.section = 'ALL';
    sectionSel.innerHTML = `<option value="ALL">${esc(t('fc_all_sections'))}</option>` +
      secs.map((sn) => `<option value="${esc(sn)}">${esc(sectionLabel(sn))}</option>`).join('');
    sectionSel.value = prefs.section;
  }

  function buildQueue() {
    let pool = all.filter((x) => prefs.track === 'ALL' || x.track === prefs.track);
    if (prefs.section !== 'ALL') pool = pool.filter((x) => x.section === prefs.section);
    if (prefs.scope === 'new') pool = pool.filter((x) => Store.flashStat(x.id).seen === 0);
    if (prefs.scope === 'fav') pool = pool.filter((x) => Store.isFavTerm(x.id));
    if (prefs.scope === 'due') {
      pool = pool.filter((x) => {
        const st = Store.flashStat(x.id);
        return st.seen === 0 || st.due <= Date.now();
      });
    }
    if (prefs.shuffled) {
      pool = shuffle(pool);
    } else {
      // 未熟／到期者優先
      pool.sort((a, b) => {
        const sa = Store.flashStat(a.id);
        const sb = Store.flashStat(b.id);
        if (sa.box !== sb.box) return sa.box - sb.box;
        return sa.due - sb.due;
      });
    }
    startRound(pool);
  }

  function startRound(cards) {
    session.queue = cards;
    session.pos = 0;
    session.flipped = false;
    session.known = 0;
    session.missed = [];
    render();
  }

  const current = () => session.queue[session.pos];

  function render() {
    if (!session.queue.length) {
      area.innerHTML = `<div class="card empty">
        <p>${esc(t('fc_none'))}</p>
      </div>`;
      return;
    }
    const tm = current();
    if (!tm) { renderDone(); return; }

    const st = Store.flashStat(tm.id);
    const total = session.queue.length;
    const pct = Math.round((session.pos / total) * 100);
    const starred = Store.isFavTerm(tm.id);
    const topic = sectionLabel(tm.topic || tm.section);
    const status = st.seen === 0
      ? `<span class="chip new">${esc(t('fc_new_card'))}</span>`
      : `<span class="mastery" title="${esc(t('fc_mastery', { n: st.box }))}">${dots(st.box)}<span class="sr">${esc(t('fc_mastery', { n: st.box }))}</span></span>`;
    const star = `<button type="button" class="fc-star ${starred ? 'on' : ''}" aria-pressed="${starred}" title="${esc(t(starred ? 'fc_starred' : 'fc_star'))} (S)">${starred ? '★' : '☆'}</button>`;
    const ctx = { track: tm.track, seen: new Set(), exclude: tm.id };
    // 正面另用一組 seen：正反面各自標示，點詞只開小卡、不會翻卡
    const frontCtx = { track: tm.track, seen: new Set(), exclude: tm.id };
    const showTermBelow = tm.termEn && tm.termEn !== tm.term;

    area.innerHTML = `
      <div class="fc-progress">
        <div class="bar"><i style="width:${pct}%"></i></div>
        <span class="fc-count">${esc(t('fc_progress', { i: session.pos + 1, total }))}</span>
      </div>

      <div class="fc-card ${session.flipped ? 'flipped' : ''}" id="fc-card" tabindex="0" role="button"
           aria-label="${esc(t('fc_flip'))}" aria-pressed="${session.flipped}">
        <div class="fc-inner">
          <section class="fc-face front" aria-hidden="${session.flipped}">
            <header class="fc-top">
              <span class="fc-topic">${tm.track ? `<b>${esc(tm.track)}</b> · ` : ''}${esc(topic)}</span>
              ${star}
            </header>
            <div class="fc-main">
              <div class="fc-term">${linkify(tm.term, frontCtx)}</div>
              ${showTermBelow ? `<div class="fc-term-en">${linkify(tm.termEn, frontCtx)}</div>` : ''}
              ${showZh && tm.keywordZh ? `<div class="fc-term-zh">${linkify(tm.keywordZh, frontCtx)}</div>` : ''}
            </div>
            <footer class="fc-foot">${status}<span class="fc-hint">${esc(t('fc_tap'))}</span></footer>
          </section>
          <section class="fc-face back" aria-hidden="${!session.flipped}">
            <header class="fc-top">
              <span class="fc-topic"><b>${esc(tm.term)}</b>${showTermBelow ? ` · ${esc(tm.termEn)}` : ''}</span>
              ${star}
            </header>
            <div class="fc-back-body">
              ${tm.meaningEn ? `<p class="fc-mean">${linkify(tm.meaningEn, { ...ctx, seen: new Set() })}</p>` : ''}
              ${showZh && tm.meaningZh ? `<div class="fc-zh"><div class="lbl">${esc(t('fc_meaning_zh'))}</div><p>${linkify(tm.meaningZh, { ...ctx, seen: new Set() })}</p></div>` : ''}
              ${!tm.meaningEn && !(showZh && tm.meaningZh) ? `<p class="muted">${esc(t('fc_no_meaning'))}</p>` : ''}
              ${showZh && tm.note ? `<div class="fc-note"><span class="lbl">${esc(t('fc_note_label'))}</span>${esc(tm.note)}</div>` : ''}
            </div>
            <footer class="fc-foot">${status}<span class="fc-hint">${esc(t('fc_tap'))}</span></footer>
          </section>
        </div>
      </div>

      <div class="fc-actions">
        <button type="button" class="btn bad lg" id="fc-no"><kbd>←</kbd> ${esc(t('fc_forgot'))}</button>
        <button type="button" class="btn ghost lg" id="fc-flip"><kbd>Space</kbd> ${esc(t('fc_flip'))}</button>
        <button type="button" class="btn ok lg" id="fc-yes">${esc(t('fc_known'))} <kbd>→</kbd></button>
      </div>
      <p class="faint center fc-help">${esc(t('fc_hint'))}</p>
    `;

    const card = qs('#fc-card', area);
    card.addEventListener('click', (e) => {
      if (e.target.closest('.fc-star')) return;
      // 使用者在反白文字（準備查詞）時不翻卡
      if (String(window.getSelection()).trim()) return;
      flip();
    });
    qsa('.fc-star', area).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); toggleStar(); }));
    qs('#fc-flip', area).addEventListener('click', flip);
    qs('#fc-yes', area).addEventListener('click', () => answer(true));
    qs('#fc-no', area).addEventListener('click', () => answer(false));
  }

  function flip() {
    session.flipped = !session.flipped;
    const card = qs('#fc-card', area);
    if (!card) return;
    card.classList.toggle('flipped', session.flipped);
    card.setAttribute('aria-pressed', String(session.flipped));
    qs('.fc-face.front', card).setAttribute('aria-hidden', String(session.flipped));
    qs('.fc-face.back', card).setAttribute('aria-hidden', String(!session.flipped));
  }

  function toggleStar() {
    const tm = current();
    if (!tm) return;
    Store.toggleFavTerm(tm.id);
    const on = Store.isFavTerm(tm.id);
    qsa('.fc-star', area).forEach((b) => {
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      b.textContent = on ? '★' : '☆';
      b.title = `${t(on ? 'fc_starred' : 'fc_star')} (S)`;
    });
  }

  // 未翻面時先翻面讓使用者看到答案，再由第二次操作記錄結果
  function answer(remembered) {
    const tm = current();
    if (!tm) return;
    if (!session.flipped) { flip(); return; }
    Store.flashRecord(tm.id, remembered);
    if (remembered) session.known++; else session.missed.push(tm);
    session.pos++;
    session.flipped = false;
    render();
  }

  function renderDone() {
    const total = session.known + session.missed.length;
    area.innerHTML = `
      <div class="card fc-done">
        <h2>${esc(t('fc_done'))}</h2>
        <div class="fc-done-stats">
          <div class="stat"><div class="num ok">${session.known}</div><div class="lbl">${esc(t('fc_known'))}</div></div>
          <div class="stat"><div class="num bad">${session.missed.length}</div><div class="lbl">${esc(t('fc_forgot'))}</div></div>
          <div class="stat"><div class="num">${total}</div><div class="lbl">${esc(t('fc_total'))}</div></div>
        </div>
        ${session.missed.length ? `<div class="chip-list">${session.missed.map((m) =>
          `<button type="button" class="term chip" data-term="${esc(m.id)}">${esc(m.term)}</button>`).join('')}</div>` : ''}
        <div class="row center-row">
          ${session.missed.length ? `<button type="button" class="btn primary" id="fc-missed">${esc(t('fc_review_missed', { n: session.missed.length }))}</button>` : ''}
          <button type="button" class="btn ${session.missed.length ? '' : 'primary'}" id="fc-again">${esc(t('fc_again'))}</button>
          <a class="btn ghost" href="#/dashboard">${esc(t('fc_view_progress'))}</a>
        </div>
      </div>`;
    const missedBtn = qs('#fc-missed', area);
    if (missedBtn) missedBtn.addEventListener('click', () => startRound(session.missed.slice()));
    qs('#fc-again', area).addEventListener('click', buildQueue);
  }

  function onKey(e) {
    if (!document.body.contains(area)) { document.removeEventListener('keydown', onKey); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || glossaryIsOpen()) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (!current()) return;
    const onButton = tag === 'button' || tag === 'a';
    if ((e.key === ' ' || e.key === 'Enter') && !onButton) { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); answer(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); answer(false); }
    else if (e.key === 's' || e.key === 'S') { e.preventDefault(); toggleStar(); }
  }
  document.addEventListener('keydown', onKey);

  function changed() {
    savePrefs({ track: prefs.track, section: prefs.section, scope: prefs.scope, shuffled: prefs.shuffled });
    syncControls();
    buildQueue();
  }

  trackSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.track = b.dataset.v;
    fillSections();
    changed();
  });
  scopeSeg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.scope = b.dataset.v;
    changed();
  });
  sectionSel.addEventListener('change', () => { prefs.section = sectionSel.value; changed(); });
  shuffleBtn.addEventListener('click', () => { prefs.shuffled = !prefs.shuffled; changed(); });

  fillSections();
  syncControls();
  buildQueue();
}

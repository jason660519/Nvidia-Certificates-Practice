// 可重用的作答流程（測驗與錯題複習共用）
import { Store } from './store.js';
import { I18N, t } from './i18n.js';
import {
  enLabel, enExplanation, enRationale, enEvidence, enBreakdown, parseSource, splitEN, zhBlocks,
} from './bilingual.js';
import { linkify, glossaryIsOpen } from './glossary.js';
import { esc, qs, qsa, toast } from './ui.js';

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
const SEGMENT_LIMIT = 60; // 題數超過時改用單一進度條

// 每個段落（題幹、各選項、各段解析）各自標示第一次出現的詞，
// 避免「選項標過、解析就沒底線」讓使用者以為不能點
const block = (ctx) => ({ track: ctx.track, seen: new Set() });

function sameSet(a, b) {
  if (a.length !== b.length) return false;
  const x = a.slice().sort();
  const y = b.slice().sort();
  return x.every((v, i) => v === y[i]);
}

function fmtTime(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * @param {HTMLElement} area 容器
 * @param {Array} items 題目陣列
 * @param {string} label 顯示名稱
 * @param {object} meta  { track, group, testId }
 * @param {object} hooks { onRetry }
 */
export function runQuiz(area, items, label, meta, hooks = {}) {
  const showZh = I18N.showZh();
  const s = {
    items,
    pos: 0,
    chosen: [],
    answers: new Array(items.length).fill(null), // { chosen, correct }
    startedAt: Date.now(),
    finished: false,
  };
  const L = (text) => (showZh ? (text || '') : enLabel(text));
  // 同一容器重新開始作答時，讓舊的鍵盤監聽自行失效
  const runId = String(Date.now() + Math.random());
  area.dataset.run = runId;

  // ---------- 畫面片段 ----------

  function progressHtml() {
    const n = s.items.length;
    const done = s.answers.filter(Boolean);
    const ok = done.filter((a) => a.correct).length;
    const segs = n <= SEGMENT_LIMIT
      ? `<div class="q-segs" role="list">${s.items.map((_, i) => {
        const a = s.answers[i];
        const cls = [a ? (a.correct ? 'ok' : 'bad') : '', i === s.pos ? 'cur' : ''].join(' ');
        return `<button type="button" role="listitem" class="${cls}" data-jump="${i}" ${a || i === s.pos ? '' : 'disabled'}
          aria-label="${esc(t('q_of', { i: i + 1, total: n }))}"></button>`;
      }).join('')}</div>`
      : `<div class="bar"><i style="width:${Math.round((done.length / n) * 100)}%"></i></div>`;
    return `
      <div class="q-top">
        <div class="q-top-row">
          <span class="q-label">${esc(label)}</span>
          <span class="q-score"><span class="ok">✓ ${ok}</span><span class="bad">✗ ${done.length - ok}</span></span>
          <button type="button" class="btn ghost sm" id="q-quit">${esc(t('q_end'))}</button>
        </div>
        ${segs}
      </div>`;
  }

  function optionHtml(q, o, ctx, ans) {
    const multi = q.type === 'multi';
    const chosen = ans ? ans.chosen : s.chosen;
    const isSel = chosen.includes(o.k);
    let state = '';
    let mark = '';
    if (ans) {
      if (q.answer.includes(o.k)) { state = 'correct'; mark = '✓'; }
      else if (isSel) { state = 'wrong'; mark = '✗'; }
      else state = 'dim';
    } else if (isSel) state = 'selected';

    let why = '';
    if (ans && q.rationales && q.rationales[o.k]) {
      const raw = q.rationales[o.k];
      const en = enRationale(raw);
      const zh = showZh ? splitEN(raw).zh : '';
      why = `<div class="opt-why">${en ? `<p>${linkify(en, block(ctx))}</p>` : ''}${zh ? `<p class="zh">${linkify(zh, block(ctx))}</p>` : ''}</div>`;
    }
    return `
      <div class="opt ${state}" data-k="${o.k}" role="${multi ? 'checkbox' : 'radio'}"
           aria-checked="${isSel}" aria-disabled="${!!ans}" tabindex="${ans ? -1 : 0}">
        <span class="key">${o.k}</span>
        <div class="opt-body">
          <div class="opt-en">${linkify(o.en || o.zh, block(ctx))}</div>
          ${showZh && o.zh && o.en ? `<div class="opt-zh">${linkify(o.zh, block(ctx))}</div>` : ''}
          ${why}
        </div>
        ${mark ? `<span class="opt-mark" aria-hidden="true">${mark}</span>` : ''}
      </div>`;
  }

  function zhSection(text, ctx) {
    const blocks = zhBlocks(text);
    if (!blocks.length) return '';
    return blocks.map((b) => `<p>${b.label ? `<b>${esc(b.label)}</b> ` : ''}${linkify(b.body.replace(/\s*•\s*/g, '\n• '), block(ctx))}</p>`).join('');
  }

  function explainHtml(q, ans, ctx) {
    const expl = enExplanation(q);
    const ev = enEvidence(q);
    const br = enBreakdown(q);
    const src = parseSource(q);
    const optText = (k) => (q.options.find((o) => o.k === k) || {}).en || '';

    const parts = [];
    // 精選題組的佐證原文常與解析相同，重複時不再顯示
    ev.quotes = ev.quotes.filter((x) => x !== expl);

    if (expl) parts.push(`<section><h4>${esc(t('q_explanation'))}</h4><p class="pre">${linkify(expl, block(ctx))}</p></section>`);

    if (br.key || br.distractors.length) {
      parts.push(`<section><h4>${esc(t('q_key_insight'))}</h4>
        ${br.key ? `<p><span class="lbl">${esc(t('q_key_phrase'))}</span> ${linkify(br.key, block(ctx))}</p>` : ''}
        ${br.distractors.length ? `<ul class="distractors">${br.distractors.map((d) =>
          `<li><b>${d.k}</b> <span class="muted">${linkify(optText(d.k), block(ctx))}</span><br>${d.onlyWhen ? esc(t('q_only_when')) : ''}${linkify(d.text, block(ctx))}</li>`).join('')}</ul>` : ''}
      </section>`);
    }

    if (ev.quotes.length || ev.text) {
      parts.push(`<section><h4>${esc(t('q_evidence'))}</h4>
        ${ev.quotes.map((x) => `<blockquote>${linkify(x, block(ctx))}</blockquote>`).join('')}
        ${ev.text ? `<p class="pre">${linkify(ev.text, block(ctx))}</p>` : ''}
      </section>`);
    }

    const srcName = showZh ? (src.nameZh || src.nameEn) : (src.nameEn || src.url);
    if (src.url || srcName) {
      parts.push(`<section><h4>${esc(t('q_source'))}</h4>
        <p>${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(srcName || src.url)} ↗</a>` : esc(srcName)}</p>
        ${showZh && src.info ? `<p class="faint">${esc(src.info)}</p>` : ''}
      </section>`);
    }

    if (showZh) {
      const zh = [
        zhSection(splitEN(q.explanation).zh, ctx),
        zhSection(q.breakdown, ctx),
        zhSection(splitEN(q.evidence).zh, ctx),
      ].filter(Boolean).join('');
      if (zh) parts.push(`<details class="zh-details" open><summary>${esc(t('q_zh_details'))}</summary><div class="zh">${zh}</div></details>`);
    }

    return `<div class="explain">${parts.join('')}</div>`;
  }

  function verdictHtml(q, ans) {
    return `
      <div class="verdict ${ans.correct ? 'ok' : 'bad'}" role="status">
        <div class="verdict-title">${esc(t(ans.correct ? 'q_correct_plain' : 'q_wrong_plain'))}</div>
        <div class="verdict-detail">
          <span>${esc(t('q_answer_label'))}: <b>${q.answer.join(', ')}</b></span>
          ${ans.correct ? '' : `<span>${esc(t('q_your_pick'))}: <b>${ans.chosen.join(', ')}</b></span>`}
        </div>
      </div>`;
  }

  // ---------- 作答 ----------

  function renderQuestion() {
    const q = s.items[s.pos];
    const ans = s.answers[s.pos];
    const multi = q.type === 'multi';
    const ctx = { track: q.track, seen: new Set() };
    const isLast = s.pos + 1 >= s.items.length;
    const domain = L(q.domain);

    area.innerHTML = `
      <div class="quiz-shell">
        ${progressHtml()}
        <article class="card q-card">
          <div class="q-meta">
            <span class="q-num">${esc(t('q_of', { i: s.pos + 1, total: s.items.length }))}</span>
            <span class="chip ${multi ? 'warn' : ''}">${esc(multi ? t('q_select_n', { n: q.answer.length }) : t('q_select_one'))}</span>
            ${domain ? `<span class="chip domain" title="${esc([L(q.sub), L(q.topic)].filter(Boolean).join(' › '))}">${esc(domain)}</span>` : ''}
          </div>
          <h2 class="qstem">${linkify(q.qEn || q.qZh, block(ctx))}</h2>
          ${showZh && q.qZh && q.qEn ? `<p class="qstem-zh">${linkify(q.qZh, block(ctx))}</p>` : ''}
          ${ans ? verdictHtml(q, ans) : ''}
          <div class="opts" role="${multi ? 'group' : 'radiogroup'}">
            ${q.options.map((o) => optionHtml(q, o, ctx, ans)).join('')}
          </div>
          ${ans ? explainHtml(q, ans, ctx) : ''}
          <div class="q-actions">
            <button type="button" class="btn ghost" id="q-fav" aria-pressed="${Store.isFav(q.id)}">${esc(t(Store.isFav(q.id) ? 'q_saved' : 'q_save'))}</button>
            <span class="spacer"></span>
            ${s.pos > 0 ? `<button type="button" class="btn ghost" id="q-prev">← ${esc(t('q_prev'))}</button>` : ''}
            ${ans
              ? `<button type="button" class="btn primary" id="q-next">${esc(t(isLast ? 'q_see_results' : 'q_next'))}</button>`
              : `<button type="button" class="btn primary" id="q-submit" ${s.chosen.length ? '' : 'disabled'}>${esc(t('q_submit'))}</button>`}
          </div>
          <p class="faint key-hint">${esc(t('q_key_hint'))}</p>
        </article>
      </div>`;

    qsa('.opt', area).forEach((el) => el.addEventListener('click', () => {
      // 反白選項文字查詞時不要順便選取答案
      if (String(window.getSelection()).trim()) return;
      pick(el.dataset.k);
    }));
    const submitBtn = qs('#q-submit', area);
    if (submitBtn) submitBtn.addEventListener('click', submit);
    const nextBtn = qs('#q-next', area);
    if (nextBtn) nextBtn.addEventListener('click', next);
    const prevBtn = qs('#q-prev', area);
    if (prevBtn) prevBtn.addEventListener('click', prev);
    qs('#q-fav', area).addEventListener('click', toggleFav);
    qsa('[data-jump]', area).forEach((b) => b.addEventListener('click', () => jump(+b.dataset.jump)));
    bindQuit();
  }

  function pick(k) {
    const q = s.items[s.pos];
    if (s.answers[s.pos] || !q.options.some((o) => o.k === k)) return;
    if (q.type === 'multi') {
      const i = s.chosen.indexOf(k);
      if (i >= 0) s.chosen.splice(i, 1); else s.chosen.push(k);
    } else {
      s.chosen = [k];
    }
    qsa('.opt', area).forEach((o) => {
      const on = s.chosen.includes(o.dataset.k);
      o.classList.toggle('selected', on);
      o.setAttribute('aria-checked', String(on));
    });
    const btn = qs('#q-submit', area);
    if (btn) btn.disabled = !s.chosen.length;
  }

  function submit() {
    const q = s.items[s.pos];
    if (s.answers[s.pos]) return;
    if (!s.chosen.length) { toast(t('q_pick_first')); return; }
    if (q.type === 'multi' && s.chosen.length !== q.answer.length) {
      toast(t('q_select_n', { n: q.answer.length }));
      return;
    }
    const correct = sameSet(s.chosen, q.answer);
    s.answers[s.pos] = { chosen: s.chosen.slice(), correct };
    if (!correct) Store.markWrong(q, s.chosen.slice());
    else Store.clearWrong(q.id);
    s.chosen = [];
    renderQuestion();
    const v = qs('.verdict', area);
    if (v) v.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function goTo(i) {
    s.pos = i;
    s.chosen = [];
    renderQuestion();
    window.scrollTo({ top: area.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  }

  function next() {
    if (!s.answers[s.pos]) return;
    if (s.pos + 1 >= s.items.length) { renderResult(); return; }
    // 跳到下一個尚未作答的題目
    let i = s.pos + 1;
    while (i < s.items.length && s.answers[i]) i++;
    goTo(i < s.items.length ? i : s.pos + 1);
  }

  function prev() { if (s.pos > 0) goTo(s.pos - 1); }

  function jump(i) {
    if (i === s.pos) return;
    const firstOpen = s.answers.findIndex((a) => !a);
    if (s.answers[i] || i === firstOpen) goTo(i);
  }

  function toggleFav() {
    const q = s.items[s.pos];
    Store.toggleFav(q.id);
    const b = qs('#q-fav', area);
    b.textContent = t(Store.isFav(q.id) ? 'q_saved' : 'q_save');
    b.setAttribute('aria-pressed', String(Store.isFav(q.id)));
  }

  // 兩段式確認，避免誤觸結束（不使用瀏覽器原生 confirm）
  function bindQuit() {
    const b = qs('#q-quit', area);
    if (!b) return;
    let armed = false;
    let timer = null;
    b.addEventListener('click', () => {
      if (armed) { clearTimeout(timer); renderResult(); return; }
      armed = true;
      b.textContent = t('q_confirm_end_btn');
      b.classList.add('danger');
      timer = setTimeout(() => {
        armed = false;
        b.textContent = t('q_end');
        b.classList.remove('danger');
      }, 3000);
    });
  }

  // ---------- 成績 ----------

  function renderResult() {
    s.finished = true;
    const records = s.items.map((q, i) => ({ q, a: s.answers[i] })).filter((r) => r.a);
    const total = records.length;
    if (!total) {
      area.innerHTML = `<div class="card empty">${esc(t('q_none_answered'))}</div>`;
      if (hooks.onRetry) hooks.onRetry(true);
      return;
    }
    const correct = records.filter((r) => r.a.correct).length;
    const rate = Math.round((correct / total) * 100);
    const elapsed = Date.now() - s.startedAt;

    Store.recordQuiz({
      id: 'q' + Date.now(), label, track: meta.track, group: meta.group,
      testId: meta.testId, total, correct, at: Date.now(), ms: elapsed,
      items: records.map((r) => ({ qid: r.q.id, chosen: r.a.chosen, correct: r.a.correct })),
    });

    const byDomain = new Map();
    for (const r of records) {
      const key = L(r.q.domain) || t('db_uncategorized');
      const d = byDomain.get(key) || { n: 0, ok: 0 };
      d.n++; if (r.a.correct) d.ok++;
      byDomain.set(key, d);
    }
    const domainRows = [...byDomain].sort((a, b) => a[0].localeCompare(b[0])).map(([k, d]) => {
      const p = Math.round((d.ok / d.n) * 100);
      return `<div class="dom-row">
        <div class="dom-name">${esc(k)}</div>
        <div class="bar ${p >= 70 ? 'ok' : (p < 50 ? 'bad' : '')}"><i style="width:${p}%"></i></div>
        <div class="dom-val">${d.ok}/${d.n}</div>
      </div>`;
    }).join('');

    const wrong = records.filter((r) => !r.a.correct);
    const optLine = (q, keys) => keys.map((k) => {
      const o = q.options.find((x) => x.k === k) || {};
      return `<div><b>${k}.</b> ${esc(o.en || o.zh || '')}</div>`;
    }).join('');
    const wrongList = wrong.map((r) => `
      <details class="list-item wrong-item">
        <summary>
          <span class="lq">${esc(r.q.qEn || r.q.qZh)}</span>
        </summary>
        ${showZh && r.q.qZh && r.q.qEn ? `<div class="lzh">${esc(r.q.qZh)}</div>` : ''}
        <div class="wrong-ans">
          <div class="ok-text"><span class="lbl">${esc(t('q_answer_label'))}</span>${optLine(r.q, r.q.answer)}</div>
          <div class="bad-text"><span class="lbl">${esc(t('q_your_pick'))}</span>${optLine(r.q, r.a.chosen)}</div>
        </div>
      </details>`).join('');

    area.innerHTML = `
      <div class="card result-card">
        <div class="ring" style="--p:${rate}"><span>${rate}%</span></div>
        <div class="result-main">
          <h2>${esc(t('q_results'))}</h2>
          <p class="muted">${esc(label)}</p>
          <div class="result-stats">
            <div><b class="ok">${correct}</b><span>${esc(t('q_n_correct'))}</span></div>
            <div><b class="bad">${total - correct}</b><span>${esc(t('q_n_wrong'))}</span></div>
            <div><b>${fmtTime(elapsed)}</b><span>⏱</span></div>
          </div>
          <div class="row">
            ${wrong.length ? `<button type="button" class="btn primary" id="q-retry-wrong">${esc(t('q_retry_wrong', { n: wrong.length }))}</button>` : ''}
            ${hooks.onRetry ? `<button type="button" class="btn ${wrong.length ? '' : 'primary'}" id="q-retry">${esc(t('q_new_quiz'))}</button>` : ''}
            <a class="btn ghost" href="#/review">${esc(t('nav_review'))}</a>
          </div>
        </div>
      </div>
      <div class="card">
        <h3>${esc(t('q_by_domain'))}</h3>
        <div class="dom-list">${domainRows}</div>
      </div>
      <div class="card">
        <h3>${esc(t('q_wrong_list'))}</h3>
        ${wrongList || `<p class="faint">${esc(t('q_all_correct'))}</p>`}
      </div>`;

    const retryBtn = qs('#q-retry', area);
    if (retryBtn) retryBtn.addEventListener('click', () => hooks.onRetry(false));
    const retryWrong = qs('#q-retry-wrong', area);
    if (retryWrong) {
      retryWrong.addEventListener('click', () => {
        runQuiz(area, wrong.map((r) => r.q), `${label} · ${t('q_review_label')}`, meta, hooks);
      });
    }
    window.scrollTo({ top: area.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
  }

  // ---------- 鍵盤 ----------

  function onKey(e) {
    if (!document.body.contains(area) || s.finished || area.dataset.run !== runId) {
      document.removeEventListener('keydown', onKey);
      return;
    }
    if (!qs('.q-card', area)) return;
    if (e.metaKey || e.ctrlKey || e.altKey || glossaryIsOpen()) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    const answered = !!s.answers[s.pos];
    const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    const num = '123456'.indexOf(key);

    if (!answered && (KEYS.includes(key) || num >= 0)) {
      e.preventDefault();
      pick(KEYS.includes(key) ? key : KEYS[num]);
    } else if (!answered && (key === ' ' || key === 'Enter') && e.target.classList && e.target.classList.contains('opt')) {
      e.preventDefault();
      pick(e.target.dataset.k);
    } else if (key === 'Enter' && tag !== 'button' && tag !== 'a') {
      e.preventDefault();
      if (answered) next(); else submit();
    } else if (key === 'ArrowRight' && answered) {
      e.preventDefault(); next();
    } else if (key === 'ArrowLeft') {
      e.preventDefault(); prev();
    }
  }
  document.addEventListener('keydown', onKey);

  renderQuestion();
}

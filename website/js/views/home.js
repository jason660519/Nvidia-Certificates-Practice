// 首頁：總覽與快速開始
import { Data } from '../data.js';
import { Store } from '../store.js';
import { I18N, t, userLabel } from '../i18n.js';
import { esc, qs } from '../ui.js';

export async function renderHome(root) {
  const idx = await Data.loadIndex();
  const s = Store.state;
  const wrong = Store.wrongCount();
  const fav = Store.favCount();
  const showZh = I18N.showZh();

  const trackCards = idx.tracks.map((tr) => `
    <div class="card track-card" data-track="${tr.id}">
      <div class="row-between">
        <h3 style="margin:0">${esc(tr.name)}</h3>
        <span class="badge green">${esc(t('home_n_questions', { n: tr.uniqueQuestionCount }))}</span>
      </div>
      <p class="faint" style="margin:6px 0 12px">${esc(tr.full)}${showZh && tr.fullZh ? '<br>' + esc(tr.fullZh) : ''}</p>
      <div class="row" style="gap:16px;margin-bottom:12px">
        <div><span class="badge">${esc(t('home_n_terms', { n: tr.termCount }))}</span></div>
        <div><span class="badge">${esc(t('home_n_sections', { n: tr.sections.length }))}</span></div>
      </div>
      <div class="row">
        <a class="btn sm" href="#/quiz?track=${tr.id}">${esc(t('home_start_quiz'))}</a>
        <a class="btn sm ghost" href="#/flashcards?track=${tr.id}">${esc(t('home_flashcards'))}</a>
      </div>
    </div>
  `).join('');

  const recent = s.quiz.slice(0, 4).map((r) => `
    <div class="row-between" style="padding:6px 0;border-bottom:1px solid var(--border)">
      <span>${esc(r.label)}</span>
      <span class="badge ${r.correct / r.total >= 0.7 ? 'ok' : 'warn'}">${r.correct}/${r.total}</span>
    </div>
  `).join('') || `<p class="faint">${esc(t('home_no_recent'))}</p>`;

  root.innerHTML = `
    <h1>${esc(t('home_hi', { name: userLabel(Store.user) }))}</h1>
    <p class="muted">${esc(t('home_which'))}</p>
    ${idx.pendingQuestions ? `<p class="muted">${esc(t('home_pending', { n: idx.pendingQuestions }))}</p>` : ''}

    <div class="grid cols-4 mb">
      <div class="card stat"><div class="num">${idx.totalQuestions}</div><div class="lbl">${esc(t('home_total_q'))}</div></div>
      <div class="card stat"><div class="num">${s.quiz.length ? Math.max(...s.quiz.map((r) => r.total)) : 0}</div><div class="lbl">${esc(t('home_max_quiz'))}</div></div>
      <div class="card stat"><div class="num" style="color:var(--bad)">${wrong}</div><div class="lbl">${esc(t('home_to_review'))}</div></div>
      <div class="card stat"><div class="num" style="color:var(--info)">${fav}</div><div class="lbl">${esc(t('home_favorites'))}</div></div>
    </div>

    <div class="grid cols-3">${trackCards}</div>

    <div class="card mt">
      <h3>${esc(t('home_recent'))}</h3>
      ${recent}
    </div>

    <div class="row mt">
      <a class="btn primary" href="#/quiz">${esc(t('home_random_quiz'))}</a>
      <a class="btn" href="#/review">${esc(t('home_go_review'))}${wrong ? ` (${wrong})` : ''}</a>
      <a class="btn ghost" href="#/dashboard">${esc(t('home_view_progress'))}</a>
    </div>
  `;

  root.querySelectorAll('.track-card').forEach((c) => {
    c.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      location.hash = '#/quiz?track=' + c.dataset.track;
    });
  });
}

// 複習中心：錯題本與收藏題
import { Data } from '../data.js';
import { Store } from '../store.js';
import { runQuiz } from '../runner.js';
import { I18N, t } from '../i18n.js';
import { esc, qs, toast, confirmDialog } from '../ui.js';

export async function renderReview(root) {
  let tab = 'wrong';
  const showZh = I18N.showZh();

  root.innerHTML = `
    <h1>${esc(t('rv_title'))}</h1>
    <div class="tabs">
      <button data-tab="wrong" class="active">${esc(t('rv_tab_wrong'))}</button>
      <button data-tab="fav">${esc(t('rv_tab_fav'))}</button>
    </div>
    <div id="rev-body"><div class="loading"><div class="spinner"></div>${esc(t('loading'))}</div></div>
  `;

  const body = qs('#rev-body', root);
  root.querySelectorAll('.tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      root.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
      renderBody();
    });
  });

  async function loadItems(kind) {
    const keys = kind === 'wrong' ? Object.keys(Store.state.wrong) : Object.keys(Store.state.fav);
    const found = (await Promise.all(keys.map((id) => Data.findQuestion(id)))).filter(Boolean);
    if (kind === 'wrong') {
      found.sort((a, b) => (Store.state.wrong[b.id]?.lastAt || 0) - (Store.state.wrong[a.id]?.lastAt || 0));
    }
    return found;
  }

  async function renderBody() {
    body.innerHTML = `<div class="loading"><div class="spinner"></div>${esc(t('loading'))}</div>`;
    const items = await loadItems(tab);
    const practiceItems = items.filter((q) => q.status === 'verified');

    if (!items.length) {
      body.innerHTML = `<div class="card center muted">
        ${esc(tab === 'wrong' ? t('rv_no_wrong') : t('rv_no_fav'))}
      </div>`;
      return;
    }

    const list = items.slice(0, 300).map((q) => `
      <div class="list-item">
        <div class="row-between">
          <span class="badge">${esc(q.track)}${q.dupOf ? ` · ${esc(t('rv_duplicate'))}` : ''}</span>
          <span class="badge">${esc(t(`status_${q.status || 'pending'}`))}</span>
          ${tab === 'wrong' ? `<span class="badge bad">${esc(t('rv_missed_n', { n: Store.state.wrong[q.id]?.count || 0 }))}</span>` : ''}
        </div>
        <div class="lq" style="margin-top:6px">${esc(q.qEn || '')}</div>
        ${showZh && q.qZh ? `<div class="lzh">${esc(q.qZh)}</div>` : ''}
        <div class="row mt">
          <button class="btn sm" data-act="remove" data-id="${q.id}">${esc(tab === 'wrong' ? t('rv_remove_mastered') : t('rv_unfavorite'))}</button>
          ${!Store.isFav(q.id) && tab === 'wrong' ? `<button class="btn sm ghost" data-act="fav" data-id="${q.id}">${esc(t('q_save'))}</button>` : ''}
        </div>
      </div>`).join('');

    body.innerHTML = `
      <div class="card">
        <div class="row">
          <button class="btn primary" id="rev-practice" ${practiceItems.length ? '' : 'disabled'}>${esc(t('rv_start', { n: practiceItems.length }))}</button>
          <span class="spacer"></span>
          <button class="btn danger sm" id="rev-clear">${esc(t('rv_clear_all'))}</button>
        </div>
      </div>
      <div id="rev-run"></div>
      <div class="card">
        <h3>${esc(tab === 'wrong' ? t('rv_list_wrong', { n: items.length }) : t('rv_list_fav', { n: items.length }))}</h3>
        ${list}
        ${items.length > 300 ? `<p class="faint">${esc(t('rv_only_300'))}</p>` : ''}
      </div>`;

    qs('#rev-practice', body).addEventListener('click', () => {
      const label = tab === 'wrong' ? t('rv_label_wrong_review') : t('rv_label_fav_practice');
      runQuiz(qs('#rev-run', body), practiceItems, label, { track: '' }, {
        onRetry: () => renderBody(),
      });
      qs('#rev-run', body).scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    qs('#rev-clear', body).addEventListener('click', () => {
      const label = tab === 'wrong' ? t('rv_label_wrong') : t('rv_label_fav');
      if (!confirmDialog(t('rv_confirm_clear', { label }))) return;
      Store.update((s) => { if (tab === 'wrong') s.wrong = {}; else s.fav = {}; });
      toast(t('rv_cleared'));
      renderBody();
    });

    body.querySelectorAll('[data-act="remove"]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.id;
        if (tab === 'wrong') Store.clearWrong(id);
        else Store.update((s) => { delete s.fav[id]; });
        renderBody();
      });
    });

    body.querySelectorAll('[data-act="fav"]').forEach((b) => {
      b.addEventListener('click', () => { Store.toggleFav(b.dataset.id); renderBody(); });
    });
  }

  renderBody();
}

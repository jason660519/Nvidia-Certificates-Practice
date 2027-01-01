// 舊題區：只供查閱，不進入目前練習題組
import { Data } from '../data.js';
import { I18N, t } from '../i18n.js';
import { esc, qs } from '../ui.js';

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

function answerText(q, showZh) {
  const keys = Array.isArray(q.answer) ? q.answer : [q.answer];
  return (q.options || [])
    .filter((opt) => keys.includes(opt.k))
    .map((opt) => `${opt.k}. ${opt.en}${showZh && opt.zh ? ` / ${opt.zh}` : ''}`)
    .join(' · ');
}

export async function renderOldQuestions(root, params) {
  const idx = await Data.loadOldIndex();
  const showZh = I18N.showZh();

  if (params.id) {
    const q = await Data.findOldQuestion(params.id);
    if (!q) {
      root.innerHTML = `
        <div class="page-head"><h1>${esc(t('old_title'))}</h1></div>
        <div class="card"><p>${esc(t('old_missing'))}</p>
        <a class="btn" href="#/old-questions">${esc(t('old_back'))}</a></div>`;
      return;
    }
    root.innerHTML = `
      <div class="page-head">
        <h1>${esc(t('old_title'))}</h1>
        <p class="muted">${esc(q.id)}</p>
      </div>
      <article class="card">
        <p class="faint">${esc(q.track)} · ${esc(q.group || '')} · ${esc(t('old_status'))}: ${esc(q.status || '')}</p>
        <h2>${esc(q.qEn)}</h2>
        ${showZh && q.qZh ? `<p class="muted">${esc(q.qZh)}</p>` : ''}
        <ol class="old-options">
          ${(q.options || []).map((opt) => `
            <li><b>${esc(opt.k)}.</b> ${esc(opt.en)}${showZh && opt.zh ? `<div class="muted">${esc(opt.zh)}</div>` : ''}</li>
          `).join('')}
        </ol>
        <p><b>${esc(t('old_answer'))}:</b> ${esc(answerText(q, showZh))}</p>
        ${q.explanation ? `<p class="muted">${esc(q.explanation)}</p>` : ''}
        ${q.sourceUrl ? `<p class="faint"><a href="${esc(q.sourceUrl)}" target="_blank" rel="noopener">${esc(q.sourceUrl)}</a></p>` : ''}
      </article>
      <p class="mt"><a class="btn ghost" href="#/old-questions?track=${encodeURIComponent(q.track || '')}">${esc(t('old_back'))}</a></p>
    `;
    return;
  }

  const trackId = params.track && idx.tracks.some((tr) => tr.id === params.track) ? params.track : (idx.tracks[0]?.id || '');
  const track = idx.tracks.find((tr) => tr.id === trackId);
  const sets = (track?.groups || []).flatMap((g) => g.sets.map((s) => ({ ...s, group: g.group, labelGroup: g.label })));
  const setFile = params.set && sets.some((s) => s.file === params.set) ? params.set : (sets[0]?.file || '');
  const set = setFile ? await Data.loadOldSet(setFile) : { items: [] };

  root.innerHTML = `
    <div class="page-head">
      <h1>${esc(t('old_title'))}</h1>
      <p class="muted">${esc(t('old_note'))}</p>
      <p class="faint">${esc(t('old_count', { n: fmt(idx.catalogQuestions || idx.totalQuestions) }))}</p>
    </div>
    <div class="card toolbar">
      <div class="toolbar-row">
        <label class="inline-field">
          <span>${esc(t('old_track'))}</span>
          <select class="input" id="old-track">
            ${idx.tracks.map((tr) => `<option value="${esc(tr.id)}" ${tr.id === trackId ? 'selected' : ''}>${esc(tr.name)}</option>`).join('')}
          </select>
        </label>
        <label class="inline-field">
          <span>${esc(t('old_set'))}</span>
          <select class="input" id="old-set">
            ${sets.map((s) => `<option value="${esc(s.file)}" ${s.file === setFile ? 'selected' : ''}>${esc(s.labelGroup || s.group)} · ${esc(s.label)} (${fmt(s.catalogCount || s.count)})</option>`).join('')}
          </select>
        </label>
      </div>
    </div>
    <div class="card">
      ${(set.items || []).map((q) => `
        <div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--border)">
          <div>
            <b>${esc(q.id)}</b>
            <div class="faint">${esc(q.status || '')}</div>
            <div>${esc(q.qEn)}</div>
          </div>
          <a class="btn sm" href="#/old-questions?id=${encodeURIComponent(q.id)}">${esc(t('old_open'))}</a>
        </div>
      `).join('') || `<p class="muted">${esc(t('old_missing'))}</p>`}
    </div>
  `;

  qs('#old-track', root)?.addEventListener('change', (e) => {
    location.hash = `#/old-questions?track=${encodeURIComponent(e.target.value)}`;
  });
  qs('#old-set', root)?.addEventListener('change', (e) => {
    location.hash = `#/old-questions?track=${encodeURIComponent(trackId)}&set=${encodeURIComponent(e.target.value)}`;
  });
}

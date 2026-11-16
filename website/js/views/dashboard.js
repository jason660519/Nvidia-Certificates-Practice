// 進度儀表板：整體統計、各單元表現、弱點分析、詞彙熟練度
import { Data } from '../data.js';
import { Store } from '../store.js';
import { I18N, t, userLabel, sectionLabel } from '../i18n.js';
import { esc, qs, toast, confirmDialog } from '../ui.js';
import { LEITNER_DAYS } from '../config.js';

export async function renderDashboard(root) {
  const idx = await Data.loadIndex();
  const s = Store.state;
  const dateLocale = I18N.isEn() ? 'en-US' : 'zh-TW';

  root.innerHTML = `
    <h1>${esc(t('db_title'))}</h1>
    <div id="dash-body"><div class="loading"><div class="spinner"></div>${esc(t('loading_stats'))}</div></div>
  `;
  const body = qs('#dash-body', root);

  // ---------- 整體 ----------
  const totalQ = s.quiz.reduce((a, r) => a + r.total, 0);
  const totalC = s.quiz.reduce((a, r) => a + r.correct, 0);
  const overall = totalQ ? Math.round((totalC / totalQ) * 100) : 0;

  // ---------- 各單元 ----------
  const byTrack = {};
  for (const t of idx.tracks) byTrack[t.id] = { track: t, total: 0, correct: 0 };
  for (const r of s.quiz) {
    if (r.track && byTrack[r.track]) {
      byTrack[r.track].total += r.total;
      byTrack[r.track].correct += r.correct;
    }
  }

  // ---------- 錯題弱點 ----------
  const wrongIds = Object.keys(s.wrong);
  const wrongQs = (await Promise.all(wrongIds.map((id) => Data.findQuestion(id)))).filter(Boolean);
  const byDomain = {};
  for (const q of wrongQs) {
    const key = `${q.track} · ${sectionLabel(q.domain) || t('db_uncategorized')}`;
    byDomain[key] = (byDomain[key] || 0) + 1;
  }
  const weak = Object.entries(byDomain).sort((a, b) => b[1] - a[1]).slice(0, 10);

  // ---------- 詞彙熟練度 ----------
  const boxCount = Array(LEITNER_DAYS.length).fill(0);
  let seenTerms = 0;
  for (const [id, st] of Object.entries(s.flash)) {
    void id;
    if (st.seen > 0) { seenTerms++; boxCount[Math.min(st.box, boxCount.length - 1)]++; }
  }
  const totalTerms = idx.tracks.reduce((a, t) => a + t.termCount, 0);

  // ---------- 最近測驗 ----------
  const hist = s.quiz.slice(0, 12).map((r) => {
    const rate = Math.round((r.correct / r.total) * 100);
    return `<tr>
      <td>${esc(r.label)}</td>
      <td>${r.correct}/${r.total}</td>
      <td><span class="badge ${rate >= 70 ? 'ok' : 'warn'}">${rate}%</span></td>
      <td class="faint">${new Date(r.at).toLocaleDateString(dateLocale)}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="4" class="faint">${esc(t('db_no_records'))}</td></tr>`;

  body.innerHTML = `
    <div class="grid cols-4 mb">
      <div class="card stat"><div class="num">${s.quiz.length}</div><div class="lbl">${esc(t('db_quizzes'))}</div></div>
      <div class="card stat"><div class="num">${totalQ}</div><div class="lbl">${esc(t('db_answered'))}</div></div>
      <div class="card stat"><div class="num">${overall}%</div><div class="lbl">${esc(t('db_overall'))}</div></div>
      <div class="card stat"><div class="num" style="color:var(--bad)">${wrongIds.length}</div><div class="lbl">${esc(t('home_to_review'))}</div></div>
    </div>

    <div class="card">
      <h3>${esc(t('db_by_track'))}</h3>
      ${idx.tracks.map((tr) => {
        const d = byTrack[tr.id];
        const rate = d.total ? Math.round((d.correct / d.total) * 100) : 0;
        return `<div style="margin-bottom:14px">
          <div class="row-between" style="margin-bottom:4px">
            <b>${esc(tr.name)}</b>
            <span class="faint">${d.total ? `${d.correct}/${d.total}（${rate}%）` : esc(t('db_not_attempted'))}</span>
          </div>
          <div class="bar ${rate >= 70 ? 'ok' : ''}"><i style="width:${rate}%"></i></div>
        </div>`;
      }).join('')}
    </div>

    <div class="grid cols-2">
      <div class="card">
        <h3>${esc(t('db_weak'))}</h3>
        ${weak.length ? weak.map(([k, n]) => `
          <div class="row-between" style="padding:5px 0;border-bottom:1px solid var(--border)">
            <span class="faint" style="color:var(--text)">${esc(k)}</span>
            <span class="badge bad">${n}</span>
          </div>`).join('') : `<p class="faint">${esc(t('db_no_wrong'))}</p>`}
      </div>
      <div class="card">
        <h3>${esc(t('db_vocab'))}</h3>
        <p class="faint">${esc(t('db_vocab_seen', { seen: seenTerms, total: totalTerms }))}</p>
        ${LEITNER_DAYS.map((_, i) => `
          <div class="row-between" style="padding:4px 0">
            <span class="faint" style="color:var(--text)">${esc(t('db_box', { i }))}（${esc(i === 0 ? t('db_box_weak') : t('db_box_due', { n: LEITNER_DAYS[i] }))}）</span>
            <span class="badge">${boxCount[i] || 0}</span>
          </div>`).join('')}
      </div>
    </div>

    <div class="card">
      <h3>${esc(t('db_recent'))}</h3>
      <table class="data">
        <thead><tr><th>${esc(t('db_th_range'))}</th><th>${esc(t('db_th_score'))}</th><th>${esc(t('db_th_rate'))}</th><th>${esc(t('db_th_date'))}</th></tr></thead>
        <tbody>${hist}</tbody>
      </table>
    </div>

    <div class="card">
      <h3>${esc(t('db_manage'))}</h3>
      <p class="faint">${esc(t('db_signed_in', { name: userLabel(Store.user), user: Store.user.username }))}</p>
      <div class="row">
        <button class="btn danger" id="reset-progress">${esc(t('db_reset'))}</button>
      </div>
    </div>
  `;

  qs('#reset-progress', body).addEventListener('click', () => {
    if (!confirmDialog(t('db_reset_confirm'))) return;
    Store.resetProgress();
    toast(t('db_reset_done'));
    renderDashboard(root);
  });
}

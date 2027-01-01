// 應用入口：路由、頁首、語系、初始化
import { APP, LOCALE, SYNC } from './config.js';
import { Store } from './store.js';
import { Data } from './data.js';
import { Sync } from './sync.js';
import { I18N, t, userLabel } from './i18n.js';
import { esc, qs, toast } from './ui.js';
import { Glossary, initGlossaryPopover, initSelectionLookup, refreshLookupLabel } from './glossary.js';

import { renderLogin } from './views/login.js';
import { renderHome } from './views/home.js';
import { renderFlashcards } from './views/flashcards.js';
import { renderGlossary } from './views/glossary.js';
import { renderQuiz } from './views/quiz.js';
import { renderReview } from './views/review.js';
import { renderDashboard } from './views/dashboard.js';
import { renderOldQuestions } from './views/old-questions.js';

const ROUTES = {
  '': renderHome,
  '/': renderHome,
  '/flashcards': renderFlashcards,
  '/glossary': renderGlossary,
  '/quiz': renderQuiz,
  '/review': renderReview,
  '/dashboard': renderDashboard,
  '/old-questions': renderOldQuestions,
};

const NAV = [
  { href: '#/', key: 'nav_home' },
  { href: '#/flashcards', key: 'nav_flashcards' },
  { href: '#/glossary', key: 'nav_glossary' },
  { href: '#/quiz', key: 'nav_quiz' },
  { href: '#/review', key: 'nav_review' },
  { href: '#/dashboard', key: 'nav_dashboard' },
  { href: '#/old-questions', key: 'nav_old_questions' },
];

const SYNC_KEY = {
  local: 'sync_local', syncing: 'sync_syncing', synced: 'sync_synced', error: 'sync_error',
};

const appEl = () => document.getElementById('app');

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, queryStr] = raw.split('?');
  const params = {};
  if (queryStr) {
    for (const kv of queryStr.split('&')) {
      const [k, v] = kv.split('=');
      if (k) params[decodeURIComponent(k)] = decodeURIComponent(v || '');
    }
  }
  return { path: path || '/', params };
}

function applyLocale() {
  I18N.setMode(Store.mode);
  const isEn = I18N.isEn();
  document.documentElement.lang = isEn ? 'en' : 'zh-Hant';
  document.title = isEn ? APP.titleEn : APP.title;
}

function renderShell() {
  const { path } = parseHash();
  appEl().innerHTML = `
    <header class="header">
      <div class="header-inner">
        <div class="brand"><span class="dot"></span><span class="brand-text">${esc(t('app_short'))}</span></div>
        <nav class="nav">
          ${NAV.map((n) => `<a href="${n.href}" class="${n.href === `#${path}` || (n.href === '#/' && (path === '/' || path === '')) || (n.href === '#/old-questions' && path.startsWith('/old-questions')) ? 'active' : ''}">${esc(t(n.key))}</a>`).join('')}
        </nav>
        <div class="userbox">
          <select class="input" id="mode-sel" aria-label="Language">
            ${LOCALE.modes.map((m) => `<option value="${m}">${esc(t(m === 'en' ? 'mode_en' : 'mode_both'))}</option>`).join('')}
          </select>
          <span class="badge ${Store.syncStatus === 'synced' ? 'ok' : (Store.syncStatus === 'error' ? 'bad' : '')}" id="sync-badge" title="${esc(t(SYNC_KEY[Store.syncStatus] || 'sync_local'))}">${esc(t(SYNC_KEY[Store.syncStatus] || 'sync_local'))}</span>
          <span class="uname">${esc(userLabel(Store.user))}</span>
          <button class="btn sm ghost" id="logout-btn">${esc(t('logout'))}</button>
        </div>
      </div>
    </header>
    <main class="main${path === '/glossary' ? ' main-wide' : ''}" id="view"></main>
    <footer class="footer">${esc(t('app_title'))} v${esc(APP.version)} · ${esc(t('footer_source'))}</footer>
  `;

  const modeSel = qs('#mode-sel');
  modeSel.value = Store.mode;
  modeSel.addEventListener('change', () => {
    Store.setMode(modeSel.value);
    render(); // 重新渲染以套用語系
  });

  qs('#logout-btn').addEventListener('click', () => {
    Store.logout();
    applyLocale();
    render();
  });

  return qs('#view');
}

async function render() {
  applyLocale();

  if (!Store.user) { renderLogin(appEl(), () => afterLogin()); return; }

  const { path, params } = parseHash();
  const view = renderShell();
  const fn = ROUTES[path] || renderHome;

  view.innerHTML = `<div class="loading"><div class="spinner"></div>${esc(t('loading'))}</div>`;
  try {
    await Glossary.load();
    refreshLookupLabel();
    await fn(view, params);
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><h2>${esc(t('load_failed'))}</h2>
      <p class="muted">${esc(e.message || e)}</p>
      <p class="faint">${t('load_failed_hint')}</p></div>`;
  }
  window.scrollTo(0, 0);
}

async function afterLogin() {
  applyLocale();
  if (Sync.enabled) {
    const remote = await Sync.pull(Store.user.id);
    const localAt = Store.state.updatedAt || 0;
    if (remote && (remote.updatedAt || 0) > localAt) {
      Store.replaceState(remote);
      applyLocale();
      toast(t('db_cloud_loaded'));
    } else {
      Sync.push(Store.user.id, Store.state);
    }
  }
  render();
}

function onSyncStatus(st) {
  Store.syncStatus = st;
  const badge = document.getElementById('sync-badge');
  if (badge) {
    badge.textContent = t(SYNC_KEY[st] || 'sync_local');
    badge.title = badge.textContent;
    badge.className = 'badge ' + (st === 'synced' ? 'ok' : (st === 'error' ? 'bad' : ''));
  }
}

function init() {
  const enabled = Sync.init(onSyncStatus);
  initGlossaryPopover();
  initSelectionLookup();
  Store.restoreSession();
  window.addEventListener('hashchange', render);
  render();
  setInterval(checkContentUpdate, 60000);
  if (!enabled && SYNC.enabled) {
    console.warn('已設定 SYNC.enabled 但缺少 Supabase url/anonKey，暫以本機模式運作。');
  }
  // 註冊 Service Worker（PWA）
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // 新版 SW 接手時，目前頁面可能是舊 SW 從快取給的舊檔，重新整理一次換成新版
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').catch(() => { /* 忽略 */ });
  }
}

async function checkContentUpdate() {
  if (!Data.index?.sourceFingerprint || document.getElementById('content-update')) return;
  try {
    const response = await fetch(`${APP.dataBase}version.json`, { cache: 'no-store' });
    if (!response.ok) return;
    const next = await response.json();
    if (!next.fingerprint || next.fingerprint === Data.index.sourceFingerprint) return;
    const banner = document.createElement('aside');
    banner.id = 'content-update';
    banner.className = 'card content-update';
    banner.setAttribute('role', 'status');
    const label = document.createElement('span');
    label.textContent = t('content_available');
    const button = document.createElement('button');
    button.className = 'btn sm';
    button.textContent = t('content_reload');
    button.addEventListener('click', () => location.reload());
    banner.append(label, button);
    document.body.append(banner);
  } catch (_) { /* 離線時保留目前已載入的內容。 */ }
}

init();

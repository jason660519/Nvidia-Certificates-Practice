// 狀態管理：登入帳號、學習進度、本機持久化、雲端同步觸發
import { LEITNER_DAYS, LOCALE, findAccountByCredentials, findAccountById } from './config.js';
import { Sync } from './sync.js';

const SESSION_KEY = 'ncp_session';
const stateKey = (uid) => `ncp_state_${uid}`;
const DAY = 86400000;

function readStoredState(uid) {
  try {
    return JSON.parse(localStorage.getItem(stateKey(uid)) || 'null');
  } catch (_) {
    return null;
  }
}

function migrateLegacyState(account) {
  if (!account || localStorage.getItem(stateKey(account.id))) return;
  for (const legacyId of account.legacyIds || []) {
    const raw = localStorage.getItem(stateKey(legacyId));
    if (raw) {
      localStorage.setItem(stateKey(account.id), raw);
      return;
    }
  }
}

function sessionUser(account) {
  return { id: account.id, name: account.name, nameEn: account.nameEn, username: account.username };
}

const validMode = (m) => (LOCALE.modes.includes(m) ? m : LOCALE.default);

const emptyState = () => ({
  version: 1,
  flash: {},   // termId -> { box, due, seen, correct }
  quiz: [],    // 作答紀錄
  wrong: {},   // qid -> { count, lastAt, lastChosen, track }
  fav: {},     // qid -> true
  favTerm: {}, // termId -> true（詞卡收藏）
  settings: { mode: LOCALE.default },
  updatedAt: Date.now(),
});

const listeners = new Set();

export const Store = {
  user: null,
  state: emptyState(),
  syncStatus: 'idle', // idle | syncing | synced | error | local

  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  _emit() { listeners.forEach((fn) => fn()); },

  // ---------- 帳號 ----------
  login(username, password) {
    const acc = findAccountByCredentials(username, password);
    if (!acc) return false;
    this.user = sessionUser(acc);
    localStorage.setItem(SESSION_KEY, JSON.stringify(this.user));
    migrateLegacyState(acc);
    this._loadState();
    return true;
  },

  logout() {
    this.user = null;
    localStorage.removeItem(SESSION_KEY);
    this.state = emptyState();
    this._emit();
  },

  restoreSession() {
    try {
      const u = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      const acc = u && findAccountById(u.id);
      if (acc) {
        // Rebuild from current config so renamed display names apply, including legacy son1/son2 sessions.
        this.user = sessionUser(acc);
        localStorage.setItem(SESSION_KEY, JSON.stringify(this.user));
        migrateLegacyState(acc);
        this._loadState();
        return true;
      }
    } catch (_) { /* ignore */ }
    return false;
  },

  // ---------- 持久化 ----------
  _loadState() {
    if (!this.user) return;
    const local = readStoredState(this.user.id);
    this.state = Object.assign(emptyState(), local || {});
    this.state.settings = Object.assign({ mode: LOCALE.default }, this.state.settings || {});
    this.state.settings.mode = validMode(this.state.settings.mode);
    this._emit();
  },

  persist() {
    if (!this.user) return;
    this.state.updatedAt = Date.now();
    localStorage.setItem(stateKey(this.user.id), JSON.stringify(this.state));
    Sync.push(this.user.id, this.state);
  },

  update(fn) { fn(this.state); this.persist(); this._emit(); },

  // 由雲端覆蓋本機狀態（同步用）
  replaceState(next) {
    if (!this.user || !next) return;
    this.state = Object.assign(emptyState(), next);
    this.state.settings = Object.assign({ mode: LOCALE.default }, this.state.settings || {});
    this.state.settings.mode = validMode(this.state.settings.mode);
    localStorage.setItem(stateKey(this.user.id), JSON.stringify(this.state));
    this._emit();
  },

  resetProgress() {
    if (!this.user) return;
    this.state = emptyState();
    this.persist();
    this._emit();
  },

  // ---------- Flashcards（Leitner） ----------
  flashRecord(termId, remembered) {
    const cur = this.state.flash[termId] || { box: 0, due: 0, seen: 0, correct: 0 };
    cur.seen += 1;
    if (remembered) {
      cur.correct += 1;
      cur.box = Math.min(cur.box + 1, LEITNER_DAYS.length - 1);
    } else {
      cur.box = 0;
    }
    cur.due = Date.now() + (LEITNER_DAYS[cur.box] || 0) * DAY;
    this.update((s) => { s.flash[termId] = cur; });
  },

  flashStat(termId) {
    return this.state.flash[termId] || { box: 0, due: 0, seen: 0, correct: 0 };
  },

  toggleFavTerm(termId) {
    this.update((s) => {
      s.favTerm = s.favTerm || {};
      if (s.favTerm[termId]) delete s.favTerm[termId];
      else s.favTerm[termId] = true;
    });
  },

  isFavTerm(termId) { return !!(this.state.favTerm && this.state.favTerm[termId]); },

  // ---------- 測驗 ----------
  recordQuiz(result) {
    this.update((s) => {
      s.quiz.unshift(result);
      if (s.quiz.length > 60) s.quiz.length = 60; // 僅保留最近 60 次
    });
  },

  // ---------- 錯題 ----------
  markWrong(q, chosen) {
    this.update((s) => {
      const w = s.wrong[q.id] || { count: 0 };
      w.count += 1;
      w.lastAt = Date.now();
      w.lastChosen = chosen;
      w.track = q.track;
      s.wrong[q.id] = w;
    });
  },

  clearWrong(qid) {
    this.update((s) => { delete s.wrong[qid]; });
  },

  wrongCount() { return Object.keys(this.state.wrong).length; },

  // ---------- 收藏 ----------
  toggleFav(qid) {
    this.update((s) => {
      if (s.fav[qid]) delete s.fav[qid];
      else s.fav[qid] = true;
    });
  },

  isFav(qid) { return !!this.state.fav[qid]; },
  favCount() { return Object.keys(this.state.fav).length; },

  // ---------- 設定 ----------
  setMode(mode) {
    this.update((s) => { s.settings.mode = validMode(mode); });
  },
  get mode() {
    return validMode((this.state.settings && this.state.settings.mode) || LOCALE.default);
  },
};

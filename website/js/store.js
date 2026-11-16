// 狀態管理：登入帳號、學習進度、本機持久化、雲端同步觸發
import { ACCOUNTS, LEITNER_DAYS, LOCALE } from './config.js';
import { Sync } from './sync.js';

const SESSION_KEY = 'ncp_session';
const stateKey = (uid) => `ncp_state_${uid}`;
const DAY = 86400000;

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
    const acc = ACCOUNTS.find(
      (a) => a.username === username.trim() && a.password === password
    );
    if (!acc) return false;
    this.user = { id: acc.id, name: acc.name, nameEn: acc.nameEn, username: acc.username };
    localStorage.setItem(SESSION_KEY, JSON.stringify(this.user));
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
      const acc = u && ACCOUNTS.find((a) => a.id === u.id);
      if (acc) {
        // 以目前設定重建使用者資訊（名稱可能已更新）
        this.user = { id: acc.id, name: acc.name, nameEn: acc.nameEn, username: acc.username };
        localStorage.setItem(SESSION_KEY, JSON.stringify(this.user));
        this._loadState();
        return true;
      }
    } catch (_) { /* ignore */ }
    return false;
  },

  // ---------- 持久化 ----------
  _loadState() {
    if (!this.user) return;
    let local = null;
    try {
      local = JSON.parse(localStorage.getItem(stateKey(this.user.id)) || 'null');
    } catch (_) { local = null; }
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

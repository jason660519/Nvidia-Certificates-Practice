import assert from 'node:assert/strict';
import {
  ACCOUNTS,
  accountMatchesUsername,
  findAccountByCredentials,
  findAccountById,
} from '../js/config.js';

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

globalThis.localStorage = new MemoryStorage();

const { Store } = await import('../js/store.js');

const danny = ACCOUNTS.find((account) => account.id === 'danny');
const ivan = ACCOUNTS.find((account) => account.id === 'ivan');
const dad = ACCOUNTS.find((account) => account.id === 'dad');

assert.ok(dad);
assert.equal(dad.username, 'dad');
assert.equal(danny.name, 'Danny');
assert.equal(danny.nameEn, 'Danny');
assert.equal(danny.username, 'danny');
assert.deepEqual(danny.legacyIds, ['son1']);
assert.deepEqual(danny.legacyUsernames, ['son1']);
assert.equal(ivan.name, 'Ivan');
assert.equal(ivan.nameEn, 'Ivan');
assert.equal(ivan.username, 'ivan');
assert.deepEqual(ivan.legacyIds, ['son2']);
assert.deepEqual(ivan.legacyUsernames, ['son2']);
assert.equal(ACCOUNTS.some((account) => account.id === 'son1' || account.username === 'son1' || account.nameEn === 'Son A'), false);
assert.equal(ACCOUNTS.some((account) => account.id === 'son2' || account.username === 'son2' || account.nameEn === 'Son B'), false);

assert.equal(findAccountById('son1').id, 'danny');
assert.equal(findAccountById('son2').id, 'ivan');
assert.equal(accountMatchesUsername(danny, 'danny'), true);
assert.equal(accountMatchesUsername(danny, 'son1'), true);
assert.equal(accountMatchesUsername(ivan, 'ivan'), true);
assert.equal(accountMatchesUsername(ivan, 'son2'), true);
assert.equal(findAccountByCredentials('danny', danny.password).id, 'danny');
assert.equal(findAccountByCredentials('son1', danny.password).id, 'danny');
assert.equal(findAccountByCredentials('ivan', ivan.password).id, 'ivan');
assert.equal(findAccountByCredentials('son2', ivan.password).id, 'ivan');
assert.equal(findAccountByCredentials('danny', 'wrong-password'), null);

const legacyDannyProgress = {
  version: 1,
  flash: { 'T-legacy': { box: 2, due: 1, seen: 3, correct: 2 } },
  quiz: [{ id: 'legacy-quiz' }],
  wrong: { 'Q-legacy': { count: 1 } },
  fav: { 'Q-legacy': true },
  favTerm: {},
  settings: { mode: 'en' },
  updatedAt: 42,
};
localStorage.setItem('ncp_state_son1', JSON.stringify(legacyDannyProgress));
localStorage.setItem('ncp_session', JSON.stringify({
  id: 'son1',
  name: '兒子A',
  nameEn: 'Son A',
  username: 'son1',
}));

assert.equal(Store.restoreSession(), true);
assert.equal(Store.user.id, 'danny');
assert.equal(Store.user.username, 'danny');
assert.equal(Store.user.nameEn, 'Danny');
assert.equal(Store.state.flash['T-legacy'].box, 2);
assert.equal(Store.state.quiz[0].id, 'legacy-quiz');
assert.equal(JSON.parse(localStorage.getItem('ncp_state_danny')).updatedAt, 42);
assert.equal(JSON.parse(localStorage.getItem('ncp_state_son1')).updatedAt, 42);

Store.logout();
assert.equal(Store.login('ivan', ivan.password), true);
assert.equal(Store.user.id, 'ivan');
assert.equal(Store.login('son2', ivan.password), true);
assert.equal(Store.user.username, 'ivan');

console.log('Passed: Danny/Ivan account rename, legacy son1/son2 login, and local progress migration.');

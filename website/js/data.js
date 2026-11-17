// 資料層：載入並快取 index.json / terminology.json / questions/*.json
import { APP } from './config.js';

const cache = new Map();

async function getJSON(path) {
  if (cache.has(path)) return cache.get(path);
  const res = await fetch(APP.dataBase + path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`載入失敗：${path}（HTTP ${res.status}）`);
  const data = await res.json();
  cache.set(path, data);
  return data;
}

export const Data = {
  index: null,
  terms: null,

  async loadIndex() {
    if (!this.index) this.index = await getJSON('index.json');
    return this.index;
  },

  // 全部詞彙：考試詞彙（kind: exam，進詞卡）＋補充詞彙（kind: extra，只用於點選解釋與詞彙庫）
  async loadAllTerms() {
    if (!this.terms) this.terms = await getJSON('terminology.json');
    return this.terms.items;
  },

  // 詞卡用：只取考試詞彙
  async loadTerms() {
    return (await this.loadAllTerms()).filter((x) => x.kind !== 'extra');
  },

  // 依 set file 名稱載入題組（如 'ARI-core-1.json'）
  async loadSet(file) {
    return getJSON('questions/' + file);
  },

  // 取得某單元全部題目（合併 core / bulk 各份測驗）
  async loadTrackQuestions(trackId) {
    const idx = await this.loadIndex();
    const track = idx.tracks.find((t) => t.id === trackId);
    if (!track) return [];
    const all = [];
    for (const g of track.groups) {
      for (const s of g.sets) {
        const set = await this.loadSet(s.file);
        for (const it of set.items) all.push(it);
      }
    }
    return all;
  },

  // 依題目 id（如 ARI-core-test1_001）找出題目
  async findQuestion(id) {
    const parts = id.split('-');           // [track, group, qid...]
    if (parts.length < 3) return null;
    const track = parts[0], group = parts[1];
    const qid = parts.slice(2).join('-');
    const m = /^test(\d+)/.exec(qid);
    if (!m) return null;
    const set = await this.loadSet(`${track}-${group}-${m[1]}.json`);
    return set.items.find((x) => x.id === id) || null;
  },

  // 取得指定題組清單（用於隨機抽題）
  async poolFor(trackId, groupId, testId) {
    const idx = await this.loadIndex();
    const track = idx.tracks.find((t) => t.id === trackId);
    if (!track) return [];
    const pools = [];
    for (const g of track.groups) {
      if (groupId && g.group !== groupId) continue;
      for (const s of g.sets) {
        if (testId != null && s.id !== testId) continue;
        const set = await this.loadSet(s.file);
        pools.push(...set.items);
      }
    }
    return pools;
  },
};

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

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
  oldIndex: null,
  terms: null,
  official: null,

  async loadIndex() {
    if (!this.index) this.index = await getJSON('index.json');
    return this.index;
  },

  // 全部詞彙：考試詞彙（kind: exam，進詞卡）＋補充詞彙（kind: extra，只用於點選解釋與詞彙庫）
  async loadAllTerms() {
    if (!this.terms) this.terms = await getJSON('terminology.json');
    return this.terms.items.filter((x) => x.status !== 'retired' && x.subjectEnabled !== false);
  },

  // 官方 Glossary 詞條（由 tools/fetch-official-glossary.py 產生；與自建詞雙軌並存，不影響其內容）
  // 檔案不存在（尚未同步過）時回傳空清單，網站仍可正常運作。
  async loadOfficialGlossary() {
    if (!this.official) {
      try {
        this.official = await getJSON('official-glossary.json');
      } catch (_) {
        this.official = { items: [] };
      }
    }
    return this.official.items || [];
  },

  // 詞卡用：只取考試詞彙
  async loadTerms() {
    return (await this.loadAllTerms()).filter((x) => x.kind === 'exam' && x.status === 'verified');
  },

  // 題目狀態統計：從現有題組檔計數，不改動題庫內容
  async questionStatusCounts(trackId) {
    const idx = await this.loadIndex();
    const tracks = trackId ? idx.tracks.filter((t) => t.id === trackId) : idx.tracks;
    const counts = { catalog: 0, verified: 0, pending: 0, retired: 0 };
    for (const track of tracks) {
      for (const g of track.groups) {
        for (const s of g.sets) {
          const set = await this.loadSet(s.file);
          for (const item of set.items) {
            counts.catalog += 1;
            if (item.status === 'verified') counts.verified += 1;
            else if (item.status === 'retired') counts.retired += 1;
            else counts.pending += 1;
          }
        }
      }
    }
    return counts;
  },

  // 考試詞彙：catalog / verified / pending，全部來自 terminology.json
  async examTermCounts(trackId) {
    const items = (await this.loadAllTerms()).filter((x) => {
      if (x.kind !== 'exam') return false;
      if (trackId && trackId !== 'ALL' && x.track !== trackId) return false;
      return true;
    });
    return {
      catalog: items.length,
      verified: items.filter((x) => x.status === 'verified').length,
      pending: items.filter((x) => x.status === 'pending').length,
    };
  },

  // 依 set file 名稱載入題組（如 'DRAFT-NCP-AII-1.json'）
  async loadSet(file) {
    return getJSON('questions/' + file);
  },

  // 舊題庫：只給 Old questions 頁使用，不進入目前練習題組
  async loadOldIndex() {
    if (!this.oldIndex) this.oldIndex = await getJSON('old-questions/index.json');
    return this.oldIndex;
  },

  async loadOldSet(file) {
    return getJSON('old-questions/questions/' + file);
  },

  async findOldQuestion(id) {
    const idx = await this.loadOldIndex();
    const file = idx.questionLocations?.[id];
    if (!file) return null;
    const set = await this.loadOldSet(file);
    return set.items.find((x) => x.id === id) || null;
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
        for (const it of set.items) if (it.status === 'verified') all.push(it);
      }
    }
    return all;
  },

  // 依題目 id（如 ARI-core-test1_001）找出題目
  async findQuestion(id) {
    const idx = await this.loadIndex();
    const file = idx.questionLocations?.[id];
    if (!file) return null;
    const set = await this.loadSet(file);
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
        pools.push(...set.items.filter((x) => x.status === 'verified'));
      }
    }
    return pools;
  },
};

export function catalogCountOfSets(sets) {
  return (sets || []).reduce((sum, set) => sum + (Number(set.catalogCount) || 0), 0);
}

export function catalogCountOfGroup(group) {
  return catalogCountOfSets(group?.sets);
}

export function catalogCountOfTrack(track) {
  return (track?.groups || []).reduce((sum, group) => sum + catalogCountOfGroup(group), 0);
}

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 專業詞彙庫的分類與圖文設定。
// 來源：data/glossary-meta.json（本機示範檔）。日後 Sheet 新增 Exams／Types／Topics 欄位後，
// 由 build-data.py 產生同結構資料即可，網站端不需改動。
import { APP } from './config.js';

let meta = null;
let index = null;

export const Meta = {
  async load() {
    if (!meta) {
      const res = await fetch(`${APP.dataBase}glossary-meta.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`載入失敗：glossary-meta.json（HTTP ${res.status}）`);
      meta = await res.json();
      index = new Map(Object.entries(meta.terms || {}));
    }
    return meta;
  },

  // 分面維度定義：{ exams: { title:{en,zh}, values:{ key:{en,zh} }, advanced } }
  dimensions() { return meta ? (meta.dimensions || {}) : {}; },

  // 單一詞的 tags／相關詞／圖解設定；沒有設定時回傳 null
  term(id) { return index ? (index.get(id) || null) : null; },
};

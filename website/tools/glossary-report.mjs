// 詞彙覆蓋率報告：用網站實際的比對程式檢查題庫，列出「沒被標到的詞條」與「建議補充的詞」。
// 由 build-data.py 轉檔結束時自動呼叫；也可單獨執行：node tools/glossary-report.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const G = await import(path.join(ROOT, 'js/glossary.js'));
const B = await import(path.join(ROOT, 'js/bilingual.js'));

const items = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/terminology.json'), 'utf8')).items;
G.Glossary._buildForTest(items);

const qdir = path.join(ROOT, 'data/questions');
const questions = [];
for (const f of fs.readdirSync(qdir)) {
  questions.push(...JSON.parse(fs.readFileSync(path.join(qdir, f), 'utf8')).items.filter((q) => !q.dupOf));
}

// 每個「畫面」= 一題或一張詞卡在英文模式下顯示的文字
const screens = [];
for (const t of items.filter((x) => x.kind !== 'extra')) {
  screens.push({ track: t.track, exclude: t.id, texts: [t.term, t.termEn, t.meaningEn] });
}
for (const q of questions) {
  const ev = B.enEvidence(q);
  screens.push({
    track: q.track,
    texts: [q.qEn, ...q.options.map((o) => o.en), B.enExplanation(q),
      ...Object.values(q.rationales || {}).map(B.enRationale), ...ev.quotes, ev.text, B.enBreakdown(q).key],
  });
}

// 候選專業詞：縮寫、大小寫混寫、指令／參數名
const TOKEN = /(?<![\w-])([A-Z][A-Za-z0-9]*[A-Z][A-Za-z0-9-]*|[A-Z]{2,}[0-9]*s?|[a-z]+[A-Z][A-Za-z]+|nvidia-[a-z-]+|[a-z]+_[a-z_]+)(?![\w])/g;
const GENERIC = new Set(['NVIDIA', 'GPU', 'GPUs', 'AI', 'CPU', 'CPUs', 'OS', 'API', 'APIs', 'CLI', 'IP', 'TCP', 'LLM', 'LLMs',
  'ID', 'IDs', 'IO', 'USB', 'JSON', 'HTTP', 'SDK', 'KB', 'GB', 'TB', 'MB', 'IT', 'UI', 'NIC', 'NICs']);
const lowerWords = new Set();
for (const s of screens) for (const t of s.texts) for (const w of (t || '').match(/\b[a-z]{2,}\b/g) || []) lowerWords.add(w);

const hitCount = new Map(); // 詞條 id → 被標到的畫面數
const missing = new Map();  // 候選詞 → 出現的畫面數
let tokens = 0;
let covered = 0;
for (const s of screens) {
  const seenTok = new Set();
  const linkedIds = new Set();
  for (const text of s.texts) {
    if (!text) continue;
    const html = G.linkify(text, { track: s.track, exclude: s.exclude, seen: new Set() });
    for (const m of html.matchAll(/data-term="([^"]+)"/g)) linkedIds.add(m[1]);
    for (const m of text.matchAll(TOKEN)) {
      const w = m[1];
      if (GENERIC.has(w) || seenTok.has(w)) continue;
      // 全大寫的強調字（如 BEST、STORAGE）不是術語
      if (/^[A-Z-]{2,}$/.test(w) && w.split('-').every((p) => lowerWords.has(p.toLowerCase()))) continue;
      if (/^[A-Za-z]+-[a-z]+$/.test(w) && !/^nvidia-/.test(w)) continue; // 複合形容詞，如 AC-powered
      if (/-to-|-$|(-[a-z0-9]+){3,}/i.test(w)) continue; // GPU-to-GPU、網址片段
      seenTok.add(w);
      tokens++;
      if (G.linkify(w, { track: s.track }).includes('class="term"')) covered++;
      else missing.set(w, (missing.get(w) || 0) + 1);
    }
  }
  for (const id of linkedIds) hitCount.set(id, (hitCount.get(id) || 0) + 1);
}

const pct = (a, b) => `${Math.round((a / b) * 1000) / 10}%`;
console.log('\n=== 詞彙覆蓋率報告 ===');
console.log(`詞條：${items.length}（考試 ${items.filter((x) => x.kind !== 'extra').length}、補充 ${items.filter((x) => x.kind === 'extra').length}）`);
console.log(`題庫中的專業詞可點選比例：${pct(covered, tokens)}（${covered} / ${tokens}）`);

const neverHit = items.filter((x) => x.kind === 'extra' && !hitCount.has(x.id));
if (neverHit.length) {
  console.log(`\n[警告] ${neverHit.length} 個補充詞彙在題庫中一次都沒被標到（名稱寫法可能和題目不同，可加別名）：`);
  console.log('  ' + neverHit.map((x) => `${x.term}（${x.id}）`).join('、'));
}

const top = [...missing].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 40);
if (top.length) {
  console.log('\n[建議補充] 題庫中出現 3 次以上、但字典還沒有的詞（括號內為出現題數）：');
  console.log('  ' + top.map(([w, n]) => `${w}(${n})`).join('  '));
}

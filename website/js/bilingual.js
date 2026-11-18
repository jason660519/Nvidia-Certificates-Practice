// 中英混合欄位解析。
// 題庫來源把中英文寫在同一個字串（如「中文 (English)」、「中文…[EN] English…」），
// 純英文模式必須只取英文，否則會漏出中文；這裡集中處理所有拆解規則。

const CJK = /[㐀-鿿豈-﫿]/;
const CJK_RUN = /[㐀-鿿豈-﫿　-〿＀-￯]+/g;
const LETTER = /[A-Za-z]/;
// 往回找「中文標籤」時遇到這些字元即停止
const RUN_STOP = /[【】「」『』“”"：:｜|•\n。，；、()（）]/;
const SEG_SPLIT = /(【[^】]*】|[「」『』“”：；，。、｜•\n])/;
const DELIM_EN = {
  '：': ': ', '；': '; ', '，': ', ', '、': ', ', '。': '. ', '｜': ' | ',
  '「': '"', '」': '"', '『': '"', '』': '"', '“': '"', '”': '"', '•': '\n• ', '\n': '\n',
};

export const hasZh = (s) => CJK.test(s || '');

export function splitEN(s) {
  const text = s || '';
  const i = text.indexOf('[EN]');
  if (i < 0) return { zh: text.trim(), en: '' };
  return { zh: text.slice(0, i).trim(), en: text.slice(i + 4).trim() };
}

// 頂層括號群組（支援巢狀，如「(GPUDirect Storage (GDS))」）
function topGroups(s) {
  const out = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '（') {
      if (depth === 0) start = i;
      depth++;
    } else if ((c === ')' || c === '）') && depth > 0) {
      depth--;
      if (depth === 0) out.push({ index: start, end: i + 1, inner: s.slice(start + 1, i) });
    }
  }
  return out;
}

// 「中文標籤 (English)」→「English」；括號內是中文翻譯者直接丟棄
function replaceZhLabels(s) {
  let out = '';
  let last = 0;
  for (const g of topGroups(s)) {
    out += s.slice(last, g.index);
    last = g.end;
    const m = [s.slice(g.index, g.end)];
    const inner = g.inner.trim();
    if (CJK.test(inner)) continue;
    if (!LETTER.test(inner)) { out += m[0]; continue; }
    let j = out.length;
    while (j > 0 && !RUN_STOP.test(out[j - 1])) j--;
    const run = out.slice(j);
    if (CJK.test(run)) {
      const lead = run.match(/^\s*(?:\d+(?:\.\d+)*\s+)?/)[0];
      out = out.slice(0, j) + lead + inner;
    } else {
      out += m[0];
    }
  }
  return out + s.slice(last);
}

// 片段中殘留中文：只有「一段中文接在句首或句尾、其餘是完整英文」才保留英文部分，
// 否則整段丟棄，避免留下「NGC CLI」這類無意義碎片
function salvage(seg) {
  const runs = seg.match(CJK_RUN) || [];
  if (runs.length !== 1) return '';
  const trimmed = seg.trim();
  if (!trimmed.startsWith(runs[0]) && !trimmed.endsWith(runs[0])) return '';
  const rest = trimmed.replace(runs[0], ' ').trim();
  const words = rest.split(/\s+/).filter((w) => LETTER.test(w));
  return words.length >= 3 ? rest : '';
}

function tidy(s) {
  return s
    .replace(CJK_RUN, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([,.;:!?)])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/([,;:])(\s*[,;:])+/g, '$1')
    .split('\n')
    .map((l) => l.trim().replace(/^[,;:|.\s]+/, '').replace(/[,;:|\s]+$/, ''))
    .filter((l) => l && l !== '•' && LETTER.test(l))
    .join('\n')
    .trim();
}

function dropZhSegments(s) {
  const parts = s.split(SEG_SPLIT);
  let out = '';
  for (let i = 0; i < parts.length; i += 2) {
    const seg = parts[i];
    const delim = parts[i + 1] || '';
    const keep = CJK.test(seg) ? salvage(seg) : seg;
    const delimEn = delim.startsWith('【') ? (CJK.test(delim) ? '\n' : delim) : (DELIM_EN[delim] ?? delim);
    if (!keep.trim()) {
      if (delimEn.includes('\n')) out += '\n';
      continue;
    }
    out += keep + delimEn;
  }
  return out;
}

// 任意中英混合字串 → 純英文（無英文時回傳空字串）
export function toEn(s) {
  if (!s) return '';
  if (!hasZh(s)) return s.trim();
  return tidy(dropZhSegments(replaceZhLabels(s)));
}

// 只在括號外切分
function splitTopLevel(s, sepRe) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(' || c === '（') depth++;
    else if ((c === ')' || c === '）') && depth > 0) depth--;
    if (depth === 0) {
      const m = s.slice(i).match(sepRe);
      if (m && m.index === 0) { parts.push(cur); cur = ''; i += m[0].length - 1; continue; }
    }
    cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function labelPartEn(part) {
  const num = (part.match(/^\d+(?:\.\d+)*(?=\s)/) || [''])[0];
  const groups = topGroups(part);
  const lastG = groups[groups.length - 1];
  let en = '';
  if (lastG && !hasZh(lastG.inner) && LETTER.test(lastG.inner) && !part.slice(lastG.end).trim()) {
    en = lastG.inner.trim();
  } else {
    en = toEn(part);
  }
  if (!en && lastG) {
    // 括號內中英夾雜（如「FBA 與 CKD 儲存架構」）：保留英文詞並以 / 連接
    en = lastG.inner.replace(CJK_RUN, ' / ').split('/').map((x) => x.trim())
      .filter((x) => LETTER.test(x)).join(' / ');
  }
  if (!en) return '';
  return num && !en.startsWith(num) ? `${num} ${en}` : en;
}

// 分類標籤（Domain / Sub / Topic / 章節）：可能以「 / 」或「＋」串接多個「中文 (English)」
export function enLabel(s) {
  if (!s) return '';
  if (!hasZh(s)) return s.trim();
  let parts = splitTopLevel(s, /^(?:\s*＋\s*|\s+\+\s+)/);
  parts = parts.flatMap((p) => {
    const sub = splitTopLevel(p, /^\s+\/\s+/);
    return sub.length > 1 && sub.every((x) => /[)）]$/.test(x)) ? sub : [p];
  });
  return parts.map(labelPartEn).filter(Boolean).join(' / ');
}

function unique(arr) { return Array.from(new Set(arr)); }

function sections(text) {
  const out = [];
  const re = /【([^】]*)】([^【]*)/g;
  for (const m of (text || '').matchAll(re)) out.push({ label: m[1].trim(), body: m[2].trim() });
  return out;
}

// ---------- 題目欄位：英文版 ----------

export function enExplanation(q) {
  const { en } = splitEN(q.explanation);
  return toEn(en || q.explanation);
}

export function enRationale(text) {
  const { en } = splitEN(text);
  return toEn(en || text);
}

const QUOTE_RE = /"([^"]+)"|“([^”]+)”/g;

export function enEvidence(q) {
  const { zh, en } = splitEN(q.evidence);
  const quotes = unique([...zh.matchAll(QUOTE_RE)]
    .map((m) => (m[1] || m[2]).trim())
    .filter((x) => x && !hasZh(x)));
  let text = en ? toEn(en) : toEn(zh.replace(QUOTE_RE, ' '));
  // 非 ARI 題的佐證欄常把主題名稱重複好幾次，去掉重複片語與重複行
  text = unique(text.split('\n')
    .map((l) => l.replace(/(\b\w[^\n]{5,}?)(?:[\s:,]+\1\b)+/g, '$1').trim())
    .filter((l) => l && !quotes.includes(l)))
    .join('\n');
  return { quotes, text };
}

// 破題欄沒有 [EN] 段落：只取括號內英文；誘答原因若只有中文則不顯示
export function enBreakdown(q) {
  let key = '';
  const distractors = [];
  for (const s of sections(q.breakdown)) {
    if (/破題/.test(s.label)) {
      key = toEn(s.body).replace(/^"|"$/g, '');
    } else if (/誘答|排除/.test(s.label)) {
      for (const item of s.body.split('•').map((x) => x.trim()).filter(Boolean)) {
        const m = item.match(/^\(([A-F])\)/);
        if (!m) continue;
        const ci = item.indexOf('：');
        let reason = ci >= 0 ? item.slice(ci + 1) : '';
        if (/非本題目標機制/.test(reason)) reason = '';
        const onlyWhen = /僅適用於/.test(reason);
        const r = toEn(reason).replace(/^["\s]+|["\s]+$/g, '');
        if (r) distractors.push({ k: m[1], text: r, onlyWhen });
      }
    }
  }
  return { key, distractors };
}

export function parseSource(q) {
  const s = q.source || '';
  const get = (label) => {
    const m = s.match(new RegExp(`【${label}】([^【]*)`));
    return m ? m[1].trim() : '';
  };
  let name = get('官方文件名稱') || s.replace(/https?:\/\/\S+/g, '').trim();
  const originalUrl = get('官方文件網址');
  if (q.sourceUrl && originalUrl) {
    try {
      if (new URL(q.sourceUrl).hostname !== new URL(originalUrl).hostname) name = new URL(q.sourceUrl).hostname;
    } catch (_) { /* 舊出處原文保留，連結以正式欄位為準。 */ }
  }
  return {
    nameZh: name,
    nameEn: toEn(name),
    info: get('題目資訊'),
    url: q.sourceUrl || '',
  };
}

// ---------- 中文版（中英對照模式顯示用） ----------

// 把【標籤】轉為分段，回傳 [{label, body}]；無標籤時 label 為空
export function zhBlocks(text) {
  const t = (text || '').trim();
  if (!t) return [];
  const secs = sections(t);
  const head = t.split('【')[0].trim();
  const out = head ? [{ label: '', body: head }] : [];
  return out.concat(secs);
}

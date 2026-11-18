// 詞條長文：載入 Nvidia_Terminology/<slug>-<ID>/article.zh-TW.md 或 article.en.md。
// 每個詞條的兩種語言文章與圖片集中在同一資料夾。
// 只支援本站文章實際使用的語法：標題（##）、段落、清單、引用、表格、圖片。
// 一律先跳脫 HTML，再組出允許的標籤；不解析原始 HTML，連結只允許 http(s)／mailto 與站內相對路徑。
import { esc } from './ui.js';
import { t } from './i18n.js';

const cache = new Map();
const SAFE_PROTOCOL = /^(https?:|mailto:)/i;

function safeUrl(raw) {
  const value = String(raw || '').replace(/&amp;/g, '&').trim();
  if (!value) return '';
  if (/^[./]/.test(value) || value.startsWith('#') || /^(Nvidia_Terminology|assets)\//.test(value)) return value; // 站內相對路徑
  try {
    const base = typeof location !== 'undefined' && location.href ? location.href : 'http://localhost/';
    const url = new URL(value, base);
    return SAFE_PROTOCOL.test(url.protocol) ? url.href : '';
  } catch (_) {
    return '';
  }
}

// 行內語法：連結、粗體、行內程式碼。輸入為原始文字，輸出為已跳脫的 HTML。
function inline(src) {
  let out = esc(src);
  out = out.replace(/\[([^\]\[]+)\]\(([^()\s]+)\)/g, (_m, label, url) => {
    const href = safeUrl(url);
    if (!href) return label;
    const ext = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

// 供目錄與 data 屬性使用的純文字
function plain(src) {
  return String(src || '')
    .replace(/\[([^\]\[]+)\]\([^()\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

const IMAGE_RE = /^!\[([^\]]*)\]\(([^()\s]+)(?:\s+"([^"]*)")?\)$/;
const HEADING_RE = /^(#{2,4})\s+(.+)$/;
const BULLET_RE = /^[-*]\s+(.+)$/;
const TABLE_SEP_RE = /^\|[\s:|-]+\|$/;

function figure(src, alt, caption) {
  const safe = safeUrl(src);
  if (!safe) return '';
  const title = plain(alt) || caption;
  return `<figure class="article-figure"><button type="button" class="figure-button" data-image="${esc(safe)}" data-title="${esc(title)}" data-caption="${esc(plain(caption))}" aria-label="${esc(t('gl_zoom'))}"><img src="${esc(safe)}" alt="${esc(plain(alt))}" loading="lazy"><span class="zoom-label">${esc(t('gl_zoom'))} ↗</span></button>${caption ? `<figcaption>${inline(caption)}</figcaption>` : ''}</figure>`;
}

function table(rows) {
  const cells = (line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  const thead = `<thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>`;
  const tbody = `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  return `<div class="article-table-wrap"><table>${thead}${tbody}</table></div>`;
}

// 將 Markdown 轉為 HTML，並回傳章節目錄
export function renderMarkdown(md, isInner = false) {
  const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const toc = [];
  let i = 0;
  let section = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) { i++; continue; }

    const img = trimmed.match(IMAGE_RE);
    if (img) { html.push(figure(img[2], img[1], img[3] || '')); i++; continue; }

    const heading = trimmed.match(HEADING_RE);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      if (level === 2) {
        if (!isInner && section === 0 && html.length) {
          const lead = html.splice(0, html.length).join('\n');
          toc.push({ id: 'sec-overview', title: t('gl_overview') });
          html.push(`<section id="sec-overview" aria-label="${esc(t('gl_overview'))}">${lead}</section>`);
        }
        section += 1;
        const id = `sec-${section}`;
        toc.push({ id, title: plain(text) });
        html.push(`<section id="${id}" aria-labelledby="heading-${id}"><h2 id="heading-${id}">${inline(text)}</h2>`);
        // 段落直到下一個 h2 才關閉
        const inner = [];
        i++;
        while (i < lines.length && !/^##\s/.test(lines[i].trim())) { inner.push(lines[i]); i++; }
        html.push(renderMarkdown(inner.join('\n'), true).html);
        html.push('</section>');
        continue;
      }
      html.push(`<h${level}>${inline(text)}</h${level}>`);
      i++;
      continue;
    }

    if (BULLET_RE.test(trimmed)) {
      const groups = [];
      while (i < lines.length && BULLET_RE.test(lines[i].trim())) {
        const rawLine = lines[i];
        const text = rawLine.trim().match(BULLET_RE)[1];
        if (/^\s{2,}[-*]\s+/.test(rawLine) && groups.length) {
          groups[groups.length - 1].subs.push(text);
        } else {
          groups.push({ text, subs: [] });
        }
        i++;
      }
      html.push(`<ul>${groups.map((g) => `<li>${inline(g.text)}${g.subs.length ? `<ul>${g.subs.map((s) => `<li>${inline(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>`);
      continue;
    }

    if (trimmed.startsWith('>')) {
      const parts = [];
      let buffer = [];
      const flush = () => { if (buffer.length) { parts.push(buffer.join(' ')); buffer = []; } };
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const content = lines[i].trim().replace(/^>\s?/, '');
        if (!content.trim()) flush(); else buffer.push(content.trim());
        i++;
      }
      flush();
      html.push(`<blockquote>${parts.map((p) => `<p>${inline(p)}</p>`).join('')}</blockquote>`);
      continue;
    }

    if (trimmed.startsWith('|') && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1].trim())) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(lines[i].trim()); i++; }
      html.push(table(rows));
      continue;
    }

    // 一般段落：連續非空行合併
    const para = [];
    while (i < lines.length && lines[i].trim() && !BULLET_RE.test(lines[i].trim())
      && !lines[i].trim().startsWith('>') && !lines[i].trim().startsWith('|')
      && !HEADING_RE.test(lines[i].trim()) && !IMAGE_RE.test(lines[i].trim())) {
      para.push(lines[i].trim());
      i++;
    }
    if (para.length) html.push(`<p>${inline(para.join(' '))}</p>`);
  }

  if (!isInner && section === 0 && html.length) {
    const lead = html.splice(0, html.length).join('\n');
    toc.push({ id: 'sec-overview', title: t('gl_overview') });
    html.push(`<section id="sec-overview" aria-label="${esc(t('gl_overview'))}">${lead}</section>`);
  }

  return { html: html.join('\n'), toc };
}

async function loadRaw(name, language) {
  const filename = language === 'en' ? 'article.en.md' : 'article.zh-TW.md';
  const key = `${name}/${filename}`;
  if (cache.has(key)) return cache.get(key);
  const res = await fetch(`Nvidia_Terminology/${encodeURIComponent(name)}/${filename}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  cache.set(key, text);
  return text;
}

export const Content = {
  // 依語言載入該詞條資料夾內對應的文章。
  async article(name, language = 'zh') {
    try {
      const md = await loadRaw(name, language);
      return renderMarkdown(md);
    } catch (_) {
      return null;
    }
  },
};

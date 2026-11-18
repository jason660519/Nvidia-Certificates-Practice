#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NVIDIA 認證練習網站 — 官方詞彙庫同步工具

將 NVIDIA 官方 Glossary（https://www.nvidia.com/en-au/glossary/）的詞條清單、
各詞條內頁完整圖文內容與配圖同步至本機，供網站與自建詞彙「雙軌並存」顯示。

重要原則：
  - 只輸出 website/data/official-glossary.json 與 website/assets/official-glossary/<slug>/*，
    其餘資料檔（terminology.json、glossary-meta.json、Nvidia_Terminology/*.md）一律「唯讀」，
    不會被覆寫或刪除。
  - 官方詞條使用穩定 ID `NVG-<slug>`，與自建詞的永久 ID 互不衝突。
  - 與自建詞重疊者只記錄對應關係（localMatch），兩邊都保留，僅做交叉連結。

官方資料來源：
  1. 公開 GraphQL API（取得 60 筆官方詞條索引、分類與網址）：
     POST https://api-prod.nvidia.com/services/content-hub/graphql
     operationName=GetCatalogs（catalogType=glossary）
  2. 各詞條官方內頁 HTML（擷取正文段落、標題、清單、表格與圖解並轉為 Markdown，
     同時將內頁配圖下載至 website/assets/official-glossary/<slug>/）。

用法：
  python3 tools/fetch-official-glossary.py            # 抓取索引、內頁全文與圖片並寫入 JSON
  python3 tools/fetch-official-glossary.py --locale en-au
  python3 tools/fetch-official-glossary.py --dry-run  # 只印摘要，不寫檔與圖片
"""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import html
from html.parser import HTMLParser
import json
import os
import posixpath
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
WEBSITE_DIR = os.path.normpath(os.path.join(HERE, '..'))
DATA_DIR = os.path.join(WEBSITE_DIR, 'data')
ASSETS_DIR = os.path.join(WEBSITE_DIR, 'assets', 'official-glossary')
OUT_PATH = os.path.join(DATA_DIR, 'official-glossary.json')
TERMINOLOGY_PATH = os.path.join(DATA_DIR, 'terminology.json')

API_URL = 'https://api-prod.nvidia.com/services/content-hub/graphql'
BASE_ORIGIN = 'https://www.nvidia.com'
USER_AGENT = (
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
    'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
)
CATALOGS_QUERY = (
    'query GetCatalogs($f: CatalogFilterInput) { '
    'catalogs(filter: $f) { '
    'id summary title catalogType locale url status isFeatured updatedAt publishedAt '
    'attributes { attrName attrValue } } }'
)

VOID_TAGS = {
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
    'link', 'meta', 'param', 'source', 'track', 'wbr',
}


def slugify(text):
    """把標題轉成穩定、可讀的 slug（小寫、連字號；只用英數）。"""
    s = re.sub(r'[^a-z0-9]+', '-', str(text or '').lower()).strip('-')
    return s or 'term'


def strip_html(raw):
    """官方 summary 是 HTML（如 <p class="p--regular"><span>…</span></p>），取純文字。"""
    text = re.sub(r'<br\s*/?>', ' ', str(raw or ''))
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    return re.sub(r'\s+', ' ', text).strip()


def clean_inline(text):
    """清理行內文字、多餘空白與粗體／標點間距。"""
    text = html.unescape(str(text or ''))
    text = re.sub(r'[\s\u00a0]+', ' ', text)
    text = re.sub(r'\*\*\s+([^*]+?)\s*\*\*', r' **\1**', text)
    text = re.sub(r'\*\*\s*([^*]+?)\s+\*\*', r'**\1** ', text)
    text = re.sub(r'\*\*\s*\*\*', '', text)
    text = re.sub(r'\s+([.,;:!?)])', r'\1', text)
    text = re.sub(r'([(\[])\s+', r'\1', text)
    return text.strip()


def safe_md_url(url):
    """確保 Markdown 連結與圖片路徑不含空白或未編碼括號。"""
    return str(url or '').strip().replace(' ', '%20').replace('(', '%28').replace(')', '%29')


def normalize_fetch_url(url):
    """將可能含有空白或相對路徑的網址正規化為可請求的完整 URL。"""
    full = urllib.parse.urljoin(BASE_ORIGIN, str(url or '').strip())
    parts = urllib.parse.urlsplit(full)
    path = urllib.parse.quote(urllib.parse.unquote(parts.path), safe='/:@!$&\'()*+,;=._~-')
    return urllib.parse.urlunsplit((parts.scheme, parts.netloc, path, parts.query, ''))


def http_get(url, timeout=30, retries=2):
    """發送 GET 請求回傳原始 bytes；若區域語系（如 en-au）回 404，自動回退嘗試 en-us。"""
    target = normalize_fetch_url(url)
    candidates = [target]
    if '/en-au/' in target:
        candidates.append(target.replace('/en-au/', '/en-us/', 1))
    last_err = None
    for candidate in candidates:
        for _ in range(retries + 1):
            try:
                req = urllib.request.Request(
                    candidate,
                    headers={
                        'User-Agent': USER_AGENT,
                        'Accept': 'text/html,application/xhtml+xml,image/avif,image/webp,image/apng,*/*;q=0.8',
                        'Accept-Language': 'en-AU,en;q=0.9',
                        'Referer': 'https://www.nvidia.com/en-au/glossary/',
                    },
                    method='GET',
                )
                with urllib.request.urlopen(req, timeout=timeout) as res:
                    return res.read(), res.headers.get('Content-Type', '')
            except urllib.error.HTTPError as exc:
                last_err = exc
                if exc.code == 404:
                    break
            except Exception as exc:
                last_err = exc
    raise last_err


def post(query, variables, timeout=30):
    payload = json.dumps({'query': query, 'variables': variables}).encode('utf-8')
    req = urllib.request.Request(
        API_URL,
        data=payload,
        headers={
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': USER_AGENT,
            'Origin': 'https://www.nvidia.com',
            'Referer': 'https://www.nvidia.com/en-au/glossary/',
        },
        method='POST',
    )
    with urllib.request.urlopen(req, timeout=timeout) as res:
        body = json.loads(res.read().decode('utf-8'))
    if body.get('errors'):
        raise RuntimeError(f'GraphQL 回傳錯誤：{body["errors"]}')
    return body.get('data') or {}


class OfficialArticleParser(HTMLParser):
    """解析 NVIDIA 官方詞條內頁 HTML（同時相容舊版 AEM 與新版 nv-container 模板）。"""

    def __init__(self, base_url, term_title):
        super().__init__()
        self.base_url = base_url
        self.term_title = term_title.strip()
        self.done = False
        self.skip_stack = []
        self.skip_tags = {'script', 'style', 'noscript', 'svg', 'footer', 'nav'}
        self.blocks = []
        self.curr_tag = None
        self.curr_buf = []
        self.list_depth = 0
        self.link_href = None
        self.link_buf = []
        self.in_strong = False
        self.in_table = False
        self.table_rows = []
        self.curr_row = []
        self.images = []

    def _attrs_dict(self, attrs):
        return {k.lower(): (v or '') for k, v in attrs}

    def _is_skipped_container(self, tag, attrs_d):
        cls = attrs_d.get('class', '')
        el_id = attrs_d.get('id', '')
        if el_id in ('brandFooter', 'globalFooter', 'next-steps'):
            return 'END'
        if any(c in cls.split() for c in ('footer', 'page-footer-wrapper', 'global-footer-container')):
            return 'END'
        if any(c in cls for c in ('nv-teaser', 'cmp-teaser', 'stripBanner', 'ot-sdk', 'breadcrumb')):
            return 'SKIP'
        return None

    def _append_text(self, s):
        if self.link_href is not None:
            self.link_buf.append(s)
        elif self.curr_tag:
            self.curr_buf.append(s)

    def _close_open_link(self):
        if self.link_href is not None:
            label = clean_inline(''.join(self.link_buf))
            href = safe_md_url(self.link_href)
            self.link_href = None
            self.link_buf = []
            if label and href:
                self.curr_buf.append(f' [{label}]({href}) ')
            elif label:
                self.curr_buf.append(label)

    def flush_buf(self):
        self._close_open_link()
        if self.in_strong:
            self.curr_buf.append('**')
            self.in_strong = False
        if not self.curr_tag:
            self.curr_buf = []
            return
        text = clean_inline(''.join(self.curr_buf))
        self.curr_buf = []
        tag = self.curr_tag
        self.curr_tag = None
        if not text:
            return
        self.blocks.append((tag, text))

    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        tag = tag.lower()
        ad = self._attrs_dict(attrs)
        if self.skip_stack:
            if tag not in VOID_TAGS:
                self.skip_stack.append(tag)
            return
        action = self._is_skipped_container(tag, ad)
        if action == 'END':
            self.flush_buf()
            self.done = True
            return
        if action == 'SKIP' or tag in self.skip_tags:
            if tag not in VOID_TAGS:
                self.skip_stack.append(tag)
            return

        if tag == 'table':
            self.flush_buf()
            self.in_table = True
            self.table_rows = []
            return
        if self.in_table:
            if tag == 'tr':
                self.curr_row = []
            elif tag in ('th', 'td'):
                self.curr_tag = tag
                self.curr_buf = []
            elif tag == 'a':
                self._close_open_link()
                href = ad.get('href', '').strip()
                if href and not href.startswith(('javascript:', '#')):
                    self.link_href = urllib.parse.urljoin(self.base_url, href)
                    self.link_buf = []
            elif tag in ('strong', 'b') and self.curr_tag and not self.in_strong:
                self.in_strong = True
                self._append_text('**')
            elif tag == 'br':
                self._append_text(' ')
            return

        if tag in ('h1', 'h2', 'h3', 'h4', 'p'):
            self.flush_buf()
            self.curr_tag = tag
        elif tag in ('ul', 'ol'):
            self.flush_buf()
            self.list_depth += 1
        elif tag == 'li':
            self.flush_buf()
            self.curr_tag = 'li2' if self.list_depth > 1 else 'li'
        elif tag == 'a':
            self._close_open_link()
            href = ad.get('href', '').strip()
            if href and not href.startswith(('javascript:', '#')):
                self.link_href = urllib.parse.urljoin(self.base_url, href)
                self.link_buf = []
        elif tag in ('strong', 'b'):
            if self.curr_tag and not self.in_strong:
                self.in_strong = True
                self._append_text('**')
        elif tag == 'br':
            self._append_text(' ')
        elif tag == 'img':
            src = ad.get('src') or ad.get('data-src') or ''
            if src and not src.startswith('data:'):
                full_url = urllib.parse.urljoin(self.base_url, src)
                low_url = full_url.lower()
                if any(skip in low_url for skip in ('-strip-', '-bnr-', 'nv_teaser')):
                    return
                alt = clean_inline(ad.get('alt') or ad.get('title') or '')
                title = clean_inline(ad.get('title') or alt or '')
                prev_tag = self.curr_tag
                self.flush_buf()
                self.blocks.append(('img', (full_url, alt, title)))
                self.images.append(full_url)
                self.curr_tag = prev_tag

    def handle_endtag(self, tag):
        if self.done:
            return
        tag = tag.lower()
        if self.skip_stack:
            if tag == self.skip_stack[-1]:
                self.skip_stack.pop()
            elif tag in self.skip_stack:
                while self.skip_stack and self.skip_stack.pop() != tag:
                    pass
            return

        if self.in_table:
            if tag == 'a':
                self._close_open_link()
            elif tag in ('strong', 'b') and self.in_strong:
                self._append_text('**')
                self.in_strong = False
            elif tag in ('th', 'td'):
                self._close_open_link()
                if self.in_strong:
                    self.curr_buf.append('**')
                    self.in_strong = False
                cell = clean_inline(''.join(self.curr_buf)).replace('|', '/')
                self.curr_row.append(cell)
                self.curr_buf = []
                self.curr_tag = None
            elif tag == 'tr':
                if any(self.curr_row):
                    self.table_rows.append(self.curr_row)
                self.curr_row = []
            elif tag == 'table':
                self.in_table = False
                if self.table_rows:
                    self.blocks.append(('table', self.table_rows))
                self.table_rows = []
            return

        if tag == 'a':
            self._close_open_link()
        elif tag in ('strong', 'b') and self.in_strong:
            self._append_text('**')
            self.in_strong = False
        elif tag in ('h1', 'h2', 'h3', 'h4', 'p', 'li'):
            self.flush_buf()
        elif tag in ('ul', 'ol'):
            self.flush_buf()
            self.list_depth = max(0, self.list_depth - 1)

    def handle_data(self, data):
        if self.done or self.skip_stack:
            return
        if self.curr_tag:
            self._append_text(data)


def blocks_to_markdown(blocks, term_title, img_map):
    """將解析出的內容區塊轉為本站 glossary-content.js 支援的 Markdown。"""
    lines = []
    norm_title = re.sub(r'[^a-z0-9]+', '', str(term_title or '').lower())
    prev_kind = None

    for kind, val in blocks:
        if prev_kind in ('li', 'li2') and kind not in ('li', 'li2'):
            lines.append('')
        if kind == 'h1':
            if re.sub(r'[^a-z0-9]+', '', val.lower()) != norm_title:
                lines.append(f'## {val}')
                lines.append('')
        elif kind == 'h2':
            lines.append(f'## {val}')
            lines.append('')
        elif kind == 'h3':
            lines.append(f'### {val}')
            lines.append('')
        elif kind == 'h4':
            lines.append(f'#### {val}')
            lines.append('')
        elif kind == 'p':
            lines.append(val)
            lines.append('')
        elif kind == 'li':
            lines.append(f'- {val}')
        elif kind == 'li2':
            lines.append(f'  - {val}')
        elif kind == 'img':
            full_url, alt, caption = val
            local_src = img_map.get(full_url, full_url)
            safe_alt = alt.replace('[', '').replace(']', '')
            safe_cap = caption.replace('"', "'")
            if safe_cap:
                lines.append(f'![{safe_alt}]({safe_md_url(local_src)} "{safe_cap}")')
            else:
                lines.append(f'![{safe_alt}]({safe_md_url(local_src)})')
            lines.append('')
        elif kind == 'table':
            rows = val
            cols = max(len(r) for r in rows)
            norm_rows = [r + [''] * (cols - len(r)) for r in rows]
            lines.append('| ' + ' | '.join(norm_rows[0]) + ' |')
            lines.append('| ' + ' | '.join(['---'] * cols) + ' |')
            for r in norm_rows[1:]:
                lines.append('| ' + ' | '.join(r) + ' |')
            lines.append('')
        prev_kind = kind

    out = '\n'.join(lines)
    return re.sub(r'\n{3,}', '\n\n', out).strip()


def pick_image_filename(img_url, used_names, index):
    """由圖片 URL 決定乾淨的本機檔名。"""
    parsed_path = urllib.parse.unquote(urllib.parse.urlsplit(img_url).path)
    base = posixpath.basename(parsed_path.rstrip('/'))
    base = re.sub(r'[^a-zA-Z0-9._-]+', '-', base).strip('-')
    name, ext = os.path.splitext(base)
    ext = ext.lower()
    if ext not in ('.png', '.jpg', '.jpeg', '.svg', '.webp', '.gif'):
        ext = '.png'
    stem = slugify(name) if name else f'img-{index}'
    candidate = f'{stem}{ext}'
    if candidate in used_names:
        candidate = f'{stem}-{index}{ext}'
    used_names.add(candidate)
    return candidate


def fetch_article_and_assets(item, dry_run=False):
    """抓取單一官方詞條內頁 HTML，解析為 Markdown 並下載內頁配圖。"""
    url = item.get('url') or ''
    slug = item.get('slug') or 'term'
    title = item.get('title') or ''
    if not url:
        return '', []

    raw_bytes, _ = http_get(url)
    raw_html = raw_bytes.decode('utf-8', errors='replace')
    m = re.search(r'<h1\b', raw_html, re.I)
    chunk = raw_html[m.start():] if m else raw_html

    parser = OfficialArticleParser(url, title)
    parser.feed(chunk)

    img_map = {}
    local_images = []
    used_names = set()
    seen_urls = []
    for img_url in parser.images:
        if img_url not in seen_urls:
            seen_urls.append(img_url)

    for idx, img_url in enumerate(seen_urls, start=1):
        fname = pick_image_filename(img_url, used_names, idx)
        rel_path = f'assets/official-glossary/{slug}/{fname}'
        abs_path = os.path.join(ASSETS_DIR, slug, fname)
        if not dry_run:
            os.makedirs(os.path.dirname(abs_path), exist_ok=True)
            try:
                if not (os.path.exists(abs_path) and os.path.getsize(abs_path) > 0):
                    img_bytes, _ = http_get(img_url)
                    with open(abs_path, 'wb') as fh:
                        fh.write(img_bytes)
                img_map[img_url] = rel_path
                local_images.append(rel_path)
            except Exception as exc:
                print(f'警告：無法下載圖片 {img_url}（{exc}），改保留原始網址', file=sys.stderr)
                img_map[img_url] = img_url
        else:
            img_map[img_url] = rel_path
            local_images.append(rel_path)

    body_md = blocks_to_markdown(parser.blocks, title, img_map)
    return body_md, local_images


def words_of(text):
    """把名稱轉成以空白分隔的英數詞串（小寫），供片語比對。"""
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9]+', ' ', str(text or '').lower())).strip()


def local_index():
    """建立自建詞的比對表：正規化全名對照 + 片語比對用清單（含別名與括號內簡稱）。

    回傳 (by_name, phrases)；by_name 為「詞名去符號」-> id，phrases 為 [(詞串, id)]。
    """
    by_name, phrases = {}, []
    try:
        with open(TERMINOLOGY_PATH, 'r', encoding='utf-8') as fh:
            items = json.load(fh).get('items', [])
    except (OSError, ValueError) as exc:
        print(f'警告：無法讀取自建詞彙 {TERMINOLOGY_PATH}（{exc}），略過重疊比對', file=sys.stderr)
        return by_name, phrases
    for it in items:
        if it.get('status') == 'retired':
            continue
        names = [it.get('term'), it.get('termEn')]
        names += re.findall(r'\(([^()]+)\)', str(it.get('term') or ''))
        names += list(it.get('aliases') or [])
        for name in names:
            phrase = words_of(name)
            if not phrase:
                continue
            by_name.setdefault(phrase.replace(' ', ''), it.get('id'))
            phrases.append((phrase, it.get('id')))
    return by_name, phrases


def find_local(title, by_name, phrases):
    """找出與官方詞標題重疊的自建詞 id（先精確比對，再以整詞片語比對）。"""
    flat = re.sub(r'[^a-z0-9]', '', str(title or '').lower())
    if flat in by_name:
        return by_name[flat]
    phrase = words_of(title)
    if len(phrase.replace(' ', '')) < 3:  # 過短的詞（如縮寫）容易誤判，不比對
        return ''
    pattern = re.compile(r'(?<![a-z0-9])' + re.escape(phrase) + r'(?![a-z0-9])')
    for candidate, tid in phrases:
        if pattern.search(candidate):
            return tid
    return ''


def parse_topics(attrs):
    """從 attributes 取出 attrName='Topics' 的官方主題分類。"""
    for attr in attrs or []:
        if str(attr.get('attrName', '')).lower() != 'topics':
            continue
        value = attr.get('attrValue')
        if isinstance(value, list):
            return [str(v).strip() for v in value if str(v).strip()]
        if isinstance(value, str):
            text = value.strip()
            if text.startswith('['):
                try:
                    parsed = json.loads(text)
                    if isinstance(parsed, list):
                        return [str(v).strip() for v in parsed if str(v).strip()]
                except ValueError:
                    pass
            return [p.strip() for p in re.split(r'[,;]', text) if p.strip()]
    return []


def fetch(locale, dry_run=False):
    catalogs = post(CATALOGS_QUERY, {
        'f': {'catalogType': 'glossary', 'locale': locale, 'status': 'active'},
    }).get('catalogs', [])

    topic_labels = {}
    by_name, phrases = local_index()
    items = []
    used_ids = set()
    for c in catalogs:
        title = str(c.get('title') or '').strip()
        if not title:
            continue
        slug = slugify(title)
        tid = f'NVG-{slug}'
        if tid in used_ids:  # 極少數同名，補序號確保唯一
            n = 2
            while f'{tid}-{n}' in used_ids:
                n += 1
            tid = f'{tid}-{n}'
        used_ids.add(tid)

        topics = parse_topics(c.get('attributes'))
        for label in topics:
            topic_labels.setdefault(slugify(label), label)
        local_id = find_local(title, by_name, phrases)

        raw_url = str(c.get('url') or '').strip()
        full_url = urllib.parse.urljoin(BASE_ORIGIN, raw_url) if raw_url else ''

        items.append({
            'id': tid,
            'slug': slug,
            'title': title,
            'summary': strip_html(c.get('summary')),
            'topics': topics,
            'url': full_url,
            'updatedAt': str(c.get('updatedAt') or ''),
            'publishedAt': str(c.get('publishedAt') or ''),
            'localMatch': local_id or '',
            'bodyMd': '',
            'images': [],
        })

    items.sort(key=lambda x: x['title'].lower())

    print(f'正在同步 {len(items)} 篇官方詞條內頁正文與配圖...')
    with ThreadPoolExecutor(max_workers=8) as pool:
        future_map = {
            pool.submit(fetch_article_and_assets, item, dry_run): item
            for item in items
        }
        for fut in as_completed(future_map):
            item = future_map[fut]
            try:
                body_md, local_images = fut.result()
                item['bodyMd'] = body_md
                item['images'] = local_images
            except Exception as exc:
                print(f'警告：無法抓取 {item["title"]} ({item["url"]})：{exc}', file=sys.stderr)

    return items, topic_labels


def main():
    parser = argparse.ArgumentParser(description='同步 NVIDIA 官方 Glossary 詞條與內頁圖文')
    parser.add_argument('--locale', default='en-au', help='官方語系（預設 en-au；目前官方無 zh-tw）')
    parser.add_argument('--dry-run', action='store_true', help='只印摘要，不寫入檔案與圖片')
    args = parser.parse_args()

    items, topic_labels = fetch(args.locale, dry_run=args.dry_run)
    if not items:
        sys.exit('錯誤：未取得任何官方詞條，請檢查網路或官方 API 是否變更。')

    overlaps = [x for x in items if x['localMatch']]
    with_body = sum(1 for x in items if x.get('bodyMd'))
    total_imgs = sum(len(x.get('images') or []) for x in items)

    out = {
        '_note': '由 tools/fetch-official-glossary.py 自動產生，請勿手動編輯；重跑腳本即同步。'
                 '此檔僅覆寫自身與 assets/official-glossary/，不會動到自建詞（terminology.json、glossary-meta.json、Nvidia_Terminology/）。',
        'source': 'https://www.nvidia.com/en-au/glossary/',
        'sourceName': 'NVIDIA Glossary',
        'locale': args.locale,
        'fetchedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'count': len(items),
        'topics': topic_labels,
        'items': items,
    }

    print(f'取得 {len(items)} 筆官方詞條（{with_body} 篇完整內文、{total_imgs} 張配圖），'
          f'{len(topic_labels)} 個官方主題分類，{len(overlaps)} 筆與自建詞重疊。')
    for x in overlaps:
        print(f'  - {x["title"]}（{x["id"]} ↔ 自建 {x["localMatch"]}）')

    if args.dry_run:
        print('（--dry-run：未寫入檔案）')
        return
    with open(OUT_PATH, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(f'已寫入 {os.path.relpath(OUT_PATH)}')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NVIDIA 認證練習網站 — 官方詞彙庫同步工具

將 NVIDIA 官方 Glossary（https://www.nvidia.com/en-au/glossary/）的詞條抓成
獨立的 JSON 檔，供網站與自建詞彙「雙軌並存」顯示。

重要原則：
  - 只輸出 website/data/official-glossary.json，其餘資料檔（terminology.json、
    glossary-meta.json、Nvidia_Terminology/*.md）一律「唯讀」，不會被覆寫或刪除。
  - 官方詞條使用穩定 ID `NVG-<slug>`，與自建詞的永久 ID 互不衝突。
  - 與自建詞重疊者只記錄對應關係（localMatch），兩邊都保留，僅做交叉連結。

官方資料來源為公開 GraphQL API（頁面為 JS 渲染，靜態 HTML 抓不到清單）：
  POST https://api-prod.nvidia.com/services/content-hub/graphql
  operationName=GetCatalogs（catalogType=glossary）

用法：
  python3 tools/fetch-official-glossary.py            # 抓取並寫入 JSON
  python3 tools/fetch-official-glossary.py --locale en-au
  python3 tools/fetch-official-glossary.py --dry-run  # 只印摘要，不寫檔
"""

import argparse
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.normpath(os.path.join(HERE, '..', 'data'))
OUT_PATH = os.path.join(DATA_DIR, 'official-glossary.json')
TERMINOLOGY_PATH = os.path.join(DATA_DIR, 'terminology.json')

API_URL = 'https://api-prod.nvidia.com/services/content-hub/graphql'
CATALOGS_QUERY = (
    'query GetCatalogs($f: CatalogFilterInput) { '
    'catalogs(filter: $f) { '
    'id summary title catalogType locale url status isFeatured updatedAt publishedAt '
    'attributes { attrName attrValue } } }'
)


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


def post(query, variables, timeout=30):
    payload = json.dumps({'query': query, 'variables': variables}).encode('utf-8')
    req = urllib.request.Request(
        API_URL,
        data=payload,
        headers={
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
                          'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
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


def fetch(locale):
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

        items.append({
            'id': tid,
            'slug': slug,
            'title': title,
            'summary': strip_html(c.get('summary')),
            'topics': topics,
            'url': str(c.get('url') or ''),
            'updatedAt': str(c.get('updatedAt') or ''),
            'publishedAt': str(c.get('publishedAt') or ''),
            'localMatch': local_id or '',
        })

    items.sort(key=lambda x: x['title'].lower())
    return items, topic_labels


def main():
    parser = argparse.ArgumentParser(description='同步 NVIDIA 官方 Glossary 詞條')
    parser.add_argument('--locale', default='en-au', help='官方語系（預設 en-au；目前官方無 zh-tw）')
    parser.add_argument('--dry-run', action='store_true', help='只印摘要，不寫入檔案')
    args = parser.parse_args()

    items, topic_labels = fetch(args.locale)
    if not items:
        sys.exit('錯誤：未取得任何官方詞條，請檢查網路或官方 API 是否變更。')

    overlaps = [x for x in items if x['localMatch']]
    out = {
        '_note': '由 tools/fetch-official-glossary.py 自動產生，請勿手動編輯；重跑腳本即同步。'
                 '此檔僅覆寫自身，不會動到自建詞（terminology.json、glossary-meta.json、Nvidia_Terminology/）。',
        'source': 'https://www.nvidia.com/en-au/glossary/',
        'sourceName': 'NVIDIA Glossary',
        'locale': args.locale,
        'fetchedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'count': len(items),
        'topics': topic_labels,
        'items': items,
    }

    print(f'取得 {len(items)} 筆官方詞條，{len(topic_labels)} 個官方主題分類，'
          f'{len(overlaps)} 筆與自建詞重疊。')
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

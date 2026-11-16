#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NVIDIA 認證練習網站 — 資料轉檔腳本（ETL）

將 Google Sheet《Nvidia Certificates》轉為網站用 JSON。

流程：
  1. 以 rclone 將 .gsheet 匯出為 xlsx
  2. 解析 4 張題庫表 + Terminology 詞彙表
  3. 依 QA-Report.md 修正品質問題：
       - 去除重複題（標記 dupOf，網站不重複出題）
       - 移除選項中的「（錯誤作法）」洩題字樣
       - 標記缺中文翻譯的選項（zh 為空）
  4. 輸出 JSON 至 ../data/

需求：rclone（已設定 gdrive remote）、python3 + openpyxl
用法：python3 build-data.py
"""

import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime, timezone

try:
    import openpyxl
except ImportError:
    sys.exit('缺少 openpyxl，請先安裝：pip3 install openpyxl')

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, '..', 'data'))
Q_DIR = os.path.join(OUT_DIR, 'questions')

RCLONE_REMOTE = 'gdrive'
GSHEET_PATH = 'Nvidia Certificates/Nvidia Certificates.xlsx'

# 題庫表 → 單元 / 分組
SHEETS = [
    # sheet 名稱,        單元,  分組 id,      分組名稱,  測驗數
    ('ARI-Test1~5',      'ARI', 'core', '標準版', 5),
    ('AII-Test1~4',      'AII', 'core', '精選版', 4),
    ('AII-Test1~6-1500QA', 'AII', 'bulk', '大量版', 6),
    ('GENL-Test1~6',     'GENL', 'core', '標準版', 6),
]

TRACK_INFO = {
    'ARI': {'name': 'NCP-ARI', 'full': 'AI Rack and Interconnect', 'fullZh': 'AI 機櫃與互連'},
    'AII': {'name': 'NCP-AII', 'full': 'AI Infrastructure',        'fullZh': 'AI 基礎設施'},
    'GENL': {'name': 'NCP-GENL', 'full': 'Generative AI LLMs',      'fullZh': '生成式 AI 與大型語言模型'},
}

# Terminology 的 CT1 → 單元
CT1_MAP = {
    'NCP-ARI(AI Rack and Interconnect)': 'ARI',
    'NCP-AII(AI Infrastructure)': 'AII',
    'NCP-GENL(Generative AI LLMs)': 'GENL',
}

OPT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

# 欄位索引（0-based）
Q_COL = dict(cert=0, qid=1, dom=2, sub=3, topic=4, q=5,
             opt=6, ans=12, expl=13, rat=14, ev=20, src=21, brk=22)
T_COL = dict(lv=0, ct1=1, ct2=2, ct3=3, term=4, term_en=5,
             mean_en=6, kw_zh=7, mean_zh=8, video=9, note=12, others=13, licence=15)


def cell(row, i):
    if i >= len(row) or row[i] is None:
        return ''
    return str(row[i]).strip()


def strip_leak(text):
    """移除選項中直接標示答案的「（錯誤作法）」等字樣。"""
    text = re.sub(r'[（(]\s*錯誤\s*(作法|選項)?\s*[）)]', '', text)
    text = re.sub(r'\s*[（(]\s*正確\s*(作法|選項)?\s*[）)]', '', text)
    return re.sub(r'\s{2,}', ' ', text).strip()


def split_bilingual(text):
    """把「EN（中文）」拆成 (en, zh)。無中文時 zh 為空。"""
    # 優先以全形括號 「（」 作為中英分隔；英文內容一般使用半形括號
    i = text.find('（')
    if i < 0:
        # 後備：半形括號且其後為中文
        m = re.search(r'\((?![\x00-\x7f])', text)
        i = m.start() if m else -1
    if i >= 0:
        en = text[:i].strip()
        zh = text[i + 1:]
        if zh.endswith('）') or zh.endswith(')'):
            zh = zh[:-1]
        zh = zh.strip()
        # 若括號前其實是中文（中文在前的格式），整段視為中文
        if re.search(r'[\u4e00-\u9fff]', en) and not re.search(r'[A-Za-z]', en):
            return ('', text.strip())
        # 括號內容若只是英文重複（如指令、路徑）而非中文翻譯，視為無中文
        if not re.search(r'[\u4e00-\u9fff]', zh) or zh == en:
            return (en or text.strip(), '')
        return (en, zh)
    if re.search(r'[\u4e00-\u9fff]', text):
        return ('', text)
    return (text, '')


def split_question(text):
    """拆出題幹英文 / 中文。"""
    if '【中文題意】' in text:
        en, zh = text.split('【中文題意】', 1)
        return en.strip(), zh.strip()
    return text.strip(), ''


def answer_letters(raw):
    return [x.strip().upper() for x in re.split(r'[,，;；]', raw) if x.strip()]


def extract_url(text):
    m = re.search(r'https?://[^\s\u4e00-\u9fff【】（），、。：；「」]+', text or '')
    return m.group(0).rstrip('.,;:') if m else ''


def clean_bits(*texts):
    """清理補充說明欄位中的標籤，保留可讀內容。"""
    out = []
    for t in texts:
        if t:
            out.append(re.sub(r'\s{2,}', ' ', t).strip())
    return '\n'.join(out)


def export_xlsx():
    tmp = os.path.join(tempfile.gettempdir(), 'Nvidia_Certificates.xlsx')
    print('→ rclone 匯出 Google Sheet ...')
    r = subprocess.run(
        ['rclone', 'copyto', f'{RCLONE_REMOTE}:{GSHEET_PATH}', tmp,
         '--drive-export-formats', 'xlsx'],
        capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit('rclone 匯出失敗：\n' + (r.stderr or r.stdout))
    print('   完成：', tmp, os.path.getsize(tmp), 'bytes')
    return tmp


def build_questions(wb):
    files = {}
    seen = {}          # 正規化題幹 → 首次出現的 id
    dup_count = 0
    leak_count = 0
    sets_meta = {}

    for sheet, track, group, group_label, n_tests in SHEETS:
        ws = wb[sheet]
        bucket = {}
        for row in ws.iter_rows(min_row=2, values_only=True):
            qtext = cell(row, Q_COL['q'])
            if not qtext:
                continue
            qid = cell(row, Q_COL['qid'])
            m = re.match(r'test(\d+)', qid)
            if not m:
                continue
            test_no = int(m.group(1))

            q_en, q_zh = split_question(qtext)

            # 重複題偵測（以題幹正規化後比對）
            key = re.sub(r'\s+', '', qtext)
            dup_of = None
            if key in seen:
                dup_of = seen[key]
                dup_count += 1
            else:
                seen[key] = qid

            options = []
            for idx, letter in enumerate(OPT_LETTERS):
                raw = cell(row, Q_COL['opt'] + idx)
                if not raw:
                    continue
                cleaned = strip_leak(raw)
                if cleaned != raw:
                    leak_count += 1
                o_en, o_zh = split_bilingual(cleaned)
                options.append({'k': letter, 'en': o_en, 'zh': o_zh})

            ans = answer_letters(cell(row, Q_COL['ans']))
            rationales = {}
            for idx, letter in enumerate(OPT_LETTERS):
                rt = cell(row, Q_COL['rat'] + idx)
                if rt:
                    rationales[letter] = rt

            src = cell(row, Q_COL['src'])
            item = {
                'id': f'{track}-{group}-{qid}',
                'sheetId': qid,
                'track': track,
                'group': group,
                'test': test_no,
                'domain': cell(row, Q_COL['dom']),
                'sub': cell(row, Q_COL['sub']),
                'topic': cell(row, Q_COL['topic']),
                'qEn': q_en,
                'qZh': q_zh,
                'options': options,
                'answer': ans,
                'type': 'multi' if len(ans) > 1 else 'single',
                'explanation': cell(row, Q_COL['expl']),
                'rationales': rationales,
                'evidence': cell(row, Q_COL['ev']),
                'source': src,
                'sourceUrl': extract_url(src),
                'breakdown': cell(row, Q_COL['brk']),
                'dupOf': dup_of,
            }
            bucket.setdefault(test_no, []).append(item)

        # 依測驗分檔輸出
        sets_meta.setdefault(f'{track}-{group}', {
            'track': track, 'group': group, 'label': group_label, 'sets': []
        })
        for test_no in sorted(bucket):
            items = bucket[test_no]
            uniq = [x for x in items if not x['dupOf']]
            fid = f'{track}-{group}-{test_no}'
            fname = f'{fid}.json'
            with open(os.path.join(Q_DIR, fname), 'w', encoding='utf-8') as fh:
                json.dump({'id': fid, 'track': track, 'group': group,
                           'test': test_no, 'items': items}, fh, ensure_ascii=False)
            files[fid] = len(items)
            sets_meta[f'{track}-{group}']['sets'].append({
                'id': fid, 'label': f'Test {test_no}', 'file': fname,
                'count': len(items), 'uniqueCount': len(uniq),
            })

    return sets_meta, files, dup_count, leak_count


def build_terminology(wb):
    ws = wb['Terminology']
    terms = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        term = cell(row, T_COL['term'])
        if not term:
            continue
        track = CT1_MAP.get(cell(row, T_COL['ct1']), '')
        if not track:
            continue
        terms.append({
            'id': f"{track}-T{len(terms) + 1:03d}",
            'track': track,
            'section': cell(row, T_COL['ct2']),
            'topic': cell(row, T_COL['ct3']),
            'term': term,
            'termEn': cell(row, T_COL['term_en']),
            'keywordZh': cell(row, T_COL['kw_zh']),
            'meaningEn': cell(row, T_COL['mean_en']),
            'meaningZh': cell(row, T_COL['mean_zh']),
            'note': cell(row, T_COL['note']),
            'others': cell(row, T_COL['others']),
            'licence': cell(row, T_COL['licence']),
        })
    return terms


def main():
    os.makedirs(Q_DIR, exist_ok=True)
    xlsx = export_xlsx() if '--skip-export' not in sys.argv else \
        os.path.join(tempfile.gettempdir(), 'Nvidia_Certificates.xlsx')

    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)

    sets_meta, files, dup_count, leak_count = build_questions(wb)
    terms = build_terminology(wb)

    with open(os.path.join(OUT_DIR, 'terminology.json'), 'w', encoding='utf-8') as fh:
        json.dump({'items': terms}, fh, ensure_ascii=False)

    # 組裝 index.json
    tracks = []
    for track_id in ['AII', 'ARI', 'GENL']:
        info = TRACK_INFO[track_id]
        groups = []
        for key in [f'{track_id}-core', f'{track_id}-bulk']:
            if key in sets_meta:
                groups.append(sets_meta[key])
        track_terms = [t for t in terms if t['track'] == track_id]
        if not groups and not track_terms:
            continue
        tracks.append({
            'id': track_id,
            'name': info['name'],
            'full': info['full'],
            'fullZh': info['fullZh'],
            'questionCount': sum(s['count'] for g in groups for s in g['sets']),
            'uniqueQuestionCount': sum(s['uniqueCount'] for g in groups for s in g['sets']),
            'termCount': len(track_terms),
            'sections': sorted({t['section'] for t in track_terms}),
            'groups': groups,
        })

    index = {
        'generatedAt': datetime.now(timezone.utc).astimezone().isoformat(timespec='seconds'),
        'totalQuestions': sum(v for v in files.values()),
        'tracks': tracks,
    }
    with open(os.path.join(OUT_DIR, 'index.json'), 'w', encoding='utf-8') as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)

    print('\n=== 轉檔完成 ===')
    print('題目檔數：', len(files))
    print('題目總數：', index['totalQuestions'])
    print('偵測重複題（冗餘）：', dup_count)
    print('移除洩題字樣的選項：', leak_count)
    print('詞彙數：', len(terms))
    print('輸出目錄：', OUT_DIR)


if __name__ == '__main__':
    main()

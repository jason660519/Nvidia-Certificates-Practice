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
用法：uv run --with openpyxl python3 tools/build-data.py
      （--skip-export：沿用上次匯出的 xlsx，不重新從 Google Drive 下載）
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
    sys.exit('缺少 openpyxl，請改用：uv run --with openpyxl python3 tools/build-data.py')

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
    # rclone 對 Google 文件匯出無法比對大小，目的檔存在時可能直接略過下載，導致讀到舊資料
    if os.path.exists(tmp):
        os.remove(tmp)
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


def header_index(ws, pattern):
    """依表頭名稱找欄位（選填欄位可能被加在任何位置）。"""
    for row in ws.iter_rows(min_row=1, max_row=1, values_only=True):
        for i, v in enumerate(row):
            if v and re.search(pattern, str(v), re.I):
                return i
    return None


def split_aliases(raw):
    return [x.strip() for x in re.split(r'[,，;；\n]', raw or '') if x.strip()]


# ID 一經發出就永不更改、永不重用：網址、詞卡進度、收藏都以 ID 為 key。
# 已發出過的 ID 記在 id-registry.json（隨 repo 版控），刪掉的列其號碼也不會再被建議。
REGISTRY_PATH = os.path.join(HERE, 'id-registry.json')
ID_SAFE = re.compile(r'^[A-Za-z0-9][A-Za-z0-9_-]*$')
STATUS_RETIRED = re.compile(r'^\s*(retired|deprecated|停用|退役)\s*$', re.I)


def id_prefix(kind, track):
    return f'{track}-T' if kind == 'exam' else 'X-'


def is_retired(raw):
    return bool(STATUS_RETIRED.match(raw or ''))


def build_terminology(wb, report):
    """考試詞彙（Terminology 工作表）：會出現在詞卡，也會出現在點選解釋與詞彙庫。"""
    ws = wb['Terminology']
    id_col = header_index(ws, r'^\s*id\s*$')
    alias_col = header_index(ws, r'alias|別名')
    url_col = header_index(ws, r'official\s*url|官方(網址|連結)')
    status_col = header_index(ws, r'^\s*(status|狀態)')
    terms = []
    for rno, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        term = cell(row, T_COL['term'])
        if not term:
            continue
        track = CT1_MAP.get(cell(row, T_COL['ct1']), '')
        if not track:
            report.warn(f'Terminology 第 {rno} 列「{term}」：CT1 無法對應單元，已略過')
            continue
        tid = cell(row, id_col) if id_col is not None else ''
        if not tid:
            report.missing_id('Terminology', rno, term, id_prefix('exam', track))
            continue
        report.seen_id(tid, f'Terminology 第 {rno} 列「{term}」', term)
        if status_col is not None and is_retired(cell(row, status_col)):
            continue
        item = {
            'id': tid,
            'kind': 'exam',
            'track': track,
            'section': cell(row, T_COL['ct2']),
            'topic': cell(row, T_COL['ct3']),
            'term': term,
            'termEn': cell(row, T_COL['term_en']),
            'keywordZh': cell(row, T_COL['kw_zh']),
            'meaningEn': cell(row, T_COL['mean_en']),
            'meaningZh': cell(row, T_COL['mean_zh']),
            'note': cell(row, T_COL['note']),
            'licence': cell(row, T_COL['licence']),
            'aliases': split_aliases(cell(row, alias_col)) if alias_col is not None else [],
            '_where': f'Terminology 第 {rno} 列',
        }
        url = cell(row, url_col) if url_col is not None else ''
        if url.startswith('http'):
            item['officialUrl'] = url
        terms.append(item)
    return terms


# 補充詞彙工作表的欄位（依表頭名稱對應，欄位順序可自由調整）
GLOSSARY_HEADERS = {
    'id': r'^\s*id\s*$',
    'term': r'^\s*(term|abbv)',
    'term_en': r'en\s*key\s*word|english\s*name',
    'mean_en': r'en\s*meaning',
    'kw_zh': r'ch\s*key\s*word',
    'mean_zh': r'ch\s*meaning',
    'track': r'^\s*(track|單元)',
    'aliases': r'alias|別名',
    'url': r'official\s*url|官方(網址|連結)',
    'note': r'^\s*note',
    'status': r'^\s*(status|狀態)',
}


def build_glossary(wb, report):
    """補充詞彙（Glossary 工作表，選用）：只用於點選解釋與詞彙庫，不進詞卡。"""
    if 'Glossary' not in wb.sheetnames:
        return []
    ws = wb['Glossary']
    col = {k: header_index(ws, pat) for k, pat in GLOSSARY_HEADERS.items()}
    get = lambda row, k: cell(row, col[k]) if col[k] is not None else ''
    items = []
    for rno, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        term = get(row, 'term')
        if not term:
            continue
        track = get(row, 'track').upper().replace('NCP-', '')
        if track and track not in TRACK_INFO:
            report.warn(f'Glossary 第 {rno} 列「{term}」：Track「{track}」不是 ARI / AII / GENL，視為通用')
            track = ''
        tid = get(row, 'id')
        if not tid:
            report.missing_id('Glossary', rno, term, id_prefix('extra', track))
            continue
        report.seen_id(tid, f'Glossary 第 {rno} 列「{term}」', term)
        if is_retired(get(row, 'status')):
            continue
        item = {
            'id': tid,
            'kind': 'extra',
            'track': track,
            'term': term,
            'termEn': get(row, 'term_en'),
            'keywordZh': get(row, 'kw_zh'),
            'meaningEn': get(row, 'mean_en'),
            'meaningZh': get(row, 'mean_zh'),
            'note': get(row, 'note'),
            'aliases': split_aliases(get(row, 'aliases')),
            '_where': f'Glossary 第 {rno} 列',
        }
        url = get(row, 'url')
        if url.startswith('http'):
            item['officialUrl'] = url
        items.append(item)
    return items


class Report:
    def __init__(self):
        self.errors, self.warnings = [], []
        self.ids = {}          # 本次 Sheet 中出現的 ID（含 retired）→ 位置
        self.terms_by_id = {}  # ID → 詞名，寫入 registry 用
        self.missing = []      # (sheet, rno, term, prefix)

    def error(self, msg): self.errors.append(msg)
    def warn(self, msg): self.warnings.append(msg)
    def missing_id(self, sheet, rno, term, prefix): self.missing.append((sheet, rno, term, prefix))

    def seen_id(self, tid, where, term):
        if not ID_SAFE.match(tid):
            self.error(f'{where}：ID「{tid}」含有空白或特殊字元，只能用英數字、- 與 _')
        if tid in self.ids:
            self.error(f'ID「{tid}」重複：{self.ids[tid]} 與 {where}')
            return
        self.ids[tid] = where
        self.terms_by_id[tid] = term

    def print(self):
        for w in self.warnings:
            print('[警告]', w)
        for e in self.errors:
            print('[錯誤]', e)


def load_registry():
    try:
        with open(REGISTRY_PATH, encoding='utf-8') as fh:
            return json.load(fh)
    except FileNotFoundError:
        return {}


def check_ids(report, registry, previous_ids):
    """空白 ID 報錯並給建議號碼；比對上一版輸出，列出消失的 ID。"""
    issued = set(registry) | set(report.ids) | set(previous_ids)

    def next_id(prefix):
        pat = re.compile(rf'^{re.escape(prefix)}(\d+)$')
        nums = [int(m.group(1)) for i in issued if (m := pat.match(i))]
        width = max([len(pat.match(i).group(1)) for i in issued if pat.match(i)] or [3])
        nid = f'{prefix}{str(max(nums or [0]) + 1).zfill(width)}'
        issued.add(nid)
        return nid

    for sheet, rno, term, prefix in report.missing:
        report.error(f'{sheet} 第 {rno} 列「{term}」沒有 ID，請在 ID 欄填入 {next_id(prefix)}'
                     '（裝了 Sheet 自動補號腳本的話，選單「詞彙工具 › 補齊空白 ID」可一次補完）')

    gone = sorted(set(previous_ids) - set(report.ids))
    if gone:
        report.warn(f'上一版有、這次 Sheet 找不到的 ID：{", ".join(gone)}。'
                    '若是改了 ID 或刪了整列，舊網址與使用者的學習進度會對不上；'
                    '不要的詞請在 Status 欄填 retired 並保留該列，ID 改回原值')


def save_registry(registry, report):
    for tid, term in report.terms_by_id.items():
        registry.setdefault(tid, term)
    with open(REGISTRY_PATH, 'w', encoding='utf-8') as fh:
        json.dump(dict(sorted(registry.items())), fh, ensure_ascii=False, indent=1)
        fh.write('\n')


def validate_glossary(items, report):
    """必填欄位、別名衝突（ID 重複在讀取時由 Report.seen_id 檢查）。"""
    for it in items:
        if not it['meaningEn']:
            report.warn(f'{it["_where"]}「{it["term"]}」沒有英文解釋（英文模式會顯示空白）')
    owner = {}
    for it in items:
        names = {it['term'].lower()} | {a.lower() for a in it['aliases']}
        for a in it['aliases']:
            key = a.lower()
            prev = owner.get(key)
            if prev and prev[0] != it['id']:
                report.error(f'別名「{a}」同時屬於 {prev[1]} 與 {it["_where"]}「{it["term"]}」')
        for n in names:
            owner.setdefault(n, (it['id'], f'{it["_where"]}「{it["term"]}」'))


def run_coverage_report():
    """以網站實際使用的比對程式（website/js/glossary.js）檢查題庫覆蓋率，並列出建議補充的詞。"""
    script = os.path.join(HERE, 'glossary-report.mjs')
    try:
        r = subprocess.run(['node', script], capture_output=True, text=True, timeout=180)
    except FileNotFoundError:
        print('\n[略過] 找不到 node，未產生詞彙覆蓋率報告')
        return
    print(r.stdout.rstrip())
    if r.returncode != 0:
        print('[略過] 覆蓋率報告執行失敗：', (r.stderr or '').strip()[:500])


def main():
    os.makedirs(Q_DIR, exist_ok=True)
    xlsx = export_xlsx() if '--skip-export' not in sys.argv else \
        os.path.join(tempfile.gettempdir(), 'Nvidia_Certificates.xlsx')

    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)

    term_path = os.path.join(OUT_DIR, 'terminology.json')
    try:
        with open(term_path, encoding='utf-8') as fh:
            previous_ids = [x['id'] for x in json.load(fh)['items']]
    except FileNotFoundError:
        previous_ids = []
    registry = load_registry()

    report = Report()
    terms = build_terminology(wb, report)
    extras = build_glossary(wb, report)
    validate_glossary(terms + extras, report)
    check_ids(report, registry, previous_ids)
    report.print()
    if report.errors:
        sys.exit(f'\n發現 {len(report.errors)} 個錯誤，未輸出任何檔案。請修正 Sheet 後重新執行。')
    save_registry(registry, report)

    sets_meta, files, dup_count, leak_count = build_questions(wb)

    with open(os.path.join(OUT_DIR, 'terminology.json'), 'w', encoding='utf-8') as fh:
        clean = [{k: v for k, v in t.items() if not k.startswith('_')} for t in terms + extras]
        json.dump({'items': clean}, fh, ensure_ascii=False)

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
    print('考試詞彙：', len(terms), '｜補充詞彙：', len(extras))
    print('輸出目錄：', OUT_DIR)

    run_coverage_report()


if __name__ == '__main__':
    main()

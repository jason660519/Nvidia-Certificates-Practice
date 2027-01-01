#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NVIDIA 認證練習網站 — 資料轉檔腳本（ETL）

將 Google Sheet《Nvidia Certificates》轉為網站用 JSON。

流程：
  1. 以 rclone 將 .gsheet 匯出為 xlsx
  2. 依 Subjects / QuestionBanks 設定解析題庫與統一 Terminology 詞彙表
  3. 保留審核狀態、永久 ID 與來源時間，整理網站呈現：
       - 去除重複題（標記 dupOf，網站不重複出題）
       - 移除選項中的「（錯誤作法）」洩題字樣
       - 標記缺中文翻譯的選項（zh 為空）
  4. 輸出 JSON 至 ../data/

需求：rclone（已設定 gdrive remote）、python3 + openpyxl
用法：uv run --with openpyxl python3 tools/build-data.py
      （--xlsx PATH：明確指定已匯出的檔案供離線驗證）
"""

import json
import os
import re
import subprocess
import sys
import tempfile
import hashlib
from datetime import datetime
from zoneinfo import ZoneInfo
from functools import lru_cache

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, '..', 'data'))
if os.path.exists(os.path.join(OUT_DIR, 'reviewed-bank.lock')):
    print('目前練習題庫已鎖定為已核對題目，略過 Google Sheet 覆寫。')
    sys.exit(0)

try:
    import openpyxl
except ImportError:
    sys.exit('缺少 openpyxl，請改用：uv run --with openpyxl python3 tools/build-data.py')
Q_DIR = os.path.join(OUT_DIR, 'questions')

RCLONE_REMOTE = 'gdrive'
GSHEET_PATH = 'Nvidia Certificates/Nvidia Certificates.xlsx'

OPT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']


def cell(row, i):
    if i >= len(row) or row[i] is None:
        return ''
    return str(row[i]).strip()


def content_timestamps(ws, row):
    result = {}
    for label, key in [('CreatedAt', 'createdAt'), ('UpdatedAt', 'updatedAt')]:
        col = header_index(ws, rf'^\s*{label}\s*$')
        value = row[col] if col is not None and col < len(row) else None
        if value is None or value == '':
            result[key] = None
            continue
        if isinstance(value, str):
            value = datetime.fromisoformat(value.strip().replace('Z', '+00:00'))
        if not isinstance(value, datetime):
            raise ValueError(f'{ws.title} 的 {label} 不是有效時間：{value!r}')
        if value.tzinfo is None:
            value = value.replace(tzinfo=ZoneInfo('Australia/Sydney'))
        result[key] = value.isoformat(timespec='seconds')
    return result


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
    handle = tempfile.NamedTemporaryFile(prefix='Nvidia_Certificates_', suffix='.xlsx', delete=False)
    tmp = handle.name
    handle.close()
    print('→ rclone 匯出 Google Sheet ...')
    r = subprocess.run(
        ['rclone', 'copyto', f'{RCLONE_REMOTE}:{GSHEET_PATH}', tmp,
         '--drive-export-formats', 'xlsx', '--ignore-times'],
        capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit('rclone 匯出失敗：\n' + (r.stderr or r.stdout))
    print('   完成：', tmp, os.path.getsize(tmp), 'bytes')
    return tmp


def normalize_status(value):
    value = str(value or '').strip().lower()
    if value in ('已核對', 'verified', 'approved'):
        return 'verified'
    if value in ('停用', '退役', 'retired', 'deprecated'):
        return 'retired'
    if value in ('', '待核對', 'pending'):
        return 'pending'
    raise ValueError(f'未知 Status：{value}')


def enabled(value):
    return str(value).strip().lower() in ('true', '1', 'yes', '啟用')


def named_rows(ws):
    rows = ws.iter_rows(values_only=True)
    headers = [str(v or '').strip() for v in next(rows)]
    for row in rows:
        if any(v is not None and v != '' for v in row):
            yield dict(zip(headers, row))


def source_fingerprint(wb, banks):
    with open(__file__, 'rb') as fh:
        source = [['builder', hashlib.sha256(fh.read()).hexdigest()]]
    for name in ['Subjects', 'QuestionBanks', 'Terminology'] + [b[0] for b in banks]:
        rows = [[v.isoformat() if isinstance(v, datetime) else v for v in row]
                for row in wb[name].iter_rows(values_only=True)]
        source.append([name, rows])
    return hashlib.sha256(json.dumps(source, ensure_ascii=False, sort_keys=True).encode()).hexdigest()


def publish_json(path, value, indent=None):
    with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', dir=os.path.dirname(path), delete=False) as fh:
        json.dump(value, fh, ensure_ascii=False, indent=indent)
        tmp = fh.name
    os.replace(tmp, path)


def load_catalog(wb):
    subjects, banks = {}, []
    for row in named_rows(wb['Subjects']):
        sid = str(row.get('SubjectID') or '').strip()
        if not ID_SAFE.fullmatch(sid) or sid in subjects:
            raise ValueError(f'SubjectID 不合法或重複：{sid}')
        subjects[sid] = {
            'name': str(row.get('Code') or sid), 'full': str(row.get('NameEN') or sid),
            'fullZh': str(row.get('NameZH') or ''), 'provider': str(row.get('Provider') or ''),
            'officialUrl': str(row.get('Official URL') or ''),
            'docsDomain': str(row.get('DocsDomain') or ''), 'order': int(row.get('Order') or 0),
            'enabled': enabled(row.get('Enabled')),
        }
    subjects = dict(sorted(subjects.items(), key=lambda pair: pair[1]['order']))
    seen = set()
    for row in named_rows(wb['QuestionBanks']):
        if not enabled(row.get('Enabled')):
            continue
        sheet, sid, group = (str(row.get(k) or '').strip() for k in ('SheetName', 'SubjectID', 'GroupID'))
        if sid not in subjects or sheet not in wb.sheetnames or not ID_SAFE.fullmatch(group):
            raise ValueError(f'QuestionBanks 設定錯誤：{sheet} / {sid} / {group}')
        if not subjects[sid]['enabled']:
            continue
        if sheet in seen or (sid, group) in seen:
            raise ValueError(f'QuestionBanks 分頁或科目內 GroupID 重複：{sheet} / {sid} / {group}')
        seen.update((sheet, (sid, group)))
        banks.append((sheet, sid, group, str(row.get('NameZH') or row.get('NameEN') or group)))
    return subjects, banks


def build_questions(wb, banks):
    files = {}
    seen = {}          # 正規化題幹 → 首次出現的 id
    dup_count = 0
    leak_count = 0
    sets_meta = {}

    ids = set()
    for sheet, track, group, group_label in banks:
        ws = wb[sheet]
        id_col = header_index(ws, r'^ID$')
        status_col = header_index(ws, r'^Status$')
        url_col = header_index(ws, r'^Official URL$')
        test_col = header_index(ws, r'^Test$')
        required = {'cert': r'證書分類|^SubjectID$', 'qid': r'題目編號|^Question No',
                    'dom': r'父類|^Domain$', 'sub': r'子類|^Sub.Category$', 'topic': r'孫類|^Topic$',
                    'q': r'題目內容|^Question Text', 'ans': r'正確答案|^Correct Answer',
                    'expl': r'整體解答|^Overall Explanation', 'ev': r'^補充說明1|^Evidence$',
                    'src': r'^補充說明2|^Source$', 'brk': r'^補充說明3|^Breakdown$'}
        columns = {k: header_index(ws, pattern) for k, pattern in required.items()}
        if id_col is None or status_col is None or url_col is None or columns['q'] is None:
            raise ValueError(f'{sheet} 缺少 ID、Status、Official URL 或題目內容欄位')
        def get(row, key):
            col = columns[key]
            return cell(row, col) if col is not None else ''
        bucket = {}
        for row in ws.iter_rows(min_row=2, values_only=True):
            qtext = get(row, 'q')
            if not qtext:
                continue
            qid = get(row, 'qid')
            m = re.match(r'test(\d+)', qid)
            test_value = float(cell(row, test_col) or (m.group(1) if m else 1)) if test_col is not None else float(m.group(1) if m else 1)
            if not test_value.is_integer() or test_value < 1:
                raise ValueError(f'{sheet} 的 Test 必須為正整數：{test_value}')
            test_no = int(test_value)
            item_id = cell(row, id_col)
            if not ID_SAFE.fullmatch(item_id) or item_id in ids:
                raise ValueError(f'{sheet} ID 空白、不合法或重複：{item_id}')
            ids.add(item_id)
            status = normalize_status(cell(row, status_col))

            q_en, q_zh = split_question(qtext)

            # 重複題偵測（以題幹正規化後比對）
            key = (track, re.sub(r'\s+', '', qtext))
            dup_of = None
            if status == 'verified' and key in seen:
                dup_of = seen[key]
                dup_count += 1
            elif status == 'verified':
                seen[key] = item_id

            options = []
            for idx, letter in enumerate(OPT_LETTERS):
                opt_col = header_index(ws, rf'^選項{letter}\s*\(|^Option {letter}$')
                raw = cell(row, opt_col) if opt_col is not None else ''
                if not raw:
                    continue
                cleaned = strip_leak(raw)
                if cleaned != raw:
                    leak_count += 1
                o_en, o_zh = split_bilingual(cleaned)
                options.append({'k': letter, 'en': o_en, 'zh': o_zh})

            ans = answer_letters(get(row, 'ans'))
            if status == 'verified' and (not options or not ans or not set(ans) <= {o['k'] for o in options}):
                raise ValueError(f'{item_id} 已核對題的選項或答案鍵不合法')
            rationales = {}
            for idx, letter in enumerate(OPT_LETTERS):
                rat_col = header_index(ws, rf'^選項{letter}正確|^Rationale {letter}$')
                rt = cell(row, rat_col) if rat_col is not None else ''
                if rt:
                    rationales[letter] = rt

            src = get(row, 'src')
            official_url = cell(row, url_col)
            if status == 'verified' and not official_url.startswith(('https://', 'http://')):
                raise ValueError(f'{item_id} 已核對題缺少 Official URL')
            item = {
                'id': item_id,
                'status': status,
                'sheetId': qid,
                'track': track,
                'group': group,
                'test': test_no,
                'domain': get(row, 'dom'),
                'sub': get(row, 'sub'),
                'topic': get(row, 'topic'),
                'qEn': q_en,
                'qZh': q_zh,
                'options': options,
                'answer': ans,
                'type': 'multi' if len(ans) > 1 else 'single',
                'explanation': get(row, 'expl'),
                'rationales': rationales,
                'evidence': get(row, 'ev'),
                'source': src,
                'sourceUrl': official_url,
                'breakdown': get(row, 'brk'),
                'dupOf': dup_of,
                **content_timestamps(ws, row),
            }
            bucket.setdefault(test_no, []).append(item)

        # 依測驗分檔輸出
        sets_meta.setdefault(f'{track}-{group}', {
            'track': track, 'group': group, 'label': group_label, 'sets': []
        })
        for test_no in sorted(bucket):
            items = bucket[test_no]
            approved = [x for x in items if x['status'] == 'verified']
            uniq = [x for x in approved if not x['dupOf']]
            fid = f'{track}-{group}-{test_no}'
            fname = f'{fid}.json'
            with open(os.path.join(Q_DIR, fname), 'w', encoding='utf-8') as fh:
                json.dump({'id': fid, 'track': track, 'group': group,
                           'test': test_no, 'items': items}, fh, ensure_ascii=False)
            files[fid] = len(approved)
            sets_meta[f'{track}-{group}']['sets'].append({
                'id': fid, 'label': f'Test {test_no}', 'file': fname,
                'count': len(approved), 'uniqueCount': len(uniq), 'catalogCount': len(items),
            })

    return sets_meta, files, dup_count, leak_count


@lru_cache(maxsize=None)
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


def id_prefix(kind, track):
    return f'{track}-T' if kind == 'exam' else 'E-' if kind == 'extension' else 'X-'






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


def build_unified_terms(wb, subjects, report):
    ws = wb['Terminology']
    patterns = {**GLOSSARY_HEADERS, 'term': r'^abbv/teacher$|^Term$', 'kind': r'^Kind$',
                'section': r'^CT2$|^Section$', 'topic': r'^CT3$|^Topic$', 'licence': r'^Licence$'}
    cols = {key: header_index(ws, pat) for key, pat in patterns.items()}
    for key in ('id', 'kind', 'track', 'status', 'url', 'term'):
        if cols[key] is None:
            report.error(f'Terminology 缺少 {key} 欄位')
    if report.errors:
        return []
    def get(row, key):
        return cell(row, cols[key]) if cols[key] is not None else ''
    items = []
    for rno, row in enumerate(ws.iter_rows(min_row=2, values_only=True), 2):
        term = get(row, 'term')
        if not term:
            continue
        tid, kind, track = get(row, 'id'), get(row, 'kind'), get(row, 'track')
        if kind not in ('exam', 'extra', 'extension'):
            report.error(f'Terminology 第 {rno} 列 Kind 不合法：{kind}')
        if (track or kind == 'exam') and track not in subjects:
            report.error(f'Terminology 第 {rno} 列 Track 不存在或未啟用：{track}')
        if not tid:
            report.missing_id('Terminology', rno, term, id_prefix(kind, track))
            continue
        report.seen_id(tid, f'Terminology 第 {rno} 列', term)
        status = normalize_status(get(row, 'status'))
        if status == 'verified' and not get(row, 'url').startswith(('https://', 'http://')):
            report.error(f'{tid} 已核對詞彙缺少 Official URL')
        subject = subjects.get(track, {})
        items.append({
            'id': tid, 'kind': kind, 'track': track, 'status': status,
            'subjectName': subject.get('name', ''), 'docsDomain': subject.get('docsDomain', ''),
            'subjectEnabled': subject.get('enabled', True),
            'section': get(row, 'section'), 'topic': get(row, 'topic'),
            'term': term, 'termEn': get(row, 'term_en'), 'keywordZh': get(row, 'kw_zh'),
            'meaningEn': get(row, 'mean_en'), 'meaningZh': get(row, 'mean_zh'),
            'note': get(row, 'note'), 'licence': get(row, 'licence'),
            'aliases': split_aliases(get(row, 'aliases')), 'officialUrl': get(row, 'url'),
            '_where': f'Terminology 第 {rno} 列', **content_timestamps(ws, row),
        })
    return items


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
    global Q_DIR
    xlsx = sys.argv[sys.argv.index('--xlsx') + 1] if '--xlsx' in sys.argv else export_xlsx()

    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)

    term_path = os.path.join(OUT_DIR, 'terminology.json')
    try:
        with open(term_path, encoding='utf-8') as fh:
            previous_ids = [x['id'] for x in json.load(fh)['items']]
    except FileNotFoundError:
        previous_ids = []
    registry = load_registry()

    report = Report()
    subjects, banks = load_catalog(wb)
    fingerprint = source_fingerprint(wb, banks)
    try:
        with open(os.path.join(OUT_DIR, 'index.json'), encoding='utf-8') as fh:
            if json.load(fh).get('sourceFingerprint') == fingerprint:
                print('Google Sheet 內容未變更。')
                return
    except FileNotFoundError:
        pass
    terms = build_unified_terms(wb, subjects, report)
    validate_glossary(terms, report)
    check_ids(report, registry, previous_ids)
    report.print()
    if report.errors:
        sys.exit(f'\n發現 {len(report.errors)} 個錯誤，未輸出任何檔案。請修正 Sheet 後重新執行。')
    staging = tempfile.TemporaryDirectory(prefix='ncp-publish-')
    final_q_dir = Q_DIR
    Q_DIR = staging.name
    sets_meta, files, dup_count, leak_count = build_questions(wb, banks)
    for row in named_rows(wb['QuestionBanks']):
        key = f'{row.get("SubjectID")}-{row.get("GroupID")}'
        if key in sets_meta:
            sets_meta[key]['labelEn'] = str(row.get('NameEN') or '')

    # 組裝 index.json
    tracks = []
    for track_id, info in subjects.items():
        if not info['enabled']:
            continue
        groups = [g for g in sets_meta.values() if g['track'] == track_id]
        track_terms = [t for t in terms if t['track'] == track_id and t['kind'] == 'exam' and t['status'] == 'verified']
        tracks.append({
            'id': track_id,
            'name': info['name'],
            'full': info['full'],
            'fullZh': info['fullZh'],
            'provider': info['provider'],
            'officialUrl': info['officialUrl'],
            'docsDomain': info['docsDomain'],
            'questionCount': sum(s['count'] for g in groups for s in g['sets']),
            'uniqueQuestionCount': sum(s['uniqueCount'] for g in groups for s in g['sets']),
            'termCount': len(track_terms),
            'sections': sorted({t['section'] for t in track_terms}),
            'groups': groups,
        })

    index = {
        'generatedAt': datetime.now(ZoneInfo('Australia/Sydney')).isoformat(timespec='seconds'),
        'totalQuestions': sum(v for v in files.values()),
        'tracks': tracks,
        'questionLocations': {},
        'sourceFingerprint': fingerprint,
    }
    for file in os.listdir(Q_DIR):
        with open(os.path.join(Q_DIR, file), encoding='utf-8') as fh:
            for item in json.load(fh)['items']:
                index['questionLocations'][item['id']] = file
    index['catalogQuestions'] = len(index['questionLocations'])
    index['pendingQuestions'] = 0
    index['retiredQuestions'] = 0
    for file in os.listdir(Q_DIR):
        with open(os.path.join(Q_DIR, file), encoding='utf-8') as fh:
            for item in json.load(fh)['items']:
                if item['status'] == 'pending':
                    index['pendingQuestions'] += 1
                elif item['status'] == 'retired':
                    index['retiredQuestions'] += 1
    clean = [{k: v for k, v in term.items() if not k.startswith('_')} for term in terms]
    os.makedirs(final_q_dir, exist_ok=True)
    for file in os.listdir(Q_DIR):
        with open(os.path.join(Q_DIR, file), encoding='utf-8') as fh:
            publish_json(os.path.join(final_q_dir, file), json.load(fh))
    publish_json(os.path.join(OUT_DIR, 'terminology.json'), {'items': clean})
    save_registry(registry, report)
    publish_json(os.path.join(OUT_DIR, 'index.json'), index, indent=1)
    publish_json(os.path.join(OUT_DIR, 'version.json'), {'fingerprint': fingerprint, 'generatedAt': index['generatedAt']})

    print('\n=== 轉檔完成 ===')
    print('題目檔數：', len(files))
    print('題目總數：', index['totalQuestions'])
    print('偵測重複題（冗餘）：', dup_count)
    print('移除洩題字樣的選項：', leak_count)
    print('考試詞彙：', sum(t['kind'] == 'exam' for t in terms), '｜補充詞彙：', sum(t['kind'] != 'exam' for t in terms))
    print('輸出目錄：', OUT_DIR)

    Q_DIR = final_q_dir
    staging.cleanup()


if __name__ == '__main__':
    main()

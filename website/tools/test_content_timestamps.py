import importlib.util
import json
from datetime import datetime
from pathlib import Path
import tempfile
import unittest

import openpyxl


spec = importlib.util.spec_from_file_location('build_data', Path(__file__).with_name('build-data.py'))
etl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(etl)


class ContentTimestampsTest(unittest.TestCase):
    def test_unified_catalog_supports_new_subjects_and_review_gates(self):
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        ws = wb.create_sheet('Subjects')
        ws.append(['SubjectID', 'Provider', 'Code', 'NameEN', 'NameZH', 'Enabled', 'Order'])
        ws.append(['AWS-SAA', 'AWS', 'SAA-C03', 'Solutions Architect', '架構師', True, 1])
        ws = wb.create_sheet('QuestionBanks')
        ws.append(['SheetName', 'SubjectID', 'GroupID', 'NameEN', 'Enabled'])
        ws.append(['AWS Questions', 'AWS-SAA', 'practice', 'Practice', True])
        ws = wb.create_sheet('AWS Questions')
        ws.append(['Status', 'ID', 'Official URL', 'Question Text', 'Option A', 'Correct Answer', 'Test'])
        ws.append(['已核對', 'Q-stable-id', 'https://docs.aws.amazon.com/', 'Verified question', 'Choice', 'A', 1])
        ws.append(['待核對', 'Q-pending-id', '', 'Pending question', 'Choice', 'A', 1])
        ws.append(['停用', 'Q-retired-id', '', 'Retired question', 'Choice', 'A', 1])
        ws = wb.create_sheet('Terminology')
        ws.append(['Term', 'Kind', 'Track', 'ID', 'Status', 'Official URL', 'EN meaning'])
        ws.append(['VPC', 'exam', 'AWS-SAA', 'X-keep-old-id', '待核對', '', 'Network'])
        ws.append(['GPU', 'extra', '', 'X-001', '待核對', '', 'Accelerator'])
        subjects, banks = etl.load_catalog(wb)
        report = etl.Report()
        terms = etl.build_unified_terms(wb, subjects, report)
        self.assertFalse(report.errors)
        self.assertEqual([t['id'] for t in terms], ['X-keep-old-id', 'X-001'])
        self.assertEqual([t['kind'] for t in terms], ['exam', 'extra'])
        with tempfile.TemporaryDirectory() as output:
            previous = etl.Q_DIR
            try:
                etl.Q_DIR = output
                metadata, files, _, _ = etl.build_questions(wb, banks)
                self.assertEqual(sum(files.values()), 1)
                self.assertEqual(metadata['AWS-SAA-practice']['sets'][0]['catalogCount'], 3)
                data = json.loads(next(Path(output).glob('*.json')).read_text())
                self.assertEqual({q['status'] for q in data['items']}, {'verified', 'pending', 'retired'})
                self.assertEqual(data['items'][0]['id'], 'Q-stable-id')
            finally:
                etl.Q_DIR = previous

    def test_timestamp_formats_and_unknown_dates(self):
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.append(['UpdatedAt', 'CreatedAt'])
        self.assertEqual(etl.content_timestamps(ws, ['', None]), {'createdAt': None, 'updatedAt': None})
        self.assertEqual(etl.content_timestamps(ws, ['2026-11-18T10:30:00Z', datetime(2026, 11, 18, 21, 30)]),
                         {'createdAt': '2026-11-18T21:30:00+11:00', 'updatedAt': '2026-11-18T10:30:00+00:00'})
        self.assertEqual(etl.content_timestamps(ws, ['', datetime(2026, 6, 18, 10, 30)])['createdAt'],
                         '2026-06-18T10:30:00+10:00')
        with self.assertRaises(ValueError):
            etl.content_timestamps(ws, [123, 'not-a-date'])



if __name__ == '__main__':
    unittest.main()

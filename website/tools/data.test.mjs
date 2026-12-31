import assert from 'node:assert/strict';
import { Data, catalogCountOfGroup, catalogCountOfTrack } from '../js/data.js';
import { parseSource } from '../js/bilingual.js';

const items = [
  { id: 'Q-stable-id', status: 'verified' },
  { id: 'Q-pending-id', status: 'pending' },
  { id: 'Q-retired-id', status: 'retired' },
];
const terms = [
  { id: 'T-reviewed', kind: 'exam', status: 'verified' },
  { id: 'T-pending', kind: 'exam', status: 'pending' },
  { id: 'X-kept', kind: 'extra', status: 'pending' },
  { id: 'T-retired', kind: 'exam', status: 'retired' },
  { id: 'T-disabled', kind: 'exam', status: 'verified', subjectEnabled: false },
];
const file = 'AWS-SAA-practice-1.json';
const index = {
  tracks: [{ id: 'AWS-SAA', groups: [{ group: 'practice', sets: [{ id: 'set-1', file }] }] }],
  questionLocations: Object.fromEntries(items.map(q => [q.id, file])),
};
globalThis.fetch = async path => ({ ok: true, json: async () => {
  if (path.endsWith('index.json')) return index;
  if (path.endsWith('terminology.json')) return { items: terms };
  if (path.endsWith(file)) return { items };
  throw new Error(`Unexpected request ${path}`);
} });

assert.deepEqual((await Data.poolFor('AWS-SAA')).map(q => q.id), ['Q-stable-id']);
assert.deepEqual((await Data.loadTrackQuestions('AWS-SAA')).map(q => q.id), ['Q-stable-id']);
assert.equal((await Data.findQuestion('Q-stable-id')).id, 'Q-stable-id');
assert.equal((await Data.findQuestion('Q-retired-id')).status, 'retired');
assert.equal(await Data.findQuestion('missing'), null);
assert.deepEqual((await Data.loadTerms()).map(t => t.id), ['T-reviewed']);
assert.deepEqual((await Data.loadAllTerms()).map(t => t.id), ['T-reviewed', 'T-pending', 'X-kept']);
assert.deepEqual(await Data.examTermCounts(), { catalog: 2, verified: 1, pending: 1 });
assert.deepEqual(await Data.questionStatusCounts('AWS-SAA'), { catalog: 3, verified: 1, pending: 1, retired: 1 });
assert.equal(catalogCountOfGroup({ sets: [{ catalogCount: 50 }, { catalogCount: 20 }] }), 70);
assert.equal(catalogCountOfTrack({ groups: [{ sets: [{ catalogCount: 50 }] }, { sets: [{ catalogCount: 250 }] }] }), 300);
assert.equal(parseSource({ source: '【官方文件名稱】Old NVIDIA source【官方文件網址】https://docs.nvidia.com/old', sourceUrl: 'https://huggingface.co/docs/transformers/' }).nameEn, 'huggingface.co');
console.log('Passed: review gates, historical ID lookup, subject IDs with hyphens, merged term kinds, retired/disabled subjects.');

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStoredProgressLog, isStoredTask, restoreProgressRows } from '../../src/services/transitionInsights/progressStorage.ts';

test('progress storage tolerates malformed JSON and valid JSON of the wrong shape without inventing dates', () => {
  const old = { id: 'old', timestamp: '今天 08:00', text: '虛構活動', dimension: 'time', points: 4, source: 'custom' } as const;
  const saved = { ...old, id: 'dated', occurredOn: '2026-01-09', evidenceOrigin: 'student_self_report' };
  const fallback = [old];
  for (const wrong of [null, 'broken{', '{}', 'null', 'false']) {
    assert.deepEqual(restoreProgressRows(wrong, fallback, isStoredProgressLog), fallback);
  }
  assert.deepEqual(restoreProgressRows('[]', fallback, isStoredProgressLog), []);
  assert.deepEqual(restoreProgressRows(JSON.stringify([old, null, { dimension: 'invalid' }, saved]), fallback, isStoredProgressLog), [old, saved]);
  assert.deepEqual(restoreProgressRows('[{"id":"incomplete"}]', [], isStoredTask), []);
});

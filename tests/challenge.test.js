import test from 'node:test';
import assert from 'node:assert/strict';
import { grade, lockRating } from '../lib/paymentBenchmark.js';

const first = lockRating('Ineffective', 'test');
const submit = selected => grade({ ...first, selected }, 'test');

test('first answer locks the rating without exposing the rationale', () => {
  assert.equal(first.points, 40);
  assert.equal(first.rows, undefined);
  assert.equal(grade({ ...first, rating: 'Effective', selected: [] }, 'test'), null);
  assert.equal(submit(['Who', 'Who']), null);
  assert.equal(submit(['Other']), null);
});

test('40 for rating and 10 per correct classification, including exclusions', () => {
  assert.equal(submit(['What', 'When', 'How']).score, 90);
  const selected = ['What', 'Where', 'When', 'How'];
  assert.equal(submit(selected).score, 100);
  assert.equal(grade({ ...lockRating('Effective', 'test'), selected }, 'test').score, 60);
  assert.equal(submit([]).score, 60);
});

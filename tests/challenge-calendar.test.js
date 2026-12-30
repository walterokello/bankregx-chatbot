import test from 'node:test';
import assert from 'node:assert/strict';
import { first, grade, lockRating } from '../lib/paymentBenchmark.js';
import { catalogue, validQuestion } from '../lib/challengeCalendar.js';
import { progress, releaseDay } from '../lib/challenge.js';

test('8am London release including British Summer Time', () => {
  assert.equal(releaseDay(new Date('2027-01-04T07:59Z')), '2027-01-03');
  assert.equal(releaseDay(new Date('2027-01-04T08:00Z')), '2027-01-04');
  assert.equal(releaseDay(new Date('2027-07-05T07:00Z')), '2027-07-05');
});

test('weekends retain Friday, members can catch up, no early questions or answer keys', () => {
  const friday = { ...first, date:'2027-01-08' };
  const next = { ...first, date:'2027-01-11', title:'Hidden' };
  const rows = [next, friday, first];
  const list = catalogue(rows, '2027-01-10', false);
  assert.equal(list.question.date, friday.date);
  assert.equal(list.question.gaps, undefined);
  assert.equal(JSON.stringify(list).includes('Hidden'), false);
  assert.equal(catalogue(rows, '2027-01-10', false, first.date).question, null);
  assert.equal(catalogue(rows, '2027-01-10', true, first.date).question.date, first.date);
  assert.equal(catalogue(rows, '2027-01-10', true, next.date).question, null);
  assert.equal(validQuestion(first), true);
  assert.equal(validQuestion({...first, date:'2027-01-09'}), false);
  assert.equal(grade({...lockRating('Effective','test',first), selected:[]},'test',friday), null);
});

test('late practice cannot restore a missed streak', () => {
  const list = [{score:100,onTime:true},{score:80,onTime:false},{score:90,onTime:true}];
  assert.deepEqual(progress(list,'2027-01-10'), { average:90, count:3, streak:1 });
});

test('soft launch starts on Wednesday 30 December at 08:00 UK time', () => {
  assert.equal(catalogue([first],releaseDay(new Date('2026-12-30T07:59Z')),false).question,null);
  assert.equal(catalogue([first],releaseDay(new Date('2026-12-30T08:00Z')),false).question.date,'2026-12-30');
});

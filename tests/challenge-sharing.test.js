import test from 'node:test';
import assert from 'node:assert/strict';
import { participation, shareContent } from '../lib/challengeSharing.js';

test('separates visitor, unverified and verified activity', () => {
  const auth = { Authorization: 'Bearer example' };
  assert.equal(participation({}, null), 'visitor');
  assert.equal(participation(auth, {emailVerified:false}), 'unverified');
  assert.equal(participation(auth, {emailVerified:true}), 'member');
});

test('LinkedIn carries campaign and date but no score or answers in the link', () => {
  const result = shareContent('2026-12-30','Payments',90,true);
  const target = new URL(result.linkedin).searchParams.get('url');
  assert.equal(target,result.url + '&utm_source=linkedin&utm_medium=social&utm_campaign=daily_challenge');
  assert.match(result.post,/90% in practice/);
  assert.ok(result.post.includes(target));
  assert.equal(result.url,'https://www.bankregx.com/challenge?date=2026-12-30');
});

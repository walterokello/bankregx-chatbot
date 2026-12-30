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
  assert.ok(result.post.includes(result.url));
  assert.equal(result.url,'https://www.bankregx.com/challenge?date=2026-12-30');
});

import { scoreCode, readScore } from '../lib/sharedScore.js';

test('scored links carry the right preview, hide campaign parameters and reject invalid codes', () => {
  const date = '2026-12-30';
  for (const practice of [true, false]) {
    for (let score = 0; score <= 100; score += 10) {
      const code = scoreCode(date, score, practice, 'test');
      assert.deepEqual(readScore(code, 'test', date), {date, score, practice});
      assert.equal(readScore(code, 'test', '2026-12-29'), null);
      assert.equal(readScore(code + 'x', 'test', date), null);
      const data = shareContent(date, 'Payments', score, practice, code);
      const link = new URL(data.linkedin).searchParams.get('url');
      assert.equal(link, 'https://www.bankregx.com/c/' + code);
      assert.ok(data.post.includes(data.url));
      assert.ok(!data.post.includes('utm_'));
      assert.ok(data.post.includes(score === 100 ? 'match my score' : 'beat my score'));
    }
  }
});

test('short social copy includes the challenge link and four hashtags', () => {
  const {post} = shareContent('2026-12-30','Supplier payment authorisation',90,false,'example');
  assert.ok(post.includes('⏱️ 60 seconds\n🆓 Free to participate\n📅 New challenges every weekday'));
  assert.ok(post.includes('🔗 Take the challenge\nhttps://www.bankregx.com/challenge?date=2026-12-30'));
  assert.equal(post.match(/#/g).length,4);
});

test('the shared post uses a direct dated link and includes internal controls', () => {
  const { post, url } = shareContent('2026-12-30','Payments',90,false,'example');
  assert.ok(post.includes('\n' + url + '\n'));
  assert.ok(post.startsWith('🎯 I scored 90%'));
  assert.ok(post.includes('#InternalControls'));
  assert.ok(!post.includes('utm_'));
});

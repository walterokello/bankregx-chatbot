import test from 'node:test';
import assert from 'node:assert/strict';
import { track, assessmentActivity, authFailure } from '../lib/activity.js';

test('missing or blocked analytics does not interrupt the site', () => {
  track('signup_started');
  global.window = { gtag() { throw Error('blocked'); } };
  try { track('sign_up'); } finally { delete global.window; }
});

test('only safe reasons and fixed feature events reach GA4', () => {
  const calls = [];
  global.window = { gtag: (...args) => calls.push(args) };
  try {
    authFailure('signup_failed', { code: 'auth/weak-password', message: 'private' });
    authFailure('login_failed', { code: 'private' });
    for (const mode of ['ask', 'control', 'finding', 'regulatory']) {
      assessmentActivity(mode);
      assessmentActivity(mode, true);
    }
    assert.deepEqual(calls.slice(0, 2), [
      ['event', 'signup_failed', { failure_reason: 'weak-password' }],
      ['event', 'login_failed', { failure_reason: 'other' }],
    ]);
    assert.deepEqual(calls.slice(2).map(call => call[1]), [
      'question_submitted', 'response_delivered', 'assessment_started', 'assessment_completed',
      'finding_review_started', 'finding_review_completed',
      'regulatory_analysis_started', 'regulatory_analysis_completed',
    ]);
  } finally { delete global.window; }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { lockRating } from '../lib/paymentBenchmark.js';

// Exercise the Pages API with an in-memory Firestore document and verified test identity.
test('member history protects the first score and rejects anonymous saves', async () => {
  const records = new Map();
  const db = { collection(name) {
    assert.ok(['challengeResults', 'challengeStarts'].includes(name));
    return { doc(id) { id = name + id; return {
      async create(data) {
        if (records.has(id)) throw Object.assign(new Error(), { code: 6 });
        records.set(id, data);
      },
      async get() { return { data: () => records.get(id) }; },
    }; } };
  }};
  const secret = 'local-test';
  const original = process.env.BANKREGX_SESSION_SECRET;
  process.env.BANKREGX_SESSION_SECRET = secret;
  try {
    const { handleChallenge: handler } = await import('../pages/api/challenge.js');
    const call = async (action, uid, selected = []) => {
      const req = { method: 'POST', headers: uid ? { authorization: 'Bearer ' + uid } : {},
        body: { date: '2027-01-04', action, ...lockRating('Ineffective', secret), score: 100, selected } };
      const res = { setHeader() {}, status(code) { this.code = code; return this; },
        end() { return this.code; }, json(value) { return value; } };
      return handler(req, res, { db, questions: [(await import('../lib/paymentBenchmark.js')).first], now: new Date('2027-01-04T10:00Z'), verify: async token => ({ uid: token, email_verified: true }) });
    };
    assert.equal(await call('save'), 403);
    assert.equal((await call('save', 'one', ['What', 'When', 'How'])).result.score, 90);
    assert.equal((await call('save', 'one')).result.score, 90);
    assert.equal((await call('history', 'one')).result.score, 90);
    assert.equal((await call('history', 'two')).result, null);
  } finally {
    if (original === undefined) delete process.env.BANKREGX_SESSION_SECRET;
    else process.env.BANKREGX_SESSION_SECRET = original;
  }
});

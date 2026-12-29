import { assessmentIdentity } from '../../lib/assessmentIdentity.js';
import { adminDb, verifyMemberToken } from '../../lib/firebaseAdmin.js';
import { grade, lockRating } from '../../lib/paymentBenchmark.js';

export default function handler(req, res) {
  return handleChallenge(req, res, { db: adminDb, verify: verifyMemberToken });
}

export async function handleChallenge(req, res, { db, verify }) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const secret = process.env.BANKREGX_SESSION_SECRET;
  const { action, rating, ticket, selected } = req.body || {};
  const invalid = () => res.status(400).json({ error: 'Invalid challenge response' });
  try {
    if (action === 'lock') {
      const lock = lockRating(rating, secret);
      return lock ? res.json(lock) : invalid();
    }
    if (action === 'grade') {
      const result = grade({ rating, ticket, selected }, secret);
      return result ? res.json(result) : invalid();
    }
    if (!['save', 'history'].includes(action)) return invalid();
    const identity = await assessmentIdentity(req, res, verify);
    if (identity.plan !== 'member') return res.status(403).end();
    const ref = db.collection('challengeResults').doc(identity.key + '-payments-v1');
    if (action === 'save') {
      const result = grade({ rating, ticket, selected }, secret);
      if (!result) return invalid();
      // Keep the first completed attempt, including across retries and tabs.
      try {
        await ref.create({ rating, selected, score: result.score, completedAt: new Date().toISOString() });
      } catch (error) {
        if (error.code !== 6) throw error;
      }
    }
    const saved = (await ref.get()).data();
    return res.json({ result: saved ? grade({ ...lockRating(saved.rating, secret), selected: saved.selected }, secret) : null });
  } catch (error) {
    return res.status(error.status || 503).json({ error: 'Challenge unavailable' });
  }
}

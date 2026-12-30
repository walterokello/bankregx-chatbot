import { scoreCode } from '../../lib/sharedScore.js';
import { assessmentIdentity } from '../../lib/assessmentIdentity.js';
import { adminDb, verifyMemberToken } from '../../lib/firebaseAdmin.js';
import { grade, lockRating } from '../../lib/paymentBenchmark.js';
import { releaseDay } from '../../lib/challenge.js';
import { calendar, catalogue } from '../../lib/challengeCalendar.js';

export default function handler(req, res) {
  return handleChallenge(req, res, { db: adminDb, verify: verifyMemberToken });
}

export async function handleChallenge(req, res, { db, verify, now = new Date(), questions }) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const secret = process.env.BANKREGX_SESSION_SECRET;
  const { action, rating, ticket, selected, date } = req.body || {};
  const withCard = (result, practice = false) => ({
    ...result, code: scoreCode(date, result.score, practice, secret),
  });
  const invalid = () => res.status(400).json({ error: 'Invalid challenge response' });
  try {
    const identity = req.headers.authorization ? await assessmentIdentity(req, res, verify) : null;
    const member = identity?.plan === 'member';
    const today = releaseDay(now);
    const all = questions || await calendar(db);
    const view = catalogue(all, today, member, date);
    if (action === 'list') {
      if (member) {
        const records = await db.collection('challengeResults').where('owner', '==', identity.key).get();
        const history = new Map(records.docs.map(doc => [doc.data().date, doc.data()]));
        for (const item of view.list) {
          const saved = history.get(item.date);
          if (saved) Object.assign(item, { score: saved.score, onTime: saved.onTime });
        }
      }
      return res.json(view);
    }
    if (!view.question || date !== view.question.date) return res.status(403).end();
    const q = all.find(row => row.date === date);
    const id = member && identity.key + '-' + date;
    const createOnce = async (collection, data) => {
      try { await db.collection(collection).doc(id).create(data); }
      catch (error) { if (error.code !== 6) throw error; }
    };
    if (action === 'lock') {
      const lock = lockRating(rating, secret, q);
      if (!lock) return invalid();
      if (member) await createOnce('challengeStarts', { date });
      return res.json(lock);
    }
    if (action === 'grade') {
      const result = grade({ rating, ticket, selected }, secret, q);
      return result ? res.json(withCard(result, req.body.practice === true)) : invalid();
    }
    if (!['save', 'history'].includes(action)) return invalid();
    if (!member) return res.status(403).end();
    if (action === 'save') {
      const result = grade({ rating, ticket, selected }, secret, q);
      if (!result) return invalid();
      await createOnce('challengeStarts', { date });
      await createOnce('challengeResults', { owner: identity.key, date, rating, selected,
        score: result.score, onTime: today === date, completedAt: now.toISOString() });
    }
    const saved = (await db.collection('challengeResults').doc(id).get()).data();
    return res.json({ result: saved ? withCard(grade({ ...lockRating(saved.rating, secret, q), selected: saved.selected }, secret, q)) : null });
  } catch (error) {
    return res.status(error.status || 503).json({ error: 'Challenge unavailable' });
  }
}

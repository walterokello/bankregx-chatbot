import { isAdminRequest } from '../../../lib/adminAuth';
import { adminDb } from '../../../lib/firebaseAdmin';
import { calendar, validQuestion } from '../../../lib/challengeCalendar';
import { releaseDay } from '../../../lib/challenge';
import { AggregateField } from 'firebase-admin/firestore';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!isAdminRequest(req)) return res.status(401).end();
  const today = releaseDay();
  try {
    if (req.method === 'GET') {
      const items = await calendar(adminDb);
      const stats = {};
      const date = req.query.date;
      if (date && items.some(item => item.date === date)) {
        const [starts, scores] = await Promise.all([
          adminDb.collection('challengeStarts').where('date', '==', date).count().get(),
          adminDb.collection('challengeResults').where('date', '==', date)
            .aggregate({ count: AggregateField.count(), average: AggregateField.average('score') }).get(),
        ]);
        stats[date] = { starts: starts.data().count, ...scores.data() };
      }
      return res.json({ items, today, stats });
    }
    if (req.method !== 'POST') return res.status(405).end();
    const { items, edit } = req.body || {};
    if (!Array.isArray(items) || !items.length || items.length > 20 ||
        !items.every(q => validQuestion(q) && q.date > today) ||
        new Set(items.map(q => q.date)).size !== items.length) return res.status(400).end();
    const batch = adminDb.batch();
    for (const item of items) {
      const ref = adminDb.collection('challengeCalendar').doc(item.date);
      if (edit === item.date && items.length === 1) batch.set(ref, item);
      else batch.create(ref, item);
    }
    await batch.commit();
    return res.json({ saved: true });
  } catch (error) { return res.status(error.code === 6 ? 409 : 503).end(); }
}

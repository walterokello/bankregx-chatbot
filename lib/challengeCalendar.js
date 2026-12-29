import { first } from './paymentBenchmark.js';
import { elements, ratings } from './challenge.js';

export function validQuestion(q) {
  if (!q || !/^\d{4}-\d{2}-\d{2}$/.test(q.date)) return false;
  const day = new Date(q.date);
  const good = value => typeof value === 'string' && value.trim() && value.length <= 2000;
  return day.getUTCDay() >= 1 && day.getUTCDay() <= 5 && day.toISOString().startsWith(q.date)
    && [q.title, q.scenario, q.control, q.summary, q.improve].every(good)
    && ratings.includes(q.benchmark) && Array.isArray(q.gaps)
    && q.gaps.every(g => elements.includes(g)) && new Set(q.gaps).size === q.gaps.length
    && Array.isArray(q.reasons) && q.reasons.length === 6 && q.reasons.every(good);
}

export async function calendar(db) {
  const snapshot = await db.collection('challengeCalendar').get();
  const byDate = new Map([[first.date, first]]);
  snapshot.docs.forEach(doc => byDate.set(doc.id, doc.data()));
  return [...byDate.values()].sort((a,b) => b.date.localeCompare(a.date));
}

export function catalogue(questions, today, member, date) {
  const released = questions.filter(q => q.date <= today);
  const current = released[0]?.date;
  const choice = released.find(q => q.date === (date || current));
  const list = released.map(({ date, title }) => ({ date, title }));
  const next = questions.filter(q => q.date > today).at(-1)?.date;
  const question = choice && (member || choice.date === current) ? {
    date: choice.date, title: choice.title, scenario: choice.scenario, control: choice.control,
  } : null;
  return { list, current, next, today, question };
}

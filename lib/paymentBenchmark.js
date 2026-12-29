import { createHmac } from 'node:crypto';
import { ratings, elements } from './challenge.js';

const benchmark = 'Ineffective';
const gaps = ['What', 'Where', 'When', 'How'];
const reasons = [
  'The Finance Manager and Head of Finance have defined roles. The system blocks self-approval.',
  'Exactly £50,000 falls outside both rules. Splitting payments could also bypass approval.',
  'Approval and supporting documents address the stated risk of unauthorised payments.',
  'The payments system is named, but the source of the monthly review population is missing. The reviewer cannot establish completeness from this description.',
  'By month end, funds may be difficult to recover.',
  'The control omits approval criteria, a rationale for sampling 20 payments and instructions for escalating exceptions.',
];

export function lockRating(rating, secret) {
  if (!ratings.includes(rating)) return null;
  const ticket = createHmac('sha256', secret).update('payments-v1:' + rating).digest('hex');
  return { rating, ticket, benchmark, points: rating === benchmark ? 40 : 0 };
}

export function grade({ rating, ticket, selected }, secret) {
  const lock = lockRating(rating, secret);
  if (!lock || lock.ticket !== ticket || !Array.isArray(selected) ||
      selected.length > elements.length || new Set(selected).size !== selected.length ||
      selected.some(item => !elements.includes(item))) return null;
  const rows = elements.map((name, i) => ({
    name, reason: reasons[i], deficient: gaps.includes(name),
    correct: selected.includes(name) === gaps.includes(name),
  }));
  return { ...lock, selected, rows, score: lock.points + rows.filter(row => row.correct).length * 10 };
}

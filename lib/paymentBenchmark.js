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

export const first = {
  date: '2027-01-04', title: 'Supplier payment authorisation', benchmark, gaps, reasons,
  scenario: 'A UK retail bank processes 4,000 supplier payments each month, ranging from £500 to £2 million. Unauthorised or fraudulent payments could cause financial loss.',
  control: 'All supplier payments exceeding £50,000 require approval by a Finance Manager in the bank’s payments system before release. The system prevents the initiator from approving their own payment. At month end, the Head of Finance reviews a sample of 20 payments below £50,000 for appropriate supporting documents. Exceptions are investigated and documented.',
  summary: 'Four material gaps leave the bank exposed despite independent approval of larger payments.',
  improve: 'Include £50,000 in the approval rule, flag split payments before release and define the checks approvers must evidence. Review exceptions daily against a complete system extract with documented sampling and escalation rules.',
};

export function lockRating(rating, secret, question = first) {
  const { benchmark } = question;
  if (!ratings.includes(rating)) return null;
  const ticket = createHmac('sha256', secret).update('challenge:' + question.date + ':' + rating).digest('hex');
  return { rating, ticket, benchmark, points: rating === benchmark ? 40 : 0 };
}

export function grade({ rating, ticket, selected }, secret, question = first) {
  const { gaps, reasons, summary, improve } = question;
  const lock = lockRating(rating, secret, question);
  if (!lock || lock.ticket !== ticket || !Array.isArray(selected) ||
      selected.length > elements.length || new Set(selected).size !== selected.length ||
      selected.some(item => !elements.includes(item))) return null;
  const rows = elements.map((name, i) => ({
    name, reason: reasons[i], deficient: gaps.includes(name),
    correct: selected.includes(name) === gaps.includes(name),
  }));
  return { ...lock, selected, rows, summary, improve, score: lock.points + rows.filter(row => row.correct).length * 10 };
}

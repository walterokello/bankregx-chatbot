import { first } from './paymentBenchmark.js';
import { elements, ratings } from './challenge.js';

const deposits = {
  "date": "2026-12-31",
  "title": "Linked cash deposits",
  "scenario": "A UK bank with 150 branches must detect structured cash deposits before illicit funds move onward. Its internal policy requires investigation when a customer deposits £10,000 or more across all branches over any rolling seven days.",
  "control": "At 9am each working day the AML Team Leader manually reconciles the previous day’s branch deposit reports against the transaction monitoring system. Only then does the system automatically total seven days of deposits per customer at each individual branch. It raises an alert for each branch total of £10,000 or more. An independent AML analyst investigates alerts by noon, records outcomes in the case management system and escalates suspicious activity to the Financial Crime Manager that day.",
  "benchmark": "Ineffective",
  "gaps": [
    "What",
    "When",
    "How"
  ],
  "summary": "Two £6,000 deposits at different branches generate no alert. Even if consolidated, a transfer at 7am could precede the 9am reconciliation. The bank may miss its opportunity to intervene.",
  "improve": "Aggregate all accounts and branches by unique customer identifier in real time. Immediately assign threshold alerts to Financial Crime Operations for risk-based investigation and lawful intervention within defined deadlines, with intraday coverage and escalation. Automatically reconcile monitoring data to core banking records at each calendar day end and escalate failures immediately. Each morning the AML Team Leader reviews unresolved alerts, overdue investigations and reconciliation exceptions and tracks actions to closure.",
  "reasons": [
    "The team leader, independent analyst and escalation owner are named.",
    "The monitored activity excludes cumulative bank-wide customer totals.",
    "The aim is to detect structured cash deposits.",
    "Branch reports, monitoring and case systems are identified.",
    "Waiting until the next working morning delays detection and extends exposure over weekends.",
    "Branch-specific grouping defeats aggregation. Manual reconciliation across 150 branches also gates automated detection."
  ]
};

const tradeAccess = {
  "date": "2027-01-01",
  "title": "Trade execution access",
  "scenario": "At midday, a trader transfers from FX Options to Spot FX. Their trading session remains open. The bank must prevent trades outside the trader’s current approved mandate.",
  "control": "The Desk Head and Market Risk approve trading mandates. An independent access administrator assigns permissions in the trade execution system. Previous permissions expire automatically when a desk transfer takes effect. Before execution, the system automatically checks all new, amended and outstanding orders against the trader’s current approved mandate. It blocks and logs orders outside that mandate and immediately alerts Access Control to investigate and document the outcome.",
  "benchmark": "Effective",
  "gaps": [],
  "summary": "An FX option order placed before midday is still outstanding at 12:01. The system checks the current mandate before execution and blocks the order. An open session does not preserve the trader’s old permissions.",
  "improve": "Test an outstanding order across a desk transfer and verify the block, log entry and investigation record.",
  "reasons": [
    "Approval, administration and investigation have named owners.",
    "The check covers new, amended and outstanding orders.",
    "The objective is to prevent trades outside the current mandate.",
    "The trade execution system enforces the check.",
    "Old permissions expire at transfer and checks occur before execution.",
    "The system blocks and logs exceptions and alerts Access Control for investigation."
  ]
};

export const builtInQuestions = [first, deposits, tradeAccess];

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
  const byDate = new Map(builtInQuestions.map(q => [q.date, q]));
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

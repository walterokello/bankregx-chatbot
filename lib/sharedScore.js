import { createHmac } from 'node:crypto';
import { builtInQuestions } from './challengeCalendar.js';
import { releaseDay } from './challenge.js';
import { adminDb } from './firebaseAdmin.js';

// One URL per date, score and mode. No user identifiers or answers.
export function scoreCode(date, score, practice, secret) {
  const day = date.replaceAll('-', '');
  const tag = createHmac('sha256', secret)
    .update('scorecard-v1:' + day + ':' + score + ':' + Boolean(practice))
    .digest('base64url').slice(0, 16);
  return day + '-' + tag;
}

export function readScore(code, secret, today = releaseDay()) {
  if (typeof code !== 'string' || !/^\d{8}-[\w-]{16}$/.test(code)) return null;
  const date = [code.slice(0,4), code.slice(4,6), code.slice(6,8)].join('-');
  if (date > today || !secret) return null;
  for (const practice of [false, true]) {
    for (let score = 0; score <= 100; score += 10) {
      if (scoreCode(date, score, practice, secret) === code) return { date, score, practice };
    }
  }
  return null;
}

export async function sharedScore(code) {
  const card = readScore(code, process.env.BANKREGX_SESSION_SECRET);
  if (!card) return null;
  const question = builtInQuestions.find(q => q.date === card.date) ??
    (await adminDb.collection('challengeCalendar').doc(card.date).get()).data();
  if (!question) return null;
  const title = question.title;
  return { ...card, title: title.length > 55 ? title.slice(0,54) + '…' : title };
}

export const ratings = ['Effective', 'Partially effective', 'Ineffective', 'Insufficient information'];
export const elements = ['Who', 'What', 'Why', 'Where', 'When', 'How'];

export function releaseDay(now = new Date()) {
  const london = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const { year, month, day, hour } = Object.fromEntries(london.map(p => [p.type, p.value]));
  return new Date(Date.UTC(+year, +month - 1, +day - Number(+hour < 8))).toISOString().slice(0, 10);
}

export function progress(list, today) {
  const scores = list.filter(item => item.score != null);
  let streak = 0;
  for (const row of list) {
    if (row.date === today && !row.onTime) continue;
    if (!row.onTime) break;
    streak++;
  }
  return { streak, count: scores.length, average: scores.length ?
    Math.round(scores.reduce((n, item) => n + item.score, 0) / scores.length) : 0 };
}

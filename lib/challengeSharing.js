export function participation(headers, user) {
  return !headers.Authorization ? 'visitor' : user?.emailVerified ? 'member' : 'unverified';
}

export function shareContent(date, title, score, practice, code) {
  const url = 'https://www.bankregx.com/challenge?date=' + encodeURIComponent(date);
  const campaign = code ? 'https://www.bankregx.com/c/' + code : url + '&utm_source=linkedin&utm_medium=social&utm_campaign=daily_challenge';
  return {
    url,
    linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(campaign),
    post: '🎯 I scored ' + score + '% ' + (practice ? 'in practice ' : '') +
      'on the BankRegX Knowledge Challenge!\n\n' + title + '\n\n' +
      (score === 100 ? 'Can you match my score?' : 'Can you beat my score?') +
      '\n\n⏱️ 60 seconds\n🆓 Free to participate\n📅 New challenges every weekday' +
      '\n\n🔗 Take the challenge\n' + (code ? campaign : url) + '\n\n#BankRegX #InternalAudit #RiskManagement #InternalControls',
  };
}

export function cardImage(date, title, score, practice) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 630, 1200, 0);
  gradient.addColorStop(0, '#061b1c');
  gradient.addColorStop(1, '#134844');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 630);
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = '#66dfc32a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1180, 40, 120 + i * 21, 0, Math.PI * 2);
    ctx.stroke();
  }
  function line(value, x, y, size, colour = '#f4fffc') {
    ctx.font = 'bold ' + size + 'px Arial, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y, 1040);
  }
  line('BankRegX', 75, 89, 62);
  line('KNOWLEDGE CHALLENGE   /   ' + date + (practice ? '   /   PRACTICE' : ''), 78, 149, 25, '#f4c166');
  line(score + '%', 65, 379, 266, '#64e1c5');
  line(title.length > 55 ? title.slice(0, 54) + '…' : title, 77, 452, 46);
  ctx.fillStyle = '#497a72';
  ctx.fillRect(78, 506, 1044, 2);
  line(score === 100 ? 'Can you match my score?' : 'Can you beat my score?', 78, 578, 42, '#64e1c5');
  line('bankregx.com/challenge', 740, 578, 30, '#f4c166');
  return canvas.toDataURL('image/png');
}

export function downloadCard(date, title, score, practice) {
  const a = document.createElement('a');
  a.download = 'BankRegX-' + date + '.png';
  a.href = cardImage(date, title, score, practice);
  a.click();
}

export function cardFile(date, title, score, practice) {
  const data = cardImage(date, title, score, practice).split(',')[1];
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
  return new File([bytes], 'BankRegX-' + date + '.png', { type: 'image/png' });
}

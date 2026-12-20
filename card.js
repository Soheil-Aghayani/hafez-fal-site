function rosette(ctx, x, y, radius) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 8;
    const r = i % 2 ? radius * .48 : radius;
    const px = x + Math.cos(angle) * r, py = y + Math.sin(angle) * r;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.stroke();
}
function fitText(ctx, text, x, y, maxWidth, size, weight = 500) {
  do { ctx.font = `${weight} ${size}px Estedad, Tahoma, sans-serif`; size--; }
  while (ctx.measureText(text).width > maxWidth && size > 19);
  ctx.fillText(text, x, y, maxWidth);
}
function wrap(ctx, text, maxWidth) {
  const rows = []; let line = '';
  for (const word of text.split(/\s+/)) {
    const candidate = line ? line + ' ' + word : word;
    if (line && ctx.measureText(candidate).width > maxWidth) { rows.push(line); line = word; }
    else line = candidate;
  }
  if (line) rows.push(line);
  return rows;
}
export async function renderCard(poem, name) {
  try { await document.fonts.load('600 40px Estedad', 'حافظ'); } catch {}
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const bg = ctx.createRadialGradient(540, 430, 30, 540, 580, 820);
  bg.addColorStop(0, '#654052'); bg.addColorStop(.52, '#352338'); bg.addColorStop(1, '#211725');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = '#d7ae7733'; ctx.lineWidth = 1.5;
  for (let y = 30; y < 1350; y += 72) for (let x = 30; x < 1080; x += 72) rosette(ctx, x, y, 22);
  ctx.strokeStyle = '#dfb778'; ctx.lineWidth = 3;
  ctx.strokeRect(25, 25, 1030, 1300);
  ctx.lineWidth = 1; ctx.strokeRect(39, 39, 1002, 1272);
  for (const x of [70, 1010]) for (const y of [70, 1280]) rosette(ctx, x, y, 20);
  ctx.beginPath(); ctx.moveTo(100, 1190); ctx.lineTo(100, 465);
  ctx.bezierCurveTo(100, 275, 300, 160, 455, 122);
  ctx.quadraticCurveTo(520, 105, 540, 72);
  ctx.quadraticCurveTo(560, 105, 625, 122);
  ctx.bezierCurveTo(780, 160, 980, 275, 980, 465);
  ctx.lineTo(980, 1190); ctx.closePath();
  ctx.fillStyle = '#2c1e30d9'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  ctx.lineWidth = 2; rosette(ctx, 540, 207, 42);
  ctx.fillStyle = '#e9c384'; fitText(ctx, 'فال حافظ', 540, 300, 700, 58, 800);
  ctx.fillStyle = '#f4e8d5'; fitText(ctx, name ? 'به نیت ' + name : 'به نیت تو', 540, 388, 760, 44, 650);
  ctx.fillStyle = '#c9afbd'; fitText(ctx, poem.title, 540, 453, 700, 28, 500);
  ctx.strokeStyle = '#bc9259'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(260, 500); ctx.lineTo(820, 500); ctx.stroke();
  const lines = poem.lines.slice(0, 4);
  let size = 41, rows;
  do {
    ctx.font = `500 ${size}px Estedad, Tahoma, sans-serif`;
    rows = lines.map(line => wrap(ctx, line, 770));
    if (rows.flat().length * (size * 1.65) <= 500 || size <= 26) break;
    size--;
  } while (true);
  const lineHeight = size * 1.65;
  const height = rows.flat().length * lineHeight;
  let y = 530 + Math.max(0, (500 - height) / 2) + lineHeight / 2;
  ctx.fillStyle = '#f4e8d5';
  for (const group of rows) {
    for (const line of group) { ctx.fillText(line, 540, y, 790); y += lineHeight; }
  }
  ctx.fillStyle = '#dfb778'; rosette(ctx, 540, 1090, 19);
  ctx.fillStyle = '#c9afbd'; fitText(ctx, 'متن شعر از گنجور', 540, 1150, 680, 27);
  return canvas;
}
export function canvasBlob(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG failed')), 'image/png'));
}

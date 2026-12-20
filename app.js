import { readingFor, chooseIndex } from './reading.js';
import { renderCard, canvasBlob } from './card.js';
const $ = id => document.getElementById(id);
let poems = [], current = null, currentName = '', history = [];
let drawing = false, finishDraw = null, cardCanvas = null;
try { history = JSON.parse(localStorage.getItem('hafez-history') || '[]'); if (!Array.isArray(history)) history = []; } catch {}
const panel = $('panel');
function showPanel(title, content) {
  $('panel-title').textContent = title;
  $('panel-body').replaceChildren(content);
  panel.showModal();
}
function paragraph(text) { const p = document.createElement('p'); p.textContent = text; return p; }
function showHome() {
  $('result').hidden = true; $('home').hidden = false; $('copy-status').textContent = '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('name').focus({ preventScroll: true });
}
function showPoem(poem, name, save = true) {
  current = poem; currentName = name;
  $('home').hidden = true; $('result').hidden = false;
  $('result-title').textContent = name ? `فال ${name} · ${poem.title}` : poem.title;
  const area = $('poem-lines'); area.replaceChildren();
  for (let i = 0; i < poem.lines.length; i += 2) {
    const p = document.createElement('p'); p.className = 'couplet';
    p.style.setProperty('--i', String(i / 2));
    for (const line of poem.lines.slice(i, i + 2)) { const s = document.createElement('span'); s.textContent = line; p.append(s); }
    area.append(p);
  }
  $('reading-text').textContent = readingFor(poem.lines);
  $('source').href = poem.source;
  $('copy-status').textContent = '';
  if (save) {
    history.unshift({ id: poem.id, name, date: new Date().toISOString() });
    history = history.slice(0, 30);
    try { localStorage.setItem('hafez-history', JSON.stringify(history)); } catch {}
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('result').classList.remove('revealed');
  void $('result').offsetWidth;
  $('result').classList.add('revealed');
  $('result-title').focus({ preventScroll: true });
}
function draw() {
  if (!poems.length || drawing) return;
  let index = chooseIndex(poems.length);
  if (poems.length > 1 && poems[index].id === current?.id) index = (index + 1 + chooseIndex(poems.length - 1)) % poems.length;
  const poem = poems[index], name = $('name').value.trim();
  const ritual = $('ritual');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { showPoem(poem, name); return; }
  drawing = true;
  let timer;
  finishDraw = () => {
    if (!drawing) return;
    drawing = false; clearTimeout(timer);
    ritual.close(); finishDraw = null;
    showPoem(poem, name);
  };
  ritual.showModal();
  timer = setTimeout(finishDraw, 1250);
}
$('fal-form').addEventListener('submit', event => { event.preventDefault(); draw(); });
$('back-btn').onclick = showHome;
$('again-btn').onclick = draw;
$('close-btn').onclick = () => panel.close();
$('skip-btn').onclick = () => finishDraw?.();
$('ritual').addEventListener('cancel', event => { event.preventDefault(); finishDraw?.(); });
const art = document.querySelector('.art');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
art.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType !== 'mouse') return;
  const rect = art.getBoundingClientRect();
  art.style.setProperty('--tilt-x', ((event.clientY - rect.top) / rect.height * -8 + 4) + 'deg');
  art.style.setProperty('--tilt-y', ((event.clientX - rect.left) / rect.width * 8 - 4) + 'deg');
});
art.addEventListener('pointerleave', () => {
  art.style.removeProperty('--tilt-x'); art.style.removeProperty('--tilt-y');
});
$('card-btn').onclick = async () => {
  if (!current) return;
  const cardPanel = $('card-panel');
  cardCanvas = null;
  $('card-preview').replaceChildren(paragraph('در حال آماده‌سازی کارت…'));
  $('card-status').textContent = '';
  $('card-download').disabled = true; $('card-share').hidden = true;
  cardPanel.showModal();
  try {
    const canvas = await renderCard(current, currentName);
    if (!cardPanel.open) return;
    cardCanvas = canvas;
    $('card-preview').replaceChildren(canvas);
    $('card-download').disabled = false;
    const blob = await canvasBlob(canvas);
    $('card-share').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([blob], 'hafez-fal.png', { type: 'image/png' })] }));
  } catch { $('card-status').textContent = 'ساخت کارت ممکن نشد. دوباره تلاش کن.'; }
};
$('card-close').onclick = () => $('card-panel').close();
$('card-download').onclick = async () => {
  if (!cardCanvas) return;
  try {
    const url = URL.createObjectURL(await canvasBlob(cardCanvas));
    const link = document.createElement('a'); link.href = url; link.download = 'hafez-fal.png'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch { $('card-status').textContent = 'دریافت تصویر ممکن نشد.'; }
};
$('card-share').onclick = async () => {
  if (!cardCanvas) return;
  try {
    const blob = await canvasBlob(cardCanvas);
    await navigator.share({ files: [new File([blob], 'hafez-fal.png', { type: 'image/png' })] });
  } catch (error) {
    if (error.name !== 'AbortError') $('card-status').textContent = 'اشتراک‌گذاری ممکن نشد. تصویر را دریافت کن.';
  }
};
$('about-btn').onclick = () => showPanel('درباره و راهنما', $('about-template').content.cloneNode(true));
$('history-btn').onclick = () => {
  const box = document.createElement('div');
  if (!history.length) box.append(paragraph('هنوز فالی در این مرورگر ثبت نشده است.'));
  for (const entry of history) {
    const poem = poems.find(p => p.id === entry.id);
    if (!poem) continue;
    const button = document.createElement('button'); button.className = 'history-entry';
    button.textContent = [entry.name, poem.title].filter(Boolean).join(' · ');
    const date = document.createElement('small'); date.textContent = new Date(entry.date).toLocaleDateString('fa-IR'); button.append(date);
    button.onclick = () => { panel.close(); $('name').value = entry.name || ''; showPoem(poem, entry.name || '', false); };
    box.append(button);
  }
  if (history.length) {
    const clear = document.createElement('button'); clear.className = 'text-btn'; clear.textContent = 'پاک کردن تاریخچه';
    clear.onclick = () => { history = []; try { localStorage.removeItem('hafez-history'); } catch {} panel.close(); };
    box.append(clear);
  }
  showPanel('فال‌های اخیر', box);
};
$('copy-btn').onclick = async () => {
  if (!current) return;
  const text = [currentName ? `فال ${currentName}` : 'فال حافظ', current.title, '', ...current.lines, '', 'برداشت از غزل', readingFor(current.lines), current.source].join('\n');
  try { await navigator.clipboard.writeText(text); $('copy-status').textContent = 'فال کپی شد.'; }
  catch { $('copy-status').textContent = 'کپی خودکار در این مرورگر در دسترس نیست.'; }
};
try {
  const response = await fetch('./data/ghazals.json');
  if (!response.ok) throw Error('load');
  poems = (await response.json()).poems;
  if (!Array.isArray(poems) || !poems.length) throw Error('empty');
  $('draw-btn').disabled = false;
} catch { $('status').textContent = 'بانک شعر بارگذاری نشد. صفحه را دوباره باز کنید.'; }

import { readingFor, chooseIndex } from './reading.js';
import { renderCard, canvasBlob } from './card.js';
const $ = id => document.getElementById(id);
let poems = [], current = null, currentName = '', history = [];
let drawing = false, finishDraw = null, cardBlob = null, cardRequest = 0, copyTimer;
try { history = JSON.parse(localStorage.getItem('hafez-history') || '[]'); if (!Array.isArray(history)) history = []; } catch {}
const panel = $('panel');
function showPanel(title, content) {
  $('panel-title').textContent = title;
  $('panel-body').replaceChildren(content);
  panel.showModal();
}
function paragraph(text) { const p = document.createElement('p'); p.textContent = text; return p; }
function showHome() {
  resetCard(); resetCopy();
  $('result').hidden = true; $('home').hidden = false; $('copy-status').textContent = '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('name').focus({ preventScroll: true });
}
function showPoem(poem, name, save = true) {
  resetCard(); resetCopy();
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
function resetCard() {
  cardRequest++;
  cardBlob = null;
  $('card-panel').hidden = true;
  $('card-btn').setAttribute('aria-expanded', 'false');
  $('card-preview').replaceChildren();
  $('card-status').textContent = '';
  $('card-download').disabled = true;
  $('card-share').hidden = true;
}
$('card-btn').onclick = async () => {
  if (!current) return;
  const cardPanel = $('card-panel');
  if (!cardPanel.hidden) { resetCard(); return; }
  const request = ++cardRequest;
  cardPanel.hidden = false;
  $('card-btn').setAttribute('aria-expanded', 'true');
  $('card-preview').replaceChildren(paragraph('در حال آماده‌سازی کارت…'));
  $('card-status').textContent = '';
  $('card-download').disabled = true; $('card-share').hidden = true;
  $('card-title').focus({ preventScroll: true });
  cardPanel.scrollIntoView({ block: 'start', behavior: motion.matches ? 'instant' : 'smooth' });
  try {
    const canvas = await renderCard(current, currentName);
    if (request !== cardRequest) return;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'پیش‌نمایش کارت فال');
    $('card-preview').replaceChildren(canvas);
    const blob = await canvasBlob(canvas);
    if (request !== cardRequest) return;
    cardBlob = blob;
    $('card-download').disabled = false;
    $('card-share').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([blob], 'hafez-fal.png', { type: 'image/png' })] }));
  } catch {
    if (request !== cardRequest) return;
    $('card-preview').replaceChildren();
    $('card-status').textContent = 'ساخت کارت ممکن نشد. کارت را ببند و دوباره باز کن.';
  }
};
$('card-close').onclick = () => { resetCard(); $('card-btn').focus(); };
$('card-download').onclick = () => {
  if (!cardBlob) return;
  try {
    const url = URL.createObjectURL(cardBlob);
    const link = document.createElement('a'); link.href = url; link.download = 'hafez-fal.png';
    document.body.append(link); link.click(); link.remove();
    $('card-status').textContent = 'دریافت تصویر آغاز شد.';
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch { $('card-status').textContent = 'دریافت تصویر ممکن نشد.'; }
};
$('card-share').onclick = async () => {
  if (!cardBlob) return;
  try {
    await navigator.share({ files: [new File([cardBlob], 'hafez-fal.png', { type: 'image/png' })] });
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
function resetCopy() {
  clearTimeout(copyTimer);
  $('copy-label').textContent = 'کپی فال';
  $('copy-status').textContent = '';
  $('copy-btn').classList.remove('copied');
}
function copyFallback(text) {
  const field = document.createElement('textarea');
  field.value = text; field.className = 'sr-only'; field.setAttribute('readonly', '');
  document.body.append(field); field.select();
  let success = false;
  try { success = document.execCommand('copy'); } finally { field.remove(); $('copy-btn').focus({ preventScroll: true }); }
  return success;
}
$('copy-btn').onclick = async () => {
  if (!current) return;
  const text = [currentName ? `فال ${currentName}` : 'فال حافظ', current.title, '', ...current.lines, '', 'برداشت از غزل', readingFor(current.lines), current.source].join('\n');
  let success = false;
  try { await navigator.clipboard.writeText(text); success = true; }
  catch { try { success = copyFallback(text); } catch {} }
  clearTimeout(copyTimer);
  $('copy-label').textContent = success ? 'فال کپی شد' : 'کپی نشد';
  $('copy-status').textContent = success ? 'فال کپی شد.' : 'کپی خودکار در این مرورگر در دسترس نیست.';
  $('copy-btn').classList.toggle('copied', success);
  copyTimer = setTimeout(resetCopy, 2500);
};
try {
  const response = await fetch('./data/ghazals.json');
  if (!response.ok) throw Error('load');
  poems = (await response.json()).poems;
  if (!Array.isArray(poems) || !poems.length) throw Error('empty');
  $('draw-btn').disabled = false;
} catch { $('status').textContent = 'بانک شعر بارگذاری نشد. صفحه را دوباره باز کنید.'; }

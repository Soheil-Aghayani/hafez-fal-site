import { analysisFor, readingFor, chooseIndex } from './reading.js';
import { paginatePoem, pageAtOffset } from './book.js';
import { renderCard, canvasBlob } from './card.js';
import { SITE_URL } from './site.js';
const $ = id => document.getElementById(id);
let poems = [], current = null, currentName = '', history = [];
let drawing = false, finishDraw = null, cardBlob = null, cardRequest = 0, copyTimer;
let bookPages = [], bookPage = 0, bookFlight = null, bookVersion = 0;
const compactBook = matchMedia('(max-width: 700px)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const numbers = new Intl.NumberFormat('fa-IR');
try { history = JSON.parse(localStorage.getItem('hafez-history') || '[]'); if (!Array.isArray(history)) history = []; } catch {}
const panel = $('panel');
function showPanel(title, content) {
  $('panel-title').textContent = title;
  $('panel-body').replaceChildren(content);
  panel.showModal();
}
function paragraph(text) { const p = document.createElement('p'); p.textContent = text; return p; }
function stopBookFlight() {
  bookVersion++;
  bookFlight?.cancel(); bookFlight = null;
  $('book-spread').classList.remove('book-wait', 'ink-in', 'page-change');
}
function renderBook(changed = false) {
  const spread = $('book-spread'), page = bookPages[bookPage];
  if (!page) return;
  spread.classList.remove('ink-in', 'page-change');
  for (const [side, couplets] of [['right', page.right], ['left', page.left]]) {
    const area = $('page-' + side);
    area.replaceChildren();
    area.parentElement.classList.toggle('empty-page', !couplets.length);
    couplets.forEach((lines, index) => {
      const p = document.createElement('p'); p.className = 'book-couplet';
      p.style.setProperty('--line-index', String(index + (side === 'left' ? page.right.length : 0)));
      for (const line of lines) {
        const span = document.createElement('span'); span.textContent = line; p.append(span);
      }
      area.append(p);
    });
  }
  $('page-indicator').textContent = 'صفحه ' + numbers.format(bookPage + 1) + ' از ' + numbers.format(bookPages.length);
  $('book-controls').hidden = bookPages.length < 2;
  $('prev-page').disabled = bookPage === 0;
  $('next-page').disabled = bookPage === bookPages.length - 1;
  if (changed) {
    void spread.offsetWidth;
    spread.classList.add('page-change', 'ink-in');
  }
}
function revealInk() {
  const spread = $('book-spread');
  spread.classList.remove('book-wait', 'ink-in');
  void spread.offsetWidth;
  spread.classList.add('ink-in');
}
function dockBook(origin) {
  const spread = $('book-spread'), version = bookVersion;
  if (!origin || motion.matches || !spread.animate) { revealInk(); return; }
  const target = spread.getBoundingClientRect();
  if (!target.width || !target.height) { revealInk(); return; }
  spread.classList.add('book-wait');
  const dx = origin.left + origin.width / 2 - target.left - target.width / 2;
  const dy = origin.top + origin.height / 2 - target.top - target.height / 2;
  bookFlight = spread.animate([
    { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + origin.width / target.width + ',' + origin.height / target.height + ')' },
    { transform: 'translate(0,0) scale(1,1)' }
  ], { duration: 720, easing: 'cubic-bezier(.22,.75,.22,1)' });
  bookFlight.finished.then(() => {
    if (version !== bookVersion) return;
    bookFlight = null; revealInk();
  }).catch(() => {});
}
function renderAnalysis(lines) {
  const area = $('reading-text'); area.replaceChildren();
  for (const part of analysisFor(lines)) {
    const section = document.createElement('section'); section.className = 'analysis-part';
    const title = document.createElement('h4'); title.textContent = part.title; section.append(title);
    if (part.quote?.length) {
      const quote = document.createElement('blockquote');
      quote.textContent = part.quote.join('\n'); quote.style.whiteSpace = 'pre-line'; section.append(quote);
    }
    section.append(paragraph(part.text)); area.append(section);
  }
}
function showHome() {
  resetCard(); resetCopy(); stopBookFlight();
  $('result').hidden = true; $('home').hidden = false; $('copy-status').textContent = '';
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('name').focus({ preventScroll: true });
}
function showPoem(poem, name, save = true, origin = null) {
  resetCard(); resetCopy(); stopBookFlight();
  current = poem; currentName = name;
  $('home').hidden = true; $('result').hidden = false;
  $('result-title').textContent = name ? `فال ${name} · ${poem.title}` : poem.title;
  bookPages = paginatePoem(poem.lines, compactBook.matches); bookPage = 0;
  renderBook(); renderAnalysis(poem.lines);
  $('source').href = poem.source;
  if (save) {
    history.unshift({ id: poem.id, name, date: new Date().toISOString() });
    history = history.slice(0, 30);
    try { localStorage.setItem('hafez-history', JSON.stringify(history)); } catch {}
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  $('result-title').focus({ preventScroll: true });
  dockBook(origin);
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
  finishDraw = (skip = false) => {
    if (!drawing) return;
    drawing = false; clearTimeout(timer);
    const origin = skip ? null : ritual.querySelector('.turn-book').getBoundingClientRect();
    ritual.close(); finishDraw = null;
    showPoem(poem, name, true, origin);
  };
  ritual.showModal();
  timer = setTimeout(() => finishDraw?.(), 1250);
}
$('fal-form').addEventListener('submit', event => { event.preventDefault(); draw(); });
$('back-btn').onclick = showHome;
$('again-btn').onclick = draw;
$('close-btn').onclick = () => panel.close();
$('skip-btn').onclick = () => finishDraw?.(true);
$('ritual').addEventListener('cancel', event => { event.preventDefault(); finishDraw?.(true); });
$('prev-page').onclick = () => { if (bookPage > 0) { bookPage--; renderBook(true); } };
$('next-page').onclick = () => { if (bookPage + 1 < bookPages.length) { bookPage++; renderBook(true); } };
compactBook.addEventListener('change', () => {
  if (!current) return;
  const offset = bookPages[bookPage]?.offset || 0;
  stopBookFlight();
  bookPages = paginatePoem(current.lines, compactBook.matches);
  bookPage = pageAtOffset(bookPages, offset); renderBook(); revealInk();
});
const art = document.querySelector('.art');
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
$('share-site-btn').onclick = () => {
  showPanel('اشتراک‌گذاری سایت', $('share-template').content.cloneNode(true));
  const link = $('site-link'), button = $('copy-site-link'), label = button.querySelector('span');
  link.value = SITE_URL;
  link.addEventListener('focus', () => link.select());
  let timer;
  button.onclick = async () => {
    const success = await copyText(SITE_URL, button);
    label.textContent = success ? 'لینک کپی شد' : 'کپی نشد';
    $('site-copy-status').textContent = success ? 'لینک سایت کپی شد.' : 'لینک را انتخاب و دستی کپی کن.';
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = 'کپی لینک'; }, 2500);
  };
};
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
function copyFallback(text, focusTarget) {
  const field = document.createElement('textarea');
  field.value = text; field.className = 'sr-only'; field.setAttribute('readonly', '');
  (focusTarget.closest('dialog') || document.body).append(field); field.select();
  let success = false;
  try { success = document.execCommand('copy'); } finally { field.remove(); focusTarget.focus({ preventScroll: true }); }
  return success;
}
async function copyText(text, focusTarget) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { try { return copyFallback(text, focusTarget); } catch { return false; } }
}
$('copy-btn').onclick = async () => {
  if (!current) return;
  const text = [currentName ? `فال ${currentName}` : 'فال حافظ', current.title, '', ...current.lines, '', 'تحلیل فال', readingFor(current.lines), current.source].join('\n');
  const success = await copyText(text, $('copy-btn'));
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

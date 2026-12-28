import { RECORDS } from './records.js';
import { audio, setSound, play, stop } from './audio.js';

const $ = s => document.querySelector(s), root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// 資料層：之後要接 Firebase，只要換掉這裡
const Store = {
  get(k) { try { return JSON.parse(localStorage.getItem('st33.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('st33.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('st33.' + k); } catch {} },
};
const Lang = { save(l) { try { localStorage.setItem('st33.lang', l); } catch {} } };

let lang = root.dataset.lang, scene = null, flipping = false;
let rec = RECORDS.find(r => r.id === Store.get('record')) || RECORDS[0];
const L = o => o[lang];
const T = {
  title: { zh: '慢轉 33｜黑膠聆聽空間', en: 'Slow Turn 33 | A listening room for vinyl' },
  play: { zh: '試聽', en: 'Play it' }, stop: { zh: '停止', en: 'Stop' }, book: { zh: '預約聽這張', en: 'Book this record' },
  year: { zh: '年份', en: 'Year' }, key: { zh: '調性', en: 'Key' }, speed: { zh: '速度', en: 'Tempo' }, turn: { zh: '轉速', en: 'Speed' }, rpm: { zh: '33⅓ 轉', en: '33⅓ rpm' },
  soundOn: { zh: '聲音已打開，唱片相撞會發出音符', en: 'Sound is on. Records ring when they collide' }, soundOff: { zh: '聲音已關閉', en: 'Sound is off' },
  copied: { zh: '已複製信箱', en: 'Email copied' }, copyFail: { zh: '沒辦法自動複製，請手動選取信箱', en: 'Could not copy. Select the email to copy it' },
  booked: { zh: n => `${n}，位子留好了`, en: n => `${n}, your seat is saved` },
  side: { zh: '聽一面', en: 'One side' }, full: { zh: '聽一整張', en: 'Whole record' },
  cancel: { zh: '取消預約', en: 'Cancel booking' }, cancelled: { zh: '已取消預約', en: 'Booking cancelled' },
  demo: { zh: '示範預約，只存在這個瀏覽器。', en: 'Sample booking, kept only in this browser.' },
  noSave: { zh: '瀏覽器不允許儲存，重新整理後預約會消失', en: 'This browser blocks storage, so the booking will be lost on reload' },
  no3d: { zh: '這台裝置無法顯示 3D，其他功能照常使用', en: '3D cannot run on this device. Everything else works' },
  noAudio: { zh: '這個瀏覽器無法播放聲音', en: 'This browser cannot play sound' },
};
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('is'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is'), 3200); }
const tryAudio = fn => { try { fn(); return true; } catch (e) { console.error(e); toast(L(T.noAudio)); return false; } };

/* ---------- 唱片 ---------- */
$('#shelf').innerHTML = RECORDS.map(r => `<button type="button" role="radio" data-id="${r.id}"><svg viewBox="0 0 100 100" aria-hidden="true">${r.cover}</svg></button>`).join('');
const sleeves = [...document.querySelectorAll('#shelf button')];

function renderRecord() {
  sleeves.forEach((b, i) => {
    const on = RECORDS[i] === rec;
    b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
    b.setAttribute('aria-label', `${L(RECORDS[i].title)}, ${L(RECORDS[i].band)}`);
  });
  const on = audio.playing === rec.id;
  $('#detail').innerHTML = `<h3>${L(rec.title)}</h3><p><b>${L(rec.band)}</b><br>${L(rec.note)}</p>
    <dl><div><dt>${L(T.year)}</dt><dd>${rec.year}</dd></div><div><dt>${L(T.key)}</dt><dd>${L(rec.key)}</dd></div>
    <div><dt>${L(T.speed)}</dt><dd>${rec.bpm} BPM</dd></div><div><dt>${L(T.turn)}</dt><dd>${L(T.rpm)}</dd></div></dl>
    <div class="acts"><button class="btn ink" id="play" type="button">${L(on ? T.stop : T.play)}</button><a class="btn line" id="book-this" href="#booking">${L(T.book)}</a></div>`;
}
function pick(r, focus) {
  if (r !== rec) {
    const was = audio.playing;
    rec = r; Store.set('record', r.id); scene?.setRecord(r);
    if (was) tryAudio(() => play(r));
    $('#f-rec').value = r.id;
  }
  renderRecord();
  if (focus) sleeves[RECORDS.indexOf(r)].focus();
}
$('#shelf').onclick = e => { const b = e.target.closest('button'); if (b) pick(RECORDS.find(r => r.id === b.dataset.id)); };
$('#shelf').onkeydown = e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (d) { e.preventDefault(); pick(RECORDS[(RECORDS.indexOf(rec) + d + RECORDS.length) % RECORDS.length], true); }
};
$('#detail').onclick = e => {
  if (e.target.closest('#play')) tryAudio(() => audio.playing === rec.id ? stop() : play(rec));
};

/* ---------- 聲音 ---------- */
audio.onchange = () => {
  $('#sound').setAttribute('aria-pressed', audio.on);
  $('#sound').setAttribute('aria-label', L({ zh: '聲音', en: 'Sound' }));
  const p = $('#play'); if (p) p.textContent = L(audio.playing === rec.id ? T.stop : T.play);
};
$('#sound').onclick = () => tryAudio(() => { setSound(!audio.on); toast(L(audio.on ? T.soundOn : T.soundOff)); });

/* ---------- 預約 ---------- */
const form = $('#form'), ticket = $('#ticket');
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
{ const d = new Date(); form.date.min = iso(d); d.setDate(d.getDate() + 1); form.date.value = iso(d); }
let booking = Store.get('booking');
function renderBooking() {
  form.hidden = !!booking; ticket.hidden = !booking;
  if (!booking) return;
  const r = RECORDS.find(x => x.id === booking.record) || rec, [y, m, d] = booking.date.split('-').map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-GB', { month: 'long', day: 'numeric', weekday: 'long' });
  ticket.innerHTML = `<h3>${esc(L(T.booked)(booking.name))}</h3><p>${day} ${esc(booking.time)}<br>${L(booking.seat === 'full' ? T.full : T.side)}<br>${L(r.title)}, ${L(r.band)}</p><p>${L(T.demo)}</p><button class="btn ink" id="cancel" type="button">${L(T.cancel)}</button>`;
}
form.onsubmit = e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(form)); v.name = v.name.trim();
  if (!v.name) { form.elements.name.value = ''; form.reportValidity(); return; }
  booking = v;
  if (!Store.set('booking', v)) toast(L(T.noSave));
  pick(RECORDS.find(r => r.id === v.record)); renderBooking(); ticket.focus({ preventScroll: true });
  ticket.scrollIntoView({ block: 'center' });
};
ticket.onclick = e => { if (e.target.closest('#cancel')) { booking = null; Store.del('booking'); renderBooking(); toast(L(T.cancelled)); form.querySelector('[type=submit]').focus({ preventScroll: true }); } };
$('#f-rec').onchange = e => pick(RECORDS.find(r => r.id === e.target.value));

$('#copy').onclick = async () => { try { await navigator.clipboard.writeText('hello@slowturn33.example'); toast(L(T.copied)); } catch { toast(L(T.copyFail)); } };

/* ---------- 語言：翻面 ---------- */
function applyLang() {
  root.dataset.lang = lang; root.dataset.side = lang === 'zh' ? 'a' : 'b'; root.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  document.title = L(T.title);
  document.querySelectorAll('[data-aria-zh]').forEach(e => e.setAttribute('aria-label', e.dataset[lang === 'zh' ? 'ariaZh' : 'ariaEn']));
  $('#f-rec').innerHTML = RECORDS.map(r => `<option value="${r.id}">${L(r.title)}</option>`).join('');
  $('#f-rec').value = rec.id;
  renderRecord(); renderBooking(); audio.onchange();
}
// 兩種語言的長度不同，換完要停在同一段
function keepPlace(fn) {
  const secs = [...document.querySelectorAll('main>section')], mid = innerHeight / 2;
  const s = secs.find(x => { const b = x.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; }) || secs[0];
  const b = s.getBoundingClientRect(), f = (mid - b.top) / b.height;
  fn();
  const n = s.getBoundingClientRect();
  if (scrollY > 2) scrollTo({ top: scrollY + n.top + f * n.height - mid, behavior: 'instant' });
}
$('#flip').onclick = () => {
  if (flipping) return;
  const next = lang === 'zh' ? 'en' : 'zh';
  const swap = () => { lang = next; Lang.save(next); keepPlace(applyLang); scene?.setLang(next); };
  const u = new URL(location); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); }
  if (reduce.matches) return swap();
  flipping = true; root.classList.add('flipping'); root.dataset.side = next === 'zh' ? 'a' : 'b'; scene?.flip(next);
  setTimeout(() => { swap(); root.classList.remove('flipping'); }, 430);
  setTimeout(() => { flipping = false; }, 950);
};
applyLang();

/* ---------- 捲動狀態（沒有 3D 也要正常） ---------- */
const S = { groove: $('#groove'), rec: $('#records'), book: $('#booking'), faq: $('#faq') };
const steps = [...document.querySelectorAll('.step')], COL = { dark: [10, 9, 8], light: [234, 223, 201], red: [232, 67, 42] };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const scroll = { hero: 0, dive: 0, rec: 0, book: 0, cream: 0, red: 0, bg: COL.dark, covered: false };
function onScroll() {
  const h = innerHeight, g = S.groove.getBoundingClientRect(), r = S.rec.getBoundingClientRect(), b = S.book.getBoundingClientRect(), f = S.faq.getBoundingClientRect();
  scroll.hero = cl(scrollY / Math.max(1, S.groove.offsetTop));
  scroll.dive = cl(-g.top / (g.height - h));
  scroll.rec = cl(1 - r.top / h); scroll.book = cl(1 - b.top / h);
  scroll.cream = sm(.12, .5, scroll.rec); scroll.red = sm(.15, .6, scroll.book);
  scroll.bg = COL.dark.map((d, i) => { const c = d + (COL.light[i] - d) * scroll.cream; return c + (COL.red[i] - c) * scroll.red; });
  scroll.covered = f.top <= 0;
  const k = scroll.rec > .02 || scroll.hero < .55 ? -1 : scroll.dive < .33 ? 0 : scroll.dive < .66 ? 1 : 2;
  steps.forEach((s, i) => s.classList.toggle('is', i === k));
  const theme = f.top < 50 ? 'light' : scroll.red > .5 ? 'red' : scroll.cream > .5 ? 'light' : 'dark';
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  $('#scene').style.setProperty('--bg', `rgb(${scroll.bg.map(Math.round)})`);
  // 畫面內縮成帶圓角的框
  const inset = sm(.1, .95, scroll.hero) * (1 - scroll.cream) + scroll.red, px = Math.min(18, innerWidth * .024) * inset;
  root.style.setProperty('--in', theme === 'light' ? '0px' : `${px}px`); root.toggleAttribute('data-scrolled', scrollY > 40);
  $('#scene').style.clipPath = px > .1 ? `inset(${px}px round ${px * 1.5}px)` : 'none';
}
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

/* ---------- 3D：載不起來時，頁面其他部分不受影響 ---------- */
(async () => {
  try {
    await Promise.race([Promise.all([document.fonts.load('900 40px "ST Serif"', '慢A'), document.fonts.load('400 20px "ST Sans"', '慢A')]), new Promise(r => setTimeout(r, 2500))]);
    const m = await import('./scene.js');
    scene = m.createScene({ scroll, rec, lang, reduce });
    root.dataset.scene = 'on';
  } catch (e) { console.error('3D 無法啟動', e); root.dataset.scene = 'off'; toast(L(T.no3d)); }
})();

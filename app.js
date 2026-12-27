const KEY = 'bahce.entries', DRAFTS = 'bahce.drafts', BACKUP = 'bahce.lastBackup';
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const byId = Object.fromEntries(MOODS.map(m => [m.id, m]));
const view = document.getElementById('view');

document.getElementById('symbols').innerHTML = MOODS.map(m => `<symbol id="f-${m.id}" viewBox="0 0 100 140">${m.art()}</symbol>`).join('');
const flower = id => `<svg class="flower" viewBox="0 0 100 140" aria-hidden="true"><use href="#f-${id}"/></svg>`;

const load = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
function save(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); return true; }
  catch { toast('Kaydedilemedi: telefonda yer kalmamış olabilir.'); return false; }
}
// Tarihler telefonun yerel saatine göre YYYY-AA-GG olarak tutulur
const keyOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateOf = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const today = () => keyOf(new Date());
const longDate = k => { const d = dateOf(k); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

let entries = load(KEY), drafts = load(DRAFTS);
let tab = 'day', day = today(), seenToday = day, year = +day.slice(0, 4), month = +day.slice(5, 7) - 1;
let editing = false, demo = null, gardenScroll = 0;

let toastTimer;
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}

function render(grow = false) {
  document.querySelectorAll('nav button').forEach(b => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  tab === 'day' ? renderDay(grow) : renderGarden();
}

function renderDay(grow) {
  const entry = entries[day], isToday = day === today();
  const head = `<header class="dayhead">
    <button type="button" class="arrow" id="prev" aria-label="Önceki gün">‹</button>
    <div><h1>${longDate(day)}</h1><p>${WEEKDAYS[dateOf(day).getDay()]}${isToday ? ', bugün' : ' ' + day.slice(0, 4)}</p></div>
    <button type="button" class="arrow" id="next" aria-label="Sonraki gün" ${isToday ? 'disabled' : ''}>›</button></header>`;

  if (entry && !editing) {
    const m = byId[entry.mood];
    view.innerHTML = `${head}<section class="planted">
      <div class="plot ${grow ? 'grow' : ''}">${flower(m.id)}</div>
      <h2>${m.name}</h2><p class="muted">${m.plant}</p><p class="note"></p>
      <button type="button" class="quiet" id="edit">Düzenle</button></section>`;
    view.querySelector('.note').textContent = entry.note;
    view.querySelector('#edit').onclick = () => { editing = true; drafts[day] = { mood: entry.mood, note: entry.note }; render(); };
  } else {
    const draft = drafts[day] || { mood: '', note: '' };
    view.innerHTML = `${head}<form>
      <fieldset><legend>${isToday ? 'Bugün nasıldı?' : 'O gün nasıldı?'}</legend><div class="moods">${MOODS.map(m => `
        <label><input type="radio" name="mood" value="${m.id}" ${draft.mood === m.id ? 'checked' : ''}>${flower(m.id)}<span>${m.name}</span></label>`).join('')}
      </div><p class="hint" aria-live="polite"></p></fieldset>
      <label class="writing" for="note">Birkaç cümle</label>
      <textarea id="note" rows="5" maxlength="2000" placeholder="Bugünden aklında ne kaldı?"></textarea>
      <button type="submit" class="primary">${entry ? 'Kaydet' : 'Bahçeye dik'}</button>
      ${entry ? '<button type="button" class="quiet" id="cancel">Vazgeç</button>' : ''}</form>`;
    const form = view.querySelector('form'), note = form.querySelector('#note'), hint = form.querySelector('.hint');
    note.value = draft.note;
    const sync = () => {
      const m = byId[draft.mood];
      hint.textContent = m ? m.hint : 'Güne en yakın olanı seç.';
      form.querySelector('.primary').disabled = !m;
    };
    sync();
    form.oninput = () => {
      draft.mood = form.elements.mood.value; draft.note = note.value;
      drafts[day] = draft; save(DRAFTS, drafts); sync();
    };
    form.onsubmit = e => {
      e.preventDefault();
      if (!byId[draft.mood]) return;
      const isNew = !entries[day], updated = { ...entries, [day]: { mood: draft.mood, note: note.value.trim(), at: Date.now() } };
      if (!save(KEY, updated)) return;
      entries = updated; editing = false; delete drafts[day]; save(DRAFTS, drafts);
      navigator.storage?.persist?.();
      render(true); scrollTo(0, 0);
      if (isNew) toast(`${byId[draft.mood].plant} bahçene dikildi.`);
    };
    const cancel = form.querySelector('#cancel');
    if (cancel) cancel.onclick = () => { editing = false; delete drafts[day]; save(DRAFTS, drafts); render(); };
  }
  const go = n => { day = shift(day, n); editing = false; render(); };
  view.querySelector('#prev').onclick = () => go(-1);
  view.querySelector('#next').onclick = () => go(1);
}

// Aynı gün her açılışta aynı yerde dursun diye tarihten üretilen 0-1 arası sayı
function rand(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function demoYear(y) {
  const out = {};
  for (let k = `${y}-01-01`; k.startsWith(String(y)); k = shift(k, 1)) {
    const m = +k.slice(5, 7), lift = Math.sin((m - 3) / 12 * 2 * Math.PI) * .12, r = rand('d' + k) - lift;
    if (rand('s' + k) > .05) out[k] = { mood: r < .16 ? 'harika' : r < .45 ? 'iyi' : r < .72 ? 'siradan' : r < .88 ? 'dusuk' : 'zor', note: '' };
  }
  return out;
}

const GROUND = ['#dfe9ef', '#dde9e6', '#d2e6c6', '#c2e0b1', '#b3d8a1', '#b9d892', '#d2da92', '#e3d896', '#e2cc98', '#e0bb8e', '#d3bfa9', '#dce5ec'];
const daysIn = m => new Date(year, m + 1, 0).getDate();
const dayKey = (m, d) => `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
// (x,y) bitkinin kökü, w genişliği
const plantAt = (id, x, y, w) => `<use href="#f-${id}" x="${(x - w / 2).toFixed(1)}" y="${(y - w * 1.38).toFixed(1)}" width="${w.toFixed(1)}" height="${(w * 1.4).toFixed(1)}"/>`;
const gapAt = (x, y) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.5" ry="1.4" fill="#16362a" opacity=".28"/>`;

// Yıl halkası: ocak tepeden başlar, günler saat yönünde ilerler
function ringSvg(data, now, planted) {
  const C = 186, R0 = 58, R1 = 168, total = MONTHS.reduce((sum, _, m) => sum + daysIn(m), 0);
  const pt = (r, a) => `${(C + r * Math.sin(a)).toFixed(1)} ${(C - r * Math.cos(a)).toFixed(1)}`;
  let n = 0, wedges = '', outline = '';
  const plants = [];
  MONTHS.forEach((name, m) => {
    const len = daysIn(m), a0 = n / total * 2 * Math.PI + .012, a1 = (n + len) / total * 2 * Math.PI - .012;
    const mid = (a0 + a1) / 2, low = m > 2 && m < 9, future = !demo && dayKey(m, 1) > now;
    const d0 = `M${pt(R0, a0)}A${R0} ${R0} 0 0 1 ${pt(R0, a1)}L${pt(R1, a1)}A${R1} ${R1} 0 0 0 ${pt(R1, a0)}Z`;
    wedges += `<g class="wedge" data-month="${m}" tabindex="0" role="button" aria-label="${name}" aria-pressed="${m === month}">
      <path d="${d0}" fill="${GROUND[m]}" ${future ? 'opacity=".5"' : ''}/>
      <text font-size="11" text-anchor="middle" transform="translate(${pt(R1 + 10, mid)}) rotate(${(mid * 180 / Math.PI + (low ? 180 : 0)).toFixed(1)})" dy="${low ? 7 : 1}">${name}</text></g>`;
    if (m === month) outline = `<path d="${d0}" fill="none" stroke="#1a6b45" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>`;
    for (let d = 1; d <= len; d++, n++) {
      const k = dayKey(m, d);
      if (k > now && !demo) continue;
      const a = (n + .5) / total * 2 * Math.PI, lane = (n * 2) % 5, r = R0 + 4 + lane * 17 + rand('y' + k) * 5;
      plants.push([r, `<g transform="translate(${pt(r, a)}) rotate(${(a * 180 / Math.PI).toFixed(1)})">${data[k] ? plantAt(data[k].mood, 0, 0, 12 + lane * 1.7) : gapAt(0, 0)}</g>`]);
    }
  });
  plants.sort((p, q) => q[0] - p[0]);
  return `<svg class="ring" viewBox="0 0 372 372" role="group" aria-label="${year} bahçesi">${wedges}<g pointer-events="none">${plants.map(p => p[1]).join('')}</g>${outline}
    <text x="${C}" y="${C + 5}" font-size="30" text-anchor="middle">${planted}</text><text class="small" x="${C}" y="${C + 23}" font-size="13" text-anchor="middle">gün dikildi</text></svg>`;
}

function monthSvg(data, now) {
  let s = '';
  for (let d = 1; d <= daysIn(month); d++) {
    const k = dayKey(month, d), e = data[k], future = k > now && !demo, col = (d - 1) % 8, row = Math.floor((d - 1) / 8);
    const x = 6 + 42.5 * (col + .5) + (future ? 0 : (rand('x' + k) - .5) * 9), y = 62 + row * 68 + (future ? 0 : (rand('y' + k) - .5) * 7);
    const label = `<text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" font-size="11" text-anchor="middle">${d}</text>`;
    s += future ? `<g opacity=".45">${label}</g>`
      : `<g class="dayplant" data-day="${k}" tabindex="0" role="button" aria-label="${longDate(k)}, ${e ? byId[e.mood].name : 'boş'}">
        <rect x="${(x - 21).toFixed(1)}" y="${(y - 48).toFixed(1)}" width="42" height="64" rx="10" fill="transparent"/>${e ? plantAt(e.mood, x, y, 32) : gapAt(x, y - 2)}${label}</g>`;
  }
  return `<svg viewBox="0 0 352 288" role="group" aria-label="${MONTHS[month]}">${s}</svg>`;
}

function renderGarden() {
  const data = demo || entries, now = today();
  const keys = Object.keys(data).filter(k => k.startsWith(year + '-')).sort();
  const latest = +now.slice(0, 4);
  view.innerHTML = `<header class="dayhead">
      <button type="button" class="arrow" id="prev" aria-label="Önceki yıl">‹</button>
      <div><h1>${year}</h1><p>${demo ? 'Örnek bahçe, sana ait değil' : keys.length ? 'Bir aya dokun' : 'Henüz boş'}</p></div>
      <button type="button" class="arrow" id="next" aria-label="Sonraki yıl" ${year >= latest ? 'disabled' : ''}>›</button></header>
    ${demo ? '<button type="button" class="primary" id="demo">Kendi bahçeme dön</button>' : ''}
    ${ringSvg(data, now, keys.length)}
    <section class="month"><h2>${MONTHS[month]}</h2><div style="background:${GROUND[month]}">${monthSvg(data, now)}</div></section>${keys.length ? summary(data, keys) : ''}
    ${demo ? '' : `<section class="tools"><button type="button" class="quiet" id="demo">Dolu bir yıl nasıl görünür?</button>
      <div class="remind"><h2>Hatırlatma</h2><p class="muted" id="remindText"></p><button type="button" class="secondary" id="remind"></button></div>
      <h2>Yedek</h2><p class="muted">Yazdıkların yalnızca bu telefonda. ${localStorage.getItem(BACKUP) ? `Son yedek: ${longDate(localStorage.getItem(BACKUP))} ${localStorage.getItem(BACKUP).slice(0, 4)}.` : 'Henüz yedek almadın.'}</p>
      <div class="pair"><button type="button" class="secondary" id="export">Yedek al</button>
      <label class="secondary">Yedekten yükle<input type="file" id="import" accept=".json,application/json"></label></div></section>`}`;

  const pick = target => {
    const wedge = target.closest('[data-month]'), plant = target.closest('[data-day]');
    if (wedge) { month = +wedge.dataset.month; render(); view.querySelector(`[data-month="${month}"]`).focus({ preventScroll: true }); }
    else if (plant && !demo) { gardenScroll = scrollY; day = plant.dataset.day; editing = false; tab = 'day'; render(); scrollTo(0, 0); }
    else return false;
    return true;
  };
  view.querySelectorAll('.ring, .month svg').forEach(svg => {
    svg.onclick = e => pick(e.target);
    svg.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && pick(e.target)) e.preventDefault(); };
  });
  const go = n => { year += n; if (demo) demo = demoYear(year); render(); };
  view.querySelector('#prev').onclick = () => go(-1);
  view.querySelector('#next').onclick = () => go(1);
  view.querySelector('#demo').onclick = () => { demo = demo ? null : demoYear(year); render(); scrollTo(0, 0); };
  if (!demo) {
    showReminder();
    view.querySelector('#export').onclick = exportData;
    view.querySelector('#import').onchange = e => importData(e.target.files[0]);
  }
}

function summary(data, keys) {
  const count = Object.fromEntries(MOODS.map(m => [m.id, 0])), good = Array(12).fill(0);
  keys.forEach(k => { const m = data[k].mood; count[m]++; if (m === 'harika' || m === 'iyi') good[+k.slice(5, 7) - 1]++; });
  const max = Math.max(...Object.values(count)), top = MOODS.filter(m => count[m.id] === max);
  const best = Math.max(...good), bestMonths = MONTHS.filter((_, i) => best && good[i] === best);
  return `<section class="summary"><h2>Yılın özeti</h2>
    <p>En çok ${top.map(m => `<b>${m.name.toLocaleLowerCase('tr')}</b>`).join(' ve ')} günlerin oldu.${bestMonths.length === 1 ? ` İyi ve harika günlerin en çok olduğu ay <b>${bestMonths[0]}</b>.` : ''}</p>
    <ul>${MOODS.map(m => `<li>${flower(m.id)}<span>${m.name}</span><i style="--w:${count[m.id] / max};--c:${m.color}"></i><b>${count[m.id]}</b></li>`).join('')}</ul></section>`;
}

// Her akşam 20:00 hatırlatması. Göndericiye yalnızca telefonun bildirim adresi gider.
const REMINDER_URL = 'https://bahcem-hatirlatici.yeliz-sari.workers.dev';
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 8000))]);
async function askServer(path, body) {
  const res = await fetch(REMINDER_URL + path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error('server ' + res.status);
  return res.json();
}

async function showReminder() {
  const button = document.getElementById('remind'), text = document.getElementById('remindText');
  if (!canPush()) {
    text.textContent = 'Hatırlatma için Bahçem\'i ana ekrana ekleyip oradaki ikondan aç.';
    button.hidden = true; return;
  }
  const paint = on => {
    text.textContent = on ? 'Her akşam 20:00\'de "Günün nasıl geçti?" bildirimi gelir.' : 'İstersen her akşam 20:00\'de bildirim gelsin.';
    button.textContent = on ? 'Hatırlatmayı kapat' : 'Her akşam 20:00\'de hatırlat';
    button.onclick = () => toggleReminder(on, button);
  };
  paint(false);
  const reg = await navigator.serviceWorker.getRegistration();
  if (await reg?.pushManager.getSubscription() && Notification.permission === 'granted') paint(true);
}

async function toggleReminder(on, button) {
  button.disabled = true;
  try {
    if (on) {
      const sub = await (await swReady()).pushManager.getSubscription();
      if (sub) { await askServer('/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      toast('Hatırlatma kapandı.');
    } else {
      if (await Notification.requestPermission() !== 'granted') { toast('Bildirim izni kapalı. Ayarlar > Bildirimler > Bahçem\'den açabilirsin.'); return; }
      const reg = await swReady(), { key } = await askServer('/key');
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
      try { await askServer('/subscribe', { endpoint: sub.endpoint }); } catch (e) { await sub.unsubscribe(); throw e; }
      toast('Hatırlatma açıldı. Birazdan bir deneme bildirimi gelecek.');
    }
  } catch (e) { console.error(e); toast('Olmadı. İnternetini kontrol edip tekrar dene.'); }
  finally { button.disabled = false; if (button.isConnected) showReminder(); }
}

async function exportData() {
  const name = `bahcem-${today()}.json`;
  const file = new File([JSON.stringify({ app: 'bahcem', version: 1, entries }, null, 2)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    localStorage.setItem(BACKUP, today()); render(); toast('Yedek hazır.');
  } catch (e) { if (e.name !== 'AbortError') toast('Yedek alınamadı, tekrar dene.'); }
}

async function importData(file) {
  if (!file) return;
  try {
    const raw = JSON.parse(await file.text());
    if (raw.app !== 'bahcem' || typeof raw.entries !== 'object') throw 0;
    const merged = { ...entries }; let n = 0;
    for (const [k, e] of Object.entries(raw.entries)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(k) || keyOf(dateOf(k)) !== k || !Object.hasOwn(byId, e?.mood)) continue;
      const at = Number(e.at) || 0;
      if (merged[k] && merged[k].at >= at) continue; // aynı günde yeni olan kalır
      merged[k] = { mood: e.mood, note: String(e.note ?? '').slice(0, 2000), at }; n++;
    }
    if (n && !save(KEY, merged)) return;
    entries = merged; render(); toast(n ? `${n} gün yüklendi.` : 'Yedekteki günler zaten bahçende.');
  } catch { toast('Bu dosya bir Bahçem yedeği değil.'); }
}

document.querySelector('nav').onclick = e => {
  const t = e.target.dataset.tab;
  if (!t) return;
  if (tab === 'garden') gardenScroll = scrollY;
  const same = t === tab;
  tab = t; editing = false; demo = null;
  if (t === 'day') day = today();
  render(); scrollTo(0, t === 'garden' && !same ? gardenScroll : 0);
};

// Uygulama arka planda kalıp gün değiştiyse yeni güne geç
document.addEventListener('visibilitychange', () => {
  if (document.hidden || seenToday === today()) return;
  if (day === seenToday && !editing) day = today();
  if (year === +seenToday.slice(0, 4)) year = +today().slice(0, 4);
  month = +today().slice(5, 7) - 1;
  seenToday = today(); render();
});

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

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

// Fotoğraflar IndexedDB'de durur: anahtar gün, değer {type, data}. Kaydedilmemiş seçimler pending içinde:
// Blob = yeni fotoğraf, null = kaldırıldı, yok = değişmedi
const pending = {};
let dbOpen, shownUrl;
function photoDb(mode, run) {
  dbOpen ||= new Promise((ok, no) => {
    const q = indexedDB.open('bahce', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('photos');
    q.onsuccess = () => { q.result.onclose = () => { dbOpen = null; }; ok(q.result); };
    q.onerror = () => { dbOpen = null; no(q.error); };
  });
  return dbOpen.then(db => new Promise((ok, no) => {
    const tx = db.transaction('photos', mode), q = run(tx.objectStore('photos'));
    tx.oncomplete = () => ok(q.result); tx.onerror = tx.onabort = () => no(tx.error);
  }));
}
const getPhoto = async k => { const p = await photoDb('readonly', st => st.get(k)); return p && new Blob([p.data], { type: p.type }); };
const putPhoto = async (k, blob) => { const data = await blob.arrayBuffer(); await photoDb('readwrite', st => st.put({ type: blob.type, data }, k)); };
const dropPhoto = k => photoDb('readwrite', st => st.delete(k));

// Küçültür; yeniden çizildiği için konum gibi gizli bilgiler de silinir
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try {
    img.src = url; await img.decode();
    const k = Math.min(1, 1440 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
    if (!blob) throw new Error('canvas');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

function showPhoto(img, blob) {
  URL.revokeObjectURL(shownUrl); shownUrl = URL.createObjectURL(blob); img.src = shownUrl; img.hidden = false;
}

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
      ${entry.photo ? `<img class="photo" alt="${longDate(day)} fotoğrafı" hidden>` : ''}
      <button type="button" class="quiet" id="edit">Düzenle</button></section>`;
    view.querySelector('.note').textContent = entry.note;
    const img = view.querySelector('.photo');
    if (img) getPhoto(day).then(b => { if (b && img.isConnected) showPhoto(img, b); }).catch(() => toast('Fotoğraf açılamadı.'));
    view.querySelector('#edit').onclick = () => { editing = true; delete pending[day]; drafts[day] = { mood: entry.mood, note: entry.note }; render(); };
  } else {
    const draft = drafts[day] || { mood: '', note: '' };
    view.innerHTML = `${head}<form>
      <fieldset><legend>${isToday ? 'Bugün nasıldı?' : 'O gün nasıldı?'}</legend><div class="moods">${MOODS.map(m => `
        <label><input type="radio" name="mood" value="${m.id}" ${draft.mood === m.id ? 'checked' : ''}>${flower(m.id)}<span>${m.name}</span></label>`).join('')}
      </div><p class="hint" aria-live="polite"></p></fieldset>
      <label class="writing" for="note">Birkaç cümle</label>
      <textarea id="note" rows="5" maxlength="2000" placeholder="Bugünden aklında ne kaldı?"></textarea>
      <div class="photobox"><img class="photo" alt="Seçtiğin fotoğraf" hidden>
        <div class="pair"><label class="secondary"><span></span><input type="file" id="photo" accept="image/*"></label>
        <button type="button" class="secondary" id="nophoto">Kaldır</button></div></div>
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
    const k = day, img = form.querySelector('.photo'), drop = form.querySelector('#nophoto'), box = form.querySelector('.photobox');
    const paintPhoto = async () => {
      const has = pending[k] === undefined ? !!entry?.photo : !!pending[k];
      box.classList.toggle('has', has); drop.hidden = !has;
      box.querySelector('span').textContent = has ? 'Değiştir' : 'Fotoğraf ekle';
      if (!has) { img.hidden = true; return; }
      const blob = pending[k] || await getPhoto(k).catch(() => null);
      if (blob && img.isConnected) showPhoto(img, blob);
    };
    paintPhoto();
    form.querySelector('#photo').onchange = async e => {
      e.stopPropagation();
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try { pending[k] = await shrink(file); if (form.isConnected) paintPhoto(); } catch { toast('Bu fotoğraf açılamadı, başka birini dene.'); }
    };
    drop.onclick = () => { pending[k] = null; paintPhoto(); };
    form.oninput = () => {
      draft.mood = form.elements.mood.value; draft.note = note.value;
      drafts[day] = draft; save(DRAFTS, drafts); sync();
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (!byId[draft.mood] || form.dataset.busy) return;
      form.dataset.busy = 1;
      const isNew = !entries[k], change = pending[k], photo = change === undefined ? !!entry?.photo : !!change, words = note.value.trim();
      try { if (change) await putPhoto(k, change); }
      catch { delete form.dataset.busy; toast('Fotoğraf kaydedilemedi: telefonda yer kalmamış olabilir.'); return; }
      const updated = { ...entries, [k]: { mood: draft.mood, note: words, at: Date.now(), ...(photo && { photo: true }) } };
      if (!save(KEY, updated)) { delete form.dataset.busy; return; }
      if (change === null) dropPhoto(k).catch(() => {});
      delete pending[k];
      if (!form.isConnected) { entries = updated; delete drafts[k]; save(DRAFTS, drafts); return; }
      entries = updated; editing = false; delete drafts[day]; save(DRAFTS, drafts);
      navigator.storage?.persist?.();
      render(true); scrollTo(0, 0);
      if (isNew) toast(`${byId[draft.mood].plant} bahçene dikildi.`);
    };
    const cancel = form.querySelector('#cancel');
    if (cancel) cancel.onclick = () => { editing = false; delete pending[day]; delete drafts[day]; save(DRAFTS, drafts); render(); };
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
      : `<g class="dayplant" data-day="${k}" tabindex="0" role="button" aria-label="${longDate(k)}, ${e ? byId[e.mood].name + (e.photo ? ', fotoğraflı' : '') : 'boş'}">
        <rect x="${(x - 21).toFixed(1)}" y="${(y - 48).toFixed(1)}" width="42" height="64" rx="10" fill="transparent"/>${e ? plantAt(e.mood, x, y, 32) : gapAt(x, y - 2)}${label}${e?.photo ? `<g transform="translate(${(x + 9).toFixed(1)} ${(y + 5).toFixed(1)})"><rect width="10" height="8" rx="1.5" fill="#fff" stroke="#16362a"/><path d="M1.5 7L4 3.8L6 6L7.2 4.8L8.7 7Z" fill="#16362a"/></g>` : ''}</g>`;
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
      <h2>Yedek</h2><p class="muted">Yazdıkların ve fotoğrafların yalnızca bu telefonda. ${localStorage.getItem(BACKUP) ? `Son yedek: ${longDate(localStorage.getItem(BACKUP))} ${localStorage.getItem(BACKUP).slice(0, 4)}.` : 'Henüz yedek almadın.'}</p>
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
    showReminder(); readyBackup = null;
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
const REMINDER_URL = 'https://bahcem-hatirlatici.gunluk-bahce.workers.dev';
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

// Yedek dosyası: ilk satır kayıtlar, sonraki her satır bir fotoğraf
const toBase64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
let readyBackup = null;
async function makeBackup() {
  const parts = [JSON.stringify({ app: 'bahcem', version: 2, entries }) + '\n'];
  for (const k of Object.keys(entries).filter(k => entries[k].photo)) {
    const blob = await getPhoto(k);
    if (blob) parts.push(new Blob([JSON.stringify({ day: k, type: blob.type, data: await toBase64(blob) }) + '\n']));
  }
  return new File(parts, `bahcem-${today()}.json`, { type: 'application/json' });
}

async function exportData() {
  const button = document.getElementById('export');
  button.disabled = true;
  try {
    const file = readyBackup || await makeBackup();
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); }
      catch (e) {
        // Hazırlık uzun sürdüyse iPhone ikinci bir dokunuş ister
        if (e.name === 'NotAllowedError' && !readyBackup) { readyBackup = file; button.textContent = 'Yedeği kaydet'; toast('Yedek hazır, kaydetmek için bir kez daha dokun.'); return; }
        throw e;
      }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    readyBackup = null; localStorage.setItem(BACKUP, today());
    if (button.isConnected) render();
    toast('Yedek hazır.');
  } catch (e) { readyBackup = null; button.textContent = 'Yedek al'; if (e.name !== 'AbortError') toast('Yedek alınamadı, tekrar dene.'); }
  finally { button.disabled = false; }
}

// Büyük dosyayı belleğe tümden almadan satır satır okur
async function* linesOf(file) {
  const STEP = 1 << 20; let rest = [];
  for (let at = 0; at < file.size; at += STEP) {
    let bytes = new Uint8Array(await file.slice(at, at + STEP).arrayBuffer()), nl;
    while ((nl = bytes.indexOf(10)) >= 0) { yield await new Blob([...rest, bytes.subarray(0, nl)]).text(); rest = []; bytes = bytes.subarray(nl + 1); }
    if (bytes.length) rest.push(bytes);
  }
  if (rest.length) yield await new Blob(rest).text();
}

async function importData(file) {
  if (!file) return;
  try {
    const lines = linesOf(file), first = (await lines.next()).value;
    let raw; try { raw = JSON.parse(first); } catch { raw = JSON.parse(await file.text()); } // eski yedekler çok satırlı
    if (raw?.app !== 'bahcem' || !raw.entries || typeof raw.entries !== 'object') throw 0;
    const merged = { ...entries }, taken = new Set(), restored = new Set();
    for (const [k, e] of Object.entries(raw.entries)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(k) || keyOf(dateOf(k)) !== k || !Object.hasOwn(byId, e?.mood)) continue;
      const at = Number(e.at) || 0;
      if (merged[k] && merged[k].at >= at) continue; // aynı günde yeni olan kalır
      merged[k] = { mood: e.mood, note: String(e.note ?? '').slice(0, 2000), at }; taken.add(k);
    }
    if (raw.version >= 2) for await (const text of lines) {
      if (!text) continue;
      const p = JSON.parse(text), k = p.day;
      if (!Object.hasOwn(merged, k) || !/^image\/(jpeg|png|webp)$/.test(p.type)) continue;
      if (!taken.has(k) && !(merged[k].photo && !await getPhoto(k))) continue;
      await putPhoto(k, new Blob([Uint8Array.from(atob(p.data), c => c.charCodeAt(0))], { type: p.type }));
      merged[k] = { ...merged[k], photo: true }; restored.add(k);
    }
    const n = new Set([...taken, ...restored]).size;
    if (n && !save(KEY, merged)) return;
    entries = merged; render(); toast(n ? `${n} gün yüklendi.` : 'Yedekteki günler zaten bahçende.');
  } catch (e) { toast(e?.name === 'QuotaExceededError' ? 'Yüklenemedi: telefonda yer kalmamış olabilir.' : 'Bu dosya okunamadı ya da bir Bahçem yedeği değil.'); }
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

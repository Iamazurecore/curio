/* Curio offline: keeps stories, pictures and the week's history on the device. Uses the helpers app.js shares as window.Curio. */
{
const { S, $, el, btn, icon, toast, keep, facts, toggleRow } = Curio;
const MEDIA = 'curio-media-1', HAVE = 'curio.have', DAYS = 'curio-days-1'; // MEDIA must match sw.js
const url = p => new URL(p, location.href.split('#')[0]).href, mb = n => n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;
let want = [], have = {}, run = null, state = 'idle', ready = false; // have: file -> fingerprint of the copy on this device
try { have = JSON.parse(localStorage.getItem(HAVE)) || {}; } catch {}
const note = () => { try { localStorage.setItem(HAVE, JSON.stringify(have)); } catch {} };
const isText = f => f.p.startsWith('text/'), missing = kind => want.filter(f => (kind === 'text') === isText(f) && have[f.p] !== f.h);
const sum = l => l.reduce((t, f) => t + f.b, 0), down = () => navigator.onLine === false;

/* What is on the device is read from the cache itself, because a browser may clear it to free space. */
async function look() {
  const c = await caches.open(MEDIA), on = new Set((await c.keys()).map(r => r.url.split('?')[0]));
  for (const p of Object.keys(have)) if (!on.has(url(p))) delete have[p];
  try { want = await (await fetch('data/media.json', { cache:'no-cache' })).json(); localStorage.setItem('curio.media', JSON.stringify(want)); }
  catch { try { want = JSON.parse(localStorage.getItem('curio.media')) || []; } catch {} }
  for (const f of want) if (on.has(url(f.p)) && !have[f.p]) have[f.p] = f.h; // saved earlier, just by reading
  if (want.length && !down()) { const names = new Set(want.map(f => url(f.p))); for (const u of on) if (!names.has(u)) await c.delete(u); for (const p of Object.keys(have)) if (!want.some(f => f.p === p)) delete have[p]; }
  note(); ready = true;
}
async function fetchAll(list) { // four at a time; each finished file counts, so a broken connection never loses progress
  run?.abort(); const me = run = new AbortController(), c = await caches.open(MEDIA), todo = [...list]; let failed = 0; state = 'busy'; paint();
  const worker = async () => { for (let f; (f = todo.shift()) && !me.signal.aborted;) try {
    const r = await fetch(f.p, { cache:'no-cache', headers:{ 'x-curio-save':'1' }, signal:me.signal }); if (!r.ok) throw Error(r.status);
    await c.put(url(f.p), r); have[f.p] = f.h; note(); paint();
  } catch (e) { if (me.signal.aborted) return; if (e.name === 'QuotaExceededError') { state = 'full'; me.abort(); paint(); return; } if (++failed > 5 || down()) { todo.length = 0; } } };
  await Promise.all([1, 2, 3, 4].map(worker));
  if (run !== me) return; run = null; if (state !== 'full') state = failed ? 'paused' : 'idle'; paint();
}
const cheap = () => !navigator.connection?.saveData;
async function sync() { // stories always (unless the phone is set to save data); pictures only if switched on
  if (down() || !want.length || run) return; const l = [...(cheap() || S.pics ? missing('text') : []), ...(S.pics ? missing('pics') : [])]; if (l.length) await fetchAll(l);
}
async function pictures(on) {
  S.pics = on; keep();
  if (on) { navigator.storage?.persist?.().catch(() => {}); const e = await navigator.storage?.estimate?.().catch(() => null), need = sum(missing('pics'));
    if (e?.quota && e.quota - e.usage < need * 1.1) { S.pics = false; keep(); toast(`Not enough space. Curio needs ${mb(need)}.`); return paint(); }
    if (down()) { toast('This starts when you are back online'); return paint(); } await fetchAll([...missing('text'), ...missing('pics')]); if (S.pics && state === 'idle') toast('Everything is saved. Curio works fully offline.'); return; }
  run?.abort(); run = null; state = 'idle'; const c = await caches.open(MEDIA); for (const f of want) if (!isText(f) && have[f.p]) { await c.delete(url(f.p)); delete have[f.p]; } note(); paint(); toast('Pictures removed from this device'); sync().catch(() => {});
}

/* ---------- the next seven days of On this day ---------- */
const key = d => `day-${d.toLocaleDateString('en-CA')}`, week = () => Array.from({ length:7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; });
let days = 0;
async function saveDays() {
  const c = await caches.open(DAYS), names = new Set(week().map(d => url(key(d)))); for (const r of await c.keys()) if (!names.has(r.url)) await c.delete(r);
  days = (await c.keys()).length; paint();
  for (const d of week()) { if (await c.match(url(key(d)))) continue; if (down() || !cheap()) break; try { await c.put(url(key(d)), new Response(JSON.stringify(await Curio.fetchDay(d)), { headers:{ 'content-type':'application/json' } })); days = (await c.keys()).length; paint(); await new Promise(r => setTimeout(r, 1200)); } catch { break; } }
  days = (await c.keys()).length; paint();
}
Curio.savedDay = async d => { try { return await (await (await caches.open(DAYS)).match(url(key(d))))?.json(); } catch {} };

/* ---------- used by the feed, the lists and Settings ---------- */
Curio.canRead = f => !ready || !down() || f.c === 'fresh' || !!have[`text/${f.m}.json`];
Curio.canSee = f => !ready || !down() || (f.i && !f.img && !!have[`pics/${f.i[0]}.json`]);
Curio.later = (href, title) => { (S.later ??= {})[href] = { t:title, d:Date.now() }; keep(); toast('Saved. The link is waiting in Saved.'); };
Curio.laterRows = again => Object.entries(S.later || {}).sort((a, b) => b[1].d - a[1].d).map(([href, x]) => { const a = el('a', 'g', x.t, el('small', '', new URL(href).hostname.replace(/^www\./, ''))); a.href = href; a.target = '_blank'; a.rel = 'noopener';
  a.onclick = e => { if (down()) { e.preventDefault(); toast('You are still offline'); } }; return el('div', 'row', a, btn('ic', `Remove ${x.t}`, () => { delete S.later[href]; keep(); again(); }, icon('x'))); });
let box = null;
function paint() {
  const p = $('offp'); if (p) { p.hidden = !down(); if (down() && ready) p.textContent = `You’re offline. ${facts().filter(Curio.canRead).length.toLocaleString()} stories are ready to read.`; }
  if (!box?.isConnected) return; const T = want.filter(isText), P = want.filter(f => !isText(f)), t = T.length - missing('text').length, q = P.length - missing('pics').length, all = [...T, ...(S.pics ? P : [])], got = sum(all.filter(f => have[f.p] === f.h)), total = sum(all) || 1;
  const n = facts().filter(f => f.c === 'fresh' || have[`text/${f.m}.json`]).length, bar = el('i', 'pbar', el('b')); bar.firstChild.style.width = got / total * 100 + '%';
  const line = state === 'full' ? 'This device is out of space, so the download stopped.' : state === 'busy' ? `Saving ${mb(got)} of ${mb(total)}. You can keep using Curio.` : state === 'paused' || (down() && (missing('text').length || (S.pics && missing('pics').length))) ? 'Paused. It carries on when the connection is back.' : '';
  box.replaceChildren(el('div', 'grp', el('div', 'row', el('span', 'g', 'Stories', state === 'busy' ? bar : null, el('small', '', T.length && t === T.length ? 'All saved on this device' : 'Saved in the background')), el('span', 'd', `${n.toLocaleString()} of ${facts().length.toLocaleString()}`)),
    toggleRow('pics', 'Keep pictures too', P.length && q === P.length ? `All saved, ${mb(sum(P))}` : S.pics ? `${mb(sum(missing('pics')))} left` : `${mb(sum(missing('pics')))} to download. Wi-Fi is best`, S.pics, pictures),
    el('div', 'row', el('span', 'g', 'On this day', el('small', '', 'The coming week, from Wikipedia')), el('span', 'd', days ? `${days} of 7 days` : 'Not saved yet')),
    !down() && (state === 'paused' || state === 'full' || (state === 'idle' && missing('text').length)) ? btn('row act', '', () => { state = 'idle'; sync(); }, state === 'idle' ? 'Save stories now' : 'Try again') : ''),
    el('p', 'note', [line, `Curio is using ${mb(sum(want.filter(f => have[f.p])))} for stories and pictures. Games, Listen, notes and saved facts work offline. New daily facts and notifications need the internet.`].filter(Boolean).join(' ')));
}
Curio.offlineSection = () => { box = el('div'); requestAnimationFrame(paint); return box; };
Curio.paintOffline = paint;
Curio.startOffline = async () => { if (!('caches' in window)) return; try { await look(); paint(); await sync(); await saveDays(); } catch (e) { console.info('Offline saving unavailable:', e.message); } };
addEventListener('online', () => { paint(); state = 'idle'; if (ready) look().then(sync).then(saveDays).catch(() => {}); });
addEventListener('offline', paint);
}

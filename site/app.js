/* Curio: a vertical feed of facts. Plain script, no dependencies, no build step. */
{
const CATS = { ai:'AI', space:'Space', body:'Human body', health:'Health', life:'Life', chemistry:'Chemistry', physics:'Physics',
  philosophy:'Philosophy', history:'History', mind:'Mind', culture:'Cultures', fresh:'Fresh from Wikipedia' };
const low = c => c === 'ai' ? 'AI' : CATS[c].toLowerCase(), label = f => f.c === 'ai' ? `AI · ${f.k}` : CATS[f.c];
const inside = (f, key) => { const [c, k] = key.split('/'); return f.c === c && (!k || f.k === k); }, nameOf = key => key.split('/')[1] || CATS[key]; // "ai" or "ai/How AI works"
const $ = id => document.getElementById(id);
const DAY = 864e5, REVIEW = [1, 3, 7, 21, 60]; // days until a saved fact resurfaces
const ICON = {
  save:'<svg viewBox="0 0 24 24"><path d="M6.5 4h11v16L12 15.8 6.5 20z"/></svg>',
  less:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/></svg>',
  copy:'<svg viewBox="0 0 24 24"><path d="M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9.5h14V11h-1"/></svg>',
  go:'<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>', x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  grow:'<svg viewBox="0 0 24 24"><path d="M14 4.5h5.5V10M19 5l-6 6M10 19.5H4.5V14M5 19l6-6"/></svg>', shrink:'<svg viewBox="0 0 24 24"><path d="M19 10.5h-5.5V5M14 10l5.5-5.5M5 13.5h5.5V19M10 14l-5.5 5.5"/></svg>' };

/* ---------- state ---------- */
const KEY = 'curio.v1';
const S = { seen:{}, saved:{}, hidden:{}, w:{}, off:[], notes:{}, days:{}, quiz:{}, qs:{ n:0, ok:0, streak:0, best:0, day:{}, conf:[[0,0],[0,0],[0,0]], fn:0, fok:0, fs:0, fbest:0 }, events:{}, boss:{}, diff:1, night:true, push:{}, quiet:[21, 8] };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch {}
let timer; const flush = () => { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const keep = () => { clearTimeout(timer); timer = setTimeout(flush, 300); };
addEventListener('pagehide', flush);
const like = (c, d) => { S.w[c] = Math.min(4, Math.max(.2, (S.w[c] ?? 1) + d)); keep(); };

/* ---------- small DOM helper: text is always text, never markup ---------- */
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const icon = n => { const t = document.createElement('template'); t.innerHTML = ICON[n]; return t.content.firstChild; };
const btn = (cls, label, fn, ...kids) => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = fn; return b; };
let tt; const toast = m => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 1700); };

/* ---------- data ---------- */
let F = [], byId = new Map(); const cache = {};
const load = p => cache[p] ??= fetch(p).then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).catch(e => { delete cache[p]; throw e; });
const picture = async f => f.img || 'data:image/webp;base64,' + (await load(`pics/${f.i[0]}.json`))[f.i[1]];
const more = async f => f.c === 'fresh' ? f : (await load(`text/${f.m}.json`)).find(d => d.id === f.id);

/* ---------- 3 am mode ---------- */
const NIGHT_CARDS = 15, CALM = ['space', 'philosophy', 'mind', 'life', 'culture', 'physics'];
const HARSH = /\b(war|wars|kill\w*|died?|deaths?|dead|dying|murder\w*|massacre\w*|bomb\w*|disease\w*|cancer|infect\w*|parasit\w*|slave\w*|enslaved|weapon\w*|army|attack\w*|fatal|virus\w*|syndrome|abuse|suffer\w*|disorder\w*)\b/i;
const night = () => S.night && new Date().getHours() < 5;
let asleep = false, bonus = 0;
const dusk = () => { const on = night(); if (document.body.classList.toggle('night', on) !== dusk.was && dusk.was !== undefined && !feed.hidden) reset(filter); dusk.was = on; };
function goodnight() {
  const h = new Date().toLocaleTimeString([], { hour:'numeric', minute:'2-digit' });
  const c = el('article', 'card sleep', el('div', 'body', el('div', '', el('div', 'eye', h), el('h2', 'hook', 'Goodnight.'),
    el('p', 'sub', `That was ${n} things worth knowing. Some of the starlight outside your window left its star before you were born. It can wait until morning, and so can the rest.`))),
    el('div', 'acts', btn('more', '', () => { c.querySelector('.more').disabled = true; bonus = 1; asleep = false; fill(1); asleep = true; feed.append(goodnight()); c.nextElementSibling?.scrollIntoView({ behavior:'smooth' }); }, 'One last fact')));
  return c;
}

/* ---------- what comes next ---------- */
let filter = null, shown = new Set(), last = [], n = 0;
const roll = (list, weight) => { let t = 0; const a = list.map(x => t += weight(x)); const r = Math.random() * t; return list[a.findIndex(v => v > r)]; };
function next() {
  n++;
  const free = f => !shown.has(f.id) && !S.hidden[f.id];
  if (!filter && n % 8 === 0) { // spaced review: saved facts come back
    const due = Object.entries(S.saved).filter(([id, s]) => !shown.has(id) && byId.has(id) && Date.now() > s.t + REVIEW[Math.min(s.r, 4)] * DAY);
    if (due.length) { const [id, s] = due[0]; s.r++; s.t = Date.now(); keep(); return [byId.get(id), 'From your saved']; }
  }
  const got = navigator.onLine === false && Curio.canRead ? Curio.canRead : () => true; // offline: only stories on this device
  let pool = F.filter(f => free(f) && got(f) && (filter ? inside(f, filter) : !S.off.includes(f.c)));
  if (night() && !filter) { const calm = pool.filter(f => CALM.includes(f.c) && !HARSH.test(f.h + ' ' + (f.s || ''))); if (calm.length) pool = calm; }
  const unseen = pool.filter(f => !S.seen[f.id]); if (unseen.length) pool = unseen;
  if (!pool.length) { if (!shown.size) return null; shown.clear(); return next(); }
  if (filter?.startsWith('ai')) return [pool[0]]; // the AI topics are a course: keep them in order
  if (!filter) {
    let cats = [...new Set(pool.map(f => f.c))];
    if (cats.length > 2) cats = cats.filter(c => !last.includes(c));
    const c = Math.random() < .2 ? roll(cats, () => 1) : roll(cats, c => S.w[c] ?? 1); // 20% exploration
    pool = pool.filter(f => f.c === c); last = [c, last[0]];
  }
  if (n <= 12) { const top = pool.filter(f => f.q === 2); if (top.length) pool = top; } // open strong
  return [roll(pool, f => [1, 2.5, 12][f.q ?? 1] * (f.i && (!Curio.canSee || Curio.canSee(f)) ? 3 : 1))];
}

/* ---------- feed ---------- */
const feed = $('feed');
function saveBtn(f) {
  const b = btn('ic', 'Save', () => toggle(f), icon('save')); b.dataset.save = f.id;
  b.classList.toggle('on', !!S.saved[f.id]); b.setAttribute('aria-pressed', !!S.saved[f.id]); return b;
}
function toggle(f) {
  if (S.saved[f.id]) delete S.saved[f.id]; else { S.saved[f.id] = { t:Date.now(), r:0 }; like(f.c, .5); toast('Saved. It will come back tomorrow.'); }
  document.querySelectorAll(`[data-save="${f.id}"]`).forEach(b => { b.classList.toggle('on', !!S.saved[f.id]); b.setAttribute('aria-pressed', !!S.saved[f.id]); });
  keep(); if (view === 'saved' && inPane()) { saved(); if (!S.saved[f.id]) dropHash(); route(); }
}
async function share(f) {
  const text = `Did you know? ${f.h}`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied'); } }
  catch (e) { if (e.name !== 'AbortError') navigator.clipboard?.writeText(text).then(() => toast('Copied'), () => toast('Could not copy')); }
}
const size = s => s.length > 165 ? 'hook l' : s.length > 115 ? 'hook m' : 'hook';
function card(f, tag) {
  const pic = f.i && el('div', 'pic'); 
  if (pic) { const r = f.i[2] / f.i[3]; pic.style.cssText = `aspect-ratio:${r};width:min(100%,${(r * (f.h.length > 115 ? 27 : 33)).toFixed(1)}vh)`; }
  const body = el('div', 'body', pic, el('div', '', el('div', 'eye', `${tag || 'Did you know'} · ${label(f)}`), el('h2', size(f.h), f.h), f.s && el('p', f.i ? 'sub few' : 'sub', f.s)));
  body.onclick = () => open(f.id);
  const c = el('article', 'card', body, el('div', 'acts',
    btn('more', '', () => open(f.id), 'Read more'),
    btn('ic', 'Show less like this', () => { S.hidden[f.id] = 1; like(f.c, -.4); toast(`Less ${low(f.c)}`); c.nextElementSibling?.scrollIntoView({ behavior:'smooth' }); }, icon('less')),
    btn('ic', 'Share', () => share(f), icon('copy')), saveBtn(f)));
  c.f = f; c.pic = pic; watch.observe(c); near.observe(c); return c;
}
const near = new IntersectionObserver(es => es.forEach(e => { // load a picture just before it is needed
  if (!e.isIntersecting) return; near.unobserve(e.target); const { f, pic } = e.target;
  if (pic) picture(f).then(src => { const im = new Image(); im.alt = ''; im.onload = () => im.classList.add('on'); im.onerror = () => pic.remove(); im.src = src; pic.append(im); }, () => pic.remove());
}), { root:feed, rootMargin:'150% 0px' });
let cur, since = 0;
const watch = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; const now = Date.now(), f = e.target.f;
  if (!f) { if (inPane() && view === 'feed') { dropHash(); blank('Take the guess first. The story opens after you answer.'); } return; }
  if (cur && cur !== f) { const s = (now - since) / 1000; if (s > 7 && s < 90) like(cur.c, .08); else if (s < 1.2) like(cur.c, -.03); }
  const moved = cur !== f; cur = f; since = now; if (inPane() && view === 'feed') { if (moved) dropHash(); follow(f); } S.seen[f.id] = now; const d = new Date().toLocaleDateString('en-CA'); S.days[d] = (S.days[d] || 0) + 1; keep();
  if (feed.lastElementChild && [...feed.children].indexOf(e.target) > feed.children.length - 5) fill(6);
}), { root:feed, threshold:.6 });
function fill(k) { if (asleep) return; for (; k--;) {
  if (night() && !filter && !bonus && n >= NIGHT_CARDS) { asleep = true; feed.append(goodnight()); return; }
  bonus = 0;
  if (!filter && feed.children.length % 7 === 5 && !night() && Curio.quizCard) { const q = Curio.quizCard(); if (q) { feed.append(q); watch.observe(q); continue; } }
  const x = next(); if (!x) { if (!feed.children.length) feed.append(el('p', 'empty', el('b', '', 'Nothing to show'), 'Turn a topic back on in Settings.')); return; } shown.add(x[0].id); feed.append(card(...x)); } }
function reset(c) {
  anchor = null; filter = c; asleep = false; bonus = 0; shown.clear(); last = []; n = 0; cur = null; feed.replaceChildren(); feed.scrollTop = 0; fill(8);
  $('ttl').hidden = !!c; $('clear').hidden = !c; if (c) $('clear').replaceChildren(nameOf(c), icon('x')), $('clear').setAttribute('aria-label', `Leave ${nameOf(c)}, back to For You`);
}
$('clear').onclick = () => reset(null);
addEventListener('keydown', e => {
  if (feed.hidden || $('sheet').open || $('play').open || e.target.closest?.('#pane') || !cur || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const d = { ArrowDown:1, j:1, ArrowUp:-1, k:-1 }[e.key];
  if (d) { e.preventDefault(); feed.scrollBy({ top:d * feed.clientHeight, behavior:'smooth' }); }
  if (e.key === 's') toggle(cur); if (e.key === 'Enter' && e.target === feed) open(cur.id);
});

/* Keep the same card on screen when the window rotates or resizes. */
let anchor = null, tall = 0;
feed.addEventListener('scroll', () => { if (feed.clientHeight === tall) anchor = feed.children[Math.round(feed.scrollTop / (tall || 1))]; }, { passive:true });
new ResizeObserver(() => { const h = feed.clientHeight; if (!h) return; if (tall && h !== tall && anchor?.isConnected) feed.scrollTop = anchor.offsetTop; tall = h; }).observe(feed);

/* ---------- detail sheet; the URL hash is the route, so Back closes it and notifications can open it ---------- */
/* On wide windows the same story element lives in a side pane next to the list; otherwise in the dialog. It is moved, never
   rebuilt, so scroll position and half-written notes survive rotation and resizing. */
const WIDE = matchMedia('(min-width: 840px) and (min-height: 480px)');
let pushed = false, view = 'today', later;
const hashId = () => (location.hash.match(/^#f-(\w+)$/) || [])[1];
const paneView = () => WIDE.matches && (view === 'feed' || (view === 'saved' && !!$('sv').querySelector('[data-id]')) || (view === 'explore' && !!$('ex').querySelector('[data-id]')));
const inPane = () => paneView() && !$('play').open;
function place() {
  const p = inPane(), home = p ? $('pane') : $('sheet'), sh = $('sh');
  document.body.classList.toggle('pane', paneView()); document.body.dataset.view = view;
  if (sh.parentNode !== home) { const y = sh.scrollTop; home.append(sh); sh.scrollTop = y; }
  return p;
}
const dropHash = () => { if (hashId()) history.replaceState(null, '', location.pathname + location.search); };
function open(id) {
  const f = byId.get(id); if (!f) return; like(f.c, .25);
  if (inPane() || $('sheet').open) { pushed = pushed && $('sheet').open; history.replaceState(null, '', '#f-' + id); route(); }
  else if (hashId() === id) route(); else { pushed = true; location.hash = 'f-' + id; }
}
const close = () => { setFull(false); if (pushed) { pushed = false; history.back(); } else { dropHash(); route(); } };
function route() {
  if (/^#(day|boss|guess)$/.test(location.hash)) { const m = location.hash.slice(1); history.replaceState(null, '', location.pathname + location.search); Curio.play?.(m); return; }
  const f = byId.get(hashId()), d = $('sheet'), p = place();
  if (p || !f) { if (d.open) d.close(); }
  if (!f) { if (p) idle(); return; }
  if ($('sh').f !== f.id) render(f);
  if (!p && !d.open) { d.showModal(); $('sh').focus(); }
}
/* The pane follows the card on screen, or the first item of a list, until you pick something yourself. */
function idle() {
  if (view === 'feed') { if (cur) follow(cur); return; }
  const rows = [...$(view === 'saved' ? 'sv' : 'ex').querySelectorAll('[data-id]')];
  if (rows.length && !rows.some(r => r.dataset.id === $('sh').f)) follow(byId.get(rows[0].dataset.id)); else mark();
}
const follow = f => { clearTimeout(later); later = setTimeout(() => { if (inPane() && !hashId() && f && $('sh').f !== f.id) render(f); }, 220); };
const mark = () => document.querySelectorAll('.row[data-id]').forEach(r => r.dataset.id === $('sh').f && inPane() ? r.setAttribute('aria-current', 'true') : r.removeAttribute('aria-current'));
const blank = t => { clearTimeout(later); $('sh').f = null; $('sh').replaceChildren(el('p', 'empty', t)); };
WIDE.addEventListener('change', route);
addEventListener('hashchange', route);
$('sheet').addEventListener('cancel', e => { e.preventDefault(); isFull() ? setFull(false) : close(); });
$('sheet').onclick = e => { if (e.target === $('sheet')) close(); };
const link = (href, a, b) => { const l = el('a', 'row', el('span', 'g', a, b && el('small', '', b)), el('span', 'x', icon('go'))); l.href = href; l.target = '_blank'; l.rel = 'noopener'; l.onclick = e => { if (navigator.onLine === false && Curio.later) { e.preventDefault(); Curio.later(href, a); } }; return l; };
/* Full screen reading, for any window that is wider than a phone. */
const isFull = () => document.body.classList.contains('full');
function full() { const b = btn('ic fs', isFull() ? 'Leave full screen' : 'Read in full screen', () => setFull(!isFull()), icon(isFull() ? 'shrink' : 'grow')); return b; }
function setFull(on) {
  if (on === isFull()) return; const sh = $('sh'), at = sh.scrollTop / Math.max(1, sh.scrollHeight - sh.clientHeight);
  document.body.classList.toggle('full', on); sh.querySelector('.fs')?.replaceWith(full()); sh.scrollTop = at * (sh.scrollHeight - sh.clientHeight);
}
function nextStory() { // the feed is hidden behind a full-screen story, so move it on from here, past any quiz card
  const now = [...feed.children].findIndex(c => c.f === cur); let c = feed.children[now + 1]; while (c && !c.f) c = c.nextElementSibling;
  if (c) { dropHash(); c.scrollIntoView({ behavior:'instant' }); }
}
addEventListener('keydown', e => { if (e.key === 'Escape' && isFull() && !$('sheet').open) setFull(false); });

const whole = s => s.length < 419 ? s : s.slice(0, s.lastIndexOf('. ') + 1) || s + '…'; // long captions were cut to 420 characters
async function render(f) {
  const sh = $('sh'), box = el('div', '', el('p', 'note', 'Loading…'));
  sh.replaceChildren(el('div', 'bar', saveBtn(f), el('b', '', CATS[f.c]), full(), btn('t', '', close, 'Done')), el('h2', 'hook', f.h), box);
  sh.f = f.id; sh.classList.toggle('echo', f === cur); sh.scrollTop = 0; S.seen[f.id] = Date.now(); keep(); mark();
  let d; try { d = await more(f); } catch { if (sh.f === f.id) sh.f = null; box.replaceChildren(el('p', 'note', 'This story is not on your device yet. Connect to the internet and open it again.')); return; }
  if (sh.f !== f.id) return;
  const out = [];
  if (f.i) try { const im = new Image(); im.onerror = () => im.parentElement?.remove(); im.src = await picture(f); im.width = f.i[2]; im.height = f.i[3]; im.alt = d.alt || ''; out.push(el('figure', 'main', im, d.cap && el('figcaption', '', whole(d.cap)))); } catch {}
  if (sh.f !== f.id) return;
  const wiki = f.c === 'ai' && d.wk?.length ? [{ h:`Background: ${f.t.replace(/ \(.*\)$/, '')}` }, ...d.wk] : [];
  for (const b of [...(d.x || [{ t:d.p }]), ...wiki]) {
    if (b.h) out.push(el('h2', '', b.h));
    else if (b.i) { // reserve the space first, then fill in, so the text never jumps
      const im = new Image(b.i[2], b.i[3]); im.alt = b.alt || ''; out.push(el('figure', '', im, b.cap && el('figcaption', '', whole(b.cap))));
      picture(b).then(src => im.src = src, () => im.parentElement?.remove());
    } else { const at = b.t.indexOf(f.h), p = el('p', 't'); if (at < 0) p.append(b.t); else p.append(b.t.slice(0, at), el('strong', '', f.h), b.t.slice(at + f.h.length)); out.push(p); }
  }
  const note = el('textarea'); note.id = 'note'; note.placeholder = 'Add your own notes'; note.setAttribute('aria-label', 'Your notes'); note.value = S.notes[f.id] || '';
  note.oninput = () => { if (note.value.trim()) S.notes[f.id] = note.value; else delete S.notes[f.id]; keep(); };
  out.push(note);
  if (f.c !== 'fresh') {
    const part = F.filter(x => x.c === f.c && x.k === f.k), here = part.indexOf(f);
    const rel = f.c === 'ai' ? [...part.slice(here + 1), ...part.slice(0, here)].slice(0, 6) : part.filter(x => x.id !== f.id).sort((a, b) => (b.t === f.t) - (a.t === f.t) || !!b.i - !!a.i).slice(0, 6);
    if (rel.length) out.push(el('h2', '', 'Keep going'), el('div', 'grp', ...rel.map(row)));
    if (f.c === 'ai') out.push(el('h2', '', 'Source'), el('div', 'grp', d.src && link(d.src[0], d.src[1]), d.u && link(d.u, f.t, 'Wikipedia, CC BY-SA 4.0')),
      el('p', 'note', `The opening was written for Curio in December 2026 by Claude, an AI made by Anthropic${wiki.length ? '. The background is from Wikipedia' : ''}. AI moves fast, so check anything you plan to rely on.`));
    else out.push(el('h2', '', 'Source'), el('div', 'grp', link(d.u, d.s, `${d.b}, OpenStax`), link('https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(f.t), 'Look it up on Wikipedia', f.t)),
      el('p', 'note', 'Text and figure from OpenStax, free at openstax.org, under CC BY-NC-SA 4.0 (Physics: CC BY 4.0). Figures quoted for recent years can go out of date.'));
  } else out.push(el('h2', '', 'Source'), el('div', 'grp', link(f.u, f.t, 'Wikipedia, CC BY-SA 4.0')));
  const nx = btn('cta nx', '', nextStory, 'Next fact'); out.push(nx);
  if (sh.f === f.id) box.replaceChildren(...out);
}

/* ---------- lists ---------- */
const row = f => { const b = btn('row', '', () => open(f.id), el('span', 'g', f.h, el('small', '', label(f))), el('span', 'x', icon('go'))); b.dataset.id = f.id; return b; };
function explore() {
  const q = $('q').value.trim().toLowerCase(), box = $('ex');
  if (q.length > 1) {
    const words = q.split(/\s+/), hit = F.filter(f => { const t = (f.h + ' ' + f.t).toLowerCase(); return words.every(w => t.includes(w)); });
    box.replaceChildren(hit.length ? el('div', 'grp', ...hit.slice(0, 60).map(row)) : el('p', 'empty', el('b', '', 'No results'), 'Try a broader word.')); route(); return;
  }
  const map = Object.keys(CATS).map(c => { const l = F.filter(f => f.c === c); return { c, all:l.length, seen:l.filter(f => S.seen[f.id]).length, known:l.filter(f => S.quiz[f.id]?.box > 0).length }; }).filter(m => m.all);
  const gap = map.filter(m => m.c !== 'fresh' && !S.off.includes(m.c)).sort((a, b) => a.seen / a.all - b.seen / b.all)[0], total = map.reduce((t, m) => t + m.seen, 0);
  const course = [...new Set(F.filter(f => f.c === 'ai').map(f => f.k))].map(k => { const l = F.filter(f => f.c === 'ai' && f.k === k), n = l.filter(f => S.seen[f.id]).length;
    return btn('row', '', () => { reset('ai/' + k); go('feed'); }, el('span', 'g', k, el('small', '', `${n} of ${l.length} read`)), el('span', 'x', icon('go'))); });
  box.replaceChildren(el('div', 'grp map', ...map.map(m => {
    const pc = m.seen / m.all * 100, bar = el('i', 'pbar', el('b')); bar.firstChild.style.width = Math.max(pc, m.seen ? 1.5 : 0) + '%';
    return btn('row', '', () => { reset(m.c); go('feed'); }, el('span', 'g', CATS[m.c], bar, el('small', '', `${m.seen} of ${m.all} read${m.known ? `, ${m.known} recalled` : ''}`)), el('span', 'd', pc && pc < 1 ? '<1%' : Math.round(pc) + '%'), el('span', 'x', icon('go'))); })),
    el('p', 'note', total > 9 && gap ? `Your biggest gap is ${low(gap.c)}. Recalled means you answered a question about it correctly.` : 'Each topic fills in as you read. Your gaps will show up here.'),
    course.length ? el('h2', '', 'Learn AI, part by part') : '', course.length ? el('div', 'grp map', ...course) : '');
  if (view === 'explore') route();
}
$('q').oninput = explore;
function saved() {
  const l = Object.entries(S.saved).sort((a, b) => b[1].t - a[1].t).map(([id]) => byId.get(id)).filter(Boolean);
  const notes = Object.keys(S.notes).filter(id => !S.saved[id]).map(id => byId.get(id)).filter(Boolean);
  const ev = Object.entries(S.events).map(([k, e]) => Curio.eventRow(k, e, saved));
  const lt = Curio.laterRows?.(saved) || [];
  $('sv').replaceChildren(...(l.length || notes.length || ev.length || lt.length ? [l.length ? el('div', 'grp', ...l.map(row)) : null, notes.length ? el('h2', '', 'With your notes') : null, notes.length ? el('div', 'grp', ...notes.map(row)) : null, ev.length ? el('h2', '', 'From On this day') : null, ev.length ? el('div', 'grp', ...ev) : null, lt.length ? el('h2', '', 'Links to open when online') : null, lt.length ? el('div', 'grp', ...lt) : null].filter(Boolean)
    : [el('p', 'empty', el('b', '', 'Nothing saved yet'), 'Save a fact and it returns to your feed after 1, 3, 7 and 21 days, so it sticks.')]));
}
function streak() { let k = 0, d = new Date(); const key = () => d.toLocaleDateString('en-CA'); if (!S.days[key()]) d.setDate(d.getDate() - 1); while (S.days[key()]) { k++; d.setDate(d.getDate() - 1); } return k; }

/* ---------- settings and notifications ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let reg = null, code = '';
const pushOk = () => reg && 'PushManager' in window && 'Notification' in window;
async function pushCode() { // makes the sender key on this device; one code holds everything the sender needs
  let k = null; try { k = JSON.parse(localStorage.getItem('curio.push')); } catch {}
  if (!k) {
    const pair = await crypto.subtle.generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign', 'verify']);
    k = { pub:b64(await crypto.subtle.exportKey('raw', pair.publicKey)), priv:(await crypto.subtle.exportKey('jwk', pair.privateKey)).d };
    localStorage.setItem('curio.push', JSON.stringify(k)); await (await reg.pushManager.getSubscription())?.unsubscribe();
  }
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:un64(k.pub) });
  return JSON.stringify({ ...k, sub, want:S.push, tz:Intl.DateTimeFormat().resolvedOptions().timeZone, quiet:S.quiet });
}
const TYPES = { facts:['Did you know?', 'A fact in the morning, at lunch and in the evening'], day:['On this day', 'Replaces the morning fact'], boss:['Boss round', 'Sunday evening, when a new one is ready'] };
async function want(type, on) {
  S.push[type] = on; keep();
  if (on && Notification.permission !== 'granted') { if (await Notification.requestPermission() !== 'granted') { S.push[type] = false; keep(); settings(); return; } }
  try { if (Object.values(S.push).some(Boolean)) { code = await pushCode(); toast('Copy your new code to GitHub'); } else await stop(); }
  catch (e) { console.error(e); S.push[type] = false; toast('Could not turn on notifications'); } settings();
}
async function stop() { S.push = {}; code = ''; keep(); await (await reg.pushManager.getSubscription())?.unsubscribe(); toast('Notifications are off'); settings(); }
let installer = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if (!$('you').hidden) settings(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const toggleRow = (id, a, b, on, fn) => { const i = el('input', 'sw'); i.type = 'checkbox'; i.id = id; i.checked = !!on; i.onchange = () => fn(i.checked); const l = el('label', 'row', el('span', 'g', a, b && el('small', '', b)), i); l.htmlFor = id; return l; };
async function test() { const l = F.filter(f => f.q === 2), f = l[Math.random() * l.length | 0]; await reg.showNotification('Did you know?', { body:f.h, icon:'icon-192.png', data:{ path:'./#f-' + f.id } }); }
function settings() {
  const total = F.filter(f => S.seen[f.id]).length, days = streak(), out = [];
  const stat = (a, b) => el('div', 'row', el('span', 'g', a), el('span', 'd', b));
  out.push(el('div', 'grp', stat('Facts seen', `${total.toLocaleString()} of ${F.length.toLocaleString()}`), stat('Day streak', String(days)), stat('Saved', String(Object.keys(S.saved).length))));
  out.push(el('h2', '', 'Notifications'));
  if (!pushOk()) out.push(el('div', 'grp', el('div', 'row', el('span', 'g', 'Not available here'))), el('p', 'note', 'Notifications need the installed app: open Curio from its own web address, add it to your Home Screen, then open it from there.'));
  else if (Notification.permission === 'denied') out.push(el('div', 'grp', el('div', 'row', el('span', 'g', 'Blocked'))), el('p', 'note', 'Curio cannot ask again. Allow notifications for Curio in your phone’s Settings, then come back.'));
  else {
    const any = Object.values(S.push).some(Boolean), hour = (id, k, label) => { const s = el('select', 'yr', ...Array.from({ length:24 }, (_, h) => { const o = el('option', '', String(h).padStart(2, '0') + ':00'); o.value = h; return o; })); s.id = id; s.setAttribute('aria-label', label); s.value = S.quiet[k]; s.onchange = async () => { S.quiet[k] = +s.value; keep(); if (code) { code = await pushCode(); toast('Copy your new code to GitHub'); } }; return s; };
    out.push(el('div', 'grp', toggleRow('n-all', 'Allow notifications', any ? `On for this device` : 'Your phone will ask you to confirm', any, on => on ? want('facts', true) : stop())));
    if (any) out.push(el('div', 'grp gap', ...Object.entries(TYPES).map(([k, [a, b]]) => toggleRow('n-' + k, a, b, S.push[k], on => want(k, on))),
      ...(code ? [btn('row act', '', test, 'Send a test'), btn('row act', '', () => navigator.clipboard.writeText(code).then(() => toast('Code copied'), () => toast('Could not copy')), 'Copy my notification code'), el('div', 'row', el('span', 'g', 'Quiet from'), hour('qa', 0, 'Quiet from')), el('div', 'row', el('span', 'g', 'Until'), hour('qb', 1, 'Quiet until'))] : [])));
    out.push(
      el('p', 'note', code ? 'Save the code on GitHub as a repository secret named PUSH (Settings, Secrets and variables, Actions). Copy it again whenever you change these switches. Treat it like a password.' : 'A fact in the morning, at lunch and in the evening. Never more than three a day, and none in your quiet hours.'));
  }
  if (reg && !installed()) out.push(el('h2', '', 'Install'), el('div', 'grp', installer ? btn('row act', '', async () => { installer.prompt(); await installer.userChoice; installer = null; settings(); }, 'Install Curio') : el('div', 'row', el('span', 'g', 'Add to Home Screen', el('small', '', 'On iPhone: tap Share in Safari, then Add to Home Screen.')))));
  const by = el('input', 'yr'); by.type = 'number'; by.inputMode = 'numeric'; by.id = 'birth'; by.placeholder = 'Year'; by.value = S.birth || ''; by.onchange = () => { const y = +by.value; S.birth = y > 1900 && y <= new Date().getFullYear() ? y : 0; by.value = S.birth || ''; keep(); };
  const bl = el('label', 'row', el('span', 'g', 'Birth year', el('small', '', 'Marks events before your time. Stays on this device.')), by); bl.htmlFor = 'birth';
  if (reg && 'caches' in window && Curio.offlineSection) out.push(el('h2', '', 'Offline'), Curio.offlineSection());
  out.push(el('h2', '', 'Extras'), el('div', 'grp', toggleRow('night', '3 am mode', 'Midnight to 5 am: amber colours, calmer facts, and goodnight after 15', S.night, on => { S.night = on; keep(); dusk(); reset(null); }), bl));
  out.push(el('h2', '', 'Topics in your feed'), el('div', 'grp', ...Object.keys(CATS).filter(c => F.some(f => f.c === c)).map(c => {
    const i = el('input', 'sw'); i.type = 'checkbox'; i.id = 'sw-' + c; i.checked = !S.off.includes(c);
    i.onchange = () => { S.off = i.checked ? S.off.filter(x => x !== c) : [...S.off, c]; keep(); reset(null); };
    const l = el('label', 'row', el('span', 'g', CATS[c]), i); l.htmlFor = i.id; return l; })));
  let armed = false; const rs = btn('row act', '', () => { if (!armed) { armed = true; rs.textContent = 'Tap again to reset'; return; } S.w = {}; S.hidden = {}; keep(); reset(null); settings(); toast('Recommendations reset'); }, 'Reset recommendations');
  out.push(el('h2', '', 'Feed'), el('div', 'grp', rs), el('p', 'note', 'The feed learns from what you open, save, linger on and skip. It stays on this device. One card in five ignores it, so you keep finding new things.'));
  const secs = []; for (const x of out) { if (x.tagName === 'H2' || !secs.length) secs.push(el('section')); secs.at(-1).append(x); }
  $('st').replaceChildren(...secs);
}
function go(v) {
  if (view !== v) dropHash(); view = v; setFull(false);
  for (const id of ['today', 'feed', 'explore', 'saved', 'you']) $(id).hidden = id !== v; $('top').hidden = v !== 'feed';
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  ({ explore, saved, you:settings, today:() => Curio.today?.() })[v]?.(); route(); if (v === 'feed') feed.focus({ preventScroll:true });
}
document.querySelectorAll('nav button').forEach(b => b.onclick = () => { if (b.dataset.v === 'feed' && !feed.hidden) reset(null); go(b.dataset.v); });
$('sheet').addEventListener('close', () => { if (view === 'saved') { saved(); route(); } });
$('play').addEventListener('close', () => route());

/* ---------- shared with play.js ---------- */
const Curio = window.Curio = { S, CATS, low, label, $, el, btn, icon, toast, keep, load, more, picture, open, saveBtn, toggleRow, like, night, reset, go, HARSH, roll, facts:() => F, get:id => byId.get(id) };

/* ---------- start ---------- */
(async () => {
  try { F = await load('data/facts.json'); } catch { $('load').textContent = 'The facts could not load. Check your connection and reopen Curio.'; return; }
  try { F = F.concat((await load('data/fresh.json')).map(f => ({ ...f, c:'fresh', q:2 }))); } catch {}
  byId = new Map(F.map(f => [f.id, f])); dusk(); reset(null); go('today'); Curio.ready?.(); setInterval(dusk, 60000);
  if ('serviceWorker' in navigator) try {
    const r = await navigator.serviceWorker.register('sw.js').catch(async e => { const old = await navigator.serviceWorker.getRegistration(); if (old) return old; throw e; }), offer = () => { if (r.waiting && navigator.serviceWorker.controller) $('upd').hidden = false; };
    offer(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', offer));
    $('upd').onclick = () => { flush(); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once:true }); r.waiting?.postMessage('update'); };
    reg = await navigator.serviceWorker.ready;
    navigator.serviceWorker.addEventListener('message', e => { if (e.data?.open) location.hash = e.data.open.split('#')[1] || ''; });
    if (window.Notification?.permission === 'granted' && Object.values(S.push).some(Boolean)) code = await pushCode();
    if (!$('you').hidden) settings();
    Curio.startOffline?.();
  } catch (e) { console.info('Offline and notifications unavailable here:', e.message); }
  navigator.storage?.persist?.().catch(() => {});
})();
}

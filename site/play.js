/* Curio: the Today screen and the modes that open from it. Uses the helpers app.js shares as window.Curio. */
{
const { S, CATS, low, label, $, el, btn, icon, toast, keep, load, more, picture, open, saveBtn, like, night, HARSH, roll, facts, get } = Curio;
const dlg = $('play'), box = $('pl'), DAY = 864e5;
const today = () => new Date().toLocaleDateString('en-CA');
const pick = l => l[Math.random() * l.length | 0], mix = l => { l = [...l]; for (let i = l.length; i > 1;) { const j = Math.random() * i-- | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const show = (...k) => { box.replaceChildren(...k.filter(Boolean)); $('ps').scrollTop = 0; };
const mid = (...k) => el('div', 'mid', ...k), ctas = (...k) => el('div', 'ctas', ...k);
const cta = (t, fn, two) => btn(two ? 'cta two' : 'cta', '', fn, t);
const seg = (names, on, fn, label) => { const s = el('div', 'seg', ...names.map((t, i) => { const b = btn('', '', () => { [...s.children].forEach((x, j) => x.setAttribute('aria-pressed', i === j)); fn(i); }, t); b.setAttribute('aria-pressed', i === on); return b; })); s.setAttribute('role', 'group'); s.setAttribute('aria-label', label); return s; };
let Q = [], LINKS = new Map(), leave = null, run = 0; // run changes whenever a mode starts or closes, so late callbacks can tell
const start = title => { S.days[today()] ||= 1; keep(); leave?.(); leave = null; run++; $('pt').textContent = title; if (!dlg.open) dlg.showModal(); $('ps').focus(); return run; };
$('px').onclick = () => dlg.close();
dlg.addEventListener('close', () => { leave?.(); leave = null; run++; box.replaceChildren(); if (!$('today').hidden) Curio.today(); });
const pic = (f, cls = '') => { if (!f.i) return null; const d = el('div', 'pic ' + cls), r = f.i[2] / f.i[3]; d.style.cssText = `aspect-ratio:${r};width:min(100%,${(r * 28).toFixed(1)}vh)`; picture(f).then(s => { const i = new Image(); i.alt = ''; i.onload = () => i.classList.add('on'); i.onerror = () => d.remove(); i.src = s; d.append(i); }, () => d.remove()); return d; };

/* ---------- questions ---------- */
const LEVELS = ['Easy', 'Curious', 'Mind-blowing'], SURE = ['Guessing', 'Fairly sure', 'Certain'];
const num = s => +String(s).replace(/,/g, ''), fmt = v => (+v).toLocaleString('en-GB', { maximumFractionDigits:1 });
const RANKS = [[0, 'Rookie'], [10, 'Curious'], [30, 'Scholar'], [70, 'Genius'], [120, 'Sage']];
const mastered = () => Object.values(S.quiz).filter(q => q.box > 1).length; // right on two different days
const rank = () => { const m = mastered(), i = RANKS.findLastIndex(r => m >= r[0]); return { name:RANKS[i][1], m, next:RANKS[i + 1] }; };
function options(q, level) { // wrong answers sit closer to the truth as the level rises
  if (q.k === 'c') return mix(q.o);
  const v = num(q.a), dec = (String(q.a).split('.')[1] || '').length, year = q.k === 'y', pct = /^ ?(%|percent)/.test(q.q.split('____')[1]);
  const w = year ? [[-300, -150, 150, 300], [-90, -45, 45, 90], [-24, -12, 12, 24]][level].map(d => v + d) : [[.2, .4, 2.5, 5], [.5, .7, 1.4, 2], [.8, .9, 1.1, 1.2]][level].map(m => v * m);
  const sig = String(q.a).replace(/[^\d]/g, '').replace(/^0+|0+$/g, '').length || 1, seen = new Set([v]), out = [];
  for (const x of mix(w)) { let y = year ? Math.round(x) : +(+x.toPrecision(Math.max(sig, 2))).toFixed(dec); if (pct && y >= 100) y = +((v + 100) / 2).toFixed(dec); if (y > 0 && !seen.has(y)) { seen.add(y); out.push(y); } }
  const comma = q.a.includes(',') || !year && v >= 1e4;
  return [...out.slice(0, 3), v].sort((a, b) => a - b).map(y => y === v ? q.a : comma ? y.toLocaleString('en-GB') : y.toFixed(dec));
}
function mark(q, ok) { // spaced: a miss returns tomorrow, a hit waits longer each time
  const s = S.quiz[q.f] ??= { r:0, w:0, box:0, t:0 }, fresh = Date.now() - s.t > .6 * DAY;
  if (ok) { s.r++; if (fresh || !s.box) s.box++; } else { s.w++; s.box = 0; }
  s.t = Date.now(); s.due = s.t + (ok ? [1, 1, 4, 10, 30][Math.min(s.box, 4)] : 1) * DAY; S.seen[q.f] ||= Date.now();
  like(get(q.f).c, ok ? .1 : .05); keep();
}
/* Draws one question. Resolves with { ok, off } after the answer is locked in, and leaves the result on screen. */
const ask = (q, { level = 1, sure = true, timer = false, head, bar }) => new Promise(done => {
  const f = get(q.f), me = run, slide = q.k === 's'; let val = null, conf = null, out = false;
  const lock = cta(timer ? 'Lock in' : 'Lock in my guess', () => finish()); lock.disabled = true;
  const check = () => lock.disabled = (!slide && val === null) || (sure && conf === null);
  let input;
  if (slide) {
    const span = q.hi - q.lo, step = span <= 20 ? .1 : span > 5e4 ? 1000 : span > 5000 ? 100 : 1;
    val = +(q.lo + span * (.3 + Math.random() * .4)).toFixed(1); val = Math.round(val / step) * step;
    const big = el('span', '', fmt(val)), r = el('input'); Object.assign(r, { type:'range', min:q.lo, max:q.hi, step, value:val, id:'gs' }); r.setAttribute('aria-label', `Your guess, in ${q.u}`);
    r.oninput = () => { val = +r.value; big.textContent = fmt(val); };
    input = el('div', '', el('div', 'big', big, el('small', '', q.u)), r);
  } else { const os = options(q, level); input = el('div', 'opts', ...os.map(o => { const b = btn('opt', '', () => { val = o; [...input.children].forEach(x => x.setAttribute('aria-pressed', x === b)); check(); }, o); b.setAttribute('aria-pressed', false); return b; })); }
  check();
  const clock = timer ? el('div', 'tmr', el('b')) : null; let t = timer && setTimeout(() => { if (me === run && !out) finish(true); }, 25000);
  show(bar, clock, mid(el('div', '', el('div', 'eye', head || CATS[f.c]), el('h2', size(q.q), q.q.replace('____', '\u2009____\u2009'))), input, sure ? el('div', '', el('div', 'lbl', 'How sure are you?'), seg(SURE, -1, i => { conf = i; check(); }, 'How sure are you?')) : null), ctas(lock));
  function finish(late) {
    if (out || me !== run) return; out = true; clearTimeout(t); clock?.remove();
    const off = slide ? Math.abs(val - q.a) / (q.hi - q.lo) : null, ok = !late && (slide ? off <= [.12, .07, .035][level] : val === q.a);
    mark(q, ok); if (sure && conf !== null) { S.qs.conf[conf][0]++; if (ok) S.qs.conf[conf][1]++; }
    let res;
    if (slide) {
      const at = v => Math.min(100, Math.max(0, (v - q.lo) / (q.hi - q.lo) * 100)), y = el('span', 'you'), a = el('span', 'ans'), n = el('span', '', fmt(val)); y.style.left = a.style.left = at(val) + '%';
      const ly = el('em', 'ey', 'You'), la = el('em', 'ea', 'Answer'); const edge = v => Math.min(93, Math.max(5, at(v))) + '%'; ly.style.left = edge(val); la.style.left = edge(q.a);
      requestAnimationFrame(() => requestAnimationFrame(() => a.style.left = at(q.a) + '%'));
      const t0 = performance.now(), from = val, tick = now => { const p = Math.min(1, (now - t0) / 700), e = 1 - (1 - p) ** 3; n.textContent = fmt(p < 1 ? Math.round(from + (q.a - from) * e) : q.a); if (p < 1) requestAnimationFrame(tick); };
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) n.textContent = fmt(q.a); else requestAnimationFrame(tick);
      res = el('div', '', el('div', 'big', n, el('small', '', q.u)), el('div', 'track', y, a, ly, la));
    } else { res = input; [...input.children].forEach(b => { b.disabled = true; if (b.textContent === q.a) b.classList.add('yes'); else if (b.textContent === val) b.classList.add('no'); }); }
    const word = late ? 'Out of time.' : ok ? (off !== null && off < .01 ? 'Spot on.' : pick(['You got it.', 'Correct.', 'Nicely done.'])) : off > .4 ? 'You were way off.' : off !== null && off < .15 ? 'So close.' : 'Not this time.';
    done({ ok, off, el:mid(el('div', 'verdict', word), res, el('div', '', el('p', 'sub', f.h))) });
  }
});
const size = s => s.length > 130 ? 'hook l' : s.length > 90 ? 'hook m' : 'hook';
let recent = [];
function nextQ() {
  const now = Date.now(), ok = Q.filter(q => q.k !== 'r' && !recent.includes(q.f));
  const due = ok.filter(q => S.quiz[q.f]?.due < now), missed = due.filter(q => !S.quiz[q.f].box), fresh = ok.filter(q => !S.quiz[q.f]);
  const l = missed.length && Math.random() < .5 ? missed : due.length && Math.random() < .3 ? due : fresh.length ? fresh : ok;
  const q = roll(l, q => 'sc'.includes(q.k) ? 4 : 1); recent = [...recent.slice(-25), q.f]; return q;
}
async function guess(first) {
  const me = start('Guess first'); let k = 0, right = 0;
  for (let q = first || nextQ(); ; q = nextQ()) {
    k++; const again = S.quiz[q.f]?.w && !S.quiz[q.f].box;
    const bar = seg(LEVELS, S.diff, i => { S.diff = i; keep(); recent.pop(); guess(q); }, 'Difficulty');
    const r = await ask(q, { level:S.diff, bar, head:again ? `${CATS[get(q.f).c]} · You missed this before` : `${CATS[get(q.f).c]} · Question ${k}` });
    const s = S.qs; s.n++; if (r.ok) { right++; s.ok++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
    const d = today(), top = Math.max(0, ...Object.values(s.day)), now = s.day[d] = (s.day[d] || 0) + (r.ok ? 1 : 0); keep();
    const line = [r.ok && s.streak > 1 && `${s.streak} in a row`, r.ok && s.streak === s.best && s.best > 3 && 'your longest run', now > top && top > 2 && 'most correct in one day', !r.ok && 'You will see this one again tomorrow'].filter(Boolean).join(' · ');
    await new Promise(go => show(r.el, line ? el('p', 'note', line) : null, ctas(cta('Next question', go), cta('Read the story', () => open(q.f), true))));
    if (me !== run) return;
  }
}
Curio.quizCard = () => { // a question in the feed; the answer stays hidden until you play
  if (!Q.length) return null; const q = nextQ(), f = get(q.f), c = el('article', 'card', el('div', 'body', el('div', '', el('div', 'eye', `Your turn · ${CATS[f.c]}`), el('h2', size(q.q), q.q))), el('div', 'acts', btn('more', '', () => guess(q), 'Take a guess')));
  c.querySelector('.body').onclick = () => guess(q); return c;
};

/* ---------- boss round ---------- */
const week = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toLocaleDateString('en-CA'); }; // a new round every Sunday
function boss() {
  start('Boss round'); const B = S.boss, all = Q.filter(q => q.k !== 'r'), mine = all.filter(q => S.seen[q.f] > Date.now() - 7 * DAY), r = rank(); let timed = B.timed ?? true;
  show(mid(el('div', '', el('div', 'eye', B.week === week() ? `This week’s best: ${B.score} of 17` : 'A new round is ready'), el('h2', 'hook', '15 questions. No hints. They get harder.'),
    el('p', 'sub', `${Math.min(15, mine.length)} come from facts you met this week${mine.length < 15 ? ', the rest are new to you' : ''}. The last one is worth three points.`)),
    el('div', 'grp', (() => { const i = el('input', 'sw'); i.type = 'checkbox'; i.id = 'bt'; i.checked = timed; i.onchange = () => { timed = B.timed = i.checked; keep(); }; const l = el('label', 'row', el('span', 'g', '25 seconds each'), i); l.htmlFor = 'bt'; return l; })(),
      el('div', 'row', el('span', 'g', `Rank: ${r.name}`, el('small', '', r.next ? `Recall ${r.next[0] - r.m} more facts on two different days to reach ${r.next[1]}` : 'The highest rank'))))),
    ctas(cta('Begin', () => fight([...mix(mine), ...mix(all.filter(q => !mine.includes(q)))].slice(0, 15), timed))));
}
async function fight(qs, timer) {
  const me = start('Boss round'); let pts = 0; const miss = [];
  qs = [...qs].sort((a, b) => 'csby'.indexOf(a.k) - 'csby'.indexOf(b.k));
  for (const [i, q] of qs.entries()) {
    const last = i === qs.length - 1, r = await ask(q, { level:i / 5 | 0, sure:false, timer, head:last ? 'Final question · three points' : `Question ${i + 1} of ${qs.length} · ${LEVELS[i / 5 | 0]}` });
    if (r.ok) pts += last ? 3 : 1; else miss.push(q);
    await new Promise(go => show(r.el, ctas(cta(last ? 'See your result' : 'Next', go)))); if (me !== run) return;
  }
  const B = S.boss, w = week(), best = B.week !== w || pts > B.score; if (best) { B.score = pts; B.week = w; } B.top = Math.max(B.top || 0, pts); keep(); const r = rank();
  show(mid(el('div', '', el('div', 'eye', `${r.name} · best ever ${B.top} of 17`), el('div', 'big', String(pts), el('small', '', 'of 17')), el('p', 'sub', pts > 14 ? 'Almost nothing got past you.' : pts > 9 ? 'You held on to most of this week.' : 'Good. Now you know exactly what to look at again.')),
    miss.length ? el('div', '', el('div', 'lbl', 'Worth another look'), el('div', 'grp', ...miss.map(q => btn('row', '', () => open(q.f), el('span', 'g', get(q.f).h), el('span', 'x', icon('go')))))) : null), ctas(cta('Done', () => dlg.close())));
}

/* ---------- real or fake ---------- */
async function fake() {
  const me = start('Real or fake'); let bag = [];
  while (me === run) {
    if (!bag.length) bag = mix(Q.filter(q => q.k === 'r' || q.k === 'b'));
    const q = bag.pop(), f = get(q.f), wrong = q.k === 'r' ? q.w : f.h.replace(q.a, options(q, 0).find(o => o !== q.a)); let row;
    if (wrong === f.h) continue;
    const ok = await new Promise(res => { row = el('div', 'opts', ...mix([f.h, wrong]).map(t => { const b = btn('opt', '', () => { [...row.children].forEach(x => { x.disabled = true; x.classList.add(x.textContent === f.h ? 'yes' : 'no'); }); res(t === f.h); }, t); return b; }));
      show(mid(el('div', '', el('div', 'eye', CATS[f.c]), el('h2', 'hook', 'Only one of these is true.')), row)); });
    if (me !== run) return;
    const s = S.qs; s.fn++; if (ok) { s.fok++; s.fs++; s.fbest = Math.max(s.fbest, s.fs); } else s.fs = 0; S.seen[f.id] = Date.now(); keep();
    await new Promise(go => show(mid(el('div', 'verdict', ok ? pick(['Sharp.', 'Right.', 'Not fooled.']) : 'That one was fake.'), row, f.s && el('p', 'sub', f.s)),
      el('p', 'note', `Sharp mind: ${s.fs} in a row, best ${s.fbest}. You are right ${Math.round(s.fok / s.fn * 100)}% of the time.`), ctas(cta('Next', go), cta('Read the story', () => open(f.id), true))));
  }
}

/* ---------- surprise me ---------- */
const ODD = /\b(strange\w*|bizarre|venom\w*|poison\w*|only|surpris\w*|remarkabl\w*|amazing\w*|unusual|myster\w*|secret|dream\w*|ghost|soul|gods?|legend|survive|million|billion|never|accident\w*|gold|tomb|mumm\w*|cannibal\w*|zombie|explo\w*|spider\w*|snake\w*|naked|bone\w*)\b/gi;
const odd = f => (f.h.match(ODD) || []).length + (f.q || 0);
function surprise(depth = 0) {
  start('Surprise me'); let l = facts().filter(f => (!Curio.canRead || Curio.canRead(f)) && !S.seen[f.id] && !S.hidden[f.id] && !S.off.includes(f.c)); if (!l.length) l = facts();
  const fun = l.filter(f => f.q && !HARSH.test(f.h) && !/bleed|hematoma|patient|symptom|syndrome|tissue|percent of/i.test(f.h)); if (fun.length > 30) l = fun;
  if (!depth) { const c = Object.keys(CATS).map(c => [c, l.filter(f => f.c === c).length / (facts().filter(f => f.c === c).length || 1)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3); const w = pick(c)[0]; l = l.filter(f => f.c === w); }
  const f = pick([...l].sort((a, b) => odd(b) - odd(a)).slice(0, Math.max(4, 40 - depth * 10))); S.seen[f.id] = Date.now(); keep();
  show(mid(pic(f), el('div', '', el('div', 'eye', depth ? `Weirder · ${CATS[f.c]}` : `From a topic you rarely open · ${CATS[f.c]}`), el('h2', size(f.h), f.h), f.s && el('p', 'sub few', f.s))),
    ctas(cta(depth > 2 ? 'Even weirder' : 'Make it weirder', () => surprise(depth + 1)), cta('Read the story', () => open(f.id), true)));
  let last = 0; const shake = e => { const a = e.accelerationIncludingGravity; if (a && Math.hypot(a.x, a.y, a.z) > 27 && Date.now() - last > 1200 && !$('sheet').open) { last = Date.now(); surprise(0); } };
  addEventListener('devicemotion', shake); leave = () => removeEventListener('devicemotion', shake);
}
const allowShake = () => { try { return DeviceMotionEvent.requestPermission?.().catch(() => {}); } catch {} };

/* ---------- rabbit hole ---------- */
function rabbit(from) {
  start('Rabbit hole'); const path = [];
  const step = (f, via) => {
    path.push({ f, via }); S.seen[f.id] = Date.now(); keep(); const been = new Set(path.map(p => p.f.id));
    const doors = (LINKS.get(f.id) || []).map(([id, w]) => [get(id), w]).filter(([g]) => g && !been.has(g.id));
    if (doors.length < 2) { const g = pick(facts().filter(x => LINKS.has(x.id) && !been.has(x.id) && x.c !== f.c && x.q)); if (g) doors.push([g, null]); }
    show(mid(pic(f), el('div', '', el('div', 'eye', `Step ${path.length} · ${CATS[f.c]}`), el('h2', size(f.h), f.h), f.s && el('p', 'sub few', f.s), btn('more act', '', () => open(f.id), 'Read the story')),
      el('div', '', el('div', 'lbl', 'Where next?'), el('div', 'opts', ...doors.map(([g, w]) => btn('opt', '', () => step(g, w), w ? `${w[0].toUpperCase() + w.slice(1)}, into ${low(g.c)}` : `A leap into ${low(g.c)}`))))),
      path.length > 1 ? ctas(cta('Climb out', () => end(), true)) : null);
  };
  const end = () => show(el('div', '', el('div', 'eye', `${path.length} steps · ${new Set(path.map(p => p.f.c)).size} topics`), el('h2', 'hook', 'Look where your curiosity took you.')),
    el('ol', 'path', ...path.map(p => el('li', '', el('small', '', p.via ? `${CATS[p.f.c]}, through “${p.via}”` : CATS[p.f.c]), btn('', '', () => open(p.f.id), p.f.h)))), ctas(cta('Go down another', () => rabbit()), cta('Done', () => dlg.close(), true)));
  step(from || pick(facts().filter(f => f.q && (LINKS.get(f.id) || []).length > 2 && (!night() || !HARSH.test(f.h)))));
}

/* ---------- listen ---------- */
const PATHS = { play:'M8 5.5v13l11-6.5z', pause:'M7.5 6v12h2.5V6zM14 6v12h2.5V6z', next:'M6 6l8 6-8 6zM17.5 6v12', back:'M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4' };
const glyph = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', PATHS[n]); s.append(p); return s; };
const SPEED = [.75, 1, 1.25, 1.5, 2], NAP = [0, 10, 20, 30];
function listen() {
  const me = start('Listen'), syn = window.speechSynthesis;
  if (!syn) return show(el('p', 'empty', el('b', '', 'No voice on this device'), 'Your browser does not offer text to speech.'));
  let cat = '', f, parts = [], i = 0, on = false, turn = 0, count = 0, off = 0, lockScr, rate = S.rate ?? 1; const played = new Set();
  const eye = el('div', 'eye'), h = el('h2', 'hook'), say = el('p', 'sub'), bar = el('i', 'pbar', el('b')), pp = btn('ic pp', 'Play', () => on ? pause() : go(), glyph('play'));
  const split = t => t.match(/[^.!?]+(?:[.!?]+["”’)]*(?=\s|$)|$)|[^.!?]*[.!?]+\S+/g)?.map(s => s.trim()).filter(Boolean) || [t];
  const paint = () => { eye.textContent = `${CATS[f.c]} · Fact ${count}`; h.className = size(f.h); h.textContent = f.h; const s = parts[i] || ''; say.textContent = f.h.includes(s) ? '' : s; bar.firstChild.style.width = i / parts.length * 100 + '%'; pp.replaceChildren(glyph(on ? 'pause' : 'play')); pp.setAttribute('aria-label', on ? 'Pause' : 'Play'); };
  const load1 = () => { let l = facts().filter(x => (!cat || x.c === cat) && !played.has(x.id) && !S.hidden[x.id] && (!night() || !HARSH.test(x.h))); if (!l.length) { played.clear(); l = facts().filter(x => !cat || x.c === cat); } const un = l.filter(x => !S.seen[x.id]); f = roll(un.length ? un : l, x => [1, 2.5, 12][x.q ?? 1]); played.add(f.id); count++; parts = [...split(f.h), ...split(f.s || '')].filter(Boolean); i = 0; };
  const speak = () => { // one sentence at a time: long utterances stall in some browsers
    const t = ++turn; if (me !== run) return; paint();
    if (i >= parts.length) { S.seen[f.id] = Date.now(); keep(); if (off && Date.now() > off) { pause(); toast('Sleep timer finished'); return; } setTimeout(() => { if (t === turn && on) { load1(); speak(); } }, 900); return; }
    const u = new SpeechSynthesisUtterance(parts[i].replace(/⁻/g, 'minus ')); u.lang = 'en-GB'; u.rate = rate; const vs = syn.getVoices().filter(v => navigator.onLine !== false || v.localService), v = vs.find(v => v.lang === 'en-GB' && v.localService) || vs.find(v => v.lang === 'en-GB') || vs.find(v => /^en/.test(v.lang)); // offline: only voices stored on the device if (v) u.voice = v;
    u.onend = () => { if (t === turn && on) { i++; speak(); } }; u.onerror = e => { if (t === turn && !/interrupted|canceled/.test(e.error)) { pause(); toast('The voice stopped. Tap play to retry.'); } }; syn.speak(u);
  };
  const go = () => { on = true; syn.cancel(); speak(); navigator.wakeLock?.request('screen').then(l => { if (on && me === run) lockScr = l; else l.release(); }, () => {}); };
  const pause = () => { on = false; turn++; syn.cancel(); lockScr?.release(); lockScr = null; paint(); };
  const jump = () => { load1(); on ? go() : paint(); };
  const sel = el('select', 'sel', ...[['', 'All topics'], ...Object.entries(CATS).filter(([c]) => facts().some(x => x.c === c))].map(([v, t]) => { const o = el('option', '', t); o.value = v; return o; })); sel.id = 'lc'; sel.setAttribute('aria-label', 'Topic'); sel.onchange = () => { cat = sel.value; jump(); };
  const deeper = btn('more act', '', async () => { const at = f, d = await more(f).catch(() => null); if (!d || at !== f || me !== run) return toast('Not downloaded yet'); parts = (d.x || [{ t:d.p }]).filter(b => b.t).flatMap(b => split(b.t)); i = 0; go(); }, 'Tell me more');
  load1(); paint();
  show(mid(el('div', '', eye, h, say, deeper), bar, el('div', 'ctl', btn('ic', 'Replay', () => { i = 0; go(); }, glyph('back')), pp, btn('ic', 'Next fact', jump, glyph('next')))),
    el('div', 'ctas', sel, seg(SPEED.map(s => s + '×'), SPEED.indexOf(rate), k => { rate = S.rate = SPEED[k]; keep(); if (on) go(); }, 'Speed'), seg(NAP.map(m => m ? m + ' min' : 'No timer'), 0, k => { off = NAP[k] ? Date.now() + NAP[k] * 6e4 : 0; }, 'Sleep timer')),
    el('p', 'note', 'Uses your phone’s own voice. The screen stays on while it plays, because most phones stop web voices when they lock.'));
  leave = () => { on = false; turn++; syn.cancel(); lockScr?.release(); };
}

/* ---------- on this day ---------- */
const slim = e => { const ps = e.pages || [], p = ps.find(p => p.titles?.normalized && e.text.startsWith(p.titles.normalized)) || ps[0]; // the person or event the line opens with, else the first linked page
  return { y:e.year, h:e.text, x:p?.extract || '', t:p?.titles?.normalized || '', u:p?.content_urls?.mobile?.page || '', i:p?.thumbnail?.source || '', all:ps.map(p => `${p.titles?.normalized || ''} ${p.description || ''}`).join(' ') }; };
const SCI = /\b(discover(s|ed|y|ies)|spacecraft|space (probe|shuttle|station)|satellite|rocket|telescope|patent\w*|invent(s|ed|ion|or)|scientist\w*|physicist\w*|chemist\w*|astronom\w*|vaccine|NASA|orbit\w*|comet|laboratory|x-rays?|radiation|first (flight|photograph|film|telephone|computer|transplant)|paying audience|dinosaur|species|element)\b/i;
const WILD = /\b(first|stolen|steals?|theft|mysterious\w*|hoax|escapes?|balloon|monkey|elephant|record|longest|tallest|banned|duel|pirate\w*|by mistake|accidentally|sudden|unidentified|treasure|ice)\b/i;
// Highlights are opt-in: an event needs a clearly good subject, and neither its text, its linked pages nor its summary may touch harm.
// Everything else still appears in the timeline, in order and without a label.
const GOOD = /\b(premier\w*|perform\w*|publish\w*|publication|opens?|opened|unveil\w*|museum|library|university|orchestra|symphony|opera|ballet|novel|painting|exhibition|broadcast|composer|theatre|completes?|expedition|summit|explorer|circumnavigat\w*|national park|endangered species act|olympic\w*|railway|streetcars?|bridge opens|lighthouse|cathedral|abbey|consecrated|coin|calendar|chess|marathon)\b/i;
const GRAVE = /\b(war|wars|battles?|military|army|troops|soldiers?|naz\w+|deport\w*|protests?|uprising|unrest|revolt|riots?|assassinat\w*|execut\w*|bomb\w*|terror\w*|attack\w*|hijack\w*|crash\w*|disaster|earthquake|tsunami|famine|genocide|coup|invasion|invade\w*|conquest|captur\w*|imprison\w*|arrest\w*|shoot\w*|shot|injur\w*|victims?|suicide|drown\w*|collaps\w*|missing|slave\w*|president|minister|elected|election|parliament|murder\w*|homicide|kill\w*|killer|body|bodies|corpse|crime|criminal|rape\w*|abus\w*|kidnap\w*|disappear\w*|victim|prison\w*|sentenced|convict\w*|trial|cult|racis\w*|segregat\w*|lynch\w*|refugee\w*|occup(ied|ation)|nuclear test|epidemic|pandemic|plague|dies|died|death)\b/i;
const clean = t => !HARSH.test(t) && !GRAVE.test(t), light = e => clean(`${e.h} ${e.all}`) && clean(e.x.slice(0, 400));
const good = e => (SCI.test(e.h) || GOOD.test(e.h)) && light(e);
let dayData = null;
Curio.fetchDay = async when => { // one date from Wikipedia, trimmed to what the page shows
  const [d, m] = [when.getDate(), when.getMonth() + 1].map(n => String(n).padStart(2, '0'));
  const r = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/all/${m}/${d}`, { signal:AbortSignal.timeout?.(9000) }); if (!r.ok) throw Error(r.status); const j = await r.json();
  const births = (j.births || []).map(slim).filter(b => b.x && clean(`${b.h.replace(/\(died \d+\)/, '')} ${b.x}`)).sort((a, b) => b.x.length + !!b.i * 200 - a.x.length - !!a.i * 200).slice(0, 12);
  return { live:true, top:(j.selected || []).map(slim), births, events:(j.events || []).map(slim) };
};
async function getDay() {
  const d = today(); if (dayData?.d === d) return dayData;
  try { const c = JSON.parse(localStorage.getItem('curio.day3')); if (c?.d === d) return dayData = c; } catch {}
  const [, m, dd] = d.split('-');
  try {
    dayData = { ...(await Curio.savedDay?.(new Date()) || await Curio.fetchDay(new Date())), d };
    try { localStorage.setItem('curio.day3', JSON.stringify(dayData)); } catch {}
  } catch { // offline, or a viewer that blocks other sites: use dated lines from the textbooks
    const all = await load('data/days.json').catch(() => []), n = s => { const [a, b] = s.split('-'); return Date.UTC(2024, a - 1, b) / DAY; }, k = n(`${m}-${dd}`), dist = e => Math.min(Math.abs(n(e.d) - k), 366 - Math.abs(n(e.d) - k));
    dayData = { d, live:false, top:[], births:[], events:[...all].sort((a, b) => dist(a) - dist(b)).slice(0, 8).map(e => ({ y:e.y, h:e.h, x:'', b:e.b, on:e.d, near:dist(e) })) };
  }
  return dayData;
}
const ago = y => { const n = new Date().getFullYear() - y; return n < 1 ? 'this year' : n === 1 ? 'one year ago today' : `${n.toLocaleString()} years ago`; };
const nice = s => new Date(`2024-${s}T12:00`).toLocaleDateString('en-GB', { day:'numeric', month:'long' });
const web = (u, t) => { const a = el('a', '', t); a.href = /^https:\/\/[\w.]*wikipedia\.org\//.test(u) ? u : 'https://en.wikipedia.org/'; a.target = '_blank'; a.rel = 'noopener'; a.onclick = e => { if (navigator.onLine === false && Curio.later) { e.preventDefault(); Curio.later(a.href, decodeURIComponent(a.href.split('/wiki/')[1] || t).replace(/_/g, ' ')); } }; return a; };
function event(e, tag) {
  const key = e.y + e.h.slice(0, 40), sv = btn('', '', () => { if (S.events[key]) delete S.events[key]; else S.events[key] = { y:e.y, h:e.h, u:e.u }; sv.textContent = S.events[key] ? 'Saved' : 'Save'; keep(); }, S.events[key] ? 'Saved' : 'Save'), ex = el('p', 'ex', e.x); ex.hidden = true;
  const links = el('div', 'lk', e.x ? btn('', '', b => { ex.hidden = !ex.hidden; }, 'Explore the story') : null, e.u ? web(e.u, 'Wikipedia') : null, sv);
  return el('div', 'ev', el('div', 'y', e.y < 0 ? `${-e.y} BC` : String(e.y), el('small', '', tag || (e.near ? nice(e.on) : ago(e.y)))), el('p', '', e.h), ex, links);
}
async function day() {
  const me = start('On this day'); show(el('p', 'note', 'Loading today’s history…')); const D = await getDay(); if (me !== run) return;
  const title = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long' }), out = [el('h2', 'hook', title)], used = new Set();
  const take = l => { const e = l.find(e => !used.has(e.h)); if (e) used.add(e.h); return e; }, sec = (t, ...k) => out.push(el('h2', '', t), ...k);
  if (D.live) {
    const lead = take([...D.top, ...D.events].filter(e => good(e) && e.i)) || take([...D.top, ...D.events].filter(good)); if (lead) { if (lead.i) { const im = new Image(); im.alt = ''; im.src = lead.i; im.referrerPolicy = 'no-referrer'; im.onerror = () => im.parentElement.remove(); out.push(el('figure', '', im)); } out.push(event(lead)); }
    const sci = take([...D.top, ...D.events].filter(e => SCI.test(e.h) && light(e))), wild = take(D.events.filter(e => WILD.test(e.h) && good(e))), round = take(D.events.filter(e => { const n = new Date().getFullYear() - e.y; return n > 0 && n % 25 === 0 && good(e); }));
    if (sci) sec('Science and discovery', event(sci)); if (wild) sec('Worth knowing', event(wild)); if (round) sec('A round anniversary', event(round));
    if (D.births.length) sec('Born today', ...D.births.slice(0, 4).map(b => event(b, 'born')));
    const l = [...D.events].sort((a, b) => a.y - b.y); let split = !S.birth; sec('The whole day, oldest first', ...l.flatMap(e => { const r = []; if (!split && e.y >= S.birth) { split = true; r.push(el('div', 'sep', 'Everything above was before your time')); } r.push(event(e)); return r; }));
    out.push(el('p', 'note', 'From Wikipedia, CC BY-SA 4.0.'));
  } else { const now = D.events.filter(e => !e.near), rest = D.events.filter(e => e.near); if (now.length) out.push(...now.map(e => event(e))); if (rest.length) sec('Around this date', ...rest.map(e => event(e))); out.push(el('p', 'note', 'These come from the textbooks stored in Curio. The installed app adds births, discoveries and the full timeline from Wikipedia when you are online.')); }
  show(...out);
}
Curio.eventRow = (k, e, again) => { const r = el('div', 'row', el('span', 'g', e.h, el('small', '', String(e.y))), btn('ic', 'Remove', () => { delete S.events[k]; keep(); again(); }, icon('x'))); return r; };

/* ---------- today ---------- */
function home() {
  if (!facts().length) return; const d = today(), best = facts().filter(f => f.q === 2 && f.i && !HARSH.test(f.h)), f = best[[...d].reduce((a, c) => (a * 31 + c.charCodeAt()) >>> 0, 7) % best.length];
  const im = new Image(); im.alt = ''; im.onerror = () => im.remove(); picture(f).then(s => im.src = s, () => im.remove());
  const lead = btn('lead', '', () => open(f.id), im, el('div', '', el('div', 'eye', night() ? 'Tonight’s discovery' : 'Today’s discovery'), el('h2', 'hook', f.h), el('span', 'go', 'Read the story')));
  const line = (a, b, fn) => btn('row', '', fn, el('span', 'g', a, el('small', '', b)), el('span', 'x', icon('go'))), s = S.qs, B = S.boss, sun = new Date().getDay() === 0;
  const due = Object.values(S.quiz).filter(q => !q.box && q.due < Date.now()).length;
  const daily = el('div', 'grp', line('Guess first', due ? `${due} you missed ${due === 1 ? 'is' : 'are'} ready again` : s.streak > 1 ? `${s.streak} right in a row` : 'Predict the answer, then see it', () => guess()),
    line('Listen', 'Facts read aloud, hands-free', listen), line('On this day', 'What happened on this date', day), line('Surprise me', 'Something from a topic you rarely open', () => { allowShake(); surprise(); }));
  const deep = el('div', 'grp', line('Rabbit hole', 'Follow one fact into the next', () => rabbit()), line('Real or fake', s.fn ? `Best run: ${s.fbest}` : 'Two versions, one is true', fake), line('Boss round', B.week === week() ? `This week’s best: ${B.score} of 17` : sun ? 'It’s Sunday. A new round is ready' : 'This week’s 15 questions', boss));
  $('td').replaceChildren(el('p', 'dt', new Date().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' })), el('h1', '', night() ? 'Still up?' : 'Curio'), (() => { const o = el('p', 'offp'); o.id = 'offp'; o.hidden = true; return o; })(),
    el('div', 'tw', lead, el('div', 'tg', el('div', '', el('h2', 'first', 'Every day'), daily), el('div', '', el('h2', '', 'Go deeper'), deep))),
    s.conf.some(c => c[0] > 4) ? el('p', 'note', s.conf.map((c, i) => c[0] > 4 ? `When you say “${SURE[i].toLowerCase()}”, you are right ${Math.round(c[1] / c[0] * 100)}% of the time.` : '').filter(Boolean).join(' ')) : '');
}
Curio.today = () => { home(); Curio.paintOffline?.(); }; Curio.play = m => ({ day, boss, guess:() => guess() })[m]();
Curio.ready = async () => { try { Q = (await load('data/quiz.json')).filter(q => get(q.f)); LINKS = new Map((await load('data/links.json')).map(l => [l.f, l.l])); } catch (e) { console.error(e); } };
}

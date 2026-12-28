// Sends one "Did you know?" notification. PUSH is the code copied from Curio's Settings.
import { readFile } from 'node:fs/promises';
import webpush from 'web-push';
if (!process.env.PUSH) { console.log('No PUSH secret yet: nothing to send.'); process.exit(0); }
let P; try { P = JSON.parse(process.env.PUSH); } catch { console.error('The PUSH secret is not a valid code. Copy it again from Curio.'); process.exit(1); }
const read = async n => JSON.parse(await readFile(new URL(`../site/data/${n}.json`, import.meta.url), 'utf8'));
const facts = (await read('facts')).filter(f => f.q === 2), fresh = await read('fresh');
const now = new Date(), slot = Math.floor(now / 288e5); // three slots a day
// Local time from the phone's time zone, so clock changes need no edits.
const local = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: P.tz || 'Europe/London', hourCycle: 'h23', hour: 'numeric', day: '2-digit', month: '2-digit', weekday: 'short' }).formatToParts(now).map(p => [p.type, p.value]));
const want = P.want || { facts: true }, hour = +local.hour, evening = hour >= 16, morning = hour < 12, [qa, qb] = P.quiet || [21, 8];
if (!process.env.FORCE && qa !== qb && (qa > qb ? hour >= qa || hour < qb : hour >= qa && hour < qb)) { console.log('Quiet hours: nothing sent.'); process.exit(0); }
// Step through the best facts; a stride coprime to the length visits them all before repeating.
const gcd = (a, b) => b ? gcd(b, a % b) : a; let stride = 61; while (gcd(stride, facts.length) > 1) stride++;
let note = null;
if (evening && local.weekday === 'Sun' && want.boss) note = { title: 'Boss round', body: 'This week’s 15 questions are ready. How much did you keep?', path: './#boss', tag: 'boss' };
if (!note && morning && want.day) {
  const mm = local.month, dd = local.day;
  const j = await fetch(`https://en.wikipedia.org/api/rest_v1/feed/onthisday/selected/${mm}/${dd}`, { headers: { 'user-agent': 'Curio personal learning app' } }).then(r => r.ok ? r.json() : null).catch(() => null);
  // Same opt-in rule as site/play.js: a clearly good subject, with nothing harmful in the text or linked pages.
  const SCI = /\b(discover(s|ed|y|ies)|spacecraft|space (probe|shuttle|station)|satellite|rocket|telescope|patent\w*|invent(s|ed|ion|or)|scientist\w*|physicist\w*|chemist\w*|astronom\w*|vaccine|NASA|orbit\w*|comet|laboratory|x-rays?|radiation|first (flight|photograph|film|telephone|computer|transplant)|paying audience|dinosaur|species|element)\b/i, GOOD = /\b(premier\w*|perform\w*|publish\w*|publication|opens?|opened|unveil\w*|museum|library|university|orchestra|symphony|opera|ballet|novel|painting|exhibition|broadcast|composer|theatre|completes?|expedition|summit|explorer|circumnavigat\w*|national park|endangered species act|olympic\w*|railway|streetcars?|bridge opens|lighthouse|cathedral|abbey|consecrated|coin|calendar|chess|marathon)\b/i;
  const HARSH = /\b(war|wars|kill\w*|died?|deaths?|dead|dying|murder\w*|massacre\w*|bomb\w*|disease\w*|cancer|infect\w*|parasit\w*|slave\w*|enslaved|weapon\w*|army|attack\w*|fatal|virus\w*|syndrome|abuse|suffer\w*|disorder\w*)\b/i, GRAVE = /\b(war|wars|battles?|military|army|troops|soldiers?|naz\w+|deport\w*|protests?|uprising|unrest|revolt|riots?|assassinat\w*|execut\w*|bomb\w*|terror\w*|attack\w*|hijack\w*|crash\w*|disaster|earthquake|tsunami|famine|genocide|coup|invasion|invade\w*|conquest|captur\w*|imprison\w*|arrest\w*|shoot\w*|shot|injur\w*|victims?|suicide|drown\w*|collaps\w*|missing|slave\w*|president|minister|elected|election|parliament|murder\w*|homicide|kill\w*|killer|body|bodies|corpse|crime|criminal|rape\w*|abus\w*|kidnap\w*|disappear\w*|victim|prison\w*|sentenced|convict\w*|trial|cult|racis\w*|segregat\w*|lynch\w*|refugee\w*|occup(ied|ation)|nuclear test|epidemic|pandemic|plague|dies|died|death)\b/i;
  const e = j?.selected?.find(e => { const all = [e.text, ...(e.pages || []).flatMap(p => [p.titles?.normalized, p.description, p.extract?.slice(0, 400)])].join(' '); return (SCI.test(e.text) || GOOD.test(e.text)) && !HARSH.test(all) && !GRAVE.test(all); }); if (e) note = { title: `On this day in ${e.year}`, body: e.text, path: './#day', tag: 'day' };
}
if (!note && want.facts) { const f = evening && fresh.length ? fresh[slot % Math.min(8, fresh.length)] : facts[slot * stride % facts.length]; note = { title: 'Did you know?', body: f.h, path: `./#f-${f.id}`, tag: 'fact' }; }
if (!note) { console.log('Nothing switched on for this time of day.'); process.exit(0); }
const repo = process.env.GITHUB_REPOSITORY;
webpush.setVapidDetails(repo ? `https://github.com/${repo}` : 'mailto:curio@example.com', P.pub, P.priv);
const msg = JSON.stringify(note);
if (process.env.DRY) { const r = webpush.generateRequestDetails(P.sub, msg); console.log('dry run ok', r.method, r.body.length, 'bytes:', note.title, '|', note.body); process.exit(0); }
try { await webpush.sendNotification(P.sub, msg, { TTL: 21600 }); console.log('Sent:', note.title); }
catch (e) { console.error(e.statusCode === 410 || e.statusCode === 404 ? 'This phone is no longer subscribed. Copy a new code from Curio, Settings.' : `Push failed: ${e.statusCode} ${e.body || e.message}`); process.exit(1); }

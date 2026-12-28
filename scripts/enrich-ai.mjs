// Gives each AI topic a background read and a picture from Wikipedia. Only fetches what is missing, and goes easy on Wikipedia:
// introductions and pictures come 20 pages per request, then longer text one page at a time until done or told to slow down.
import { readFile, writeFile } from 'node:fs/promises';
const UA = { headers: { 'user-agent': `Curio personal learning app (https://github.com/${process.env.GITHUB_REPOSITORY || 'local'})` } }, at = p => new URL('../site/' + p, import.meta.url);
const read = async p => JSON.parse(await readFile(at(p), 'utf8')), save = (p, a) => writeFile(at(p), '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
const wait = s => new Promise(r => setTimeout(r, s * 1000)), stopAt = Date.now() + 8 * 60e3; // never hold up publishing for longer than this
async function api(params, tries = 4) {
  const u = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, redirects: 1, maxlag: 5, ...params });
  for (let i = 0; i < tries && Date.now() < stopAt; i++) {
    const r = await fetch(u, UA), j = r.ok ? await r.json().catch(() => null) : null;
    if (j && !j.error) return j.query;
    const s = Math.min(60, +r.headers.get('retry-after') || 5 * 2 ** i); console.log(`Wikipedia asked us to wait (${r.status}${j?.error ? ' ' + j.error.code : ''}): ${s}s`); await wait(s);
  }
  return null;
}
export function blocks(text, max) {
  const out = []; let n = 0;
  for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
    const head = line.match(/^=+\s*(.+?)\s*=+$/);
    if (head && /^(references|notes|see also|external links|bibliography|further reading|sources)$/i.test(head[1])) break;
    if (n > max) break;
    if (head) { if (out.at(-1)?.h) out.pop(); out.push({ h: head[1] }); }
    else if (line.length > 40 && !/\\displaystyle|\{\\/.test(line)) { out.push({ t: line }); n += line.length; }
  }
  if (out.at(-1)?.h) out.pop();
  return out;
}
const facts = await read('data/facts.json'), byId = new Map(facts.map(f => [f.id, f])), names = [...new Set(facts.filter(f => f.c === 'ai').map(f => f.m))];
const files = new Map(); for (const n of names) files.set(n, await read(`text/${n}.json`));
const all = [...files.values()].flat(), saveAll = async () => { for (const [n, l] of files) await save(`text/${n}.json`, l); await save('data/facts.json', facts); };

const need = [...new Set(all.filter(d => !d.wk).map(d => d.w))], none = [];
for (let i = 0; i < need.length; i += 20) {
  const some = need.slice(i, i + 20), q = await api({ prop: 'extracts|pageimages|pageprops|info', exintro: 1, explaintext: 1, exlimit: 20, piprop: 'thumbnail', pithumbsize: 640, pilimit: 20, ppprop: 'disambiguation', inprop: 'url', titles: some.join('|') });
  if (!q) break;
  const to = new Map([...(q.normalized || []), ...(q.redirects || [])].map(r => [r.from, r.to])), page = new Map((q.pages || []).map(p => [p.title, p]));
  for (const w of some) {
    let t = w; for (let k = 0; k < 4 && to.has(t); k++) t = to.get(t);
    const p = page.get(t); if (!p?.extract || p.missing || p.pageprops?.disambiguation !== undefined) { none.push(w); continue; }
    for (const d of all.filter(d => d.w === w)) {
      d.wk = blocks(p.extract, 3000); d.u = p.fullurl; d.short = 1;
      if (p.thumbnail?.source.includes('/commons/') && !/logo|thumbnail\.jpg|flag_of/i.test(p.thumbnail.source) && p.thumbnail.width >= 200) Object.assign(byId.get(d.id), { img: p.thumbnail.source, i: [0, 0, p.thumbnail.width, p.thumbnail.height] });
    }
  }
  await wait(1);
}
await saveAll();
let long = 0;
for (const w of new Set(all.filter(d => d.short).map(d => d.w))) {
  if (Date.now() > stopAt) break;
  const q = await api({ prop: 'extracts', explaintext: 1, exsectionformat: 'wiki', titles: w }, 2), x = q?.pages?.[0]?.extract; if (!x) break; // the rest are picked up tomorrow
  for (const d of all.filter(d => d.w === w)) { d.wk = blocks(x, 3000); delete d.short; } long++; await wait(1);
}
await saveAll();
console.log(`Topics with background: ${all.filter(d => d.wk).length} of ${all.length}. Longer text added for ${long} pages, ${all.filter(d => d.short).length} topics still short.`, none.length ? 'No page for: ' + none.join(', ') : '');

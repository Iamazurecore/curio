// Gives each AI topic a longer background read and a picture from Wikipedia. Only fetches what is missing.
import { readFile, writeFile } from 'node:fs/promises';
const UA = { headers: { 'user-agent': `Curio personal learning app (github.com/${process.env.GITHUB_REPOSITORY || 'local'})` } }, at = p => new URL('../site/' + p, import.meta.url);
const read = async p => JSON.parse(await readFile(at(p), 'utf8')), save = (p, a) => writeFile(at(p), '[\n' + a.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
const get = async u => { for (let i = 0; i < 3; i++) { const r = await fetch(u, UA); if (r.ok) return r.json(); if (r.status === 404) return null; await new Promise(s => setTimeout(s, 2000 * (i + 1))); } return null; };
const facts = await read('data/facts.json'), byId = new Map(facts.map(f => [f.id, f])), parts = [...new Set(facts.filter(f => f.c === 'ai').map(f => f.m))], seen = new Map(), missing = [];
let added = 0;
for (const part of parts) {
  const file = `text/${part}.json`, list = await read(file);
  for (const d of list) {
    if (d.wk) continue;
    if (!seen.has(d.w)) {
      const title = encodeURIComponent(d.w.replace(/ /g, '_')), sum = await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + title);
      if (!sum?.extract || sum.type === 'disambiguation') { seen.set(d.w, null); }
      else {
        const q = await get(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&titles=${title}`);
        const wk = []; let n = 0;
        for (const line of (q?.query?.pages?.[0]?.extract || sum.extract).split('\n').map(l => l.trim()).filter(Boolean)) {
          const head = line.match(/^=+\s*(.+?)\s*=+$/);
          if (head && /^(references|notes|see also|external links|bibliography|further reading|sources)$/i.test(head[1])) break;
          if (n > 3000) break;
          if (head) { if (wk.at(-1)?.h) wk.pop(); wk.push({ h: head[1] }); }
          else if (line.length > 40 && !/\\displaystyle|\{\\/.test(line)) { wk.push({ t: line }); n += line.length; }
        }
        if (wk.at(-1)?.h) wk.pop();
        const th = sum.thumbnail, free = th && th.source.includes('/commons/') && th.width >= 200; // skip non-free logos and tiny icons
        seen.set(d.w, { wk, u: sum.content_urls?.desktop?.page || '', pic: free ? { img: th.source, i: [0, 0, th.width, th.height] } : null });
      }
      await new Promise(s => setTimeout(s, 120));
    }
    const w = seen.get(d.w); if (!w) { missing.push(d.w); continue; }
    d.wk = w.wk; d.u = w.u; if (w.pic) Object.assign(byId.get(d.id), w.pic); added++;
  }
  await save(file, list);
}
if (added) await save('data/facts.json', facts);
console.log(`Background added to ${added} AI topics.`, missing.length ? 'No page for: ' + missing.join(', ') : '');

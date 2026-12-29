// Adds today's human-written "Did you know" hooks from Wikipedia's Main Page to site/data/fresh.json.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const FILE = new URL('../site/data/fresh.json', import.meta.url), KEEP = 600;
const UA = { headers: { 'user-agent': 'Curio personal learning app (github.com/' + (process.env.GITHUB_REPOSITORY || 'local') + ')' } };
const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', ndash:'–', mdash:'—' };
const decode = s => s.replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
const plain = h => decode(h.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

export function parse(html) {
  return [...html.matchAll(/<li>\s*(?:\.\.\.|…)\s*(that\b[\s\S]*?)<\/li>/g)].flatMap(([, li]) => {
    const bold = li.match(/<b>[\s\S]*?href="\/wiki\/([^"#]+)"/) || li.match(/href="\/wiki\/([^"#]+)"[^>]*>\s*<b>/);
    if (!bold) return [];
    let h = plain(li).replace(/^that\s+/, '').replace(/\s*\([^()]*pictured[^()]*\)/g, '').replace(/\s*\?$/, '').replace(/\s+([,.])/g, '$1');
    h = h[0].toUpperCase() + h.slice(1) + '.';
    const page = decode(bold[1]);
    return [{ id: 'w' + createHash('sha1').update(h).digest('hex').slice(0, 8), h, t: decodeURIComponent(page).replace(/_/g, ' '), u: 'https://en.wikipedia.org/wiki/' + page, page }];
  });
}
const get = async u => { const r = await fetch(u, UA); if (!r.ok) throw Error(`${r.status} ${u}`); return r.json(); };

export async function main() {
  const old = JSON.parse(await readFile(FILE, 'utf8')), have = new Set(old.map(f => f.id));
  const api = await get('https://en.wikipedia.org/w/api.php?action=parse&page=Template:Did_you_know&prop=text&format=json&formatversion=2');
  const added = [];
  for (const { page, ...f } of parse(api.parse.text)) {
    if (have.has(f.id)) continue;
    const s = await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + page).catch(() => null);
    if (!s?.extract) continue;
    // Longer read: the opening of the article itself, up to about 3,500 characters.
    const full = await get(`https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&titles=${page}`).catch(() => null);
    const x = []; let n = 0;
    for (const line of (full?.query?.pages?.[0]?.extract || s.extract).split('\n').map(l => l.trim()).filter(Boolean)) {
      const head = line.match(/^=+\s*(.+?)\s*=+$/);
      if (head && /^(references|notes|see also|external links|bibliography|further reading|sources)$/i.test(head[1])) break;
      if (n > 3500) break;
      if (head) { if (x.at(-1)?.h) x.pop(); x.push({ h: head[1] }); } else { x.push({ t: line }); n += line.length; }
    }
    if (x.at(-1)?.h) x.pop();
    // Only freely licensed pictures (Commons), and none of people: life dates in the opening mark a biography.
    const person = /\(([^()]*\b(born|née)\b|[^()]*\b\d{3,4}\b[^()]{0,30}[–-][^()]{0,30}\b\d{3,4}\b)/i.test((x.find(b => b.t)?.t || s.extract).slice(0, 260)) || /\b(politician|singer|actor|actress|player|footballer|writer|artist|musician|activist|businessman|businesswoman|emir|king|queen)\b/i.test(s.description || '');
    const th = s.thumbnail, pic = th && th.source.includes('/commons/') && !person ? { img: th.source, i: [0, 0, th.width, th.height] } : {};
    added.push({ ...f, s: s.extract.length > 260 ? s.extract.slice(0, 257).replace(/\s\S*$/, '…') : s.extract, x, ...pic, d: new Date().toISOString().slice(0, 10) });
  }
  const all = [...added, ...old].slice(0, KEEP);
  await writeFile(FILE, '[\n' + all.map(f => JSON.stringify(f)).join(',\n') + '\n]\n');
  console.log(`Added ${added.length}, ${all.length} in total`);
}
if (process.argv[1]?.endsWith('update.mjs')) await main();

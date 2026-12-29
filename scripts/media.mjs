// Lists every story and picture file with its size and fingerprint, so phones know what to save and what has changed.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const site = new URL('../site/', import.meta.url), out = [];
for (const d of ['text', 'pics']) for (const n of (await readdir(new URL(d, site))).sort()) { const b = await readFile(new URL(`${d}/${n}`, site)); out.push({ p: `${d}/${n}`, b: b.length, h: createHash('sha1').update(b).digest('hex').slice(0, 8) }); }
await writeFile(new URL('data/media.json', site), '[\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(out.length, 'files listed');

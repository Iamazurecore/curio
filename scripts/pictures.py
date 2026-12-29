"""Copy the free Wikipedia pictures used by AI topics and fresh facts into the app, small, so they also work offline."""
import json, io, os, base64, time, urllib.request, urllib.error, glob, datetime
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../site'))
UA = {'user-agent': 'Curio personal learning app (https://github.com/%s)' % os.environ.get('GITHUB_REPOSITORY', 'local')}
save = lambda p, a: open(p, 'w').write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in a) + '\n]\n')
stop = time.time() + 480
def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 503): return None
            time.sleep(min(60, int(e.headers.get('retry-after') or 5 * 2 ** i)))
        except Exception: time.sleep(3)
def shrink(b):
    im = Image.open(io.BytesIO(b)); n = getattr(im, 'n_frames', 1)
    if n > 1: im.seek(n - 1)  # an animation becomes its last, finished frame
    im = im.convert('RGBA'); bg = Image.new('RGB', im.size, 'white'); bg.paste(im, mask=im.split()[3]); bg.thumbnail((640, 640))
    o = io.BytesIO(); bg.save(o, 'WEBP', quality=55, method=5); return base64.b64encode(o.getvalue()).decode(), bg.size
def run(path, want, prefix):
    rows = json.load(open(path)); todo = [r for r in rows if want(r) and r.get('img')]; shard = []; done = 0; seen = {}
    if not todo: return
    n = len(glob.glob(f'pics/{prefix}*.json'))
    def close():
        nonlocal shard, n
        if shard: save(f'pics/{prefix}{n}.json', shard); shard = []; n += 1
    while os.path.exists(f'pics/{prefix}{n}.json'): n += 1
    for r in todo:
        if time.time() > stop: break
        if r['img'] not in seen:
            b = get(r['img']); time.sleep(.6)
            try: d, size = shrink(b)
            except Exception as e: print('skipped', r.get('t'), e); continue
            if sum(map(len, shard)) > 430000: close()
            shard.append(d); seen[r['img']] = [f'{prefix}{n}', len(shard) - 1, *size]
        r['i'] = seen[r.pop('img')]; done += 1
    close(); save(path, rows); print(path, done, 'of', len(todo), 'pictures copied')
run('data/facts.json', lambda r: r['c'] == 'ai', 'ai-')
run('data/fresh.json', lambda r: '/commons/' in r.get('img', ''), 'fresh-' + datetime.date.today().strftime('%y%m%d') + '-')
used = {r['i'][0] for r in json.load(open('data/fresh.json')) if r.get('i') and not r.get('img')}
for p in glob.glob('pics/fresh-*.json'):
    if os.path.basename(p)[:-5] not in used: os.remove(p)

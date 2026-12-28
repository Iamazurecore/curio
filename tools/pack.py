import json,re,hashlib,base64,os,io,subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from extract import slug
o=json.load(open('rich.json'))
o=[x for x in o if not re.search(r'Nadia|Hillaire|Schiavo|Lady Philosophy|Professor Jones|Lefkowitz',x['h'])]
LEAD={x['r']+x['f'][0] for x in o if x['f']}
jobs={}
for x in o:
    for f in [x['f']]*bool(x['f'])+[b['f'] for b in x['blocks'] if 'f' in b]: jobs[x['r']+f[0]]=(x['r'],f[0])
def get(kv):
    key,(r,name)=kv; fn=f'img/{r}__{name}'
    if not os.path.exists(fn): subprocess.run(['curl','-sf','-m','60','--retry','2','-o',fn,f"https://raw.githubusercontent.com/openstax/osbooks-{r}/main/media/{name}"])
    if not os.path.exists(fn): return key,None
    try:
        im=Image.open(fn); im.load()
        if im.mode in('RGBA','LA','P'):
            im=im.convert('RGBA'); bg=Image.new('RGB',im.size,'white'); bg.paste(im,mask=im.split()[3]); im=bg
        im=im.convert('RGB'); w,h=im.size
        if w<240 or h/w>2.2 or w/h>4: return key,None
        lead=key in LEAD; im.thumbnail((680,680) if lead else (580,580)); b=io.BytesIO(); im.save(b,'WEBP',quality=52 if lead else 42,method=5)
        return key,(b.getvalue(),im.size)
    except Exception as e: print('bad',fn,e); return key,None
with ThreadPoolExecutor(12) as pool: IM=dict(pool.map(get,jobs.items()))
tidy=lambda t:re.sub(r'\s+',' ',re.sub(r'\s*[\u0001\u0002\u0003]\s*',' ',t)).strip()
shards=[[]];seen={};size=0;idx=[];det=[[]]
def ref(r,f):
    global size
    key=r+f[0]
    if not IM.get(key): return
    if key not in seen:
        if size>430000: shards.append([]); size=0
        d=base64.b64encode(IM[key][0]).decode(); size+=len(d); shards[-1].append(d); seen[key]=[len(shards)-1,len(shards[-1])-1,*IM[key][1]]
    return seen[key]
def fig(r,f):
    i=ref(r,f); return i and dict(i=i,cap=tidy(f[1])[:420],alt=tidy(f[2])[:260])
o.sort(key=lambda x:(x['c'],x['b'],x['cn'],x['sn'])) # neighbours share downloads
for x in o:
    i=hashlib.sha1(x['h'].encode()).hexdigest()[:8]
    if len(det[-1])>=80: det.append([])
    r=dict(id=i,c=x['c'],h=x['h'],s=x['sub'],t=x['t'] if not re.match(r'(Introduction|Key|Summary|Link)',x['t']) else x['ch'],k=x['ch'],m=len(det)-1,q=2 if x['best'] else (1 if x['v']>=4 else 0))
    d=dict(id=i,s=x['s'],b=x['b'],u=f"https://openstax.org/books/{x['bs']}/pages/"+(f"{x['cn']}-{x['sn']}-{slug(x['s'])}" if x['sn'] else f"{x['cn']}-introduction"),x=[])
    if x['f'] and (g:=fig(x['r'],x['f'])): r['i']=g['i']; d['cap']=g['cap']; d['alt']=g['alt']
    for bl in x['blocks']:
        if 'f' in bl:
            if g:=fig(x['r'],bl['f']): d['x'].append(g)
        else: d['x'].append(bl)
    idx.append(r); det[-1].append(d)
def dump(p,a): open(p,'w').write('[\n'+',\n'.join(json.dumps(z,ensure_ascii=False,separators=(',',':')) for z in a)+'\n]\n')
dump('app/data/facts.json',idx)
import shutil
for d in('text','pics'): shutil.rmtree('app/'+d,ignore_errors=True); os.makedirs('app/'+d)
for k,l in enumerate(det): dump(f'app/text/{k}.json',l)
for k,s in enumerate(shards): dump(f'app/pics/{k}.json',s)
print(len(idx),'facts',len({r['id'] for r in idx}),'ids |',len(seen),'images',len(shards),'pic files',len(det),'text files | card pictures',sum('i' in r for r in idx),'| any picture',sum('i' in r or any('i' in z for z in d['x']) for r,d in zip(idx,[d for l in det for d in l])))

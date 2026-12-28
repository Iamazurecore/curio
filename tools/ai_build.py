"""Add the hand-written AI topics (ai.txt) to the app data. Safe to run again; keeps Wikipedia background already fetched."""
import json,hashlib,glob,os
F='app/data/facts.json'; P=40
facts=json.load(open(F)); old={f['id']:f for f in facts if f['c']=='ai'}
oldt={d['id']:d for p in glob.glob('app/text/ai-*.json') for d in json.load(open(p))}
curl=lambda s:s.replace("'",'’')
def quotes(s):
    out='';o=True
    for ch in s:
        if ch=='"': out+='“' if o else '”'; o=not o
        else: out+=ch
    return curl(out)
rows=[];det=[];sec=None
for l in open('ai.txt'):
    l=l.rstrip('\n')
    if l.startswith('# '): sec=l[2:]; continue
    p=l.split('|'); h=quotes(p[0].lstrip('*')); i=hashlib.sha1(h.encode()).hexdigest()[:8]
    r=dict(id=i,c='ai',h=h,s=quotes(p[1]),t=p[3],k=sec,m=f'ai-{len(rows)//P}',q=2 if p[0][0]=='*' else 1)
    for k in('img','i'):
        if i in old and k in old[i]: r[k]=old[i][k]
    x=[dict(t=quotes(p[1]))]
    if p[2]: x+=[dict(h='Try this'),dict(t=quotes(p[2]))]
    d=dict(id=i,w=p[3],x=x)
    if len(p)==6: d['src']=[p[4],p[5]]
    if i in oldt and 'wk' in oldt[i]: d['wk']=oldt[i]['wk']; d['u']=oldt[i].get('u','')
    rows.append(r);det.append(d)
def dump(p,a): open(p,'w').write('[\n'+',\n'.join(json.dumps(z,ensure_ascii=False,separators=(',',':')) for z in a)+'\n]\n')
dump(F,[f for f in facts if f['c']!='ai']+rows)
for n in range(0,len(det),P): dump(f'app/text/ai-{n//P}.json',det[n:n+P])
print(len(rows),'AI topics,',len(facts)-len(old)+len(rows),'facts, unique',len({r['id'] for r in rows}))

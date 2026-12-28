"""Give every fact a longer read and, where one fits, a figure from the same chapter."""
import json,re,math
from collections import Counter,defaultdict
from extract import sents
STOP=set('about above across after along among around because become before being below between called could different during example first found from have image includes including known large later many most much other people photo picture right credit left several should shown shows small some such than that their them then there these they this those through time used using very were what when where which while with within without work world would years labeled modification public domain commons wikimedia figure diagram image illustration drawing photograph showing depicts center shows body human system'.split())
def stem(w): return re.sub(r'(ies|es|s|ing|ed|al|ic)$','',w)
def words(s): return {stem(w) for w in re.findall(r'[a-z]{4,}',s.lower()) if w not in STOP}
def names(s): return {w.lower() for w in re.findall(r'(?<=[a-z,] )[A-Z][a-z]{3,}',s)}
def fix(t):
    if '\u0001' in t: return ''
    t=' '.join(s for s in sents(t) if '\u0003' not in s)
    t=re.sub(r'(?i)\s*\((see|refer to)?[^()]*\u0002[^()]*\)','',t).replace('\u0002','the figure')
    t=re.sub(r'the figure (a|b|c|d|part \w)\b','the figure',t)
    return re.sub(r'\s+',' ',t).strip()
def run():
    o=json.load(open('picked.json')); M=json.load(open('mods.json'))
    chap=defaultdict(list)
    for m,v in M.items(): chap[v['book'],v['ch']].append(m)
    cap=lambda f:re.sub(r'\(credit.*','',f[1])+' '+f[2]
    df=Counter(w for v in M.values() for f in v['figs'] for w in words(cap(f))); ND=sum(len(v['figs']) for v in M.values())
    idf=lambda w:math.log(ND/(1+df[w]))
    used=Counter(x['f'][0] for x in o if x['f']); stat=Counter()
    for x in o:
        m,i=x['k'].split(':'); i=int(i); m=x['bs']+'|'+m; v=M[m]; P=v['paras']
        # long read: the fact's own paragraph, then onward; earlier text as background if the section runs out
        blocks=[];n=0;seenf={x['f'][0]} if x['f'] else set();hd=P[i]['h']
        def add(j,first=False):
            nonlocal n,hd
            t=fix(P[j]['t'])
            if len(t)<60: return
            if P[j]['h']!=hd: blocks.append(dict(h=P[j]['h'])); hd=P[j]['h']
            blocks.append(dict(t=t)); n+=len(t)
            for f in P[j]['f']:
                if f[0] not in seenf and sum('f' in b for b in blocks)<2: seenf.add(f[0]); blocks.append(dict(f=f))
        add(i)
        for j in range(i+1,len(P)):
            if n>3600: break
            add(j)
        if n<2600 and i:
            back=[];k=i-1
            while k>=0 and n+sum(len(P[a]['t']) for a in back)<3400: back.insert(0,k);k-=1
            blocks.append(dict(h='Background')); hd=P[back[0]]['h']
            for j in back: add(j)
            if blocks[-1]=={'h':'Background'}: blocks.pop()
        x['blocks']=blocks
        # second line on the card: the sentences that follow the fact
        ss=sents(fix(P[i]['t'])); 
        try: k=next(a for a,s in enumerate(ss) if x['h'][:50] in s); x['sub']=' '.join(ss[k+1:k+3])
        except StopIteration: x['sub']=''
        if len(x['sub'])<40: x['sub']=fix(P[i+1]['t'])[:400] if i+1<len(P) and P[i+1]['h']==P[i]['h'] else x['sub']
        if len(x['sub'])>260: 
            s1=sents(x['sub'])[0]; x['sub']=s1 if len(s1)<=280 else ''
        if re.search('figure',x['sub']): x['sub']=''
        if x['f']: stat['own']+=1; continue
        hw=words(x['h']);tw=words(x['t']+' '+x['s']);pw=words(P[i]['t']);hn=names(x['h']);best=(0,None)
        near={f[0] for j in range(max(0,i-1),min(len(P),i+2)) for f in P[j]['f']}
        for mm in chap[v['book'],v['ch']]:
            for f in M[mm]['figs']:
                if re.match(r'\(credit “',f[1]) or not f[1].strip(): continue
                w=words(cap(f)); s=sum(idf(z) for z in w&hw)+.45*sum(idf(z) for z in w&tw-hw)+.12*sum(idf(z) for z in w&pw-hw)
                s+=5*len(names(cap(f))&hn)+(5 if f[0] in near else 0)+(2 if mm==m else 0)-.12*len(w)-2.5*used[f[0]]
                if s>best[0]: best=(s,f)
        if best[0]>=17: x['f']=best[1]; x['fs']=round(best[0],1); used[best[1][0]]+=1; stat['matched']+=1
        elif best[0]>=11 and not any('f' in b for b in blocks): blocks.insert(1,dict(f=best[1])); stat['inline only']+=1
        else: stat['none']+=1
        if x['f']: x['blocks']=[b for b in x['blocks'] if b.get('f',[0])[0]!=x['f'][0]]
    print(dict(stat),'avg chars',sum(len(b.get('t','')) for x in o for b in x['blocks'])//len(o),'unique figs',len({x['f'][0] for x in o if x['f']}|{b['f'][0] for x in o for b in x['blocks'] if 'f' in b}))
    print('facts with any picture',sum(bool(x['f']) or any('f' in b for b in x['blocks']) for x in o))
    return o
    import random
    for lo,hi in((11,13),(13,17),(17,99)):
        l=[x for x in o if lo<=x.get('fs',0)<hi]; print(lo,len(l))
        for x in random.sample(l,min(9,len(l))): print('  ',x['h'][:95],'=>',x['f'][1][:85])
    return o
if __name__=='__main__': json.dump(run(),open('rich.json','w'))

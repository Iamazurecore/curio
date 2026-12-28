"""Build quiz questions, cross-topic links and dated events from the fact pack."""
import json,re,math
from collections import Counter,defaultdict
from extract import sents
from enrich import words
F=json.load(open('app/data/facts.json')); byid={f['id']:f for f in F}
def dump(p,a): open(p,'w').write('[\n'+',\n'.join(json.dumps(z,ensure_ascii=False,separators=(',',':')) for z in a)+'\n]\n')
Q=[];done=set()
for l in open('questions.txt'):
    p=l.rstrip('\n').split('|'); m=[f for f in F if f['h'].startswith(p[0])]
    if not m: print('no fact for:',p[0]); continue
    f=m[0]; done.add(f['id'])
    if len(p)==3: o=p[2].split(';'); Q.append(dict(f=f['id'],k='c',q=p[1],a=next(x for x in o if x[-1]=='*')[:-1],o=[x.rstrip('*') for x in o]))
    else: Q.append(dict(f=f['id'],k='s',q=p[1],a=float(p[2]),u=p[3],lo=float(p[4]),hi=float(p[5])))
UNIT=r'(?: ?(?:percent|%)| (?:million|billion|trillion)?\s?(?:years?|days?|hours?|minutes?|seconds|miles|kilometers|km|meters|feet|tons|pounds|light-years?|times|degrees|species|people|cells|bones|muscles|neurons|stars|galaxies|languages|soldiers|islands|women|children|molecules|atoms))'
NUM=re.compile(r'(?<![\w.,/–\-−×$€£^])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?='+UNIT+r'\b|'+r' ?%)')
YEAR=re.compile(r'\b[Ii]n (1[0-9]{3})\b(?!s)')
for f in F:
    if f['id'] in done or f['q']<1: continue
    h=f['h']; ms=list(NUM.finditer(h)); al=len(re.findall(r'\d+',re.sub(r'(?<=\d),(?=\d)','',h)))
    y=False
    if not ms and f['c']=='history': ms=list(YEAR.finditer(h)); y=True
    if len(ms)!=1 or al>2: continue
    m=ms[0]
    if re.match(r'(Approximately \d+ years later|With the|The most common form|Although the war|Hemophilia|Some have argued|After a brief|China did so)',h): continue
    if re.search(r'(\d|to|and|or|between) $',h[:m.start(1)]) or re.match(r' ?(to|–|-|or) ?\d',h[m.end(1):]): continue
    if re.match(r'(0|1|2|24|100|365)$',m[1]): continue
    if re.search(r'\b(died|killed|murder|genocide|massacre|deaths?|enslaved|slaves?|victims|casualties|abuse|fatal)\b',h): continue
    Q.append(dict(f=f['id'],k='y' if y else 'b',q=h[:m.start(1)]+'____'+h[m.end(1):],a=m[1]))
nb=sum(q['k'] in'by' for q in Q)
# Real or fake: flip one superlative or comparison. The altered line contradicts its source by construction.
FLIP=[('largest','smallest'),('smallest','largest'),('longest','shortest'),('oldest','youngest'),('hottest','coldest'),('coldest','hottest'),('most common','least common'),('highest','lowest'),('fastest','slowest'),('closest','farthest'),('strongest','weakest'),('brightest','faintest'),('richest','poorest'),('more than','fewer than'),('heavier','lighter'),('larger than','smaller than'),('faster than','slower than'),('older than','younger than'),('most abundant','rarest')]
for f in F:
    if f['q']<1 or len(f['h'])>150 or re.search(r'\b(one of|among|some of)\b',f['h']) or re.search(r'\b(died|killed|murder|genocide|deaths?|enslaved|cancer|disease)\b',f['h']): continue
    for a,b in FLIP:
        if a=='more than': continue
        if re.search(r'\b'+b+r'\b|\band (longest|largest|highest|most)|^Fossils believed|SCID',f['h']): continue
        if len(re.findall(r'\b'+a+r'\b',f['h']))==1: Q.append(dict(f=f['id'],k='r',a=f['h'],w=re.sub(r'\b'+a+r'\b',b,f['h']))); break
dump('app/data/quiz.json',Q); print(Counter(q['k'] for q in Q))
# Rabbit-hole links: a rare word shared by facts in different topics
raw=lambda f:f['h']+' '+f['t']
W={};surf=defaultdict(Counter)
GEN=set('percent million billion thousand years year century ancient early major small region group form cause number high level time example modern common process result type part area include produce increase develop similar order total complete single main general human approximately original material structure large effect force long call different become found life states state united american people change three four five seven times less rich'.split())
for f in F:
    ws=set()
    for w in re.findall(r'[A-Za-z]{4,}',raw(f)):
        for s in words(w):
            if s not in GEN and w.lower() not in GEN: ws.add(s); surf[s][w.lower()]+=1
    W[f['id']]=ws
df=Counter(w for s in W.values() for w in s); inv=defaultdict(list)
for i,s in W.items():
    for w in s:
        if 2<=df[w]<=45: inv[w].append(i)
NOUN=set('robot chess poker drone voice memory salt gold iron copper water ocean blood brain heart bone skin eye star moon fire wine beer milk sugar coffee honey bee plant seed tree grass forest fish bird whale dog wolf horse cattle insect ant spider snake virus bacteria fungi plague fever malaria cholera penicillin antibiotic oxygen carbon hydrogen nitrogen helium calcium sodium magnet atom nucleus radiation uranium energy heat temperature ice glacier volcano volcanic earthquake crater comet asteroid planet venus mars jupiter saturn galaxy dream sleep memory language soul god myth temple tomb pyramid emperor queen king empire trade ship sail river desert island mountain cave tool stone spear weapon gunpowder gene genetic chromosome protein vitamin cell neuron nerve muscle lung kidney liver stomach stress fear pain pleasure happiness virtue knowledge truth music art painting dance pottery silk cotton rice wheat maize potato food diet fat protein aristotle plato socrates newton einstein galileo darwin freud egypt greek greece roman rome china chinese india africa japan persian mongol viking aztec maya inca mesopotamia sumerian babylon islam buddhist hindu christian mirror lens telescope microscope satellite nuclear bomb diamond silver mercury acid glass child baby birth marriage monkey ape primate neanderthal fossil dinosaur mammal reptile egg wing hair teeth tongue smell taste vision color hear clock calendar season climate rain drought flood wind lightning'.split())
key=lambda s:any(x in NOUN for x in surf[s]) or any(x.rstrip('s') in NOUN for x in surf[s])
L=[]
for f in F:
    c=Counter();via={}
    for w in W[f['id']]:
        if not key(w): continue
        for j in inv.get(w,[]):
            if j==f['id'] or byid[j]['c']==f['c']: continue
            s=math.log(2000/df[w])+byid[j]['q']*.9+(.6 if 'i' in byid[j] else 0); c[j]+=s
            if j not in via or s>via[j][0]: via[j]=(s,surf[w].most_common(1)[0][0])
    out=[];cat=Counter();vw=Counter()
    for j,_ in c.most_common(80):
        if cat[byid[j]['c']]<1 and vw[via[j][1]]<2: cat[byid[j]['c']]+=1;vw[via[j][1]]+=1;out.append([j,via[j][1]])
        if len(out)==4: break
    if out: L.append(dict(f=f['id'],l=out))
dump('app/data/links.json',L); print('linked',len(L),'avg',sum(len(x['l']) for x in L)/len(L))
# Dated sentences for an offline "On this day"
M='January February March April May June July August September October November December'.split()
rx=re.compile(r'\b('+'|'.join(M)+r') (\d{1,2}),? (1\d{3}|20[01]\d)\b'); D={}
for k,v in json.load(open('mods.json')).items():
    if v['book'].startswith(('Population','Pharm','Nutrition','Psych')): continue
    for p in v['paras']:
        for s in sents(p['t']):
            m=rx.search(s)
            if m and 50<len(s)<330 and not re.search('[\u0001\u0002\u0003]',s) and not re.match(r'(He|She|They|It|This|These|His|Her|Their)\b',s) and s[-1] in '.!”': D.setdefault(s,dict(d=f"{M.index(m[1])+1:02d}-{int(m[2]):02d}",y=int(m[3]),h=s,b=v['book']))
dump('app/data/days.json',sorted(D.values(),key=lambda x:x['d'])); print('dated',len(D),'days covered',len({x['d'] for x in D.values()}),[x['h'] for x in D.values() if x['d']=='12-28'])
import random;random.seed(4)
for k in'byr':
    l=[q for q in Q if q['k']==k]; print('##',k,len(l)); [print('-',(q.get('w') or q['q'])[:150],'|',q['a'][:12]) for q in random.sample(l,min(14,len(l)))]
print('## links');[print('-',byid[x['f']]['h'][:70],'=>',[(w,byid[j]['c'],byid[j]['h'][:45]) for j,w in x['l'][:3]]) for x in random.sample(L,9)]

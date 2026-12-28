import json,re,sys
from collections import defaultdict,Counter
Q=dict(history=390,life=370,space=300,body=230,mind=180,health=120,culture=140,chemistry=110,physics=100,philosophy=100)
X=re.compile(r"^(To understand|To avoid|At (the|that|this) (time|same|point)|As an example|There (is|are) (approach|two|three|several)|During (separation|this|that)|Though|A more precise|The (project|mirror|temple|court|city|war|study|experiment|researchers?|rule|process|event|author|reaction|results?|effect|object|device|king|book|film|test|site|team|group|patient|high energies|people|term|word|work|law|treaty|company|drug|increases?|atoms|longest|problem)\b|Due to the|Additional|Explain|Picture|Take|Within a few|Originally|In frustration|By (then|contrast|comparison)|Thanks|Just as|Not only|Unfortunately|Perhaps|Interestingly|Fortunately|Clearly|Often|Sometimes|Usually|Generally|Typically|As (the|a|an|it|they|he|she|such)\b)|n\.d\.|\b(introductory|depicted|labeled|diagram|infus\w+|administ\w+|contraindicat\w*|half-life of|trafficked|GI tract|mL|substituents?|unit cells?|numbered|adverse|Non-?Hispanic|e\.g|i\.e|versus|defibrill\w+|transfus\w+|worked|earlier|later in|last section)\b|:$",re.I)
X2=re.compile(r"MSun|\b[Tt]he (event|incident|latter|experimenter|tribes|disease|author)\b|U\.S\.?$|CDC|WHO|Census|\b(the data|participants?|contestants|simulation|excerpt|feature that follows|this feature|the test|bonds? (to|between)|orbitals?|subshell|electron pairs?|IE|ligands?|anions?|cations? in|tetrahedral|coefficient|Americans (suffer|are)|prevalence|disparit\w+|race|racial|ethnic group|billion per year|annual cost|net force|normal to|protagonist|lens corrects|affects? approximately|reported cases|survey(ed)?|respondents|Gross Domestic|GDP|stock)\b|^(One|Some|Many|Most|All|Few|Several|Much|None) (may|might|can|could|were|was|had|of the|year|area|possibility|day|reason|study)\b|^[A-Z][a-z]+ (years?|months?|days?|weeks?) (later|after|before)|^(By|In|Of|After|Before|During|At|On|With|From|Despite|Under) (the|this|that|his|her|its|their) (end|war|late|early|same|time|beginning|start|result|reign|process|case|study|course)\b",0)
def dangling(s):
    # pronoun before any proper noun / plural subject = context-dependent
    m=re.search(r'\b(he|she|his|her|him|they|their|them)\b',s)
    return bool(m and not re.search(r'(?<!^)\b[A-Z][a-z]{2,}|^[A-Z][a-z]+ [A-Z]|^[A-Z][a-z]+s\b',s[:m.start()]))
CUR=json.load(open('curated.json'));BEST=set(CUR['best']);DROP=set(CUR['drop'])
def norm(s): return {w for w in re.findall(r'[a-z]{4,}',s.lower())}
def pick():
    c=[]
    for x in json.load(open('cand.json')):
        x['best']=x['h'] in BEST
        if x['best']: x['v']+=50; c.append(x); continue
        if x['h'] in DROP or X2.search(x['h']) or dangling(x['h']): continue
        if x['c'] in('health','body','mind','life') and re.search(r'United States|Americans|adults|infants|patients',x['h']) and re.search(r'percent|%|million',x['h']): continue
        if X.search(x['h']) or '\u0001' in x['h']: continue
        if not x['p'].replace('\u0002','').replace('\u0003','').strip() or '\u0001' in x['p']: continue
        if x['c']=='health' and re.search(r'\b(should|must|never)\b',x['h']): continue
        m=re.match(r'The ([a-z]+)( [a-z]+)? (was|is|were|had|has|are)',x['h'])
        if m and not re.search(r'(?<=[a-z,] )[A-Z][a-z]{3}',x['h']): x['v']-=1.2
        c.append(x)
    c.sort(key=lambda x:-x['v']); out=[];n=Counter();para=set();sec=Counter();seen=defaultdict(list)
    for x in c:
        k=x['k'];s=(x['bs'],x['t'])
        if n[x['c']]>=Q[x['c']] or k in para or sec[s]>=2: continue
        w=norm(x['h'])
        if any(len(w&o)/max(1,len(w|o))>.45 for o in seen[x['c']]): continue
        para.add(k);sec[s]+=1;n[x['c']]+=1;seen[x['c']].append(w);out.append(x)
    return out
if __name__=='__main__':
    o=pick(); json.dump(o,open('picked.json','w'))
    print(len(o),dict(Counter(x['c'] for x in o)),'figs',sum(bool(x['f']) for x in o),{k:min(x['v'] for x in o if x['c']==k) for k in Q})
    print('best kept',sum(x['best'] for x in o),'of',len(BEST))
    import random; random.seed(11)
    for k in Q:
        l=[x for x in o if x['c']==k and not x['best']]
        print('##',k); [print('-',x['h'][:150]) for x in random.sample(l,11)]

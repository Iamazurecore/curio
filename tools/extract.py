"""Mine OpenStax CNXML for self-contained 'did you know' sentences + context + figure."""
import re,glob,json,hashlib,sys
from lxml import etree
from collections import defaultdict,Counter
SRC='/home/claude/src/'
N='{http://cnx.rice.edu/cnxml}'
BOOKS=[ # repo, collection, book title, slug, category
('astronomy','astronomy-2e','Astronomy 2e','astronomy-2e','space'),
('anatomy-physiology','anatomy-and-physiology-2e','Anatomy and Physiology 2e','anatomy-and-physiology-2e','body'),
('nursing-external-bundle','nutrition','Nutrition for Nurses','nutrition','health'),
('nursing-external-bundle','pharmacology','Pharmacology for Nurses','pharmacology','health'),
('nursing-external-bundle','population-health','Population Health for Nurses','population-health','health'),
('biology-bundle','biology-2e','Biology 2e','biology-2e','life'),
('microbiology','microbiology','Microbiology','microbiology','life'),
('chemistry-bundle','chemistry-2e','Chemistry 2e','chemistry-2e','chemistry'),
('physics','physics','Physics','physics','physics'),
('introduction-philosophy','introduction-philosophy-2e','Introduction to Philosophy 2e','introduction-philosophy-2e','philosophy'),
('world-history','world-history-volume-1','World History, Volume 1','world-history-volume-1','history'),
('world-history','world-history-volume-2','World History, Volume 2','world-history-volume-2','history'),
('psychology','psychology-2e','Psychology 2e','psychology-2e','mind'),
('neuroscience','introduction-behavioral-neuroscience','Introduction to Behavioral Neuroscience','introduction-behavioral-neuroscience','mind'),
('introduction-anthropology','introduction-anthropology','Introduction to Anthropology','introduction-anthropology','culture')]
FIGIDS=set()
def text(e):
    out=[]
    def w(x):
        if not isinstance(x.tag,str): out.append(x.tail or '');return
        t=x.tag.split('}')[-1]
        if t in('math',): out.append('\u0001')
        elif t in('figure','table','list','equation','note','footnote','newline'): out.append(' ' if t in('newline','footnote') else '\u0001')
        elif t=='link' and not (x.text or len(x)): out.append('\u0002' if x.get('target-id') in FIGIDS else '\u0003')
        elif t in('sup','sub'):
            s=''.join(x.itertext()); m=str.maketrans('0123456789+-−–n','⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁻ⁿ') if t=='sup' else str.maketrans('0123456789+-','₀₁₂₃₄₅₆₇₈₉₊₋')
            out.append(s.translate(m))
        else:
            out.append(x.text or ''); [w(c) for c in x]
        out.append(x.tail or '')
    out.append(e.text or ''); [w(c) for c in e]
    s=re.sub(r'\s+',' ',''.join(out)).strip()
    s=re.sub(r'\s*\([^()]*((19|20)\d\d[a-z]?|n\.d\.)\)',lambda m:m.group(0) if re.match(r'\s*\((in |born|c\.|ca|r\.|\d)',m.group(0)) else '',s)
    s=re.sub(r'\s*[\(\[][^()\[\]]*[\u0002\u0003][^()\[\]]*[\)\]]','',s)
    return re.sub(r'\s+([.,;:])',r'\1',s)
ABB=r'(?<!\bDr)(?<!\bMr)(?<!\bMrs)(?<!\bSt)(?<!\bvs)(?<!\be\.g)(?<!\bi\.e)(?<!\bca)(?<!\bU\.S)(?<!\bapprox)(?<!\bc)(?<!\b[A-Z])'
def sents(p): return re.split(ABB+r'(?<=[.!?])["”)]?\s+(?=[A-Z“"])',p)
BADSTART=re.compile(r'^(This|These|Those|That|It|Its|They|Their|He|His|She|Her|Him|Such|However|Therefore|Thus|Hence|Also|But|And|Or|So|Then|Yet|Instead|Moreover|Furthermore|Additionally|Similarly|Likewise|Finally|Second|Third|First,|Next|Another|Other|Others|Both|One of these|In this|In these|In that|At this|At that|By this|For this|For these|For example|For instance|In addition|In contrast|In other|In fact|On the other|As a result|As we|We |You |Let|Consider|Recall|Note|Imagine|Suppose|If you|When you|Here|There,|Because of (this|these)|After this|To this|With this|Although (this|these|it|they|he|she)|While (this|these|it|they|he|she)|Even|Unlike|Like (this|these)|Now|Again|Rather|Nevertheless|Nonetheless|Consequently|Specifically|Conversely|Accordingly|Indeed|Of (these|course)|What|Which|Who|How|Why|Where|Do |Does |Did |Is |Are |Can |Each of|Some of (these|them)|Many of (these|them)|Most of (these|them)|Meanwhile|Later|Soon|Still|Afterward|Eventually|Today, (this|these|it|they)|A second|A third|The (latter|former|same|other|second|third|two|three|above|following|result|answer|final|next|authors?|text|book|chapter|section|nurse|client|patient|figure|table|image|example|first (step|type|is|of these)))\b',re.I)
BAD=re.compile(r'[\u0001\u0002\u0003]|\b(Figure|Table|chapter|section|above|below|following|previous(ly)?|discussed|mentioned|described earlier|see |learn|textbook|exercise|we |we\'|our |us |you|your|let\'s|nurses?|clients?|as shown|shown here|this (is|was|process|theory|view|idea|case|type|period|time|region|means)|these|those|such as this|aforementioned|I|my|me|mg|mcg|dosage|dose|photo|credit|respectively)\b|http|\?|=|\[|suicid|self-harm|\brape|genital|sexual (assault|abuse)|intercourse|incest',re.I)
ANA=re.compile(r'\b(he|she|his|her|they|their|them|it|its)\b',re.I)
SURP=[(r'\bonly\b',1.2),(r'\b(largest|smallest|longest|shortest|oldest|earliest|fastest|slowest|deepest|highest|heaviest|hottest|coldest|brightest|strongest|deadliest|rarest|most (abundant|common|powerful|famous|massive|distant)|tallest|richest|farthest|closest|greatest|youngest)\b',3),
(r'\b(surprising(ly)?|remarkabl[ey]|astonishing|amazing(ly)?|incredibl[ey]|strange(ly)?|unusual(ly)?|unlike|curious(ly)?|mysterious|famous(ly)?|bizarre|extraordinar\w+|ironically|contrary|mistaken(ly)?|myth|legend|accident(al|ally)?|secret(ly)?|paradox)\b',3),
(r'\b(million|billion|trillion|thousand)s?\b',3),(r'\b\d+(\.\d+)? ?(percent|%)',2),(r'\b\d[\d,.]* (years?|days?|hours?|seconds?|minutes?|miles?|kilometers|km|meters|feet|tons|pounds|light-years?|times|degrees|species|people|cells|bones|muscles)\b',2),
(r'\b(named (after|for)|derives? from|comes from the|Greek|Latin|means “|originally|invented|discovered|the first|first (person|woman|man|human|known|people|to))\b',2),
(r'\b(can|could) (survive|live|kill|detect|travel|see|hear|smell|grow|cause|reach|last|produce|weigh|contain)\b',2),
(r'\b(poison\w*|venom\w*|explo\w+|blood|brain|die[ds]?|death|dead|ancient|emperor|pharaoh|pirate|plague|gold|diamond|dinosaurs?|whales?|sharks?|octopus\w*|bees?|ants|bats?|elephants?|black holes?|supernova\w*|comets?|asteroids?|volcano\w*|ocean|dreams?|sleep|memory|illusion|tomb|temple|lost|war|empire|coffee|chocolate|salt|sugar|wine|beer|honey|spider\w*|parasit\w*|virus\w*|fossil\w*|neanderthals?|ice|fire|lightning|venus|mars|jupiter|saturn|sun|moon|galax\w+|quantum|atoms?|soul|god|free will|happiness|heart|skin|eye|bones?|muscles?)\b',1),
(r'\b(more than|less than|up to|as (many|much|long|little|large|small|old|fast) as|equivalent to|about the size|even though|despite|although|without|never|no longer|actually|every (day|second|minute|year))\b',1.5)]
SURP=[(re.compile(a,re.I),b) for a,b in SURP]
DULL=re.compile(r"\b(important|is the study of|are the study of|refers? to|is defined as|is called|are called|known as|may include|can include|includes?|involves?|deals with|depends on|various|several factors|understanding|explain that|teachers?|students?|professor|healthcare|providers?|patients|interventions?|assess\w*|astronomers prefer|concept|approach|perspectives?|framework|factors|researchers|scholars|equation|reaction order|is associated with|play a role|policies|programs?|organizations?|laboratory|calculate\w*|measured in)\b",re.I)
def score(s):
    x=sum(b*min(2,len(r.findall(s))) for r,b in SURP)
    x+=1.2*min(2,len(re.findall(r'(?<=[a-z,] )[A-Z][a-z]{3,}',s)))/2
    if DULL.search(s): x-=3
    if re.search(r'et al\.|\((19|20)\d\d|\d{4}\)|, (19|20)\d\d\)|[a-z]\d+$',s): x-=9
    L=len(s); x-=abs(L-130)/45
    if ANA.search(s.split(',')[0][:45]): x-=2.5
    x-=0.8*max(0,s.count(',')-2)+1.5*s.count(';')+1*s.count('(')
    if re.search(r'^(The|A|An) \w+ (of|is|are|was)',s): x-=.3
    if re.search(r'\b(19|20)\d\d\b',s): x-=.5
    return x
def slug(t): 
    t=t.lower().replace('’','').replace("'",'').replace('&','and')
    return re.sub(r'[^a-z0-9]+','-',t).strip('-')
def mods(c):
    """module id -> (chapter title, chapter no, section no)"""
    r=etree.parse(c).getroot(); o={}; ch=0
    C='{http://cnx.rice.edu/collxml}';M='{http://cnx.rice.edu/mdml}'
    def walk(sub):
        nonlocal ch
        for x in sub.findall(C+'content'):
            for s in x.findall(C+'subcollection'):
                if s.find(C+'content').find(C+'subcollection') is not None: walk(s);continue
                ch+=1
                for i,m in enumerate(s.find(C+'content').findall(C+'module')): o[m.get('document')]=(s.findtext(M+'title'),ch,i)
    walk(r);return o
MOD={}
def main():
    cand=[]
    for repo,col,book,bs,cat in BOOKS:
        for m,(ct,cn,sn) in mods(f'{SRC}{repo}/collections/{col}.collection.xml').items():
            r=etree.parse(f'{SRC}{repo}/modules/{m}/index.cnxml').getroot()
            title=re.sub(r'\s+',' ',''.join(r.find(N+'title').itertext())).strip()
            content=r.find(N+'content')
            if content is None: continue
            figs={}; FIGIDS.clear(); FIGIDS.update(f.get('id') for f in content.iter(N+'figure'))
            for f in content.iter(N+'figure'):
                im=f.find('.//'+N+'image'); 
                if im is None: continue
                cap=f.find(N+'caption'); med=f.find('.//'+N+'media')
                figs[f.get('id')]=(im.get('src').split('/')[-1],text(cap) if cap is not None else '',(med.get('alt') if med is not None else '') or '')
            def ok(p):
                q=p.getparent()
                while q is not None and q is not content:
                    if not isinstance(q.tag,str): return False
                    t=q.tag.split('}')[-1]
                    if t in('exercise','problem','solution','table','caption','glossary','footnote','item','abstract'): return False
                    if re.search('summary|key-|review|critical|exercis|further|reference|bibliog|question|problem|suggest|assessment|equations|conceptual|teacher|objective|snap|practice|grasp|case-study|unfolding|worked|example',(q.get('class')or'')): return False
                    if t=='example': return False
                    q=q.getparent()
                return True
            P=[p for p in content.iter(N+'para') if ok(p)]
            T=[text(p) for p in P]
            def head(p):
                q=p.getparent()
                while q is not None:
                    if q.tag==N+'section' and q.find(N+'title') is not None: return re.sub(r'\s+',' ',''.join(q.find(N+'title').itertext())).strip()
                    q=q.getparent()
                return title
            MOD[bs+'|'+m]=dict(book=book,repo=repo,ch=ct,figs=list(figs.values()),paras=[dict(t=t,h=head(p),f=[figs[l.get('target-id')] for l in p.iter(N+'link') if l.get('target-id') in figs]) for p,t in zip(P,T)])
            for i,(p,t) in enumerate(zip(P,T)):
                if len(t)<160: continue
                sec=p.getparent(); h=None
                while sec is not None and h is None:
                    if sec.tag==N+'section' and sec.find(N+'title') is not None: h=re.sub(r'\s+',' ',''.join(sec.find(N+'title').itertext())).strip()
                    sec=sec.getparent()
                f=None
                for l in p.iter(N+'link'):
                    if l.get('target-id') in figs: f=figs[l.get('target-id')];break
                for k,s in enumerate(sents(t)):
                    s=s.strip()
                    if not 60<=len(s)<=215 or not re.match(r'[A-Z“]',s) or s[-1] not in '.!”' or s.count('“')!=s.count('”') or s.count('(')!=s.count(')'): continue
                    if BADSTART.match(s) or BAD.search(s): continue
                    v=score(s)+(1 if f else 0)
                    if v<1.6: continue
                    nxt=T[i+1] if i+1<len(T) and P[i+1].getparent() is p.getparent() else ''
                    cand.append(dict(v=round(v,2),c=cat,h=s,p=t,n=nxt,t=h or title,s=title,ch=ct,cn=cn,sn=sn,b=book,bs=bs,f=f,r=repo,k=f'{m}:{i}'))
    return cand
def clean(t):
    t=re.sub(r'\s*\u0002','',t).strip(); return t if '\u0001' not in t else ''
if __name__=='__main__':
    c=main(); print(len(c),Counter(x['c'] for x in c)); json.dump(c,open('cand.json','w')); json.dump(MOD,open('mods.json','w'))

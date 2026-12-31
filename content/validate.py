#!/usr/bin/env python3
"""usage: validate.py tNN  — checks content/raw/tNN.episodes.json and tNN.ideas.json"""
import json,sys,re,os
C={'t01':31,'t02':28,'t03':31,'t04':30,'t05':31,'t06':30,'t07':31,'t08':31,'t09':30,'t10':31,'t11':30,'t12':31}
t=sys.argv[1];d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'raw');bad=0
def err(m):
    global bad;bad+=1;print('ERR',m)
MOOD={'هادي','حنون','مشاغب','حزين دافي','محفّز','تأمّلي','مرح'}
FMT={'وجه للكاميرا','تعليق صوتي','مشهد تمثيلي','مشي وحكي','قعدة وقهوة'}
KIND={'ريل','بودكاست','إذاعة','مقابلة','وثائقي قصير','بث مباشر','سلسلة'}
FUS=re.compile(r'(?<!\w)(ليس|ليست|سوف|لماذا|الذي|التي|الذين|هذا|هذه|عايز|عاوز|ازاي|كده|دلوقتي|وش|أبغى|هاد|نحن|يجب)(?!\w)')
E=json.load(open(f'{d}/{t}.episodes.json'))
if len(E)!=C[t]: err(f'episodes {len(E)} != {C[t]}')
seen=set();op={}
for i,e in enumerate(E,1):
    for k in ('title','hook','question','closing','mood','format','visual','music','caption'):
        if not isinstance(e.get(k),str) or not e[k].strip(): err(f'#{i} missing {k}')
    for k,a,b in (('part1',2,4),('part2',1,3),('broll',3,3),('hashtags',3,6),('keywords',2,4),('tags',2,4)):
        if not isinstance(e.get(k),list) or not a<=len(e[k])<=b: err(f'#{i} {k} needs {a}-{b} items')
    s=' '.join([e['hook'],*e['part1'],e['question'],*e['part2'],e['closing']]);n=len(s.split())
    if not 95<=n<=155: err(f'#{i} words {n}')
    if e['mood'] not in MOOD: err(f'#{i} mood {e["mood"]}')
    if e['format'] not in FMT: err(f'#{i} format {e["format"]}')
    m=FUS.findall(s)
    if m: err(f'#{i} not Lebanese: {m}')
    if 'بيني وبينك' in e['closing']: err(f'#{i} signature in closing')
    for w in e['keywords']:
        if w not in s: err(f'#{i} keyword not in script: {w}')
    if e['title'] in seen: err(f'#{i} dup title')
    seen.add(e['title']);o=' '.join(e['hook'].split()[:2]);op.setdefault(o,[]).append(i)
for o,l in op.items():
    if len(l)>2: err(f'opening "{o}" repeated in {l}')
I=json.load(open(f'{d}/{t}.ideas.json'))
if len(I)!=84: err(f'ideas {len(I)} != 84')
if len({x['title'] for x in I})!=len(I): err('dup idea titles')
for i,x in enumerate(I,1):
    if x.get('kind') not in KIND: err(f'idea {i} kind')
    if len(x.get('angle','').split())<6: err(f'idea {i} angle too thin')
print('OK' if not bad else f'{bad} problems')

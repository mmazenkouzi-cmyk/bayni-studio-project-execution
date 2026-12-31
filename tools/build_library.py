"""يجمع content/raw في content/library.json ويولّد مجلد 365-EPISODES"""
import json,os,sys
R=os.path.join(os.path.dirname(__file__),'..');T=[('t01','النفس والسلام الداخلي','#b98a3c','مصالحة النفس، الحدود، الراحة، والمراية'),('t02','الحب والزواج والعِشرة','#b5483f','تفاصيل الحب اليومي بعد ما يخلص الفيلم'),('t03','الأهل والأولاد','#8c9a5b','بيوت، طاولات سفرة، وحب ما بينقال'),('t04','الصحبة والجيرة والناس','#6fa3a8','البناية، الدكّانة، والرفيق'),('t05','الشغل والرزق والطموح','#c9763d','الصنعة، التعب، وقيمة الإيد'),('t06','الغربة والبيت والمكان','#5f7fa3','المطارات، الشنط، ومفاتيح البيوت'),('t07','الخوف والوقعة والقومة','#8f5f86','شجاعة زغيرة بتكفّي'),('t08','الذكريات وأيام زمان','#a88b6a','الكاسيت، الصوبيا، وريحة الصيف'),('t09','الحكي والسكوت','#d0a24c','شو منقول، وشو منبلع'),('t10','الشاشة والسوشال ميديا','#4f8f86','حياتنا من ورا الزجاج'),('t11','الوقت والعادات وتفاصيل النهار','#c08a78','القهوة، العجقة، وخمس دقايق'),('t12','العطا والفقد والأمل','#7d8f6a','الكرسي الفاضي والإيد المفتوحة')]
FIX={('t04','بين التالت والرابع'):'سندويش بالأسانسير',('t09','شيش بيش'):'طاولة بلا حكي'};FI={('t07','أول زبون'):'نهار الفتحة',('t07','وزن الشنطة'):'طوابق اللازم',('t11','دفتر الدكّانة'):'ساعة الدكّنجي'}
E=[];I=[];n=0
for t,*_ in T:
    for i,e in enumerate(json.load(open(f'{R}/content/raw/{t}.episodes.json')),1):
        n+=1;e['title']=FIX.get((t,e['title']),e['title']);E.append(dict(code=f'B{n:03d}',theme=t,**e))
    for x in json.load(open(f'{R}/content/raw/{t}.ideas.json')): x['title']=FI.get((t,x['title']),x['title']);I.append(dict(theme=t,**x))
assert len(E)==365 and len({e['title'] for e in E})==365 and len({x['title'] for x in I})==len(I)>=1000
json.dump(dict(themes=[dict(id=a,name=b,color=c,description=d) for a,b,c,d in T],episodes=E,ideas=I),open(f'{R}/content/library.json','w'),ensure_ascii=False)
O=f'{R}/365-EPISODES';os.makedirs(O,exist_ok=True);ix=['# مكتبة ٣٦٥ حلقة: «بيني وبينك»\n']
for k,(t,b,_,d) in enumerate(T,1):
    L=[e for e in E if e['theme']==t];f=f'{k:02d}-{b.replace(" ","-")}.md';ix.append(f'\n## [{b}]({f}) ({len(L)} حلقة)\n'+'\n'.join(f"- {e['code']} {e['title']}" for e in L));o=[f'# {b}\n\n{d}\n']
    for e in L: o.append(f"\n---\n\n## {e['code']} | {e['title']}\n\n**المزاج:** {e['mood']}، **الشكل:** {e['format']}\n\n{e['hook']}\n\n"+'\n\n'.join(e['part1'])+f"\n\n**{e['question']}**\n\n"+'\n\n'.join(e['part2'])+f"\n\n{e['closing']}\n\nوهيدا… بيني وبينك.\n\n> **الصورة:** {e['visual']}\n>\n> **لقطات مساندة:** {'، '.join(e['broll'])}\n>\n> **الموسيقى:** {e['music']}\n>\n> **نص المنشور:** {e['caption']} {' '.join('#'+h.lstrip('#') for h in e['hashtags'])}\n")
    open(f'{O}/{f}','w').write(''.join(o))
open(f'{O}/00-الفهرس.md','w').write('\n'.join(ix));open(f'{O}/ideas-1008.md','w').write('# بنك الأفكار\n'+''.join(f"\n## {b}\n\n"+''.join(f"- **{x['title']}** ({x['kind']}): {x['angle']}\n" for x in I if x['theme']==t) for t,b,*_ in T))
print(len(E),len(I))

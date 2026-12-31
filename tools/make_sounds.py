"""يولّد موسيقى ومؤثرات صوتية أصلية بالكود (بلا عيّنات من أحد) — حرّة الاستعمال."""
import numpy as np, wave, subprocess, json, os
R=44100; out=os.path.join(os.path.dirname(__file__),'../assets/sounds'); os.makedirs(out,exist_ok=True); rng=np.random.default_rng(7)
def pluck(f,d,bright=.5,amp=1):
    n=int(R/f); N=int(R*d); b=rng.uniform(-1,1,n); k=max(1,int((1-bright)*n/9)); b=np.convolve(np.r_[b,b],np.ones(k)/k,'same')[:n]; o=np.zeros(N); 
    cur=b.copy(); p=0; damp=.996 if f<250 else .992
    while p<N: m=min(n,N-p); o[p:p+m]=cur[:m]; cur=damp*.5*(cur+np.roll(cur,1)); p+=n
    e=np.minimum(1,np.arange(N)/(R*.002))*np.minimum(1,(N-np.arange(N))/(R*.05)); return amp*o*e/(np.abs(o).max()+1e-9)
def pad(fs,d,amp=.2,a=1.5):
    t=np.arange(int(R*d))/R; o=sum(np.sin(2*np.pi*f*x*t+p)*g for f in fs for x,g,p in((1,1,0),(1.003,.7,1),(2,.25,2),(.5,.4,0))); e=np.clip(t/a,0,1)*np.clip((d-t)/a,0,1); return amp*o*e/len(fs)
def verb(x,mix=.3,d=1.8):
    n=int(R*d); ir=rng.normal(size=n)*np.exp(-np.arange(n)/(R*d/5)); ir=np.convolve(ir,np.ones(12)/12,'same'); L=len(x)+n; w=np.fft.irfft(np.fft.rfft(x,L)*np.fft.rfft(ir,L),L)[:len(x)]; return x*(1-mix)+mix*w/(np.abs(w).max()+1e-9)*np.abs(x).max()
def hit(f,d,amp,nz=0): t=np.arange(int(R*d))/R; return amp*(np.sin(2*np.pi*f*(1+.6*np.exp(-t*40))*t)*np.exp(-t*14/d*.5)+nz*rng.normal(size=len(t))*np.exp(-t*50))
hz=lambda m:440*2**((m-69)/12)
def put(a,x,t): i=int(t*R); m=min(len(x),len(a)-i); a[i:i+m]+=x[:m] if m>0 else 0
SC={'nahawand':[0,2,3,5,7,8,10],'kurd':[0,1,3,5,7,8,10],'ajam':[0,2,4,5,7,9,11],'hijaz':[0,1,4,5,7,8,10]}
def piece(root,scale,chords,bpm,seed,perc=0,dens=.6,bright=.45,padamp=.22,T=48):
    r=np.random.default_rng(seed); s=SC[scale]; N=int(R*T); a=np.zeros(N); b=60/bpm; bar=b*4; deg=lambda k:root+12*(k//7)+s[k%7]; k=4; n=int(T/bar)
    for i in range(n):
        c=chords[i%len(chords)]; put(a,pad([hz(deg(c)-12),hz(deg(c+2)),hz(deg(c+4))],bar*1.3,padamp),i*bar); put(a,pluck(hz(deg(c)-24),b*3.5,.25,.5),i*bar)
        if i>0:
            for st in range(8):
                if r.random()<dens*(1 if st%2==0 else .55): k=int(np.clip(k+r.integers(-2,3),0,10)); k=c+4 if st==0 else k; put(a,pluck(hz(deg(k)+12*(root<50)),b*2,bright,.32*(1.15 if st==0 else .85)),i*bar+st*b/2+r.uniform(0,.012))
        if perc and i>1:
            for st,ty in((0,'d'),(3,'t'),(4,'t') if perc==1 else (2.5,'d'),(6,'d'),(7,'t')): put(a,hit(75,.35,.38*perc/1.5,.05) if ty=='d' else hit(330,.09,.1*perc,.7),i*bar+st*b/2)
    a=verb(a); t=np.arange(N)/R; return a*np.clip(t/1.5,0,1)*np.clip((T-t)/3,0,1)
def noise_sweep(d,up): 
    n=int(R*d); x=rng.normal(size=n); X=np.zeros(n); y=0; fc=np.geomspace(200,6000,n) if up else np.geomspace(6000,200,n); al=1-np.exp(-2*np.pi*fc/R)
    for i in range(n): y+=al[i]*(x[i]-y); X[i]=y
    t=np.linspace(0,1,n); return X*np.sin(np.pi*t)**1.5
M=[('بيني وبينك – لحن البرنامج',piece(50,'nahawand',[0,5,3,4],66,11,0,.6),['موسيقى','هادي','حنون']),('بلكون المسا',piece(48,'ajam',[0,3,5,4],72,23,0,.5,.5),['موسيقى','هادي','تأمّلي']),('قهوة وحكي',piece(52,'ajam',[0,5,3,4],92,31,1,.75,.6,.14),['موسيقى','مرح','مشاغب']),('كرسي فاضي',piece(45,'kurd',[0,1,5,0],56,47,0,.38,.35,.28),['موسيقى','حزين دافي']),('طلعة الجبل',piece(50,'nahawand',[0,3,5,6],100,59,1.6,.7,.55,.18),['موسيقى','محفّز']),('عتبة البيت',piece(47,'hijaz',[0,1,0,3],64,61,.8,.5,.45,.22),['موسيقى','تأمّلي','حنون'])]
t=np.arange(int(R*2.2))/R; ding=sum(np.sin(2*np.pi*f*t)*g*np.exp(-t*k) for f,g,k in((880,1,3),(1760,.5,5),(2637,.3,8)))
n=np.arange(int(R*.05))/R
M+=[('هبّة انتقال',noise_sweep(.9,True),['مؤثّر صوتي','انتقال']),('هبّة نازلة',noise_sweep(.9,False),['مؤثّر صوتي','انتقال']),('رنّة',ding,['مؤثّر صوتي','تنبيه']),('كبسة',np.r_[np.sin(2*np.pi*1800*n)*np.exp(-n*150),np.zeros(3000)],['مؤثّر صوتي']),('ضربة عميقة',verb(np.r_[hit(48,1.4,1,.1),np.zeros(R)],.25),['مؤثّر صوتي','دراما']),('تصاعد',np.concatenate([noise_sweep(3,True)[:int(R*1.6)]*np.linspace(0,1,int(R*1.6))**2,np.zeros(4000)]),['مؤثّر صوتي','توتّر'])]
idx=[]
for i,(name,x,tags) in enumerate(M,1):
    f=f'{i:02d}.mp3'; x=x/np.abs(x).max()*.85; w=wave.open('/tmp/_s.wav','wb'); w.setparams((1,2,R,0,'NONE','')); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
    af=['-af','loudnorm=I=-18:TP=-2'] if i<=6 else []; subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/_s.wav',*af,'-ar','44100','-b:a','160k',f'{out}/{f}'],check=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'{out}/{f}','-filter_complex','color=0x2b201b:s=480x270[b];[0:a]aformat=channel_layouts=mono,showwavespic=s=480x270:colors=0xe0a83e[w];[b][w]overlay=format=auto','-frames:v','1',f'{out}/{f}.jpg'],check=True)
    idx.append(dict(name=name,file=f,duration=round(len(x)/R,2),tags=tags))
os.remove('/tmp/_s.wav'); json.dump(idx,open(f'{out}/index.json','w'),ensure_ascii=False,indent=1); print(len(idx))

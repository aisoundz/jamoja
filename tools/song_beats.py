# Beat grid, key and mix points for every workout song -> /home/claude/out/beats.json
from scipy.signal import butter,sosfilt
import librosa,numpy as np,json,re,os,warnings;warnings.filterwarnings('ignore')
D='/home/claude/jamoja/app/songs/';S=json.loads('['+re.search(r'\[\n(.*)\n\]',open(D+'songs.js').read(),re.S)[1].rstrip(',')+']')
MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];MIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
CMAJ=[8,3,10,5,12,7,2,9,4,11,6,1];CMIN=[5,12,7,2,9,4,11,6,1,8,3,10]
out={}
for s in S:
    os.system(f"ffmpeg -v error -y -i {D}{s['id']}.m4a -ac 1 -ar 22050 /tmp/w/b.wav");y,sr=librosa.load('/tmp/w/b.wav',sr=None);hop=256;dur=len(y)/sr
    o=librosa.onset.onset_strength(y=y,sr=sr,hop_length=hop,aggregate=np.median);o=o/(o.max()+1e-9)
    low=librosa.onset.onset_strength(S=librosa.power_to_db(librosa.feature.melspectrogram(y=y,sr=sr,hop_length=hop,fmax=160,n_mels=8)),sr=sr);low=low[:len(o)]/(low.max()+1e-9);e=o[:len(low)]+low
    fps=sr/hop;t=np.arange(len(e))/fps;best=(-1,)
    for lo,hi,st in [(s['bpm']-4,s['bpm']+4,.05)]:
        for b in np.arange(lo,hi,st):
            P=60/b;ph=np.exp(-2j*np.pi*t/P);z=abs((e*ph).sum())+.5*abs((e*ph**2).sum())
            if z>best[0]:best=(z,b)
    b0=best[1]
    for b in np.arange(b0-.06,b0+.06,.005):
        P=60/b;ph=np.exp(-2j*np.pi*t/P);z=abs((e*ph).sum())+.5*abs((e*ph**2).sum())
        if z>best[0]:best=(z,b)
    b=best[1];P=60/b;pulse=[np.interp(np.arange(x,dur-.1,P),t,e).mean() for x in np.arange(0,P,.004)];off=np.argmax(pulse)*.004
    # the exact moment: claps and hats have the sharpest attack, so line the grid up on them (within 60 ms of the first guess)
    q=np.zeros(0)
    for lo,hi in((1800,5000),(6000,10500)):
        z=abs(sosfilt(butter(4,[lo,hi],'band',fs=sr,output='sos'),y));w=int(.006*sr);z=np.log(np.convolve(z,np.ones(w)/w,'same')+1e-3);k=int(.012*sr);z=np.maximum(0,z[k:]-z[:-k]);g=np.arange(-.06,.06,.002);n=np.arange(8,int((dur-12)/P));v=np.array([np.interp(off+n*P+x,np.arange(len(z))/sr,z).mean() for x in g]);q=v/v.mean() if not len(q) else q+v/v.mean()
    if q.max()>4:off=off+g[np.argmax(q)]
    # does the tempo drift? compare the phase at the start and the end
    def phase(a,c):
        m=(t>=a)&(t<c);return [np.interp(np.arange(off+np.ceil((a-off)/P)*P+d,c,P),t,e).mean() for d in np.arange(-.08,.08,.004)]
    dr=[(np.argmax(phase(a,a+25))-20)*.004 for a in np.arange(5,dur-30,25)]
    # downbeat: the beat of four with the most low end and harmonic change
    ch=librosa.feature.chroma_cqt(y=y,sr=sr,hop_length=512);beats=np.arange(off,dur-P,P);cb=np.array([ch[:,int(x*sr/512):max(int(x*sr/512)+1,int((x+P)*sr/512))].mean(1) for x in beats]);d=np.r_[0,np.linalg.norm(np.diff(cb,axis=0),axis=1)];lb=np.interp(beats,t,low)
    sc=[d[i::4].mean()/d.mean()+.5*lb[i::4].mean()/lb.mean() for i in range(4)];db=int(np.argmax(sc));first=off+db*P
    r=librosa.feature.rms(y=y,hop_length=512)[0];rt=np.arange(len(r))*512/sr;bars=np.arange(first,dur-4*P,4*P);en=np.array([r[(rt>=x)&(rt<x+4*P)].mean() for x in bars]);ref=np.median(en)
    i0=next((i for i in range(len(en)-4) if en[i]>.85*ref and en[i:i+4].mean()>.9*ref and bars[i]<32),None);i0=max([i for i in range(len(en)-4) if bars[i]<42],key=lambda i:en[i:i+4].mean()-en[max(0,i-4):i].mean()*.3 if i else en[:4].mean()*.7) if i0 is None else i0;i1=max(i for i in range(4,len(en)) if en[i]>.8*ref and en[i-3:i+1].mean()>.88*ref) if any(en[i]>.8*ref and en[i-3:i+1].mean()>.88*ref for i in range(4,len(en))) else max(i for i in range(len(en)) if en[i]>.7*ref)
    c=ch.mean(1);cand=[(np.corrcoef(np.roll(MAJ,k),c)[0,1],f'{CMAJ[k]}B') for k in range(12)]+[(np.corrcoef(np.roll(MIN,k),c)[0,1],f'{CMIN[k]}A') for k in range(12)]
    out[s['id']]=dict(bpm=round(float(b),3),b0=round(float(first),3),key=max(cand)[1],**{'in':round(float(bars[i0]),3),'out':round(float(bars[i1]+4*P),3)},dur=round(dur,2),e=round(float(ref),4));print(s['id'],out[s['id']],)
json.dump(out,open('/home/claude/out/beats.json','w'))

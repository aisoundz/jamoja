# Stand-in coach voice (Kokoro, free, Apache 2.0) for every line in map.json -> app/coach/<id>.m4a + lines.js. Recorded clips replace these files one for one.
import os,json,re,subprocess,sys,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('/home/claude/tts/kokoro-v1.0.onnx','/home/claude/tts/voices-v1.0.bin');A='/home/claude/jamoja/app/coach/'
m=json.load(open(A+'map.json'));have={t for _,t in m}
ex=['Get in position.',"You're in.","Let's go.",'Workout stopped early.','Workout done.','Great work.','Switch sides','Coach on.','New move.','Last set.','Halfway there.','Stand side-on to a wall and mark your highest standing reach.','Jump and mark your highest touch.','Measure the gap.','Best of 3.','Two-foot takeoff from behind a line.','Measure from the line to the back of the nearest heel.','Strict reps, chest to one inch from the floor, full lockout.','No resting on the floor or in a pike.','Count until form breaks.','Forearm plank in a straight line.','Stop the clock when the hips sag or pike.','Cap it at 3 minutes.','Three markers 5 yards apart.','Start at the middle, sprint 5 yards one way, 10 yards back, 5 yards through the middle.','Best of 2.','Two markers 25 yards apart.','Run there and back 6 times (12 lengths), touching the line each time.','One all-out attempt.']+[str(i) for i in range(31,61)]
n=max(int(re.sub(r'\D','',i)) for i,_ in m)
for t in ex:
    if t not in have: n+=1;m.append([f'c{n:03d}',t])
json.dump(m,open(A+'map.json','w'),ensure_ascii=False,separators=(',',':'))
V=sys.argv[1] if len(sys.argv)>1 else 'am_michael'
key=lambda t:re.sub(r'\.(?!\d)','',re.sub(r'[^a-z0-9.%]+',' ',re.sub(r"['’]",'',t.lower()))).strip()
L={}
for i,t in m:
    if os.path.exists(A+i+'.m4a'): L[key(t)]=i+'.m4a'; continue
    s=re.sub(r'\bsec\b','seconds',t);s=re.sub(r'\bmi\b','miles',s).replace('1 miles','1 mile') if re.search(r'\d mi\b',s) else s;s=re.sub(r'\byd\b','yards',s);s=s.replace('5-10-5','five ten five').replace('Iso','eye-so')
    num=re.fullmatch(r'\d+',t);s=s+'!' if num else s
    a,sr=k.create(s,voice=V,speed=1.25 if num else 1.12,lang='en-us');x=np.where(abs(a)>.012)[0];a=a[max(0,x[0]-300):x[-1]+1400];sf.write('/tmp/w/v.wav',a,sr)
    subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/w/v.wav','-af','highpass=f=90,equalizer=f=3200:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3.5:attack=4:release=90:makeup=5,loudnorm=I=-13:TP=-1.2:LRA=7,afade=t=in:d=0.006','-ar','44100','-ac','1','-c:a','aac','-b:a','56k','-movflags','+faststart',A+i+'.m4a'],check=True);L[key(t)]=i+'.m4a'
open(A+'lines.js','w').write('// The coach: spoken line -> clip. Made by tools/coach_voice.py. Right now these are a stand-in voice; recorded clips replace the files.\nexport const LINES = '+json.dumps(L,ensure_ascii=False)+';\n');print(len(L))

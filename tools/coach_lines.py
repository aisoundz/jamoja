# Rebuilds app/coach/lines.js from map.json and the clips in app/coach. Run it after adding or replacing any clip.
# Each clip's address carries a stamp made from its contents, so a replaced file is always downloaded fresh, never an old saved copy.
import json,re,os,hashlib
A=os.path.join(os.path.dirname(__file__),'..','app','coach','')
key=lambda t:re.sub(r'\.(?!\d)','',re.sub(r'[^a-z0-9.%]+',' ',re.sub(r"['’]",'',t.lower()))).strip()
m=json.load(open(A+'map.json'));L={};no=[]
for i,t in m:
    f=A+i+'.m4a'
    if os.path.exists(f):L[key(t)]=f"{i}.m4a?v={hashlib.sha1(open(f,'rb').read()).hexdigest()[:8]}"
    else:no.append(i)
open(A+'lines.js','w').write("// The coach: spoken line -> clip, in Anis's own voice (made on HT9). Made by tools/coach_lines.py.\nexport const LINES = "+json.dumps(L,ensure_ascii=False)+';\n')
print(len(m),'lines,',len(L),'with a clip. No clip yet:',' '.join(no) or 'none')

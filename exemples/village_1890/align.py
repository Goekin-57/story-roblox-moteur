import json, re, difflib, numpy as np, soundfile as sf, subprocess
from faster_whisper import WhisperModel
subprocess.run(['ffmpeg','-v','error','-y','-i','voice.mp3','-ar','48000','-ac','1','v48.wav'],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i','voice.mp3','-ar','16000','-ac','1','v16.wav'],check=True)
m=WhisperModel('small',device='cpu',compute_type='int8')
a16,_=sf.read('v16.wav',dtype='float32')
segs,_=m.transcribe(a16,language='fr',word_timestamps=True,beam_size=5)
hw=[w for s in segs for w in s.words]
txt=open('narration_prompt.txt').read()
paras=[re.sub(r'\[[^\]]*\]','',p).strip() for p in txt.split('\n\n') if p.strip()]
ref=[]
for pi,p in enumerate(paras):
    for t in p.split(): ref.append((t,pi))
norm=lambda s: re.sub(r'[^a-zàâçéèêëîïôûùüÿœæ0-9]','',s.lower())
A=[norm(t) for t,_ in ref]; B=[norm(w.word) for w in hw]
sm=difflib.SequenceMatcher(None,A,B,autojunk=False)
times=[None]*len(ref)
for a,b,n in sm.get_matching_blocks():
    for k in range(n): times[a+k]=(hw[b+k].start,hw[b+k].end)
# interpolate missing
for i in range(len(times)):
    if times[i] is None:
        prev=next((times[j] for j in range(i-1,-1,-1) if times[j]),(0,0)); nxt=next((times[j] for j in range(i+1,len(times)) if times[j]),(prev[1]+0.3,prev[1]+0.6))
        times[i]=(prev[1],max(prev[1]+0.05,nxt[0]))
print('matched',sum(1 for a,b,n in sm.get_matching_blocks() for _ in range(n)),'/',len(ref))
# insert pauses between paragraphs
v,sr=sf.read('v48.wav'); PAUSE=0.85
out=[]; words=[]; shift=0; cur=0
ends=[max(times[i][1] for i in range(len(ref)) if ref[i][1]==p) for p in range(len(paras))]
starts=[min(times[i][0] for i in range(len(ref)) if ref[i][1]==p) for p in range(len(paras))]
cuts=[(ends[p]+starts[p+1])/2 for p in range(len(paras)-1)]
bounds=[0]+cuts+[len(v)/sr]
for p in range(len(paras)):
    a,b=int(bounds[p]*sr),int(bounds[p+1]*sr)
    out.append(v[a:b]); 
    for i,(t,pi) in enumerate(ref):
        if pi==p: words.append(dict(w=t,start=round(times[i][0]-bounds[p]+cur,3),end=round(times[i][1]-bounds[p]+cur,3),seq=p+1))
    cur+=(b-a)/sr
    if p<len(paras)-1: out.append(np.zeros(int(PAUSE*sr))); cur+=PAUSE
lead=np.zeros(int(0.4*sr)); 
for w in words: w['start']+=0.4; w['end']+=0.4
full=np.concatenate([lead]+out+[np.zeros(int(2.5*sr))])
sf.write('voice.wav',full,sr)
json.dump(words,open('words.json','w'),ensure_ascii=False,indent=0)
print('duree',round(len(full)/sr,2),'mots',len(words))
for p in range(len(paras)):
    ws=[w for w in words if w['seq']==p+1]; print(p+1, ws[0]['start'], ws[-1]['end'])

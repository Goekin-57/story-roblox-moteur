import json
W = json.load(open('words.json', encoding='utf-8')); FPS = 30; END = 17.58
def w(i, lead=0.12): return max(0, W[i]['start'] - lead)
F = 0.35
L = [('q1',1,0.0),('q2',1,w(3)),('q3',1,w(7)),
     ('q4',2,w(12,F)),
     ('q5',3,w(15,F)),('q6',3,w(19)),
     ('q7',4,w(24,F)),('q8',4,w(30))]
out = []; fr0 = 0
for i, (sid, seq, st) in enumerate(L):
    en = L[i+1][2] if i+1 < len(L) else END
    f1 = round(en*FPS); fr = f1-fr0
    out.append(dict(id=sid, seq=seq, start=round(fr0/FPS, 3), frames=fr, dur=round(fr/FPS, 3))); fr0 = f1
json.dump(out, open('shots.json', 'w'), indent=0)
print(len(out), 'plans', sum(o['frames'] for o in out)/FPS)
for o in out: print(o)

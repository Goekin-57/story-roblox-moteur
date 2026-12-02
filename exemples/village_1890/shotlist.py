import json
W = json.load(open('words.json')); FPS = 30; END = 121.77
def w(i, lead=0.12): return max(0, W[i]['start'] - lead)
F = 0.35  # first shot of a sequence starts a little before its first word
L = [('p01',1,0.0),('p02',1,w(3)),('p03',1,w(12)+0.05),('p04',1,w(20)),
 ('p05',2,w(25,F)),('p07',2,w(32)),('p06',2,w(40)),('p08',2,w(46)),
 ('p09',3,w(50,F)),('p10',3,w(53)),('p11',3,w(56)),('p12',3,w(60)),('p12b',3,w(67)),
 ('p13',4,w(73,F)),('p14',4,w(77)),('p15',4,w(84)),('p16',4,w(90)),
 ('p17',5,w(97,F)),('p20',5,w(110)),('p18',5,w(116)),('p19',5,w(120)+0.2),
 ('p21',6,w(122,F)),('p22',6,w(129)),('p23',6,w(137)),('p24',6,w(142)),
 ('p25',7,w(146,F)),('p26',7,w(150)),('p27',7,w(155)),('p28',7,w(163)),
 ('p29',8,w(171,F)),('p30',8,w(175)),('p31',8,w(185)),('p32',8,w(190)),
 ('p33',9,w(196,F)),('p34',9,w(201)),('p35',9,w(208)),('p36',9,w(216)),
 ('p37',10,w(222,F)),('p38',10,w(229)),('p39',10,w(233)),('p40',10,w(241)),
 ('p41',11,w(244,F)),('p42',11,w(252)),('p43',11,w(258)),('p44',11,w(264)),
 ('p45',12,w(270,F)),('p46',12,w(280)),('p47',12,w(285)),('p48',12,w(289))]
out = []; fr0 = 0
for i, (sid, seq, st) in enumerate(L):
    en = L[i+1][2] if i+1 < len(L) else END
    f1 = round(en*FPS); fr = f1-fr0
    out.append(dict(id=sid, seq=seq, start=round(fr0/FPS, 3), frames=fr, dur=round(fr/FPS, 3))); fr0 = f1
json.dump(out, open('shots.json', 'w'), indent=0)
print(len(out), 'plans', sum(o['frames'] for o in out)/FPS)
for o in out:
    if o['dur'] < 1.2 or o['dur'] > 4.5: print('DUREE', o['id'], o['dur'])

import sys,glob,os
from PIL import Image, ImageDraw
ids=sys.argv[2:]; out=sys.argv[1]
fr=['10','50','90']
tw,th=180,320
im=Image.new('RGB',(tw*len(fr)*2+10, th*((len(ids)+1)//2)),'black')
d=ImageDraw.Draw(im)
for i,s in enumerate(ids):
    col=i%2; row=i//2
    for j,f in enumerate(fr):
        p=f'stills/{s}_{f}.jpg'
        if os.path.exists(p):
            t=Image.open(p).resize((tw,th)); im.paste(t,(col*(tw*3+10)+j*tw,row*th))
    d.rectangle([col*(tw*3+10),row*th,col*(tw*3+10)+60,row*th+18],fill='black'); d.text((col*(tw*3+10)+3,row*th+3),s,fill='yellow')
im.save(out,quality=85)

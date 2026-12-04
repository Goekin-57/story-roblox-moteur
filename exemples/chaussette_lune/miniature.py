# Miniature verticale 1080x1920 : une image du rendu final + titre en gros (police Archivo Black, OFL)
import subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

shot, t = sys.argv[1], sys.argv[2]
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', t, '-i', f'shots/{shot}.mp4', '-frames:v', '1', '-q:v', '2', '/tmp/mini_src.jpg'], check=True)
im = Image.open('/tmp/mini_src.jpg').convert('RGB').resize((1080, 1920))
font = ImageFont.truetype('../../tools/fonts/ArchivoBlack-Regular.ttf', 108)
small = ImageFont.truetype('../../tools/fonts/ArchivoBlack-Regular.ttf', 66)
lines = [('LA CHAUSSETTE', font, '#ffffff'), ('DE LA LUNE', font, '#ffd23a')]
# soft dark band behind the title for contrast
band = Image.new('L', im.size, 0); bd = ImageDraw.Draw(band); bd.rectangle([0, 1290, 1080, 1720], fill=150)
band = band.filter(ImageFilter.GaussianBlur(60)); im = Image.composite(Image.new('RGB', im.size, (10, 8, 30)), im, band)
d = ImageDraw.Draw(im)
y = 1330
for txt, f, col in lines:
    w = d.textlength(txt, font=f)
    d.text(((1080 - w) / 2, y), txt, font=f, fill=col, stroke_width=10, stroke_fill='#000000'); y += 135
sub = 'Un conte tout doux'
w = d.textlength(sub, font=small); d.text(((1080 - w) / 2, y + 20), sub, font=small, fill='#ffffff', stroke_width=6, stroke_fill='#000000')
im.save('miniature.jpg', quality=92)
print('miniature.jpg')

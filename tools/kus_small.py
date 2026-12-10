# Versions légères des photos produits pour les cartes et les vignettes (640 px max, WebP 75)
#   python3 -I tools/kus_small.py [projet]      (Pillow requis)
# assets/p/<nom>.webp  ->  assets/p/s/<nom>.webp ; ne refait que les photos plus récentes que leur version légère
import os, sys
from PIL import Image
PROJ = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(PROJ, 'assets', 'p'); DST = os.path.join(SRC, 's')
os.makedirs(DST, exist_ok=True)
n = 0
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.webp'): continue
    a, b = os.path.join(SRC, f), os.path.join(DST, f)
    if os.path.exists(b) and os.path.getmtime(b) >= os.path.getmtime(a): continue
    im = Image.open(a)
    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
    if max(im.size) > 640:
        r = 640 / max(im.size); im = im.resize((round(im.size[0] * r), round(im.size[1] * r)), Image.LANCZOS)
    im.save(b, 'WEBP', quality=75, method=5); n += 1
print(n, 'versions légères créées dans assets/p/s/')

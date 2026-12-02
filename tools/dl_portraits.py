import json, urllib.request, urllib.error, os, time, re, sys
from PIL import Image, ImageDraw
R = json.load(open('designers_raw.json', encoding='utf-8'))
UA = {'User-Agent': 'KUS-site-builder/1.0 (static site prototype)'}
tiles = []
for d in R:
    im = d.get('image')
    if not im or not im.get('thumb'): continue
    f = 'dimg/' + re.sub(r'[^a-z0-9]+', '-', d['name'].lower()) + '.jpg'
    if not os.path.exists(f):
        url = re.sub(r'/(\d+)px-', '/500px-', im['thumb']) if (im.get('w') or 0) > 500 else im['thumb']
        data, wait = None, 20
        for k in range(5):
            try:
                data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read(); break
            except urllib.error.HTTPError as e:
                if e.code == 429: time.sleep(int(e.headers.get('Retry-After') or wait)); wait *= 2
                else:
                    print('erreur', e.code, d['name'], url); break
            except Exception: time.sleep(5)
        if not data: print('échec', d['name']); continue
        open(f, 'wb').write(data); print('ok', d['name'], flush=True); time.sleep(3)
    tiles.append((d['name'], f))
W = 200
sheet = Image.new('RGB', (W * 6, (W + 30) * ((len(tiles) + 5) // 6)), 'white')
dr = ImageDraw.Draw(sheet)
for i, (n, f) in enumerate(tiles):
    t = Image.open(f).convert('RGB'); t.thumbnail((W, W))
    x, y = (i % 6) * W, (i // 6) * (W + 30)
    sheet.paste(t, (x + (W - t.width) // 2, y))
    dr.text((x + 4, y + W + 6), n[:28], fill='black')
sheet.save('designers_sheet.jpg', quality=85)
print('total', len(tiles))

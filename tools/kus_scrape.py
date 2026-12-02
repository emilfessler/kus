# Extrait les fiches produits de kus.design (données publiques) -> products.json
import re, json, sys, html, urllib.request, urllib.error, urllib.parse, concurrent.futures as cf
OUT = sys.argv[1]
sm = open(OUT + '/prod-sitemap.xml', encoding='utf-8').read()
urls = re.findall(r'<loc>(https://www\.kus\.design/page-d-articles/[^<]+)</loc>', sm)
import os, time, hashlib
CACHE = OUT + '/html'; os.makedirs(CACHE, exist_ok=True)
def get(u):
    f = CACHE + '/' + hashlib.md5(u.encode()).hexdigest() + '.html'
    if os.path.exists(f) and os.path.getsize(f) > 10000: return open(f, encoding='utf-8').read()
    req = urllib.request.Request(urllib.parse.quote(u, safe=':/%'), headers={'User-Agent': 'Mozilla/5.0'})
    wait = 20
    for _ in range(6):
        try:
            s = urllib.request.urlopen(req, timeout=60).read().decode('utf-8', 'replace')
            open(f, 'w', encoding='utf-8').write(s); time.sleep(1.5); return s
        except urllib.error.HTTPError as e:
            err = e
            if e.code == 429: time.sleep(wait); wait *= 2
            else: break
        except Exception as e: err = e; time.sleep(5)
    raise err
def parse(u):
    s = get(u)
    ld = re.search(r'<script type="application/ld\+json">(\{"@context":"https://schema.org/","@type":"Product".*?)</script>', s, re.S)
    d = json.loads(ld.group(1)) if ld else {}
    cats = []
    m = re.search(r'"categories":(\[\{"id":"[^\]]*\])', s)
    if m:
        try: cats = [c['name'] for c in json.loads(m.group(1))]
        except Exception: pass
    imgs = []
    for im in d.get('image', []):
        x = re.sub(r'/v1/.*$', '', im['contentUrl'])
        if x not in imgs: imgs.append(x)
    # infos supplémentaires (sections du produit : dimensions, état…)
    info = []
    m = re.search(r'"additionalInfo":(\[.*?\])\s*,\s*"', s)
    if m:
        try: info = [(i.get('title'), i.get('description')) for i in json.loads(m.group(1))]
        except Exception: pass
    off = d.get('offers', {})
    return {'url': u, 'slug': u.rsplit('/', 1)[1], 'name': d.get('name'), 'sku': d.get('sku'),
            'description': d.get('description', ''), 'price': off.get('price'), 'currency': off.get('priceCurrency'),
            'available': 'InStock' in off.get('availability', ''), 'categories': cats, 'images': imgs, 'info': info}
res, fails = [], []
with cf.ThreadPoolExecutor(1) as ex:
    fut = {ex.submit(parse, u): u for u in urls}
    for f in cf.as_completed(fut):
        try: res.append(f.result())
        except Exception as e: fails.append((fut[f], str(e)))
order = {u: i for i, u in enumerate(urls)}
res.sort(key=lambda r: order[r['url']])
json.dump(res, open(OUT + '/products.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('ok', len(res), 'échecs', len(fails), fails[:5])

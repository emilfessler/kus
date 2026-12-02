import json, urllib.request, urllib.error, os, time, re, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
UA = {'User-Agent': 'KUS-site-builder/1.0 (static site prototype)'}
for d in json.load(open('designers_raw.json', encoding='utf-8')):
    im = d.get('image')
    if not im or d['name'] == 'Egon Eiermann': continue
    f = 'dimg/' + re.sub(r'[^a-z0-9]+', '-', d['name'].lower()) + '.jpg'
    if os.path.exists(f): continue
    base = im['thumb'].split('?')[0]
    m = re.match(r'(https://upload.wikimedia.org/wikipedia/commons)/(\w/\w\w)/(.+)$', base)
    url = base
    for k in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40).read()
            open(f, 'wb').write(data); print('ok', d['name'], len(data), flush=True); break
        except urllib.error.HTTPError as e:
            print('http', e.code, d['name'], flush=True); time.sleep(int(e.headers.get('Retry-After') or 20))
        except Exception as e:
            print('err', repr(e), d['name'], flush=True); time.sleep(5)
    time.sleep(4)

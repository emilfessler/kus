# Recherche des designers (personnes) sur Wikidata : identifiant, dates, nationalité, description,
# portrait Commons (licence + auteur), page Wikipédia FR/EN.  -> designers_raw.json
import json, sys, time, urllib.request, urllib.error, urllib.parse, io, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
UA = {'User-Agent': 'KUS-site-builder/1.0 (static site prototype)'}
OUT = sys.argv[1]

# nom affiché -> requête (orthographe corrigée)
PEOPLE = ['Grete Jalk', 'Sigfried Giedion', 'Goffredo Reggiani', 'Alfred Müller', 'Eero Saarinen', 'Le Corbusier',
  'Marcel Breuer', 'Arne Vodder', 'Louis Paolozzi', 'Pierre Guariche', 'Gaetano Sciolari', 'Poul Cadovius', 'Dieter Reinhold',
  'Niko Kralj', 'Charles Pollock', 'Werner Stoff', 'Robert Slezák', 'Niels Bendtsen', 'Roger Equey', 'Hans Olsen',
  'Egon Eiermann', 'Torbjørn Afdal', 'Hans Wegner', 'Mario Bellini', 'Anton Lorenz', 'Mart Stam', 'Jaroslav Šmídek',
  'Arne Jacobsen', 'Bertil Vallien', 'Kaija Aarikka', 'Margarete Schütte-Lihotzky', 'Horst Dahlbeck', 'Henning Kjærnulf',
  'Václav Žalud', 'Vico Magistretti', 'Alf Svensson', 'Roberto Pamio', 'Helmut Maag', 'Toni Zuccheri', 'Ernest Aguet',
  'Cesare Stoffi', 'Júlia Gaubek', 'Poul Hundevad', 'Andries Dirk Copier', 'Willy Guhl', 'Erich Jachmann', 'Johannes Sorth',
  'René-Jean Caillette', 'Svante Skogh', 'Aksel Kjersgaard', 'Geoffrey Harcourt', 'Wilhelm Wagenfeld', 'Nils Jonsson',
  'Vincenzo Nason', 'Jindřich Halabala', 'Gastone Rinaldi', 'Ib Kofod-Larsen', 'Paolo Piva', 'Oswald Haerdtl', 'Alvar Aalto',
  'Alessandro Mandruzzato', 'Arnold Zahner', 'Poul Sørensen', 'Marcel Gascoin', 'Oswald Haerdtl', 'Kaare Klint',
  'Henri Busquet', 'Svend Aage Eriksen', 'Ann Wärff', 'Renato Toso', 'Charles Eames', 'Uno Kristiansson', 'Étienne-Henri Martin']
PEOPLE = list(dict.fromkeys(PEOPLE))

import os, hashlib
CACHE = os.path.join(os.path.dirname(os.path.abspath(OUT)), 'wdcache'); os.makedirs(CACHE, exist_ok=True)
def get(url, tries=6):
    f = os.path.join(CACHE, hashlib.md5(url.encode()).hexdigest() + '.json')
    if os.path.exists(f): return json.load(open(f, encoding='utf-8'))
    wait = 15
    for k in range(tries):
        try:
            data = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))
            json.dump(data, open(f, 'w', encoding='utf-8')); time.sleep(1.2); return data
        except urllib.error.HTTPError as e:
            err = e
            if e.code == 404: raise
            ra = e.headers.get('Retry-After')
            time.sleep(int(ra) if ra and ra.isdigit() else wait); wait *= 2
        except Exception as e:
            err = e; time.sleep(5)
    raise err

def wd(params):
    return get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json'}))

JOBS = re.compile(r'design|architect|artist|artiste|céram|ceram|verr|glass|ébénist|cabinet|sculpt|mobilier|furniture|peintre|painter|décorat|decorat|craft|artisan|potter|potier|textile|tisser|weaver|ingénieur|engineer|historien de l.art|critique', re.I)
def human_entity(name):
    best = None
    for lang in ('fr', 'en'):
        r = wd({'action': 'wbsearchentities', 'search': name, 'language': lang, 'type': 'item', 'limit': 7})
        ids = [x['id'] for x in r.get('search', [])]
        if not ids: continue
        ents = wd({'action': 'wbgetentities', 'ids': '|'.join(ids), 'props': 'claims|labels|descriptions|sitelinks',
                   'languages': 'fr|en'})['entities']
        for i in ids:
            e = ents[i]
            p31 = [c['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for c in e.get('claims', {}).get('P31', [])]
            if 'Q5' not in p31: continue
            desc = ' '.join(v.get('value', '') for v in e.get('descriptions', {}).values())
            if JOBS.search(desc): return e
            best = best or e
    return None   # homonyme sans métier du design : on préfère ne rien attribuer

def claim(e, p):
    out = []
    for c in e.get('claims', {}).get(p, []):
        v = c['mainsnak'].get('datavalue', {}).get('value')
        if v is not None: out.append(v)
    return out

def year(v):
    try: return int(v['time'][1:5])
    except Exception: return None

def label(qid):
    e = wd({'action': 'wbgetentities', 'ids': qid, 'props': 'labels', 'languages': 'fr|en'})['entities'][qid]
    return (e.get('labels', {}).get('fr') or e.get('labels', {}).get('en') or {}).get('value')

def commons_info(fname):
    r = get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({
        'action': 'query', 'titles': 'File:' + fname, 'prop': 'imageinfo', 'iiprop': 'url|extmetadata|size',
        'iiurlwidth': 600, 'format': 'json'}))
    page = next(iter(r['query']['pages'].values()))
    ii = page.get('imageinfo', [{}])[0]
    md = ii.get('extmetadata', {})
    g = lambda k: (md.get(k, {}) or {}).get('value')
    return {'file': fname, 'thumb': ii.get('thumburl'), 'page': ii.get('descriptionurl'), 'w': ii.get('width'), 'h': ii.get('height'),
            'license': g('LicenseShortName'), 'artist': g('Artist'), 'credit': g('Credit'), 'usage': g('UsageTerms'),
            'restrictions': g('Restrictions')}

def summary(lang, title):
    try:
        return get(f'https://{lang}.wikipedia.org/api/rest_v1/page/summary/' + urllib.parse.quote(title.replace(' ', '_')))
    except Exception:
        return None

res = []
for n in PEOPLE:
    e = human_entity(n)
    if not e:
        print('—', n, ': introuvable'); res.append({'name': n}); continue
    qid = e['id']
    d = {'name': n, 'qid': qid,
         'label': (e['labels'].get('fr') or e['labels'].get('en') or {}).get('value'),
         'desc': (e['descriptions'].get('fr') or e['descriptions'].get('en') or {}).get('value'),
         'born': year(claim(e, 'P569')[0]) if claim(e, 'P569') else None,
         'died': year(claim(e, 'P570')[0]) if claim(e, 'P570') else None}
    nat = claim(e, 'P27')
    d['nationality'] = label(nat[0]['id']) if nat else None
    img = claim(e, 'P18')
    d['image'] = commons_info(img[0]) if img else None
    sl = e.get('sitelinks', {})
    for lang in ('fr', 'en'):
        t = sl.get(lang + 'wiki', {}).get('title')
        if t:
            s = summary(lang, t)
            if s: d['wiki'] = {'lang': lang, 'title': t, 'url': s.get('content_urls', {}).get('desktop', {}).get('page'), 'extract': s.get('extract')}
            break
    res.append(d)
    print('✓' if d['image'] else '·', n, '→', d['label'], '|', d['desc'], '|', d['born'], d['died'], '| img:', (d['image'] or {}).get('license'), '| wiki:', (d.get('wiki') or {}).get('lang'))
    time.sleep(0.4)
json.dump(res, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('portraits', sum(1 for d in res if d.get('image')), '/', len(res))

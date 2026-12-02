# Assemble designers.js : une fiche par designer (personne) cité dans le catalogue.
#   python -I kus_designers_build.py <designers_raw.json> <dossier dimg> <projet>
# Sources : Wikidata (CC0) pour dates / nationalité, Wikipédia (CC BY-SA, crédité) pour le texte,
# Wikimedia Commons pour les portraits (licence et auteur crédités). Les correspondances fausses
# (homonymes) sont écartées ici, à la main.
import json, re, os, sys, html, unicodedata, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
from PIL import Image

RAW, DIMG, PROJ = sys.argv[1], sys.argv[2], sys.argv[3]
R = {d['name']: d for d in json.load(open(RAW, encoding='utf-8'))}
s = open(os.path.join(PROJ, 'catalogue.js'), encoding='utf-8').read()
CAT = json.loads(s[s.index('['):s.rindex(';')])
OUT_IMG = os.path.join(PROJ, 'assets', 'd'); os.makedirs(OUT_IMG, exist_ok=True)

BRANDS = {'BAG Turgi', 'Doria', 'Ercol', 'Herman Miller', 'Holmegaard', 'Japy', 'Knoll', 'Mazzega', 'Peill & Putzler',
          'Stoll Giroflex', 'Thonet', 'Uluv', 'Wild & Spiez'}
WRONG = {'Alfred Müller', 'Paolo Piva', 'Poul Sørensen'}          # homonymes : aucune donnée reprise
NO_PHOTO = {'Egon Eiermann'}                                       # pas un portrait (timbre-poste)
CROP = {'Marcel Gascoin': (110, 0, 330, 240)}                      # silhouette entière : recadrage sur le buste
# descriptions en français (Wikidata ne donne parfois que l'anglais)
DESC_FR = {
    'Grete Jalk': 'designer de mobilier danoise', 'Sigfried Giedion': 'historien et critique de l’architecture suisse',
    'Eero Saarinen': 'architecte et designer américain d’origine finlandaise', 'Marcel Breuer': 'architecte et designer hongro-américain, issu du Bauhaus',
    'Arne Vodder': 'designer de mobilier danois', 'Pierre Guariche': 'décorateur et designer français',
    'Niko Kralj': 'architecte et designer slovène', 'Charles Pollock': 'designer industriel américain',
    'Hans Olsen': 'designer de mobilier danois', 'Egon Eiermann': 'architecte et designer allemand',
    'Hans Wegner': 'designer de mobilier danois', 'Mario Bellini': 'architecte et designer italien',
    'Mart Stam': 'architecte et créateur de chaises néerlandais', 'Jaroslav Šmídek': 'architecte et designer tchèque',
    'Arne Jacobsen': 'architecte et designer danois', 'Bertil Vallien': 'artiste verrier, sculpteur et designer suédois',
    'Kaija Aarikka': 'designer et entrepreneuse finlandaise', 'Margarete Schütte-Lihotzky': 'architecte autrichienne',
    'Václav Žalud': 'sculpteur tchécoslovaque', 'Vico Magistretti': 'architecte et designer italien',
    'Roberto Pamio': 'architecte et designer d’intérieur italien', 'Toni Zuccheri': 'artiste verrier italien',
    'Júlia Gaubek': 'architecte d’intérieur et designer de mobilier hongroise', 'Andries Dirk Copier': 'artiste verrier néerlandais',
    'Willy Guhl': 'designer suisse, pionnier du design industriel', 'René-Jean Caillette': 'décorateur et designer français',
    'Geoffrey Harcourt': 'designer de mobilier britannique', 'Wilhelm Wagenfeld': 'designer industriel allemand, élève du Bauhaus',
    'Jindřich Halabala': 'architecte et designer de mobilier tchécoslovaque', 'Gastone Rinaldi': 'designer italien',
    'Oswald Haerdtl': 'architecte et designer autrichien', 'Alvar Aalto': 'architecte et designer finlandais',
    'Marcel Gascoin': 'décorateur et designer français', 'Ann Wärff': 'artiste verrière suédoise',
    'Charles Eames': 'designer, architecte et cinéaste américain', 'Étienne-Henri Martin': 'décorateur et designer français',
}
# textes anglais de Wikipédia, traduits
BIO_FR = {
    'Hans Olsen': 'Hans Olsen (1919–1992) est un designer de mobilier danois, auteur de nombreuses pièces au style très personnel.',
    'Bertil Vallien': 'Bertil Vallien est un artiste suédois qui travaille surtout la sculpture, la céramique, le verre et le design.',
    'Kaija Aarikka': 'Kaija Aarikka-Ruokonen est une designer et entrepreneuse finlandaise.',
    'Oswald Haerdtl': 'Oswald Haerdtl est un architecte autrichien. Son travail a été présenté dans l’épreuve d’architecture du concours d’art des Jeux olympiques de 1936.',
    'Ann Wärff': 'Ann Wolff (Ann Wärff) est une artiste verrière qui vit et travaille entre le Gotland, en Suède, et Berlin. Ses pièces soufflées, gravées ou coulées explorent la vie des femmes et leur place dans la société. Elle est considérée comme l’une des fondatrices du mouvement international du Studio Glass.',
    'Étienne-Henri Martin': 'Étienne-Henri Martin est un designer et décorateur français dont le travail associe le classicisme et l’avant-garde du design français.',
}

def slug(t):
    t = unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')

def plain(h):
    t = re.sub(r'<[^>]+>', ' ', h or '')
    t = html.unescape(re.sub(r'\s+', ' ', t)).strip()
    t = re.sub(r'(Unknown author)\s*\1', r'\1', t)
    return t.replace('Unknown author', 'auteur inconnu').replace('Anonymous', 'anonyme')

designers = {}
for p in CAT:
    n = p['designer']
    if not n or n in BRANDS: continue
    designers.setdefault(n, 0); designers[n] += 1

out = []
for n in sorted(designers, key=lambda x: x.split(' ')[-1]):
    raw = R.get(n) or {}
    if n in WRONG or not raw.get('qid'): raw = {}
    d = {'id': slug(n), 'name': n, 'born': raw.get('born'), 'died': raw.get('died'),
         'desc': DESC_FR.get(n) or raw.get('desc'), 'n': designers[n]}
    w = raw.get('wiki')
    if w:
        d['wiki'] = {'url': w['url'], 'lang': w['lang']}
        text = BIO_FR.get(n) or (w.get('extract') if w['lang'] == 'fr' else None)
        if text: d['bio'] = [t.strip() for t in re.split(r'\n+', text) if t.strip()]
    im = raw.get('image')
    f = os.path.join(DIMG, re.sub(r'[^a-z0-9]+', '-', n.lower()) + '.jpg')
    if im and os.path.exists(f) and n not in NO_PHOTO:
        I = Image.open(f).convert('L')                       # vignette en noir et blanc, comme la maquette
        if n in CROP: I = I.crop(CROP[n])
        if max(I.size) > 900: I.thumbnail((900, 900))
        I.save(os.path.join(OUT_IMG, d['id'] + '.webp'), 'WEBP', quality=82)
        d['img'] = 'assets/d/' + d['id'] + '.webp'
        lic = im.get('license') or ''
        d['credit'] = (f'Photo : {html.escape(plain(im.get("artist")) or "auteur inconnu")}, '
                       f'<a href="{html.escape(im["page"])}" rel="noopener" target="_blank">{html.escape(lic or "Wikimedia Commons")}</a>')
    out.append(d)

js = ('/* Designers du catalogue KUS — généré par scratchpad/kus_designers_build.py.\n'
      '   Dates : Wikidata (CC0). Textes : Wikipédia (CC BY-SA, lien sur chaque page). Portraits : Wikimedia Commons\n'
      '   (licence et auteur affichés). Maisons d’édition (Knoll, Thonet…) : pas de page. */\n'
      'window.KUS_DESIGNERS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(os.path.join(PROJ, 'designers.js'), 'w', encoding='utf-8').write(js)
print('designers', len(out), '| portraits', sum(1 for d in out if d.get('img')), '| textes', sum(1 for d in out if d.get('bio')),
      '| dates', sum(1 for d in out if d.get('born')))
print('sans portrait :', ', '.join(d['name'] for d in out if not d.get('img')))

# Construit le catalogue du site à partir des fiches extraites de kus.design
#   python -I kus_build.py <products.json> <projet>
# - télécharge les photos (redimensionnées par le CDN Wix, 1400 px max), les convertit en WebP
# - range chaque produit dans une des 6 catégories du site (ou Archives s'il n'est plus disponible)
# - déduit l'année, le designer, le mouvement, les couleurs et les dimensions depuis le texte
# - écrit catalogue.js (window.KUS_CATALOGUE)
import json, re, os, sys, io, time, unicodedata, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image

SRC, PROJ = sys.argv[1], sys.argv[2]
IMG_DIR = os.path.join(PROJ, 'assets', 'p')
os.makedirs(IMG_DIR, exist_ok=True)
MAX_IMGS = 6
P = json.load(open(SRC, encoding='utf-8'))

def slug(s):
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def norm(s):
    return unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()

# ---------- catégories ----------
SUB2CAT = {
    'assises': 'assises', 'fauteuils': 'assises', 'chaises': 'assises', 'tabourets': 'assises', 'canapes': 'assises',
    'daybeds': 'assises', 'bancs': 'assises',
    'rangements': 'rangements', 'rangement': 'rangements', 'bibliotheques': 'rangements', 'commodes': 'rangements',
    'sideboards': 'rangements', 'table de chevet': 'rangements', 'tables de chevet': 'rangements', 'bureaux': 'rangements',
    'bureau': 'rangements', 'tables': 'rangements', 'porte-manteaux': 'rangements',
    'luminaires': 'luminaires', 'lampes de table': 'luminaires', 'lampes sur pied': 'luminaires', 'lampe sur pied': 'luminaires',
    'lustres': 'luminaires', 'appliques': 'luminaires', 'lampe industrielle': 'luminaires', 'lampes industrielles': 'luminaires',
    'objets': 'objets', 'bougeoirs': 'objets', 'vases': 'objets', 'vaisselle': 'objets', 'montres': 'objets', 'miroirs': 'objets',
    'electromenager': 'objets', 'accessoires': 'objets',
    'textiles': 'textiles', 'couvertures': 'textiles', 'tapis': 'textiles', 'rideaux': 'textiles', 'mercerie': 'textiles',
    'tissage': 'textiles', "tissus d'ameublement": 'textiles', 'portemanteaux': 'rangements', 'lampes industrielles': 'luminaires',
    'art et artisanat': 'art', 'art & artisanat': 'art', 'art': 'art', 'artisanat': 'art', 'ceramique': 'art', 'creations': 'art',
}
# libellé du type (sous-catégorie Wix, au singulier)
SUB_LABEL = {
    'fauteuils': 'Fauteuil', 'chaises': 'Chaise', 'tabourets': 'Tabouret', 'canapes': 'Canapé', 'daybeds': 'Daybed',
    'bibliotheques': 'Bibliothèque', 'commodes': 'Commode', 'sideboards': 'Sideboard', 'table de chevet': 'Table de chevet',
    'bureaux': 'Bureau', 'bureau': 'Bureau', 'tables': 'Table', 'porte-manteaux': 'Porte-manteau',
    'lampes de table': 'Lampe de table', 'lampes sur pied': 'Lampe sur pied', 'lampe sur pied': 'Lampe sur pied', 'lustres': 'Lustre',
    'appliques': 'Applique', 'lampe industrielle': 'Lampe industrielle', 'bougeoirs': 'Bougeoir', 'vases': 'Vase',
    'vaisselle': 'Vaisselle', 'montres': 'Montre', 'miroirs': 'Miroir', 'electromenager': 'Électroménager',
    'accessoires': 'Accessoire', 'couvertures': 'Couverture', 'tapis': 'Tapis', 'rideaux': 'Rideau', 'mercerie': 'Mercerie',
    'tissage': 'Tissage', "tissus d'ameublement": "Tissu d'ameublement", 'portemanteaux': 'Porte-manteau', 'lampes industrielles': 'Lampe industrielle', 'ceramique': 'Céramique', 'creations': 'Création KUS', 'art': 'Art', 'artisanat': 'Artisanat',
}
# mots du nom -> (catégorie, type) quand Wix ne donne pas de catégorie (pièces archivées)
NAME_RULES = [
    (r'\bfauteuil', 'assises', 'Fauteuil'), (r'\bchaise', 'assises', 'Chaise'), (r'\btabouret', 'assises', 'Tabouret'),
    (r'\bcanape|\bsofa|\bbanquette', 'assises', 'Canapé'), (r'\bdaybed|\blit de repos', 'assises', 'Daybed'),
    (r'\bbanc\b', 'assises', 'Banc'), (r'\bsiege|\bchauffeuse|\bassise', 'assises', 'Assise'),
    (r'\blampadaire|\blampe sur pied', 'luminaires', 'Lampe sur pied'), (r'\blustre|\bsuspension|\bplafonnier', 'luminaires', 'Lustre'),
    (r'\bapplique', 'luminaires', 'Applique'), (r'\blampe|\bluminaire|\blampe de bureau', 'luminaires', 'Lampe de table'),
    (r'\bcommode', 'rangements', 'Commode'), (r'\bsideboard|\benfilade|\bbuffet', 'rangements', 'Sideboard'),
    (r'\bbibliotheque|\betagere', 'rangements', 'Bibliothèque'), (r'\bcabinet|\barmoire|\bmeuble|\bvaisselier|\bsecretaire', 'rangements', 'Rangement'),
    (r'\bchevet', 'rangements', 'Table de chevet'), (r'\bbureau', 'rangements', 'Bureau'),
    (r'\btable|\bconsole|\bdesserte|\bgueridon', 'rangements', 'Table'), (r'\bporte-?manteau', 'rangements', 'Porte-manteau'),
    (r'\btapis', 'textiles', 'Tapis'), (r'\bcouverture|\bplaid|\bplaid', 'textiles', 'Couverture'),
    (r'\btapisserie|\btenture|\btissage|\bkilim', 'textiles', 'Tissage'), (r'\brideau|\bcoussin|\btissu', 'textiles', 'Textile'),
    (r'\bbougeoir|\bchandelier', 'objets', 'Bougeoir'), (r'\bvase|\bsoliflore', 'objets', 'Vase'),
    (r'\bmiroir', 'objets', 'Miroir'), (r'\bhorloge|\bpendule|\bmontre|\breveil', 'objets', 'Horloge'),
    (r'\bplateau|\bservice|\btasse|\bcafetiere|\btheiere|\bcarafe|\bverre|\bbol|\bassiette|\bplat\b|\bcoupe', 'objets', 'Vaisselle'),
    (r'\bradio|\btelephone|\bventilateur|\bmixeur|\bgrille-pain', 'objets', 'Électroménager'),
    (r'\bsculpture|\bstatue|\bdeesse|\bceramique|\bpoterie|\btableau|\bgravure|\blithographie|\bpeinture|\baffiche', 'art', 'Art'),
]

# ---------- designers connus (recherchés dans le nom et la description) ----------
DESIGNERS = ['Charles Pollock', 'Niko Kralj', 'Nico Kralj', 'Arne Jacobsen', 'Arne Vodder', 'Hans Wegner', 'Hans J. Wegner', 'Børge Mogensen',
    'Borge Mogensen', 'Finn Juhl', 'Kai Kristiansen', 'Grete Jalk', 'Poul Kjærholm', 'Verner Panton', 'Eero Saarinen', 'Charles Eames',
    'Ray Eames', 'George Nelson', 'Harry Bertoia', 'Marcel Breuer', 'Mies van der Rohe', 'Le Corbusier', 'Charlotte Perriand',
    'Pierre Jeanneret', 'Jean Prouvé', 'Pierre Guariche', 'Joseph-André Motte', 'Pierre Paulin', 'Olivier Mourgue', 'Michel Cadestin',
    'Jacques Adnet', 'Mathieu Matégot', 'Mategot', 'Alvar Aalto', 'Ilmari Tapiovaara', 'Yrjö Kukkapuro', 'Eero Aarnio', 'Tapio Wirkkala',
    'Egon Eiermann', 'Anton Lorenz', 'Thonet', 'Michael Thonet', 'Josef Hoffmann', 'Adolf Loos', 'Otto Wagner', 'Oswald Haerdtl',
    'Oswald Heardtl', 'Gio Ponti', 'Joe Colombo', 'Vico Magistretti', 'Achille Castiglioni', 'Ettore Sottsass', 'Gae Aulenti',
    'Gaetano Pesce', 'Mario Bellini', 'Giancarlo Piretti', 'Carlo Mollino', 'Franco Albini', 'Osvaldo Borsani', 'Marco Zanuso',
    'Willy Rizzo', 'Max Bill', 'Hans Bellmann', 'Willy Guhl', 'Alfred Roth', 'Hans Coray', 'Le Klint', 'Poul Henningsen',
    'Wilhelm Wagenfeld', 'Christian Dell', 'Marianne Brandt', 'Alfred Müller', 'Werner Stoff', 'Peill & Putzler', 'Peill et Putzler',
    'Doria', 'Kaiser Idell', 'Jielde', 'Jieldé', 'Bernard-Albin Gras', 'Gras', 'Serge Mouille', 'Isamu Noguchi', 'Ingo Maurer',
    'Verner Panton', 'Sergio Rodrigues', 'Antonin Kybal', 'Jindřich Halabala', 'Jindrich Halabala', 'Ludvík Volák', 'Antonín Šuman',
    'Miroslav Navrátil', 'Bohumil Landsman', 'Josef Hoffmann', 'Ton', 'TON', 'Fritz Hansen', 'Wilkhahn', 'Knoll', 'Herman Miller',
    'Vitra', 'Cassina', 'Artemide', 'Kartell', 'Fischel', 'Kohn', 'Horgen Glarus', 'Embru', 'Wohnbedarf', 'Belmag', 'BAG Turgi',
    'Temde', 'Kosta Boda', 'Bertil Vallien', 'Orrefors', 'Iittala', 'Holmegaard', 'Rosenthal', 'Arabia', 'Gustavsberg', 'Dansk',
    'Jens Quistgaard', 'Stig Lindberg', 'Kay Bojesen', 'Georg Jensen', 'Wiener Werkstätte', 'Heike Schildhauer', 'Japy',
    'Stol Kamnik', 'Uluv', 'ÚLUV', 'Wild & Spiez', 'Wild und Spiez', 'Interlübke', 'De Sede', 'Robert Haussmann', 'Trix Haussmann',
    'Mobilier International', 'Airborne', 'Steiner', 'Meurop', 'Pierre Cardin', 'Tobia Scarpa', 'Afra Scarpa', 'Cini Boeri',
    'Mart Stam', 'Gerrit Rietveld', 'Jan Kuypers', 'Cees Braakman', 'Pastoe', 'Friso Kramer', 'Wim Rietveld', 'Gispen', 'W.H. Gispen',
    'Rudolf Wolf', 'Elsrijk', 'Philips', 'Louis Kalff', 'Hala Zeist', 'Herda', 'Anvia', 'Dijkstra', 'Hillebrand', 'Staff', 'Kaiser',
    'Erco', 'Stilnovo', 'Guzzini', 'Harvey Guzzini', 'Fontana Arte', 'Venini', 'Murano', 'Mazzega', 'Kalmar', 'J.T. Kalmar',
    'Hustadt', 'Doria Leuchten', 'Richard Essig', 'Hillebrand', 'Lyfa', 'Louis Poulsen', 'Fog & Morup', 'Fog & Mørup', 'Vilhelm Lauritzen',
    'Eileen Gray', 'Robert Mallet-Stevens', 'René Herbst', 'Jacques Biny', 'Arredoluce', 'Angelo Lelli', 'Pia Guidetti Crippa',
    'Goffredo Reggiani', 'Reggiani', 'Fase', 'Lumi', 'Luxus', 'Hans-Agne Jakobsson', 'Hans Agne Jakobsson', 'Carl Auböck', 'Auböck',
    'Ercol', 'Lucian Ercolani', 'G-Plan', 'Robin Day', 'Ernest Race', 'Hille', 'Bruno Mathsson', 'Yngve Ekström', 'Sven Ivar Dysthe',
    'Ingmar Relling', 'Westnofa', 'Rastad & Relling', 'Fredrik Kayser', 'Torbjørn Afdal', 'Severin Hansen', 'Illum Wikkelsø',
    'Nanna Ditzel', 'Ib Kofod-Larsen', 'Peter Hvidt', 'Orla Mølgaard-Nielsen', 'France & Søn', 'Kurt Østervig', 'Johannes Andersen',
    'Henning Kjærnulf', 'Erik Buch', 'Gunni Omann', 'Svend Aage Madsen', 'Aksel Kjersgaard', 'Ole Wanscher', 'Kaare Klint',
    'Mogens Koch', 'Nils Jonsson', 'Erik Kolling Andersen', 'Hans Olsen', 'Henry Kjærnulf', 'Jacob Kjær', 'Tove Kindt-Larsen',
    'Edvard Kindt-Larsen', 'Oswald Heardtl'
]
DESIGNERS = sorted(set(DESIGNERS), key=len, reverse=True)
CANON = {'Nico Kralj': 'Niko Kralj', 'Oswald Heardtl': 'Oswald Haerdtl', 'Hans J. Wegner': 'Hans Wegner', 'Borge Mogensen': 'Børge Mogensen',
         'Mategot': 'Mathieu Matégot', 'Peill et Putzler': 'Peill & Putzler', 'Jielde': 'Jieldé', 'Wild und Spiez': 'Wild & Spiez',
         'ÚLUV': 'Uluv', 'TON': 'Ton', 'Jindrich Halabala': 'Jindřich Halabala', 'Hans Agne Jakobsson': 'Hans-Agne Jakobsson',
         'Doria Leuchten': 'Doria', 'Fog & Morup': 'Fog & Mørup', 'Auböck': 'Carl Auböck', 'Gras': 'Bernard-Albin Gras',
         'Harvey Guzzini': 'Guzzini', 'J.T. Kalmar': 'Kalmar', 'W.H. Gispen': 'Gispen', 'Reggiani': 'Goffredo Reggiani',
         'Michael Thonet': 'Thonet', 'Kaiser': 'Kaiser Idell'}
SHORT_RISKY = {'Ton', 'TON', 'Gras', 'Staff', 'Kaiser', 'Lumi', 'Fase', 'Luxus', 'Murano', 'Steiner', 'Airborne', 'Dansk', 'Herda', 'Philips'}

UP = r"[A-ZÀ-ÖØ-Þ][\w\-àâäçéèêëîïôöûüùøåíóúñčřšžý]+"
NOT_PERSON = {'Art', 'Déco', 'Space', 'Age', 'Bauhaus', 'Design', 'Suisse', 'Italie', 'France', 'Danemark', 'Suède', 'Allemagne'}
def find_designer(name, desc):
    def in_list(text, people):
        for d in DESIGNERS:
            if (' ' in d) != people: continue
            pat = r'(?<![\w-])' + re.escape(d) + r'(?![\w-])'
            if d in SHORT_RISKY:
                if re.search(pat, text): return CANON.get(d, d)
            elif re.search(pat, text, re.I): return CANON.get(d, d)
        return None
    # 1. « … de/par/d' Prénom Nom » dans le titre
    m = re.search(r"(?:\bde\s+|\bpar\s+|\bd['’])(" + UP + r"(?:\s+" + UP + r"){1,2})", name)
    if m and not (set(m.group(1).split()) & NOT_PERSON):
        n = m.group(1)
        return CANON.get(n, n)
    # 2. une personne connue (titre puis description), 3. une maison d'édition connue
    desc = desc.replace('Heike Schildhauer', '')   # elle restaure : son nom dans le texte ne fait pas d'elle la créatrice
    return in_list(name, True) or in_list(desc, True) or in_list(name, False) or in_list(desc, False)


# ---------- corrections vérifiées à la main (orthographe, attributions fausses) ----------
NAME_FIX = {'Mart Stamm': 'Mart Stam', 'Hans Holsen': 'Hans Olsen', 'Ib Koford Larsen': 'Ib Kofod-Larsen',
    'Kaijaaija Aarikka': 'Kaija Aarikka', 'Wáclav Zalud': 'Václav Žalud', 'Julii Gaubek': 'Júlia Gaubek',
    'Ceasar Stoffi': 'Cesare Stoffi', 'Alvar AAlto': 'Alvar Aalto', 'Vicenzo Nason': 'Vincenzo Nason',
    'Alessandro Mandrozzatto': 'Alessandro Mandruzzato', 'Toni Zuccheri-Murano': 'Toni Zuccheri', 'Eric Jachmann': 'Erich Jachmann',
    'Robert Slezak': 'Robert Slezák', 'Jaroslav Smidek': 'Jaroslav Šmídek', 'Aksel Kjergaard': 'Aksel Kjersgaard',
    'Torbjon Afdal': 'Torbjørn Afdal', 'Jean Claude': None, 'Paul Sorensen': 'Poul Sørensen'}
PRODUCT_FIX = [  # (motif dans le nom du produit, designer)
    (r'Marcel Gascoin', 'Marcel Gascoin'), (r'LCW', 'Charles Eames'), (r'Busquet', 'H. Th. J. A. Busquet'),
    (r'Svend Age Eriksen', 'Svend Aage Eriksen'), (r'Etienne Henry Martin', 'Étienne-Henri Martin'),
    (r'Cadovius', 'Poul Cadovius'), (r'Ann W[aä]rff', 'Ann Wärff'), (r'Kristiansson', 'Uno & Östen Kristiansson'),
    (r'Oswald Heartl|Oswald Heardtl', 'Oswald Haerdtl'), (r'Thonet B9', 'Thonet'), (r'Vide-poche', None),
    (r'Torbjon Afdal', 'Torbjørn Afdal'), (r'Paolozzi', 'Louis Paolozzi'),
]
def fix_designer(name, d):
    for pat, who in PRODUCT_FIX:
        if re.search(pat, name, re.I): return who
    return NAME_FIX.get(d, d) if d in NAME_FIX else d

# ---------- mouvements ----------
MOVES = [
    (r'bauhaus', 'Bauhaus'), (r'space[- ]age', 'Space Age'), (r'art[- ]deco', 'Art déco'),
    (r'scandinave|danois|danoise|suedois|norvegien|finlandais|nordique|scandinavian', 'Design scandinave'),
    (r'brutalis', 'Brutalisme'), (r'industriel', 'Industriel'), (r'fonctionnalis', 'Fonctionnalisme'),
    (r'tchecoslov|tcheque|boheme', 'Modernisme tchèque'), (r'mid[- ]century|moderniste|modernisme', 'Modernisme'),
    (r'pop\b|pop art', 'Pop'), (r'postmodern|memphis', 'Postmodernisme'), (r'art nouveau|jugendstil', 'Art nouveau'),
    (r'wiener|secession|viennois', 'Sécession viennoise'), (r'berbere|artisan|fait main|tisse a la main|tissage manuel', 'Artisanat'),
]
def find_movement(text):
    t = norm(text)
    for pat, lab in MOVES:
        if re.search(pat, t): return lab
    return None

# ---------- couleurs ----------
COLORS = [  # (motif, clé)
    (r'\bnoir|\bnoire|\bebene|\bwenge', 'noir'), (r'\bblanc|\bblanche|\bcreme|\bivoire|\becru|\bopalin', 'blanc-casse'),
    (r'\bgris|\bgrise|\banthracite', 'gris'), (r'\bbrun|\bmarron|\bcognac|\bcuir naturel|\bchocolat', 'brun'),
    (r'\bteck|\bteak|\bpalissandre|\bnoyer|\bacajou', 'teck'), (r'\bchene|\bhetre|\bfrene|\bbouleau|\bpin\b|\bbois clair|\berable|\brotin|\bosier|\bcannage|\bpaille', 'bois-clair'),
    (r'\bchrom|\bacier|\binox|\baluminium|\bnickel', 'chrome'), (r'\blaiton|\bdore|\bdoree|\bor\b|\bbronze|\bcuivre', 'dore'),
    (r'\brouge|\bbordeaux|\bgrenat', 'bordeaux'), (r'\borange|\bterracotta|\bterre cuite|\brouille', 'terracotta'),
    (r'\bjaune|\bmoutarde|\bocre', 'jaune'), (r'\bvert|\bverte|\bolive|\bkaki|\bsauge', 'vert'),
    (r'\bbleu|\bbleue|\bmarine|\bturquoise|\bpetrole', 'bleu'), (r'\brose|\bpoudre\b', 'rose'),
]
def find_colors(name, desc):
    t = norm(name + ' ' + desc)
    out = []
    for pat, k in COLORS:
        if re.search(pat, t) and k not in out: out.append(k)
    return out[:4]

# ---------- année ----------
def find_year(name, desc):
    t = norm(name + ' \n' + desc)
    m = re.search(r'\b(19[0-9]{2})\b', t)
    if m: return int(m.group(1))
    m = re.search(r'annees?\s*(?:19)?([2-9]0)\b', t)
    if m: return 1900 + int(m.group(1))
    m = re.search(r'\b(?:19)?([2-9]0)\'?s\b', t)
    if m: return 1900 + int(m.group(1))
    return None

def find_dims(desc):
    m = re.search(r'dimensions?\s*:?\s*\n?\s*([^\n]+)', desc, re.I)
    if m and re.search(r'\d', m.group(1)): return m.group(1).strip(' .')
    m = re.search(r'((?:largeur|hauteur|longueur|profondeur|diam[eè]tre|l\.|h\.|p\.)[^\n]{0,140}\d[^\n]*?cm)', desc, re.I)
    return m.group(1).strip(' .') if m else None

def find_material(text):
    t = norm(text)
    mats = [('cuir', 'Cuir'), ('teck', 'Teck'), ('palissandre', 'Palissandre'), ('noyer', 'Noyer'), ('chene', 'Chêne'), ('hetre', 'Hêtre'),
            ('frene', 'Frêne'), ('bouleau', 'Bouleau'), ('contreplaque', 'Contreplaqué'), ('rotin', 'Rotin'), ('cannage', 'Cannage'),
            ('osier', 'Osier'), ('laine', 'Laine'), ('lin', 'Lin'), ('coton', 'Coton'), ('velours', 'Velours'), ('acier', 'Acier'),
            ('chrom', 'Chrome'), ('aluminium', 'Aluminium'), ('laiton', 'Laiton'), ('cuivre', 'Cuivre'), ('verre', 'Verre'),
            ('cristal', 'Cristal'), ('opalin', 'Opaline'), ('ceramique', 'Céramique'), ('gres', 'Grès'), ('porcelaine', 'Porcelaine'),
            ('marbre', 'Marbre'), ('bakelite', 'Bakélite'), ('plastique', 'Plastique'), ('fibre de verre', 'Fibre de verre')]
    found = [lab for k, lab in mats if re.search(r'\b' + k, t)]
    return ', '.join(found[:3]) if found else None

# ---------- photos ----------
def wix_resized(u, ext):
    name = 'file.png' if ext == 'png' else 'file.jpg'
    return f'{u}/v1/fit/w_1400,h_1400,q_85/{name}'

def fetch(u):
    req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
    wait = 10
    for _ in range(5):
        try: return urllib.request.urlopen(req, timeout=60).read()
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(wait); wait *= 2
            else: raise
        except Exception: time.sleep(3)
    raise RuntimeError('échec ' + u)

def get_image(u, dst):
    """télécharge (si absent), convertit en WebP ; renvoie (largeur, hauteur, détourée ?)"""
    if os.path.exists(dst):
        im = Image.open(dst); return im.size + (im.mode == 'RGBA',)
    ext = 'png' if u.lower().endswith('.png') else 'jpg'
    data = fetch(wix_resized(u, ext))
    im = Image.open(io.BytesIO(data)); im.load()
    cut = False
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        a = im.getchannel('A')
        cut = a.getextrema()[0] < 200 and sum(1 for v in a.resize((40, 40)).getdata() if v < 50) > 80
        if not cut: im = im.convert('RGB')
    else:
        im = im.convert('RGB')
    if max(im.size) > 1400:
        r = 1400 / max(im.size); im = im.resize((round(im.size[0] * r), round(im.size[1] * r)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=80, method=5)
    return im.size + (cut,)

# ---------- construction ----------
used_ids, out = set(), []
jobs = []
for p in P:
    name = (p['name'] or '').strip()
    if not name: continue
    pid = slug(name)[:60].strip('-') or 'produit'
    if pid in used_ids: pid = (pid + '-' + str(p.get('sku') or len(used_ids)))[:70]
    used_ids.add(pid)
    desc = (p.get('description') or '').replace('\r', '').strip()
    desc = re.sub(r'[ \t ]+\n', '\n', desc)
    desc = re.sub(r'\n{3,}', '\n\n', desc)
    cats = [norm(c) for c in p['categories']]
    cat, typ = None, None
    for c in cats:
        if c in SUB2CAT and SUB2CAT[c] != c and c in SUB_LABEL:
            cat, typ = SUB2CAT[c], SUB_LABEL[c]; break
    if not cat:
        for c in cats:
            if c in SUB2CAT: cat = SUB2CAT[c]; typ = SUB_LABEL.get(c); break
    nm = norm(name)
    if not typ or not cat:
        for pat, c2, t2 in NAME_RULES:
            if re.search(pat, nm):
                cat = cat or c2
                if not typ and c2 == cat: typ = t2
                break
    if not cat:
        for pat, c2, t2 in NAME_RULES:
            if re.search(pat, norm(desc[:300])): cat, typ = c2, typ or t2; break
    cat = cat or 'objets'
    typ = typ or {'assises': 'Assise', 'rangements': 'Rangement', 'luminaires': 'Luminaire', 'objets': 'Objet',
                  'textiles': 'Textile', 'art': 'Art & Artisanat'}[cat]
    archived = ('archive' in cats) or not p.get('available')
    price = float(p['price']) if p.get('price') not in (None, '') else 0
    text = name + '\n' + desc
    item = {
        'id': pid, 'name': name, 'sku': str(p.get('sku') or ''), 'price': price, 'avail': not archived,
        'cat': cat, 'type': typ, 'year': find_year(name, desc), 'designer': fix_designer(name, find_designer(name, desc)),
        'movement': find_movement(text), 'colors': find_colors(name, desc), 'material': find_material(text),
        'dims': find_dims(desc), 'isNew': '! new' in cats and not archived, 'desc': desc, 'src': p['url'],
        'imgs': []
    }
    for k, u in enumerate(p['images'][:MAX_IMGS]):
        jobs.append((item, k, u))
    out.append(item)

def run(job):
    item, k, u = job
    dst = os.path.join(IMG_DIR, f"{item['id']}-{k + 1}.webp")
    try:
        w, h, cut = get_image(u, dst)
        return item, k, (f"assets/p/{item['id']}-{k + 1}.webp", w, h, cut)
    except Exception as e:
        print('photo manquante', item['id'], k, e); return item, k, None

res = {}
with cf.ThreadPoolExecutor(4) as ex:
    for item, k, r in ex.map(run, jobs):
        if r: res.setdefault(item['id'], {})[k] = r
for item in out:
    got = res.get(item['id'], {})
    item['imgs'] = [got[k][0] for k in sorted(got)]
    if got:
        first = got[sorted(got)[0]]
        item['w'], item['h'], item['cut'] = first[1], first[2], first[3]

js = ('/* Catalogue KUS — généré depuis kus.design (scratchpad/kus_build.py). Ne pas modifier à la main :\n'
      '   relancer le script. Année, designer, mouvement, couleurs, matière et dimensions sont déduits du texte. */\n'
      'window.KUS_CATALOGUE = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(os.path.join(PROJ, 'catalogue.js'), 'w', encoding='utf-8').write(js)
import collections
print('produits', len(out), 'disponibles', sum(i['avail'] for i in out), 'nouveautés', sum(i['isNew'] for i in out))
print(collections.Counter((i['cat'], i['avail']) for i in out))
print('sans photo', [i['id'] for i in out if not i['imgs']])
print('années', sum(bool(i['year']) for i in out), 'designers', sum(bool(i['designer']) for i in out),
      'mouvements', sum(bool(i['movement']) for i in out), 'couleurs', sum(bool(i['colors']) for i in out), 'dims', sum(bool(i['dims']) for i in out))
print('catalogue.js', round(len(js.encode()) / 1024), 'Ko')

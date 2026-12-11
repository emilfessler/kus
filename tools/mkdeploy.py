# Prépare le dossier à publier : seulement les pages, le code et les fichiers réellement utilisés.
import re, os, shutil, glob, sys
src, dst = sys.argv[1], sys.argv[2]
os.chdir(src)
if os.path.exists(dst): shutil.rmtree(dst)
os.makedirs(dst)
pages = ['index.html', 'produit.html', 'categorie.html', 'designer.html']
code = pages + ['styles.css', 'produit.css', 'categorie.css', 'main.js', 'categorie.js', 'catalogue.js', 'catalogue-ui.js', 'produit.js', 'designers.js', 'designer.js', 'designer.css', 'chair3d.js', 'stool3d.js', 'cats3d.js']
text = ''.join(open(f, encoding='utf-8').read() for f in code)
norm = lambda p: p.replace(os.sep, '/')
refs = set(re.findall(r'assets/[A-Za-z0-9_./\-]+\.[a-z0-9]+', text))
refs |= set(norm(p) for p in glob.glob('assets/3d/textures/wool_boucle/*_web.jpg'))   # nom construit dans cats3d.js
refs |= set(norm(p) for p in glob.glob('assets/3d/chess/*'))                          # textures lues par le FBX
refs |= set(norm(p) for p in glob.glob('assets/p/*.webp')) | set(norm(p) for p in glob.glob('assets/d/*.webp'))                            # photos du catalogue
refs |= set(norm(p) for p in glob.glob('assets/p/s/*.webp'))                         # versions légères (cartes, vignettes)
refs |= set(norm(p) for p in glob.glob('assets/fonts/*.woff2'))                      # DM Mono (lue par assets/dm-mono.css)
refs |= set(norm(p) for p in glob.glob('assets/vendor/three/**/*.js', recursive=True))  # three.js (importmap)
missing, total = [], 0
for f in code: shutil.copy2(f, os.path.join(dst, f))
for r in sorted(refs):
    if not os.path.isfile(r): missing.append(r); continue
    os.makedirs(os.path.join(dst, os.path.dirname(r)), exist_ok=True)
    shutil.copy2(r, os.path.join(dst, r)); total += os.path.getsize(r)
print('fichiers', len(refs) - len(missing) + len(code), '| assets', round(total / 1e6, 1), 'Mo')
print('introuvables', missing)
big = sorted(((os.path.getsize(os.path.join(dst, r)), r) for r in refs if r not in missing), reverse=True)[:6]
print(big)

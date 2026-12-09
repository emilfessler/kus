# KUS — site vintage design (prototype)

Site statique (HTML / CSS / JS, sans build) pour KUS, Morges.

- En ligne (GitHub Pages) : https://emilfessler.github.io/kus/
- En ligne (Cloudflare) : https://kus.emil-fessler.workers.dev

## Modifier le site

Le dépôt **est** le site : les fichiers à la racine sont publiés tels quels.

1. Récupérer le projet (une seule fois) :
   ```
   git clone https://github.com/emilfessler/kus.git
   ```
2. Avant de travailler : `git pull`
3. Voir le site en local depuis le dossier du projet :
   ```
   python -m http.server 5181
   ```
   puis ouvrir http://localhost:5181
4. Après les modifications :
   ```
   git add -A
   git commit -m "Ce qui a changé"
   git push
   ```
   GitHub Pages se met à jour tout seul en une minute environ.

Quand on modifie un `.js` ou un `.css`, augmenter son numéro `?v=` dans les pages HTML qui le chargent,
sinon les navigateurs gardent l'ancienne version en cache.

### Publier aussi sur Cloudflare

Il faut Node.js et wrangler (`npm i -g wrangler`, puis `wrangler login` une fois), puis depuis le dossier du projet :

```
python tools/mkdeploy.py . ../kus-deploy
wrangler deploy --assets ../kus-deploy --name kus --compatibility-date 2026-11-01
```

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `styles.css`, `main.js` | page d'accueil, styles communs, animations et transitions |
| `categorie.*` | pages catégorie (`categorie.html?c=chaises`, `?c=tout`, `?c=archives`) |
| `produit.*` | fiche produit (`produit.html?p=<identifiant>`) |
| `designer.*` | pages designers (`designer.html`, `designer.html?d=<identifiant>`) |
| `catalogue.js` | les 285 produits (généré) |
| `designers.js` | les designers (généré) |
| `catalogue-ui.js` | cartes produit, couleurs, prix |
| `cats3d.js`, `chair3d.js`, `stool3d.js` | objets 3D (three.js) |
| `assets/p/` | photos produits — `assets/d/` portraits designers |
| `tools/` | scripts de génération (Python 3 + Pillow) et leurs données |
| `wordpress/` | thème WordPress + WooCommerce (`python3 wordpress/build.py` → `dist/kus.zip`), voir `wordpress/README.md` |

## Régénérer les données

Depuis `tools/data/` :

- Catalogue : `python ../kus_build.py products.json ../..`
  (`products.json` vient de `../kus_scrape.py`, qui relit kus.design)
- Designers : `python ../kus_designers_build.py designers_raw.json dimg ../..`
  (corrections à la main dans le script : marques, homonymes, recadrages, textes en français)

Pour ajouter ou remplacer un portrait : déposer `prenom-nom.jpg` dans `tools/data/dimg/` et relancer la commande Designers,
ou déposer directement une image WebP dans `assets/d/<identifiant>.webp`.

## Sources et licences

Dates des designers : Wikidata (CC0). Textes : Wikipédia (CC BY-SA, lien sur chaque page).
Portraits : Wikimedia Commons, auteur et licence affichés sous chaque photo.

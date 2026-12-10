# KUS — notes pour Claude

Site statique de KUS (mobilier vintage, Heike Schildhauer, Morges). Maquette Figma : fichier `OZSNikjBgJggb1uFzlg0Fz`.
L'utilisateur écrit en français ; répondre en français.

## Règles de design (à respecter)
- Ne jamais inventer de texte d'interface (surtitres, aides, étiquettes) absent de la maquette.
- Pas de dégradés : couleurs unies uniquement.
- Ne jamais modifier le logo final.
- Fiches produit : jamais de dimensions dans le texte descriptif (elles sont dans la ligne « Dimension » des caractéristiques ; filtrées dans `produit.js`).
- Esprit haut de gamme, sobre, Bauhaus.

## Technique
- Pas de build : la racine du dépôt est publiée telle quelle (GitHub Pages sur `main`, + Cloudflare via wrangler).
- Tous les chemins sont relatifs (le site tourne sous `/kus/` sur GitHub Pages).
- Après modification d'un `.js`/`.css`, augmenter son `?v=` dans les HTML qui le chargent.
- Unités de mise en page : `--u` (échelle de la maquette 1450 px), `--bleed` pour les écrans plus larges que 1450 px.
- three.js 0.160 via importmap (jsdelivr).
- `catalogue.js` et `designers.js` sont générés par `tools/` ; corriger les attributions dans
  `tools/kus_build.py` (`NAME_FIX`, `PRODUCT_FIX`) ou `tools/kus_designers_build.py` (`BRANDS`, `WRONG`, `NO_PHOTO`, `CROP`).
- Requêtes vers Wikimedia : User-Agent générique `KUS-site-builder/1.0 (static site prototype)`, jamais d'adresse e-mail.
- Vérifier en local avec `python -m http.server 5181`.

## WordPress (Infomaniak, WooCommerce + Stripe)
- Thème dans `wordpress/theme/` ; `python3 wordpress/build.py` assemble `dist/kus.zip` (site copié dans `site/`). Doc : `wordpress/README.md`.
- Le JS doit rester compatible statique ET WordPress : liens via `KUS.link`, fichiers via `KUS_BASE`/`KUS.A`, jamais de `'assets/…'` ou `'xxx.html'` en dur.

# KUS sur WordPress (Infomaniak) — WooCommerce + Stripe

Le thème `kus` reprend le site tel quel (accueil, catégories, fiche produit, designers, 3D).
WordPress fournit les données : produits WooCommerce, designers, articles de blog.
La cliente gère tout depuis l'administration de WordPress, sans toucher au code.

## Fabriquer le thème

```
python3 wordpress/build.py
```

Cette commande crée `dist/kus.zip` (environ 7 Mo). C'est ce fichier qu'on téléverse dans WordPress.
Les photos produits ne sont pas dans le zip : l'importeur les télécharge depuis GitHub Pages.
Le site statique doit donc rester en ligne pendant l'import.

Après une modification du site (HTML, CSS, JS à la racine) : relancer `build.py`, puis téléverser le nouveau zip.
WordPress propose alors de remplacer le thème existant.

## Mise en ligne, étape par étape

1. **Infomaniak** : créer le site WordPress depuis le Manager, en français, avec le certificat SSL et PHP 8.1 ou plus récent.
2. **WooCommerce** : *Extensions > Ajouter* → « WooCommerce » → Installer → Activer.
   L'assistant de configuration peut être passé.
3. **Thème** : *Apparence > Thèmes > Ajouter > Téléverser un thème* → `kus.zip` → Activer.
   L'activation crée les pages Accueil, Catégories, Designers et Blog et règle la page d'accueil.
4. **Catalogue** : *Produits > Importer KUS* → « Lancer l'import ».
   L'import charge les 285 pièces et les 69 designers avec leurs photos et compte 20 à 40 minutes.
   Il règle aussi la boutique en CHF, avec la vente limitée à la Suisse et au Liechtenstein.
   S'il s'interrompt, on le relance : il reprend sans créer de doublons.
5. **Stripe** : *Extensions > Ajouter* → « WooCommerce Stripe Payment Gateway » (éditée par WooCommerce).
   Ensuite *WooCommerce > Réglages > Paiements > Stripe* :
   - connecter le compte Stripe de KUS (créé par la cliente, à son nom, avec l'IBAN de KUS) ;
   - activer **Cartes**, **TWINT**, **Apple Pay / Google Pay** ;
   - faire d'abord une commande en **mode test** avec la carte `4242 4242 4242 4242`, puis passer en mode réel.

   Frais Stripe pour la Suisse, par paiement, d'après stripe.com en décembre 2026 :

   | Moyen de paiement | Frais |
   |---|---|
   | TWINT | 1,9 % + CHF 0,30 |
   | Cartes suisses | 2,9 % + CHF 0,30 |
   | Cartes étrangères | 3,25 % + CHF 0,30 |
6. **Virement bancaire** : *Réglages > Paiements > Virement bancaire* → activer et saisir l'IBAN.
   La commande reste « en attente » jusqu'au paiement ; la pièce est réservée pendant ce temps.
7. **Livraison** : *Réglages > Expédition* → zone « Suisse » :
   - « Retrait sur place » (Morges) ;
   - un forfait de livraison, ou « livraison sur devis ».
8. **Pages légales** : conditions générales de vente et politique de confidentialité (nLPD).
   Elles sont à rédiger, puis à choisir dans *Réglages > Avancé* pour qu'elles apparaissent au paiement.
9. **Compte de la cliente** : *Comptes > Ajouter*, rôle **Gestionnaire de boutique**.
   Ce rôle donne accès aux produits, aux commandes, aux designers et au blog, sans pouvoir casser le thème.
10. **Ouverture** : *WooCommerce > Réglages > Visibilité du site* → « En ligne ».
    Avant ça, la boutique est en mode « Bientôt disponible » et n'est visible que des administrateurs.

## Pour la cliente : gérer le site

**Le plus simple : modifier directement sur le site.**
Connectée à WordPress, la cliente ouvre une fiche produit : une barre verte apparaît en bas de l'écran.
- **Modifier** : tout se modifie sur place, dans la mise en page du site :
  - le titre, la description et le prix se modifient en cliquant dans le texte ;
  - la catégorie se choisit dans le fil d'Ariane ;
  - les caractéristiques (type, année, designer, mouvement, matière, dimensions, stock) ont chacune leur champ ;
  - les couleurs s'activent en cliquant sur les pastilles ;
  - sous la galerie, les photos s'ajoutent depuis la médiathèque, se retirent, et se réordonnent avec les flèches ou par glisser-déposer.
    La première est la photo principale.
- **En ligne / Brouillon**, **Nouvelle entrée**, **Photo détourée**, puis **Enregistrer** : la page se recharge telle que les visiteurs la verront.
- **Nouvelle pièce**, depuis une fiche ou une page catégorie : crée un brouillon dans la catégorie affichée et l'ouvre en édition.
  Il reste invisible des visiteurs tant qu'il n'est pas passé « En ligne ».
- **Administration** : ouvre la même pièce dans l'écran WordPress classique, détaillé ci-dessous.

La barre n'apparaît que pour les comptes connectés qui ont le droit de modifier les produits ; les visiteurs ne la voient jamais.

**Dans l'administration WordPress** (même contenu, présenté autrement) :

**Ajouter une pièce** : *Produits > Ajouter un produit*.

| Sur le site | Dans WordPress |
|---|---|
| Nom | Titre |
| Description | Grand champ de texte (un paragraphe par ligne vide) |
| Prix | *Données produit > Général > Tarif régulier* |
| SKU, Disponibles | *Données produit > Inventaire* (stock : 1) |
| Catégorie | *Catégories de produits* (Assises, Rangements…) |
| Photos | *Image produit* (la première) + *Galerie produit* (les suivantes) |
| Designer | Encadré *Designers* (cocher, ou « Ajouter un designer ») |
| Couleurs | Encadré *Couleurs* (les pastilles du site) |
| Type, Année, Mouvement, Matière, Dimensions | Encadré *Fiche KUS* |
| « Nouvelles entrées » sur l'accueil | *Fiche KUS > Nouvelle entrée* |

**Vente** : à l'achat, le stock passe à 0 et la pièce rejoint automatiquement les **Archives**.
Pour une pièce vendue en boutique, il suffit de mettre le stock à 0.

**Designers** : *Produits > Designers*. On y modifie le nom, les dates, la présentation courte, le portrait, le crédit et le lien Wikipédia.
La biographie va dans le champ « Description » : un paragraphe par ligne vide.

**Blog** : *Articles > Ajouter*. Titre, texte, image mise en avant (la vignette dans la liste du blog).

**Commandes** : *WooCommerce > Commandes*. Un e-mail arrive à chaque commande.

## Ce qui n'est pas modifiable depuis WordPress

Les textes fixes du design restent dans le thème : accueil, « À propos », pied de page.
Pour les changer, on modifie les fichiers HTML du site, puis on reconstruit le zip.

Les formulaires newsletter et contact n'envoient rien pour l'instant, comme sur le prototype.
La recherche du menu n'est pas branchée non plus.
Une adresse inexistante renvoie vers l'accueil.

## Fonctionnement technique

- `wordpress/theme/` : PHP du thème. `inc/render.php` sert les fichiers HTML du site en adaptant chemins et liens.
  `inc/data.php` produit `window.KUS_CATALOGUE` / `window.KUS_DESIGNERS` depuis WooCommerce (`/?kus-data=<version>`),
  avec un cache renouvelé à chaque modification. `inc/checkout.php` envoie le tiroir « Panier » vers le panier WooCommerce.
- Le JavaScript du site lit `window.KUS_WP`, `KUS_BASE` (dossier des fichiers), `KUS_LINKS`, `KUS_ROUTE`, `KUS_WC`.
  Sans ces réglages, il fonctionne comme avant, en statique (GitHub Pages, Cloudflare).
- `editor/` + `inc/editor.php` : édition sur le site (routes REST `kus/v1/products`, réglages `window.KUS_EDIT`).
- Testé dans WordPress Playground (WordPress 7.1, WooCommerce 11.3, PHP 8.3) : import, accueil, catégories, fiche produit,
  designers, blog, panier → page de paiement ; édition sur le site (titre, prix, photos, nouvelle pièce en brouillon).

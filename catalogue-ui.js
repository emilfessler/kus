/* =====================================================================
   CATALOGUE — outils communs (cartes, prix, catégories, couleurs)
   Données : catalogue.js (window.KUS_CATALOGUE), généré depuis kus.design.
   Chargé avant categorie.js / produit.js / main.js.
   ===================================================================== */
(() => {
  const ALL = window.KUS_CATALOGUE || [];
  const CATS = {
    assises: 'Assises', rangements: 'Rangements', luminaires: 'Luminaires',
    objets: 'Objets', textiles: 'Textiles', art: 'Art & Artisanat'
  };
  // Couleurs : libellé + teinte de la pastille (filtres et fiche produit)
  const COLORS = {
    'blanc-casse': ['Blanc cassé', '#f9f8f4'], noir: ['Noir', '#1f1f1d'], gris: ['Gris', '#9b9a99'],
    brun: ['Brun', '#856e54'], teck: ['Teck', '#9a5a32'], 'bois-clair': ['Bois clair', '#d4b48a'],
    chrome: ['Chrome', '#c9cbcc'], dore: ['Doré', '#c9a24a'], bordeaux: ['Rouge', '#7a2e25'],
    terracotta: ['Terracotta', '#c46640'], jaune: ['Jaune', '#d9a930'], vert: ['Vert', '#4f6b4a'],
    bleu: ['Bleu', '#2f4a73'], rose: ['Rose', '#d9a5a0']
  };
  const BGS = ['#fff', '#ead9c6', '#304533', '#c46640'];
  const CUT_H = [503, 378, 569, 449];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 1450 -> « 1’450.– » ; 445.5 -> « 445.50 »
  const price = n => {
    if (!n) return '';
    const [i, d] = n.toFixed(2).split('.');
    return 'CHF ' + i.replace(/\B(?=(\d{3})+(?!\d))/g, '’') + (d === '00' ? '.–' : '.' + d);
  };
  // Liens et fichiers : pages .html en statique ; sous WordPress, le thème fournit KUS_LINKS et KUS_BASE
  const link = Object.assign({ home: 'index.html', cat: 'categorie.html', designer: 'designer.html', product: 'produit.html' }, window.KUS_LINKS);
  const A = window.KUS_BASE || '';
  const url = p => p.url || link.product + '?p=' + encodeURIComponent(p.id);
  // Photo légère (640 px) pour les cartes et les vignettes : assets/p/s/ en statique, taille « medium_large » sous WordPress
  const sm = (p, i = 0) => (p.sm && p.sm[i]) || String(p.imgs[i] || '').replace(/(^|\/)assets\/p\/(?!s\/)/, '$1assets/p/s/');
  // la carte affiche la photo légère, et la grande seulement sur les écrans où la carte dépasse ~320 px
  const cardImg = (p, alt, lazy) => `<img ${lazy === false ? '' : 'loading="lazy" '}decoding="async" src="${sm(p)}" srcset="${sm(p)} 640w, ${p.imgs[0]} 1400w" sizes="(max-width: 760px) 50vw, 320px" alt="${alt}">`;

  // Carte produit (même gabarit que la maquette) : pièce détourée centrée sur un aplat de couleur,
  // ou photo plein cadre dont la hauteur suit les proportions (bornées) de l'image.
  const card = (p, i, opt = {}) => {
    const img = p.imgs[0];
    let media;
    if (!img) media = `<div class="card-media" style="--bg:${BGS[i % 4]};--ch:449"></div>`;
    else if (p.cut) {
      const ch = CUT_H[i % 4];
      media = `<div class="card-media" style="--bg:${BGS[i % 4]};--ch:${ch}">
          <div class="card-img fit" style="--w:310;--h:${Math.round(ch * 0.8)}">
            ${cardImg(p, esc(p.name), opt.lazy)}
          </div>
        </div>`;
    } else {
      const ch = Math.round(Math.min(569, Math.max(340, 378 * (p.h || 1) / (p.w || 1))));
      // photo non détourée : pas d'aplat de couleur (réservé aux pièces détourées)
      media = `<div class="card-media is-photo" style="--ch:${ch}">
          <div class="card-img" style="--w:378;--h:${ch}">
            ${cardImg(p, esc(p.name), opt.lazy)}
          </div>
        </div>`;
    }
    return `
    <li class="card" data-reveal="card"${opt.attrs || ''}>
      <a href="${url(p)}">
        ${media}
        <div class="card-meta">
          <p><strong>${esc(title(p))}</strong><span>SKU : ${esc(p.sku)}</span></p>
          <p><span>${esc(p.type)}</span><span>${esc(p.year || '')}</span></p>
        </div>
      </a>
    </li>`;
  };

  // Titre affiché sans le designer : « Chaise Penelope de Charles Pollock » → « Chaise Penelope ».
  // Le nom du designer figure déjà à côté (fiche) ou dans le filtre. Tolère les fautes de saisie
  // des fiches (« Hans Holsen », « Torbjon Afdal », « H.TH.J.A Busquet ») et les duos (« de X et Y »).
  const title = p => {
    const name = String(p.name || '');
    if (!p.designer) return name;
    const fold = x => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’]/g, "'").toLowerCase();
    // distance d'édition, lettres inversées comptées pour une faute (« Heardtl » / « Haerdtl »)
    const lev = (a, b) => {
      const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
      for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
      return d[a.length][b.length];
    };
    const near = (w, k) => w === k || (k.length >= 4 && lev(w, k) <= Math.max(1, Math.floor(k.length / 4)));
    const people = String(p.designer).split(/\s*(?:,|&|\bet\b|\bund\b|\/)\s*/)
      .map(d => fold(d).split(/[\s.\-]+/).filter(Boolean)).filter(w => w.length);
    const LINK = /^(de|d'|par|by|designer)$/;
    let out = name, before;
    // on recommence tant qu'un nom tombe : « Commode Wild und Spiez » perd « Spiez » puis « Wild »
    do { before = out; for (const words of people) {
      const last = words[words.length - 1], first = words.slice(0, -1);
      const f = fold(out);
      const tok = [...f.matchAll(/d'|[^\s,'"«»()\-\/]+/g)].map(m => ({ w: m[0], s: m.index, e: m.index + m[0].length }));
      let i = tok.findIndex((t, k) => k > 0 && near(t.w, last));
      // nom de famille très mal écrit mais précédé du prénom exact (« Oswald Heartl » / « Haerdtl »)
      if (i < 0) i = tok.findIndex((t, k) => k > 1 && first.includes(tok[k - 1].w) && lev(t.w, last) <= Math.ceil(last.length / 3));
      if (i < 0) continue;
      let j = i;
      // prénoms ou initiales juste avant le nom de famille
      while (j > 1 && !LINK.test(tok[j - 1].w) && !/^(pour|et|und)$/.test(tok[j - 1].w) && i - j < first.length + 2) {
        const w = tok[j - 1].w, raw = out.slice(tok[j - 1].s, tok[j - 1].e);
        const ok = first.some(x => near(w, x) || (w.length >= 3 && x.startsWith(w.slice(0, 3))) || (w[0] === x[0] && /^\p{Lu}/u.test(raw)))
          || /^([a-z]{1,2}\.)+[a-z]{0,2}\.?$/.test(w);
        if (!ok) break;
        j--;
      }
      const named = j < i;
      let linked = false;
      if (j > 1 && LINK.test(tok[j - 1].w)) { j--; linked = true; }
      if (tok[j].w === 'designer' && j > 1 && tok[j - 1].w === 'du') j--;
      if (j === 0) continue;
      // « pour Uluv », « style Wegner » : le nom désigne l'éditeur ou une inspiration, on le garde ;
      // une marque seule au milieu du titre (« Fauteuil Thonet B9 », « Walter Knoll ») aussi
      if (/^(pour|style|for)$/.test((tok[j - 1] || {}).w)) continue;
      if (!named && !linked && tok[i].e < f.replace(/[\s.,]+$/, '').length) continue;
      let start = tok[j].s, end = tok[i].e;
      if (/^\s*ou\b/i.test(out.slice(end))) continue;   // attribution incertaine : « X ou Y »
      // duo : « … de Roberto Pamio et Renato Toso de Murano » → retirer aussi « et Renato Toso »
      const rest = out.slice(end).match(/^\s*(?:et|und|&)\s+(?:\p{Lu}[^\s,]*\s*){1,3}/u);
      if (rest) end += rest[0].replace(/\s+$/, '').length;
      out = (out.slice(0, start).replace(/[\s,]+$/, '') + ' ' + out.slice(end).replace(/^[\s,\-]+/, ''))
        .replace(/\s+(?:et|und|&)\s*$/i, '').replace(/\s{2,}/g, ' ').trim();
    }
    } while (out !== before);
    return out || name;
  };

  // Dimensions au format de la maquette : « 50cm x 16cm x 17cm » (largeur x profondeur x hauteur).
  // Les fiches les décrivent en toutes lettres (« largeur 56,5 cm, profondeur 59 cm, hauteur 81 cm ») :
  // on en tire les chiffres. Diamètre : « Ø 55cm x 52cm ». Texte sans libellé : ses mesures, dans l'ordre.
  const dims = text => {
    if (!text) return '';
    const t = String(text).replace(/[  ]/g, ' ').replace(/(\d)\s*,\s+(\d)(?=\s*c?m)/g, '$1,$2');
    const N = '(\\d+(?:[.,]\\d+)?)(?:\\s*(cm|m)\\b)?';
    const val = (v, unit) => parseFloat(v.replace(',', '.')) * (unit === 'm' ? 100 : 1);
    const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',') + 'cm';
    const KEY = { l: 'largeur', h: 'hauteur', p: 'profondeur' };
    const norm = w => /^(lar|lau)/i.test(w) ? 'largeur' : /^lon/i.test(w) ? 'longueur' : /^p/i.test(w) ? 'profondeur'
      : /^h/i.test(w) ? 'hauteur' : 'diametre';
    const found = {};
    const add = (key, n, plain) => (found[key] = found[key] || []).push({ n, plain });
    let m;
    // « largeur 56 cm », « hauteur d'assise 40 cm »
    const re = new RegExp('(larg|laug|long|p[r]?ofond|haut|diam)[a-zèé]*([^\\d]{0,40}?)' + N, 'gi');
    while ((m = re.exec(t))) {
      if (/(larg|long|prof|haut|diam)/i.test(m[2])) { re.lastIndex = m.index + m[1].length; continue; }
      if (/\d\s*c?m?\s+de\s*$/i.test(t.slice(Math.max(0, m.index - 12), m.index))) continue;
      const plain = !/[a-zà-ÿ]{3,}/i.test(m[2].replace(/\b(de|du|la|le|totale?s?|env(iron)?|cm)\b/gi, ''));
      add(norm(m[1]), val(m[3], m[4]), plain);
    }
    // « 15 cm de diamètre », « 144 cm de large »
    const re2 = new RegExp(N + '\\s+de\\s+(diam|larg|long|haut|prof)', 'gi');
    while ((m = re2.exec(t))) add(norm(m[3]), val(m[1], m[2]), true);
    // « H82 x L56 x P46 cm », « P 43cm »
    const re3 = /\b([HLP])\s*:?\s*(\d+(?:[.,]\d+)?)/g;
    while ((m = re3.exec(t))) add(KEY[m[1].toLowerCase()], val(m[2]), true);
    const pick = (key, max) => {
      const l = found[key];
      if (!l) return null;
      const p = l.find(x => x.plain);
      return p ? p.n : (max ? Math.max(...l.map(x => x.n)) : l[0].n);
    };
    const L = pick('longueur'), W = pick('largeur'), D = pick('profondeur'), H = pick('hauteur', true), O = pick('diametre');
    // mesures déjà écrites « 120 cm x 204 cm », « 61,5 x 80 x 80 cm »
    const x = t.match(new RegExp(N + '\\s*(?:x|sur)\\s*' + N + '(?:\\s*(?:x|sur)\\s*' + N + ')?', 'i'));
    if (x && !(L || W || D || O)) {
      const unit = x[6] || x[4] || x[2];
      const nums = [x[1], x[3], x[5]].filter(Boolean).map(v => val(v, unit === 'm' ? 'm' : 'cm'));
      if (nums.length < 3 && H) nums.push(H);
      return nums.map(fmt).join(' x ');
    }
    let parts;
    if (L || W) parts = L && W && !D ? [L, W, H] : [L || W, D, H];
    else if (O) parts = ['Ø ' + fmt(O), H || D];
    else if (D || H) parts = [D, H];
    if (parts) return parts.filter(v => v !== null && v !== undefined).map(v => typeof v === 'string' ? v : fmt(v)).join(' x ');
    const all = t.match(/\d+(?:[.,]\d+)?(?=\s*cm)/g) || t.match(/\d+(?:[.,]\d+)?/g);
    return all ? all.map(v => fmt(val(v))).join(' x ') : String(text).trim();
  };

  window.KUS = { ALL, CATS, COLORS, esc, price, url, card, link, A, dims, title, sm,
    byId: id => ALL.find(p => p.id === id),
    available: ALL.filter(p => p.avail),
    archived: ALL.filter(p => !p.avail) };

  // Accueil : « Nouvelles Entrées » remplies depuis le catalogue (pièces marquées nouvelles sur kus.design)
  const news = document.getElementById('news-track');
  if (news && ALL.length) {
    const list = ALL.filter(p => p.isNew && p.imgs.length);
    const items = (list.length >= 4 ? list : KUS.available.filter(p => p.imgs.length)).slice(0, 16);
    // 1re carte : la pièce de référence détourée de la maquette (Egon Eiermann SE40), pour montrer
    // le rendu d'une photo détourée ; sa fiche d'origine reste telle quelle (produit.html?p=egon-eiermann-se40)
    const ref = `
    <li class="card" data-reveal="card">
      <a href="produit.html?p=egon-eiermann-se40">
        <div class="card-media" style="--bg:#fff;--ch:503">
          <div class="card-img crop" style="--x:61;--y:18;--w:275;--h:431">
            <img decoding="async" src="assets/image6.webp" alt="Chaise de bureau Egon Eiermann SE40" style="width:156.73%;height:100%;left:-30.91%;top:0">
          </div>
        </div>
        <div class="card-meta">
          <p><strong>Egon Eiermann SE40</strong><span>SKU : 727</span></p>
          <p><span>Chaise de bureau</span><span>1960</span></p>
        </div>
      </a>
    </li>`;
    // sous WordPress, la SE40 est une fiche produit comme les autres (pas de carte figée)
    news.innerHTML = (window.KUS_WP ? '' : ref) + items.map((p, i) => card(p, i + 1)).join('');
  }
})();

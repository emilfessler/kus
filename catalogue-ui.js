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
  const url = p => 'produit.html?p=' + encodeURIComponent(p.id);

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
            <img ${opt.lazy === false ? '' : 'loading="lazy" '}decoding="async" src="${img}" alt="${esc(p.name)}">
          </div>
        </div>`;
    } else {
      const ch = Math.round(Math.min(569, Math.max(340, 378 * (p.h || 1) / (p.w || 1))));
      media = `<div class="card-media" style="--bg:${BGS[i % 4]};--ch:${ch}">
          <div class="card-img" style="--w:378;--h:${ch}">
            <img ${opt.lazy === false ? '' : 'loading="lazy" '}decoding="async" src="${img}" alt="${esc(p.name)}">
          </div>
        </div>`;
    }
    return `
    <li class="card" data-reveal="card"${opt.attrs || ''}>
      <a href="${url(p)}">
        ${media}
        <div class="card-meta">
          <p><strong>${esc(p.name)}</strong><span>SKU : ${esc(p.sku)}</span></p>
          <p><span>${esc(p.type)}</span><span>${esc(p.year || '')}</span></p>
        </div>
      </a>
    </li>`;
  };

  window.KUS = { ALL, CATS, COLORS, esc, price, url, card,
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
    news.innerHTML = ref + items.map((p, i) => card(p, i + 1, { lazy: i > 4 ? undefined : false })).join('');
  }
})();

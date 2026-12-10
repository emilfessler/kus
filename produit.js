/* =====================================================================
   PAGE PRODUIT — remplie depuis le catalogue : produit.html?p=<identifiant>
   Chargé avant main.js (galerie, quantité, panier et apparitions s'appuient sur ce contenu).
   ===================================================================== */
(() => {
  const K = window.KUS;
  const draft = window.KUS_EDIT && window.KUS_EDIT.product;   // WordPress, compte autorisé : la pièce en cours d'édition
  if (!K || (!K.ALL.length && !draft)) return;
  const id = (window.KUS_ROUTE || {}).p || new URLSearchParams(location.search).get('p');
  // pièce de référence de la maquette : la fiche d'origine (détourage, designer) reste telle quelle
  if (id === 'egon-eiermann-se40' && !window.KUS_WP) return;
  const p = draft || K.byId(id) || K.available.find(x => x.isNew && x.imgs.length) || K.ALL[0];
  const { esc } = K;
  const $ = s => document.querySelector(s);

  document.title = p.name + ' — KUS';

  // ---------- fil d'Ariane : Catégories • catégorie (ou Archives) • pièce ----------
  const crumbs = $('.product .breadcrumb ol');
  if (crumbs) {
    const dot = '<img src="' + K.A + 'assets/dot-small.svg" alt="" width="10" height="10">';
    const parent = p.avail
      ? `<a href="${K.link.cat}?c=${p.cat}">${esc(K.CATS[p.cat])}</a>`
      : `<a href="${K.link.cat}?c=archives">Archives</a>`;
    crumbs.innerHTML = `<li><a href="${K.link.home}#categories">Catégories</a></li>
      <li>${dot}${parent}</li>
      <li>${dot}<span aria-current="page">${esc(K.title(p))}</span></li>`;
  }

  // ---------- titre ----------
  const h1 = $('#product-title');
  if (h1) h1.textContent = K.title(p);
  // ---------- designer : petit portrait rond + nom sous le titre -> panneau « À propos » (designers.js) ----------
  const who = (window.KUS_DESIGNERS || []).find(x => x.name === p.designer);
  const avatar = $('.designer-avatar'), panel = $('#designer');
  if (!who) {
    panel?.remove();
    // designer sans fiche (maison d'édition…) : son nom seul, sans portrait ni panneau
    if (avatar && p.designer) {
      const line = document.createElement('p');
      line.className = 'designer-avatar is-static';
      line.dataset.reveal = 'up';
      line.innerHTML = `<span class="designer-name">${esc(p.designer)}</span>`;
      avatar.replaceWith(line);
    } else avatar?.remove();
  }
  else {
    const page = K.link.designer + '?d=' + who.id;
    avatar.title = 'À propos de ' + who.name;
    avatar.classList.toggle('is-empty', !who.img);
    const initials = who.name.split(/\s+/).filter(w => /^\p{L}/u.test(w)).filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join('');
    avatar.innerHTML = `<span class="avatar-dot">${who.img
      ? `<img class="avatar-cover" src="${who.img}" alt="">`
      : `<span class="avatar-initials" aria-hidden="true">${esc(initials)}</span>`}</span><span class="designer-name">${esc(who.name)}</span>`;
    avatar.setAttribute('aria-label', 'Afficher la présentation de ' + who.name);
    const dates = who.born ? ` (${who.born}${who.died ? '–' + who.died : ''})` : '';
    panel.querySelector('#designer-title').innerHTML =
      `<span class="line">A propos ${/^[aeiouyéèêàâîôûh]/i.test(who.name) ? 'd’' : 'de '}<a href="${page}">${esc(who.name)}</a></span>`;
    const paras = [`${esc(who.name)}${dates}${who.desc ? ', ' + esc(who.desc) : ''}.`, ...(who.bio || []).map(esc)];
    panel.querySelector('.designer-text').innerHTML = paras.map((t, i) =>
      `<p class="${i ? '' : 'lead '}pi" style="--i:${i}">${t}</p>`).join('') +
      (who.wiki ? `<p class="pi designer-source" style="--i:${paras.length}">Source : <a href="${who.wiki.url}" rel="noopener" target="_blank">Wikipédia</a> (CC BY-SA)</p>` : '');
    const ph = panel.querySelector('.designer-photo');
    if (who.img) ph.innerHTML = `<img loading="lazy" decoding="async" src="${who.img}" alt="${esc(who.name)}" class="avatar-cover">` +
      (who.credit ? `<figcaption class="designer-credit">${who.credit}</figcaption>` : '');
    else { ph.remove(); panel.classList.add('no-photo'); }
  }

  // ---------- galerie : chaque photo remplit tout le cadre (les pièces détourées restent entières sur le blanc) ----------
  document.body.classList.toggle('is-cut', !!p.cut);
  const gallery = $('.gallery');
  if (gallery) {
    gallery.querySelectorAll('.slide').forEach(s => s.remove());
    const first = gallery.querySelector('.gallery-arrow');
    p.imgs.forEach((src, i) => {
      const img = document.createElement('img');
      img.className = 'slide ' + (i === 0 && p.cut ? 'slide-full' : 'slide-photo') + (i === 0 ? ' is-active' : '');
      img.src = src;
      img.alt = p.name + (p.imgs.length > 1 ? ` — photo ${i + 1}` : '');
      if (i) img.loading = 'lazy';
      img.decoding = i ? 'async' : 'sync';      // 1re photo : affichée dès la première image de la page
      gallery.insertBefore(img, first);
    });
    if (p.imgs.length < 2) gallery.querySelectorAll('.gallery-arrow').forEach(b => b.remove());
    // vignettes à gauche de la photo (une par photo ; aucune s'il n'y a qu'une photo)
    const thumbs = $('.gallery-thumbs');
    if (thumbs) thumbs.innerHTML = p.imgs.length < 2 ? '' : p.imgs.map((src, i) =>
      `<button type="button" class="thumb${i ? '' : ' is-active'}" data-i="${i}" aria-label="Photo ${i + 1}"${i ? '' : ' aria-current="true"'}><img src="${K.sm(p, i)}" alt="" loading="lazy" decoding="async"></button>`).join('');
  }

  // ---------- description : le texte complet de la fiche (défile dans son cadre s'il est long) ----------
  // Les dimensions ne figurent jamais dans le texte : elles sont dans les caractéristiques (ligne « Dimension »).
  // Retire « Dimensions : … », les lignes qui suivent un « Dimensions : » seul et les lignes de mesures
  // (« Hauteur 182 cm, largeur… ») ; les mesures citées dans une phrase restent.
  const DIM_HEAD = /^(dimensions?|dim\.)\b\s*:?/i;
  const DIM_LINE = /^(largeur|hauteur|longueur|profondeur|diam[iè]?[eè]tre|ø|l\.|h\.|p\.)\b[^.]{0,140}\d\s*cm/i;
  const dimText = [];
  const paras = [];
  let inDims = false;
  p.desc.split(/\n\s*\n|\n(?=\S)/).map(t => t.trim()).filter(Boolean).forEach(t => {
    if (DIM_HEAD.test(t)) { inDims = !/\d/.test(t); dimText.push(t.replace(DIM_HEAD, '').trim()); return; }
    if (t.length < 200 && (DIM_LINE.test(t) || (inDims && /\d\s*cm\b/i.test(t)))) { dimText.push(t); return; }
    inDims = false;
    paras.push(t);
  });
  // fiche sans dimensions reconnues : la ligne « Dimension » reprend le texte retiré
  const dims = p.dims || dimText.filter(t => /\d/.test(t)).join(', ').replace(/[\s.]+$/, '') || null;

  const desc = $('.product-desc');
  if (desc) {
    desc.innerHTML = paras.map(t => `<span class="desc-p">${esc(t)}</span>`).join('');
    desc.tabIndex = 0;
    desc.setAttribute('aria-label', 'Description');
    // Mobile : la description est repliée sous un bouton « Description + » (masqué sur ordinateur)
    if (!desc.previousElementSibling || !desc.previousElementSibling.matches('.desc-toggle')) {
      desc.id = desc.id || 'product-desc';
      const tog = document.createElement('button');
      tog.type = 'button';
      tog.className = 'desc-toggle';
      tog.setAttribute('aria-expanded', 'false');
      tog.setAttribute('aria-controls', desc.id);
      tog.innerHTML = `<span>Description</span><img src="${K.A}assets/plus-small.svg" alt="" width="12" height="13">`;
      tog.addEventListener('click', () => {
        const open = !desc.classList.contains('is-open');
        desc.classList.toggle('is-open', open);
        if (open) desc.classList.add('is-in');        // repliée, elle n'a pas pu « apparaître » au défilement
        tog.setAttribute('aria-expanded', String(open));
      });
      desc.before(tog);
    }
  }

  // ---------- caractéristiques : seulement celles qui sont connues ----------
  const specs = $('.specs');
  if (specs) {
    const dots = p.colors.length
      ? `<span class="color-dots">${p.colors.map(c => `<span class="color-dot" style="--dot:${K.COLORS[c][1]}" title="${esc(K.COLORS[c][0])}"></span>`).join('')}<span class="sr-only">${esc(p.colors.map(c => K.COLORS[c][0]).join(', '))}</span></span>`
      : '';
    const rows = [
      ['Année', p.year], ['Designer', p.designer], ['Matière', p.material], ['Dimension', K.dims ? K.dims(dims) : dims],
      ['Couleur', dots, true]
    ].filter(r => r[1]);
    const div = '<img class="divider" src="' + K.A + 'assets/divider.svg" alt="" aria-hidden="true" width="665" height="1">';
    specs.innerHTML = rows.map(([k, v, raw]) =>
      `<div class="spec" data-reveal="up"><dt>${k}</dt><dd>${raw ? v : esc(v)}</dd></div>`).join(div);
  }

  // ---------- prix et achat (pièce unique : 1 disponible ; pièce vendue : achat désactivé) ----------
  const priceEl = $('.product .price');
  const buy = $('[data-add-to-cart]');
  if (priceEl) priceEl.textContent = p.avail ? K.price(p.price) : '';
  if (buy) Object.assign(buy.dataset, {
    stock: p.avail ? String(p.stock || 1) : '0', id: p.id, wc: String(p.wc || ''), name: K.title(p), sku: p.sku, price: String(p.price || 0), image: p.imgs[0] || ''
  });
  if (!p.avail) document.body.classList.add('is-sold');

  // ---------- « Pourrait vous intéresser » : pièces disponibles de la même catégorie ----------
  const track = $('.related .track');
  if (track) {
    const same = K.available.filter(x => x.id !== p.id && x.cat === p.cat && x.imgs.length);
    const more = K.available.filter(x => x.id !== p.id && x.cat !== p.cat && x.imgs.length);
    track.innerHTML = same.concat(more).slice(0, 10).map((x, i) => K.card(x, i)).join('');
  }
})();

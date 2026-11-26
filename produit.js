/* =====================================================================
   PAGE PRODUIT — remplie depuis le catalogue : produit.html?p=<identifiant>
   Chargé avant main.js (galerie, quantité, panier et apparitions s'appuient sur ce contenu).
   ===================================================================== */
(() => {
  const K = window.KUS;
  if (!K || !K.ALL.length) return;
  const id = new URLSearchParams(location.search).get('p');
  // pièce de référence de la maquette : la fiche d'origine (détourage, designer) reste telle quelle
  if (id === 'egon-eiermann-se40') return;
  const p = K.byId(id) || K.available.find(x => x.isNew && x.imgs.length) || K.ALL[0];
  const { esc } = K;
  const $ = s => document.querySelector(s);

  document.title = p.name + ' — KUS';

  // ---------- fil d'Ariane : Catégories • catégorie (ou Archives) • pièce ----------
  const crumbs = $('.product .breadcrumb ol');
  if (crumbs) {
    const dot = '<img src="assets/dot-small.svg" alt="" width="10" height="10">';
    const parent = p.avail
      ? `<a href="categorie.html?c=${p.cat}">${esc(K.CATS[p.cat])}</a>`
      : '<a href="categorie.html?c=archives">Archives</a>';
    crumbs.innerHTML = `<li><a href="index.html#categories">Catégories</a></li>
      <li>${dot}${parent}</li>
      <li>${dot}<span aria-current="page">${esc(p.name)}</span></li>`;
  }

  // ---------- titre ----------
  const h1 = $('#product-title');
  if (h1) h1.textContent = p.name;
  // ---------- designer : portrait rond -> panneau « À propos » (designers.js) ----------
  const who = (window.KUS_DESIGNERS || []).find(x => x.name === p.designer);
  const avatar = $('.designer-avatar'), panel = $('#designer');
  if (!who) { avatar?.remove(); panel?.remove(); }
  else {
    const page = 'designer.html?d=' + who.id;
    avatar.title = 'À propos de ' + who.name;
    avatar.classList.toggle('is-empty', !who.img);
    avatar.innerHTML = who.img
      ? `<img class="avatar-cover" src="${who.img}" alt="Afficher la présentation de ${esc(who.name)}">`
      : `<span class="avatar-initials" aria-hidden="true">${esc(who.name.split(/\s+/).filter(w => /^\p{L}/u.test(w)).filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join(''))}</span><span class="sr-only">Afficher la présentation de ${esc(who.name)}</span>`;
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
      img.decoding = 'async';
      gallery.insertBefore(img, first);
    });
    if (p.imgs.length < 2) gallery.querySelectorAll('.gallery-arrow').forEach(b => b.remove());
  }

  // ---------- description : le texte complet de la fiche (défile dans son cadre s'il est long) ----------
  const desc = $('.product-desc');
  if (desc) {
    const paras = p.desc.split(/\n\s*\n|\n(?=\S)/).map(t => t.trim()).filter(Boolean);
    desc.innerHTML = paras.map(t => `<span class="desc-p">${esc(t)}</span>`).join('');
    desc.tabIndex = 0;
    desc.setAttribute('aria-label', 'Description');
  }

  // ---------- caractéristiques : seulement celles qui sont connues ----------
  const specs = $('.specs');
  if (specs) {
    const dots = p.colors.length
      ? `<span class="color-dots">${p.colors.map(c => `<span class="color-dot" style="--dot:${K.COLORS[c][1]}" title="${esc(K.COLORS[c][0])}"></span>`).join('')}<span class="sr-only">${esc(p.colors.map(c => K.COLORS[c][0]).join(', '))}</span></span>`
      : '';
    const rows = [
      ['Année', p.year], ['Designer', p.designer], ['Matière', p.material], ['Dimension', p.dims],
      ['Couleur', dots, true], ['Disponibles', '<span data-stock-display></span>', true]
    ].filter(r => r[1]);
    const div = '<img class="divider" src="assets/divider.svg" alt="" width="665" height="1">';
    specs.innerHTML = rows.map(([k, v, raw]) =>
      `<div class="spec" data-reveal="up"><dt>${k}</dt><dd${k === 'Dimension' ? ' class="spec-wrap"' : ''}>${raw ? v : esc(v)}</dd></div>`).join(div);
  }

  // ---------- prix et achat (pièce unique : 1 disponible ; pièce vendue : achat désactivé) ----------
  const priceEl = $('.product .price');
  const buy = $('[data-add-to-cart]');
  if (priceEl) priceEl.textContent = p.avail ? K.price(p.price) : '';
  if (buy) Object.assign(buy.dataset, {
    stock: p.avail ? '1' : '0', id: p.id, name: p.name, sku: p.sku, price: String(p.price || 0), image: p.imgs[0] || ''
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

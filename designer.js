/* =====================================================================
   PAGES DESIGNER — designer.html (vignettes) et designer.html?d=<identifiant>
   Données : designers.js (window.KUS_DESIGNERS), catalogue.js pour les pièces.
   Chargé avant main.js (les apparitions s'appuient sur ce contenu).
   ===================================================================== */
(() => {
  const K = window.KUS, D = window.KUS_DESIGNERS || [];
  if (!K) return;
  const { esc } = K;
  const id = new URLSearchParams(location.search).get('d');
  const d = D.find(x => x.id === id);
  const dot = '<img src="' + K.A + 'assets/dot-small.svg" alt="" width="10" height="10">';
  const crumbs = document.querySelector('.designer-page .breadcrumb ol');
  const grid = document.getElementById('cat-grid');

  const vignette = (x, cls = '') => x.img
    ? `<span class="designer-thumb${cls}"><img src="${x.img}" alt="" loading="lazy" decoding="async"${x.pos ? ` style="object-position:${x.pos}"` : ''}></span>`
    : `<span class="designer-thumb is-empty${cls}" aria-hidden="true">${esc(x.name.split(/\s+/).filter(w => /^\p{L}/u.test(w)).filter((w, i, a) => i === 0 || i === a.length - 1).map(w => w[0]).join(''))}</span>`;

  // ---------- index : toutes les vignettes ----------
  if (!d) {
    document.title = 'Designers — KUS';
    crumbs.innerHTML = `<li><a href="${K.link.home}#categories">Catégories</a></li><li>${dot}<span aria-current="page">Designers</span></li>`;
    document.querySelector('.designer-index-title').hidden = false;
    const ul = document.querySelector('.designer-grid');
    ul.hidden = false;
    ul.innerHTML = D.slice().sort((a, b) => a.name.split(' ').pop().localeCompare(b.name.split(' ').pop(), 'fr'))
      .map(x => `<li data-reveal="up"><a href="${K.link.designer}?d=${x.id}">${vignette(x)}<span class="designer-name">${esc(x.name)}</span>${x.born ? `<span class="designer-dates">${x.born}${x.died ? '–' + x.died : ''}</span>` : ''}</a></li>`).join('');
    grid.remove();
    return;
  }

  // ---------- un designer ----------
  document.title = d.name + ' — KUS';
  crumbs.innerHTML = `<li><a href="${K.link.designer}">Designers</a></li><li>${dot}<span aria-current="page">${esc(d.name)}</span></li>`;
  const intro = document.querySelector('.designer-intro');
  intro.hidden = false;
  if (!d.img) intro.classList.add('no-photo');
  document.getElementById('designer-title').innerHTML = `<span class="line">A propos ${/^[aeiouyéèêàâîôûh]/i.test(d.name) ? 'd’' : 'de '}${esc(d.name)}</span>`;
  const dates = d.born ? ` (${d.born}${d.died ? '–' + d.died : ''})` : '';
  const lead = `${esc(d.name)}${dates}${d.desc ? ', ' + esc(d.desc) : ''}.`;
  const paras = (d.bio || []).map(t => `<p data-reveal="up">${esc(t)}</p>`).join('');
  const src = d.wiki ? `<p class="designer-source" data-reveal="up">Source : <a href="${d.wiki.url}" rel="noopener" target="_blank">Wikipédia</a> (CC BY-SA)</p>` : '';
  intro.querySelector('.designer-text').innerHTML = `<p class="lead" data-reveal="up">${lead}</p>${paras}${src}`;
  const fig = intro.querySelector('.designer-photo');
  if (d.img) {
    fig.innerHTML = `<img src="${d.img}" alt="${esc(d.name)}" decoding="async"${d.pos ? ` style="object-position:${d.pos}"` : ''}>` +
      (d.credit ? `<figcaption class="designer-credit">${d.credit}</figcaption>` : '');
  } else fig.remove();

  // ses pièces : en vente d'abord, puis vendues
  const names = new Set([d.name, ...(d.aliases || [])]);
  const mine = K.ALL.filter(p => names.has(p.designer)).sort((a, b) => b.avail - a.avail);
  grid.innerHTML = mine.map((p, i) => K.card(p, i, { lazy: i > 7 ? undefined : false })).join('');
})();

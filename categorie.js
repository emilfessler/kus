/* =====================================================================
   PAGE CATÉGORIE — catalogue, cartes et filtres
   Chargé avant main.js : les cartes existent quand les apparitions se préparent.

   Filtres à facettes : Année (par décennie), Couleur, Mouvement artistique, Designer.
   - dans une même facette, les choix s'additionnent (1950 OU 1960) ;
   - d'une facette à l'autre, ils se cumulent (1960 ET Bauhaus) ;
   - un choix qui ne donnerait aucun résultat est grisé : la grille n'est jamais vide ;
   - une facette sans au moins deux valeurs dans la catégorie n'est pas proposée ;
   - l'état est gardé dans l'adresse (lien partageable, retour arrière).
   ===================================================================== */
(() => {
  // Catalogue, catégories et couleurs : catalogue.js + catalogue-ui.js (window.KUS)
  const { CATS, COLORS, esc } = window.KUS;
  const P = window.KUS.ALL;

  const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Facettes : valeurs (clé + libellé) d'un produit, ordre d'affichage
  const FACETS = [
    { key: 'annee', label: 'Année',
      values: p => p.year ? [[String(Math.floor(p.year / 10) * 10), 'Années ' + Math.floor(p.year / 10) * 10]] : [],
      sort: (a, b) => a[0] - b[0] },
    { key: 'couleur', label: 'Couleur',
      values: p => (p.colors || []).map(c => [c, COLORS[c][0]]),
      sort: (a, b) => Object.keys(COLORS).indexOf(a[0]) - Object.keys(COLORS).indexOf(b[0]) },
    { key: 'mouvement', label: 'Mouvement artistique',
      values: p => p.movement ? [[slug(p.movement), p.movement]] : [],
      sort: (a, b) => a[1].localeCompare(b[1], 'fr') },
    { key: 'designer', label: 'Designer',
      values: p => p.designer ? [[slug(p.designer), p.designer]] : [],
      sort: (a, b) => a[1].localeCompare(b[1], 'fr') }
  ];

  const params = new URLSearchParams(location.search);
  // c=tout : « Tous les articles » (pièces disponibles, toutes catégories — grande flèche de l'accueil)
  // c=archives : pièces vendues (menu « Archives »)
  // q=… : recherche du menu (tout le catalogue, pièces en vente d'abord)
  const ALL = 'tout', ARCH = 'archives', FIND = 'recherche';
  const query = (params.get('q') || '').trim();
  const cat = query ? FIND : [ALL, ARCH].includes(params.get('c')) || CATS[params.get('c')] ? params.get('c') : 'assises';
  const name = cat === FIND ? '« ' + query + ' »' : cat === ALL ? 'Tous les articles' : cat === ARCH ? 'Archives' : CATS[cat];
  if (cat === ALL || cat === ARCH || cat === FIND) FACETS.unshift({ key: 'categorie', label: 'Catégorie',
    values: p => [[p.cat, CATS[p.cat]]],
    sort: (a, b) => Object.keys(CATS).indexOf(a[0]) - Object.keys(CATS).indexOf(b[0]) });
  document.title = name + ' — KUS';
  document.querySelectorAll('[data-cat-name]').forEach(el => { el.textContent = name; });
  document.querySelectorAll('#nav-cats a').forEach(a => {
    if (new URL(a.href, location.href).searchParams.get('c') === cat) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  // Recherche : chaque mot doit se retrouver (sans accents ni casse) dans la fiche ;
  // nom, designer, type, catégorie, mouvement, matière, année, couleur ou n° passent avant la description
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const search = () => {
    const words = norm(query).split(/[^a-z0-9]+/).filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    P.forEach(p => {
      const head = norm([p.name, p.designer, p.type, CATS[p.cat], p.movement, p.material, p.year, p.sku,
        ...(p.colors || []).map(c => COLORS[c] ? COLORS[c][0] : c)].join(' '));
      const body = head + ' ' + norm(p.desc);
      if (!words.every(w => body.includes(w))) return;
      scored.push([p, (words.every(w => head.includes(w)) ? 0 : 2) + (p.avail ? 0 : 1)]);
    });
    return scored.sort((a, b) => a[1] - b[1]).map(x => x[0]);
  };
  document.querySelectorAll('.nav-search input[name="q"]').forEach(i => { i.value = query; });

  let list = cat === FIND ? search()
    : cat === ARCH ? P.filter(p => !p.avail)
    : cat === ALL ? P.filter(p => p.avail) : P.filter(p => p.avail && p.cat === cat);
  if (!list.length && CATS[cat]) list = P.filter(p => p.cat === cat);   // plus rien en vente : ses pièces archivées

  // ---------- Cartes ----------
  const grid = document.getElementById('cat-grid');
  grid.innerHTML = list.map((p, i) => window.KUS.card(p, i, {
    lazy: i > 7 ? undefined : false,
    attrs: ` data-i="${i}" style="view-transition-name:cat-card-${i}"` })).join('');
  const cards = [...grid.children];
  // Recherche sans résultat : un mot, et un lien vers tout ce qui est en vente
  if (cat === FIND && !list.length) {
    const tout = window.KUS.link.cat + (window.KUS.link.cat.includes('?') ? '&' : '?') + 'c=tout';
    grid.insertAdjacentHTML('afterend', `<p class="cat-empty" role="status">Aucune pièce ne correspond à votre recherche. <a href="${esc(tout)}">Voir tous les articles</a></p>`);
  }

  // ---------- Filtres ----------
  const bar = document.querySelector('.facets');
  const panel = document.getElementById('facet-panel');
  const optsBox = panel.querySelector('.facet-options');
  const activeBox = document.querySelector('.facet-active');
  if (!bar || !panel) return;

  // valeurs présentes dans la catégorie, par facette
  const facets = FACETS.map(f => {
    const map = new Map();
    list.forEach(p => f.values(p).forEach(([k, l]) => map.set(k, l)));
    return { ...f, options: [...map].sort(f.sort) };
  }).filter(f => f.options.length >= 2);                    // une seule valeur : rien à filtrer
  if (!facets.length) { bar.closest('.cat-filters').hidden = true; document.querySelector('.facet-row').hidden = true; return; }

  // état : facette -> ensemble de valeurs choisies (lu depuis l'adresse)
  const sel = {};
  facets.forEach(f => {
    const keys = new Set(f.options.map(o => o[0]));
    sel[f.key] = new Set((params.get(f.key) || '').split(',').filter(k => keys.has(k)));
  });
  const has = (p, f, set) => !set.size || f.values(p).some(([k]) => set.has(k));
  const matches = (p, skip) => facets.every(f => f.key === skip || has(p, f, sel[f.key]));

  bar.innerHTML = facets.map(f => `
    <button type="button" class="facet" data-facet="${f.key}" aria-expanded="false" aria-controls="facet-panel">${esc(f.label)}<span class="facet-n" aria-hidden="true"></span></button>`).join('');
  const buttons = [...bar.querySelectorAll('.facet')];
  let open = null;

  const renderOptions = () => {
    const f = facets.find(x => x.key === open);
    if (!f) return;
    optsBox.setAttribute('aria-label', f.label);
    optsBox.innerHTML = f.options.map(([k, l]) => {
      const on = sel[f.key].has(k);
      // nombre de pièces si l'on ajoute ce choix (les autres facettes restent appliquées)
      const n = list.filter(p => matches(p, f.key) && f.values(p).some(([v]) => v === k)).length;
      const dot = f.key === 'couleur' ? `<span class="facet-dot" style="--dot:${COLORS[k][1]}"></span>` : '';
      return `<li><button type="button" class="facet-opt" data-k="${k}" aria-pressed="${on}"${!n && !on ? ' disabled' : ''}>${dot}${esc(l)}<span class="facet-count">${n}</span></button></li>`;
    }).join('');
  };

  const renderActive = () => {
    const chips = [];
    facets.forEach(f => f.options.forEach(([k, l]) => {
      if (sel[f.key].has(k)) chips.push(`<button type="button" class="facet-chip" data-f="${f.key}" data-k="${k}" aria-label="${esc(f.label)} : ${esc(l)} — retirer">${esc(l)}<span class="facet-x" aria-hidden="true"></span></button>`);
    }));
    activeBox.innerHTML = chips.join('');
    activeBox.classList.toggle('has-chips', chips.length > 0);
    buttons.forEach(b => {
      const n = sel[b.dataset.facet].size;
      b.querySelector('.facet-n').textContent = n ? n : '';
      b.classList.toggle('has-sel', n > 0);
    });
  };

  const syncUrl = () => {
    const q = new URLSearchParams(cat === FIND ? { q: query } : { c: cat });
    facets.forEach(f => { if (sel[f.key].size) q.set(f.key, [...sel[f.key]].join(',')); });
    history.replaceState(null, '', '?' + q.toString().replace(/%2C/g, ','));
  };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const applyGrid = animate => {
    const show = () => cards.forEach(li => { li.hidden = !matches(list[+li.dataset.i]); });
    // réagencement fluide : chaque carte glisse vers sa nouvelle place, celles qui partent s'effacent
    if (animate && !reduced && document.startViewTransition && !document.hidden) {
      // filet de sécurité : si l'animation ne démarre pas (onglet en arrière-plan…), le filtre s'applique quand même
      const safety = setTimeout(show, 350);
      const vt = document.startViewTransition(() => { clearTimeout(safety); show(); });
      [vt.ready, vt.finished, vt.updateCallbackDone].forEach(p => p.catch(() => {}));   // transition interrompue : sans gravité
    }
    else show();
  };

  const update = () => { renderOptions(); renderActive(); applyGrid(true); syncUrl(); };

  const setOpen = key => {
    open = open === key ? null : key;
    buttons.forEach(b => b.setAttribute('aria-expanded', String(b.dataset.facet === open)));
    // le panneau garde sa place (rangée réservée) : il apparaît et disparaît sans rien pousser
    if (open) renderOptions();
    panel.classList.toggle('is-open', !!open);
    panel.setAttribute('aria-hidden', String(!open));
    panel.inert = !open;
  };

  bar.addEventListener('click', e => { const b = e.target.closest('.facet'); if (b) setOpen(b.dataset.facet); });
  optsBox.addEventListener('click', e => {
    const b = e.target.closest('.facet-opt');
    if (!b || b.disabled || !open) return;
    const set = sel[open];
    set.has(b.dataset.k) ? set.delete(b.dataset.k) : set.add(b.dataset.k);
    update();
    optsBox.querySelector(`[data-k="${b.dataset.k}"]`)?.focus();
  });
  activeBox.addEventListener('click', e => {
    const c = e.target.closest('.facet-chip');
    if (!c) return;
    sel[c.dataset.f].delete(c.dataset.k);
    update();
  });
  // fermeture : Échap ou clic ailleurs
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && open) { const k = open; setOpen(k); bar.querySelector(`[data-facet="${k}"]`).focus(); }
  });
  document.addEventListener('click', e => {
    // (un choix re-dessine la liste : sa cible n'est alors plus dans la page, ce n'est pas un clic « ailleurs »)
    if (open && e.target.isConnected && !e.target.closest('.cat-filters')) setOpen(open);
  });

  panel.inert = true;

  // ---------- Facettes sur une seule ligne ----------
  // On repart de la taille prévue (CSS), puis on réduit par demi-pixel tant que la ligne déborde.
  const fitFacets = () => {
    bar.style.fontSize = '';
    if (matchMedia('(max-width: 760px)').matches) return;   // téléphone : la ligne défile au doigt
    let fs = parseFloat(getComputedStyle(bar).fontSize);
    while (bar.scrollWidth > bar.clientWidth + 1 && fs > 11) { fs -= 0.5; bar.style.fontSize = fs + 'px'; }
  };
  fitFacets();
  addEventListener('resize', fitFacets);
  if (document.fonts) document.fonts.ready.then(fitFacets);
  renderActive();
  applyGrid(false);
})();

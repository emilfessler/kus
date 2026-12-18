/* =====================================================================
   ÉDITION SUR LE SITE (WordPress, comptes autorisés seulement)
   Fiche produit : « Modifier » rend la fiche modifiable sur place — titre, description, prix,
   catégorie, caractéristiques, couleurs, photos — puis « Enregistrer » (REST kus/v1/products/<id>).
   Pages catégorie : « Nouvelle pièce » crée un brouillon et ouvre sa fiche en édition.
   ===================================================================== */
(() => {
  const E = window.KUS_EDIT, K = window.KUS;
  if (!E || !K) return;
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, kids = []) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    [].concat(kids).forEach(c => c != null && el.append(c));
    return el;
  };
  const api = async (path, body) => {
    const r = await fetch(E.rest + path, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-WP-Nonce': E.nonce },
      body: JSON.stringify(body || {})
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || ('Erreur ' + r.status));
    return j;
  };

  // Photo envoyée depuis l'ordinateur (glisser-déposer) -> médiathèque WordPress
  const upload = async file => {
    const name = file.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '-');
    const r = await fetch(E.media, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'X-WP-Nonce': E.nonce, 'Content-Type': file.type, 'Content-Disposition': 'attachment; filename="' + name + '"' },
      body: file
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.message || ('Erreur ' + r.status));
    const sz = (j.media_details && j.media_details.sizes) || {};
    return { id: j.id, src: (sz.large || sz.full || {}).source_url || j.source_url };
  };

  // Cases de la barre (Nouvelle entrée, Photo détourée) : modifiables aussi par l'éditeur
  const checks = {};
  const setFlag = (key, v) => { S[key] = v; if (checks[key]) checks[key].checked = v; };

  // ---------- barre d'édition (en bas de l'écran) ----------
  const bar = h('div', { class: 'kus-edit-bar', role: 'toolbar', 'aria-label': 'Édition' });
  const msg = h('span', { class: 'kus-edit-msg', 'aria-live': 'polite' });
  document.body.append(bar);
  const say = (t, err) => { msg.textContent = t; msg.classList.toggle('is-error', !!err); };

  const createPiece = async btn => {
    btn.disabled = true;
    say('Création…');
    try {
      const params = new URLSearchParams(location.search);
      const r = await api('products', { cat: params.get('c') || (E.product && E.product.cat) || '' });
      location.href = r.url;
    } catch (e) { say(e.message, true); btn.disabled = false; }
  };
  const newBtn = h('button', { type: 'button', class: 'kus-edit-btn', text: 'Nouvelle pièce', onclick: e => createPiece(e.currentTarget) });
  const adminLink = h('a', { class: 'kus-edit-link', href: (E.product && E.product.admin) || E.admin, text: 'Administration' });

  if (E.page !== 'produit' || !E.product) {
    bar.append(newBtn, adminLink, msg);
    return;
  }

  // ---------- fiche produit ----------
  const P = JSON.parse(JSON.stringify(E.product));
  const editBtn = h('button', { type: 'button', class: 'kus-edit-btn is-primary', text: 'Modifier' });
  const badge = P.status !== 'publish' ? h('span', { class: 'kus-edit-badge', text: 'Brouillon' }) : null;
  bar.append(...[badge, editBtn, newBtn, adminLink, msg].filter(Boolean));

  // état modifié
  const S = {
    name: P.name, desc: P.desc, price: P.regular ? Number(P.regular) : (P.price || 0), stock: P.stockQty,
    cat: P.cat, type: P.type || '', year: P.year || '', designer: P.designer || '', movement: P.movement || '',
    material: P.material || '', dims: P.dims || '', colors: [...P.colors], isNew: P.isNew, cut: P.cut,
    images: P.imgIds.map((id, i) => ({ id, src: P.imgs[i] })), status: P.status
  };

  let editing = false;
  function start() {
    if (editing) return;
    editing = true;
    document.documentElement.classList.add('kus-editing');
    document.body.classList.remove('is-sold');   // prix et quantité visibles pendant l'édition
    // les apparitions animées du site ne doivent pas masquer les champs
    document.querySelectorAll('[data-reveal]').forEach(el => el.classList.add('is-in'));
    titleEdit();
    descEdit();
    priceEdit();
    crumbEdit();
    specsEdit();
    galleryEdit();
    toolbarEdit();
    placeBuy();
    addEventListener('resize', placeBuy);
  }

  // « Acheter » et la quantité sous les caractéristiques (plus longues pendant l'édition)
  function placeBuy() {
    const dl = $('.product .specs');
    if (!dl) return;
    const bottom = dl.offsetTop + dl.offsetHeight + 24;
    ['.buy', '.qty'].forEach(s => {
      const el = $('.product ' + s);
      if (el && el.offsetParent === dl.offsetParent && el.offsetTop < bottom) el.style.top = bottom + 'px';
    });
    fitStage();
  }

  // la fiche s'allonge pour que vignettes et « Acheter » ne chevauchent pas la suite de la page
  function fitStage() {
    const st = $('.stage.product');
    if (!st) return;
    st.style.marginBottom = '';
    const top = st.getBoundingClientRect().top, h = st.offsetHeight;
    const low = Math.max(0, ...['.kus-photos:not([hidden])', '.product .buy'].map(s => {
      const el = $(s);
      return el ? el.getBoundingClientRect().bottom - top : 0;
    }));
    if (low + 32 > h) st.style.marginBottom = Math.ceil(low + 32 - h) + 'px';
  }

  // Champ texte « sur place » : le texte garde la typo du site, un filet signale qu'il est modifiable
  const editable = (el, value, onInput, { multiline = false, placeholder = '' } = {}) => {
    el.textContent = value;
    el.setAttribute('contenteditable', 'plaintext-only');
    if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true');
    el.classList.add('kus-editable');
    el.dataset.placeholder = placeholder;
    el.spellcheck = true;
    el.addEventListener('input', () => onInput(el.innerText.replace(/ /g, ' ')));
    if (!multiline) el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
    el.addEventListener('paste', e => {
      e.preventDefault();
      document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
    });
    return el;
  };

  function titleEdit() {
    const t = $('#product-title');
    if (t) editable(t, S.name, v => { S.name = v.trim(); }, { placeholder: 'Nom de la pièce' });
  }

  function descEdit() {
    const d = $('.product-desc');
    if (!d) return;
    d.classList.add('kus-desc-edit');
    editable(d, S.desc, v => { S.desc = v.replace(/\n{3,}/g, '\n\n').trim(); }, { multiline: true, placeholder: 'Description' });
  }

  function priceEdit() {
    const pr = $('.product .price');
    if (!pr) return;
    pr.textContent = 'CHF\u00a0';
    const n = h('span');
    pr.append(n);
    editable(n, S.price ? String(S.price) : '', v => {
      const x = parseFloat(v.replace(/[’'\s]/g, '').replace(/[.,]–?$/, '').replace(',', '.'));
      S.price = isFinite(x) ? x : 0;
    }, { placeholder: '0' });
  }

  function crumbEdit() {
    const ol = $('.product .breadcrumb ol');
    const li = ol && ol.children[1];
    if (!li) return;
    const sel = h('select', { class: 'kus-select', 'aria-label': 'Catégorie', onchange: e => { S.cat = e.target.value; } },
      Object.entries(K.CATS).map(([k, l]) => h('option', { value: k, selected: k === S.cat, text: l })));
    const a = li.querySelector('a');
    if (a) a.replaceWith(sel); else li.append(sel);
  }

  // Caractéristiques : toutes les lignes, chacune modifiable (même gabarit que la fiche)
  function specsEdit() {
    const dl = $('.specs');
    if (!dl) return;
    const div = () => h('img', { class: 'divider', src: K.A + 'assets/divider.svg', alt: '', 'aria-hidden': 'true', width: 665, height: 1 });
    const row = (label, dd) => h('div', { class: 'spec is-in' }, [h('dt', { text: label }), dd]);
    const text = (key, ph) => editable(h('dd'), S[key] == null ? '' : String(S[key]), v => { S[key] = v.trim(); }, { placeholder: ph });
    const list = (id, values) => h('datalist', { id }, [...new Set(values.filter(Boolean))].sort().map(v => h('option', { value: v })));
    const input = (key, opts) => {
      const i = h('input', Object.assign({ class: 'kus-input', value: S[key] == null ? '' : S[key] }, opts));
      i.addEventListener('input', () => { S[key] = i.value; });
      return i;
    };

    const designers = (window.KUS_DESIGNERS || []).map(d => d.name).concat(K.ALL.map(p => p.designer));
    const dd = (...kids) => h('dd', {}, kids);
    const colorDots = h('dd', { class: 'kus-colors' }, Object.entries(K.COLORS).map(([k, [label, hex]]) => {
      const b = h('button', {
        type: 'button', class: 'color-dot kus-color' + (S.colors.includes(k) ? ' is-on' : ''), style: '--dot:' + hex,
        title: label, 'aria-label': label, 'aria-pressed': String(S.colors.includes(k))
      });
      b.addEventListener('click', () => {
        S.colors = S.colors.includes(k) ? S.colors.filter(c => c !== k) : [...S.colors, k];
        b.classList.toggle('is-on'); b.setAttribute('aria-pressed', String(S.colors.includes(k)));
      });
      return b;
    }));
    const rows = [
      row('Type', dd(input('type', { list: 'kus-types', placeholder: 'Fauteuil, Lampe de table…' }), list('kus-types', K.ALL.map(p => p.type)))),
      row('Année', dd(input('year', { type: 'number', min: 1800, max: 2100, step: 1, placeholder: '1960' }))),
      row('Designer', dd(input('designer', { list: 'kus-designers', placeholder: '—' }), list('kus-designers', designers))),
      row('Mouvement', dd(input('movement', { list: 'kus-movements', placeholder: '—' }), list('kus-movements', K.ALL.map(p => p.movement)))),
      row('Matière', text('material', '—')),
      row('Dimension', Object.assign(text('dims', 'largeur … cm, hauteur … cm'), { className: 'spec-wrap kus-editable' })),
      row('Couleur', colorDots),
      row('Disponibles', dd(input('stock', { type: 'number', min: 0, step: 1 })))
    ];
    dl.innerHTML = '';
    rows.forEach((r, i) => { if (i) dl.append(div()); dl.append(r); });
    dl.classList.add('kus-specs-edit');
  }

  // Photos : vignettes sous la galerie — la 1re est la photo principale ; glisser ou flèches pour l'ordre
  function galleryEdit() {
    const g = $('.gallery');
    if (!g) return;
    const strip = h('div', { class: 'kus-photos', role: 'list', 'aria-label': 'Photos' });
    g.after(strip);
    const show = src => {
      g.querySelectorAll('.slide').forEach(s => s.classList.remove('is-active'));
      let img = g.querySelector('.kus-preview');
      if (!img) { img = h('img', { class: 'slide slide-photo kus-preview', alt: '' }); g.prepend(img); }
      img.src = src;
      img.classList.add('is-active');
    };
    // pièce sans photo : grande zone à la place de la galerie
    const empty = h('button', { type: 'button', class: 'kus-gallery-empty', onclick: () => pick() }, [
      h('span', { class: 'kus-gallery-plus', text: '+' }),
      h('span', { text: 'Ajouter des photos' }),
      h('small', { text: 'ou glisser les fichiers ici' })
    ]);
    g.append(empty);
    // fichiers glissés depuis l'ordinateur, sur la galerie ou les vignettes
    const dropFiles = async files => {
      const imgs = [...files].filter(f => /^image\//.test(f.type));
      if (!imgs.length) return;
      for (const [n, f] of imgs.entries()) {
        say('Envoi de la photo ' + (n + 1) + '/' + imgs.length + '…');
        try { S.images.push(await upload(f)); render(); show(S.images[S.images.length - 1].src); }
        catch (e) { say(e.message, true); return; }
      }
      say(imgs.length > 1 ? imgs.length + ' photos ajoutées.' : 'Photo ajoutée.');
    };
    [g, strip].forEach(zone => {
      zone.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); g.classList.add('is-drop'); } });
      zone.addEventListener('dragleave', e => { if (!zone.contains(e.relatedTarget)) g.classList.remove('is-drop'); });
      zone.addEventListener('drop', e => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault(); e.stopPropagation(); g.classList.remove('is-drop');
        dropFiles(e.dataTransfer.files);
      });
    });
    const render = () => {
      empty.hidden = S.images.length > 0;
      strip.hidden = !S.images.length;
      strip.innerHTML = '';
      S.images.forEach((im, i) => {
        const move = d => { const j = i + d; if (j < 0 || j >= S.images.length) return; [S.images[i], S.images[j]] = [S.images[j], S.images[i]]; render(); };
        strip.append(h('div', { class: 'kus-photo' + (i === 0 ? ' is-main' : ''), role: 'listitem', draggable: 'true',
          ondragstart: e => { e.dataTransfer.setData('text/plain', String(i)); },
          ondragover: e => e.preventDefault(),
          ondrop: e => { if (e.dataTransfer.files.length) return; e.preventDefault(); const from = +e.dataTransfer.getData('text/plain'); const [m] = S.images.splice(from, 1); S.images.splice(i, 0, m); render(); } }, [
          h('button', { type: 'button', class: 'kus-photo-view', 'aria-label': 'Voir la photo ' + (i + 1), onclick: () => show(im.src) }, h('img', { src: im.src, alt: '' })),
          h('div', { class: 'kus-photo-tools' }, [
            h('button', { type: 'button', 'aria-label': 'Avancer', text: '←', disabled: i === 0, onclick: () => move(-1) }),
            h('button', { type: 'button', 'aria-label': 'Reculer', text: '→', disabled: i === S.images.length - 1, onclick: () => move(1) }),
            h('button', { type: 'button', 'aria-label': 'Retirer cette photo', text: '×', onclick: () => { S.images.splice(i, 1); render(); } })
          ])
        ]));
      });
      strip.append(h('button', { type: 'button', class: 'kus-photo-add', 'aria-label': 'Ajouter des photos', text: '+', onclick: pick }));
      fitStage();
    };
    function pick() {
      if (!window.wp || !wp.media) { say('Médiathèque indisponible', true); return; }
      const frame = wp.media({ title: 'Photos', library: { type: 'image' }, multiple: 'add', button: { text: 'Ajouter' } });
      frame.on('select', () => {
        frame.state().get('selection').toJSON().forEach(a => {
          if (S.images.some(x => x.id === a.id)) return;
          const src = (a.sizes && (a.sizes.large || a.sizes.full) || a).url;
          S.images.push({ id: a.id, src });
        });
        render();
        if (S.images.length) show(S.images[S.images.length - 1].src);
      });
      frame.open();
    }
    render();
  }

  function toolbarEdit() {
    bar.innerHTML = '';
    const check = (key, label) => {
      const i = h('input', { type: 'checkbox', checked: !!S[key] });
      i.addEventListener('change', () => { S[key] = i.checked; });
      checks[key] = i;
      return h('label', { class: 'kus-edit-check' }, [i, label]);
    };
    const status = h('select', { class: 'kus-select', 'aria-label': 'Visibilité', onchange: e => { S.status = e.target.value; } }, [
      h('option', { value: 'publish', selected: S.status === 'publish', disabled: !E.publish && S.status !== 'publish', text: 'En ligne' }),
      h('option', { value: 'draft', selected: S.status !== 'publish', text: 'Brouillon' })
    ]);
    const save = h('button', { type: 'button', class: 'kus-edit-btn is-primary', text: 'Enregistrer' });
    const cancel = h('button', { type: 'button', class: 'kus-edit-btn', text: 'Annuler', onclick: () => { location.href = location.href.replace(/([?&])kus-edit=1&?/, '$1').replace(/[?&]$/, ''); } });
    save.addEventListener('click', async () => {
      if (!S.name) { say('Le nom est vide.', true); return; }
      save.disabled = true;
      say('Enregistrement…');
      try {
        const body = Object.assign({}, S, { images: S.images.map(i => i.id) });
        const r = await api('products/' + P.wc, body);
        say('Enregistré.');
        location.href = r.url;
      } catch (e) { say(e.message, true); save.disabled = false; }
    });
    bar.append(status, check('isNew', 'Nouvelle entrée'), check('cut', 'Photo détourée'), cancel, save, msg);
  }

  editBtn.addEventListener('click', start);
  if (E.auto) start();
})();

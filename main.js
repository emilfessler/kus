// produit.js (chargé avant) a posé les photos de la pièce : la galerie peut s'afficher
document.documentElement.classList.remove('kus-filling');
/* Largeur de la barre de défilement (Windows : ~15 px) : l'échelle du site (--u) se cale
   sur la largeur réellement visible, pour des marges égales à gauche et à droite. */
(() => {
  const root = document.documentElement;
  const set = () => root.style.setProperty('--sbw', Math.max(0, innerWidth - root.clientWidth) + 'px');
  set();
  addEventListener('resize', set);
  new ResizeObserver(set).observe(document.body || root);
})();

  // Carrousel "Nouvelles Entrées"
  const track = document.querySelector('.track');
  if (track) document.querySelectorAll('.arrows [data-dir]').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = track.querySelector('.card');
      const step = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : 300;
      if (track.loopPrepare) track.loopPrepare(step * Number(btn.dataset.dir));   // boucle infinie
      track.scrollBy({ left: step * Number(btn.dataset.dir), behavior: 'smooth' });
    });
  });

  // Carrousel : glisser à la souris + curseur « point vert »
  if (track && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const dot = document.createElement('div');
    dot.className = 'drag-cursor';
    dot.setAttribute('aria-hidden', 'true');
    document.body.appendChild(dot);
    track.classList.add('is-draggable');

    // Le point suit la souris avec une légère inertie
    let cx = 0, cy = 0, px = 0, py = 0, dotRaf = 0;
    const moveDot = () => {
      px += (cx - px) * 0.35; py += (cy - py) * 0.35;
      dot.style.translate = `${px}px ${py}px`;
      dotRaf = (Math.abs(cx - px) > 0.1 || Math.abs(cy - py) > 0.1) ? requestAnimationFrame(moveDot) : 0;
    };
    track.addEventListener('pointerenter', e => {
      cx = px = e.clientX; cy = py = e.clientY;
      dot.style.translate = `${px}px ${py}px`;
      dot.classList.add('is-visible');
    });
    track.addEventListener('pointerleave', () => { if (!dragging) dot.classList.remove('is-visible'); });
    addEventListener('pointermove', e => {
      cx = e.clientX; cy = e.clientY;
      if (!dotRaf) dotRaf = requestAnimationFrame(moveDot);
    }, { passive: true });

    // Glisser avec élan
    let dragging = false, moved = false, startX = 0, startScroll = 0, lastX = 0, lastT = 0, vel = 0, glide = 0;
    track.addEventListener('dragstart', e => e.preventDefault());
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(glide);
      dragging = true; moved = false;
      startX = lastX = e.clientX; startScroll = track.scrollLeft; lastT = performance.now(); vel = 0;
      dot.classList.add('is-pressed');
      // Pas de capture ici : un simple clic doit atteindre le lien de la carte.
      // La capture et le mode « glisser » ne démarrent qu'après un vrai déplacement.
    });
    track.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (!moved) {
        if (Math.abs(dx) <= 6) return;
        moved = true;
        track.setPointerCapture(e.pointerId);
        track.classList.add('is-dragging');
      }
      track.scrollLeft = startScroll - dx;
      if (track.loopWrap) startScroll += track.loopWrap();   // boucle infinie : on suit le recalage
      const now = performance.now();
      vel = (e.clientX - lastX) / Math.max(now - lastT, 1);   // px/ms
      lastX = e.clientX; lastT = now;
    });
    const endDrag = e => {
      if (!dragging) return;
      dragging = false;
      dot.classList.remove('is-pressed');
      if (!track.matches(':hover')) dot.classList.remove('is-visible');
      if (!moved) return;                                     // simple clic : on laisse le lien s'ouvrir
      let v = Math.max(-45, Math.min(45, -vel * 16));        // px/frame, borné
      const max = track.scrollWidth - track.clientWidth;
      const step = () => {
        v *= 0.93;
        track.scrollLeft += v;
        if (track.loopWrap) track.loopWrap();
        const atEdge = !track.loopWrap && (track.scrollLeft <= 0 || track.scrollLeft >= max - 1);
        if (Math.abs(v) > 0.5 && !atEdge) glide = requestAnimationFrame(step);
        else { glide = 0; track.classList.remove('is-dragging'); }   // la magnétisation reprend
      };
      glide = requestAnimationFrame(step);
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    // Un glisser ne doit pas ouvrir la fiche produit
    track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }

  // Chaise : suit doucement la souris (souris uniquement, animations autorisées)
  const chair = document.querySelector('.chair');
  if (chair && matchMedia('(hover: hover) and (pointer: fine)').matches
      && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let tx = 0, ty = 0, x = 0, y = 0, running = false;
    const tick = () => {
      x += (tx - x) * 0.03;          // inertie : rattrape la souris très lentement
      y += (ty - y) * 0.03;
      chair.style.setProperty('--mx', x.toFixed(4));
      chair.style.setProperty('--my', y.toFixed(4));
      running = Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001;
      if (running) requestAnimationFrame(tick);
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
    addEventListener('pointermove', e => {
      tx = (e.clientX / innerWidth) * 2 - 1;   // -1 … 1
      ty = (e.clientY / innerHeight) * 2 - 1;
      kick();
    }, { passive: true });
    document.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
  }

  // ---------- Animations d'apparition ----------
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // Délais : data-d explicite, ou échelonnage via data-stagger sur le parent
  document.querySelectorAll('[data-stagger]').forEach(group => {
    const step = Number(group.dataset.stagger) || 120;
    group.querySelectorAll('[data-reveal]').forEach((el, i) => {
      if (!el.dataset.d) { el.dataset.d = i * step; el.dataset.auto = step; }
    });
  });
  document.querySelectorAll('[data-reveal]').forEach(el => {
    el.style.setProperty('--d', (Number(el.dataset.d) || 0) + 'ms');
  });

  // Compteur pour les chiffres
  const countUp = el => {
    const target = parseInt(el.textContent, 10);
    if (!target) return;
    const start = performance.now() + (Number(el.dataset.d) || 0), dur = 1800;
    el.textContent = '0';
    const step = now => {
      const t = Math.min(Math.max((now - start) / dur, 0), 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 4)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const reveal = el => {
    el.classList.add('is-in');
    if (el.hasAttribute('data-count')) countUp(el);
    el.querySelectorAll('[data-count]').forEach(n => { n.dataset.d = el.dataset.d || 0; countUp(n); });
  };

  const startReveals = () => {
    root.classList.add('is-ready');
    // Test manuel (getBoundingClientRect ignore clip-path, contrairement à IntersectionObserver,
    // qui ne verrait jamais un élément entièrement masqué par son volet)
    let pending = [...document.querySelectorAll('[data-reveal]:not(.is-in)')];
    let queued = false;
    const check = () => {
      queued = false;
      const limit = innerHeight - 12;                         // tout ce qui est à l'écran apparaît (prix en bas de fiche compris)
      const batch = new Map();   // échelonnage recalculé pour ce qui apparaît ensemble
      pending = pending.filter(el => {
        if (el.closest('.is-collapsed')) return true;         // section repliée : on attend son ouverture
        // groupe (collage « À propos ») : une seule entrée pour tout le bloc, quand il est bien à l'écran,
        // pour que l'ordre photos → cercle → portrait → texte ne dépende pas de la vitesse de défilement
        const group = innerWidth > 760 && el.closest('[data-reveal-group]');
        if (group) {
          // repère : le collage lui-même (ses deux photos du haut entières à l'écran)
          const g = (group.querySelector('[data-reveal-anchor]') || group).getBoundingClientRect();
          if (g.top < innerHeight * .65 && g.bottom > 0) { reveal(el); return false; }
          return true;
        }
        const r = el.getBoundingClientRect();
        // vertical ET horizontal : les cartes du slider apparaissent aussi quand on le fait glisser
        if (r.top < limit && r.bottom > 0 && r.left < innerWidth - 40 && r.right > 40) {
          if (el.dataset.auto) {
            const g = el.closest('[data-stagger]');
            const n = batch.get(g) || 0;
            batch.set(g, n + 1);
            el.style.setProperty('--d', n * Number(el.dataset.auto) + 'ms');
          }
          reveal(el); return false;
        }
        return true;
      });
      if (!pending.length) { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); }
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    document.querySelectorAll('.track').forEach(t => t.addEventListener('scroll', onScroll, { passive: true }));
    check();
  };

  // Cercle « À propos » : calque GPU seulement pendant son entrée
  document.querySelectorAll('.about [data-reveal="circle"]').forEach(c =>
    c.addEventListener('transitionend', e => { if (e.propertyName === 'scale') c.classList.add('is-settled'); }));

  // Intro : le logo se dessine au centre, puis vole jusqu'à sa place dans le header.
  // Une seule fois par session : au retour sur l'accueil, la page s'affiche tout de suite, à sa position.
  if (root.classList.contains('no-intro')) document.querySelectorAll('.loader').forEach(l => l.remove());
  const loader = document.querySelector('.loader');
  const runIntro = () => {
    const logo = loader.querySelector('.loader-logo');
    const target = document.querySelector('.hero .logo').getBoundingClientRect();
    const from = logo.getBoundingClientRect();
    const ease = 'cubic-bezier(.76,0,.24,1)';
    try { sessionStorage.setItem('kus-intro', '1'); } catch (e) {}

    const draw = logo.animate(
      [{ clipPath: 'inset(100% 0 0 0)', opacity: 1 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }],
      { duration: 1000, easing: ease, fill: 'forwards' }
    );
    draw.finished.then(() => {
      const dx = (target.left + target.width / 2) - (from.left + from.width / 2);
      const dy = (target.top + target.height / 2) - (from.top + from.height / 2);
      const s = target.width / from.width;
      const fly = logo.animate(
        [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }],
        { duration: 1100, delay: 250, easing: ease, fill: 'forwards' }
      );
      loader.animate([{ backgroundColor: getComputedStyle(loader).backgroundColor }, { backgroundColor: 'rgba(214,207,199,0)' }],
        { duration: 700, delay: 750, easing: 'ease', fill: 'forwards' });
      setTimeout(startReveals, 700);            // le hero commence pendant le vol du logo
      fly.finished.then(() => { root.classList.add('logo-landed'); loader.remove(); });
    });
  };

  if (reduced) {
    loader && loader.remove();
    root.classList.add('is-ready', 'logo-landed');
    // mouvement réduit : rien ne bouge ; la section « À propos » garde seulement un fondu court à l'arrivée
    document.querySelectorAll('[data-reveal]').forEach(el => { if (!el.closest('[data-reveal-group]')) el.classList.add('is-in'); });
    startReveals();
  } else if (!loader) {
    // Pages sans intro (page produit...) : les apparitions demarrent tout de suite
    root.classList.add('logo-landed');
    if (root.classList.contains('pt-in')) {
      // Arrivée depuis une carte : la photo glisse d'abord seule ; à mi-course, les textes de la fiche
      // suivent en un seul mouvement discret, dans l'ordre de lecture (en-tête : simple fondu, sur place)
      [...document.querySelectorAll('.stage.product [data-reveal]')]
        .filter(el => !el.matches('.product-bg, .gallery'))
        .forEach((el, i) => el.style.setProperty('--d', Math.min(i, 14) * 40 + 'ms'));
      document.querySelectorAll('.site-header [data-reveal]').forEach(el => el.style.setProperty('--d', '0ms'));
      setTimeout(() => requestAnimationFrame(startReveals), 420);
    } else requestAnimationFrame(startReveals);
  } else {
    scrollTo(0, 0);
    // l'intro part dès que la police est prête (1,2 s au plus), sans attendre les photos ni la 3D
    let started = false;
    const go = () => { if (!started) { started = true; runIntro(); } };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);
    setTimeout(go, 1200);
    setTimeout(() => { if (!root.classList.contains('is-ready')) { loader.remove(); root.classList.add('logo-landed'); startReveals(); } }, 6000);
  }

  // ---------- Page produit ----------
  // Galerie : vignettes, flèche qui suit le curseur, clavier (compteur 01/03 s'il existe)
  const gallery = document.querySelector('.gallery');
  if (gallery) {
    const slides = [...gallery.querySelectorAll('.slide')];
    const current = document.querySelector('.gallery-current');
    const total = document.querySelector('.gallery-total');
    const thumbs = [...document.querySelectorAll('.gallery-thumbs .thumb')];
    if (total) total.textContent = String(slides.length).padStart(2, '0');
    const nextBtn = document.querySelector('.gallery-next');
    if (slides.length < 2 && nextBtn) nextBtn.hidden = true;
    let index = 0;
    const show = i => {
      const prev = slides[index];
      index = (i + slides.length) % slides.length;
      prev.classList.remove('is-active');
      prev.classList.add('is-leaving');
      clearTimeout(prev._leave);
      prev._leave = setTimeout(() => prev.classList.remove('is-leaving'), 450);
      slides[index].classList.add('is-active');
      if (current) current.textContent = String(index + 1).padStart(2, '0');
      thumbs.forEach((t, i) => {
        t.classList.toggle('is-active', i === index);
        if (i === index) { t.setAttribute('aria-current', 'true'); t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
        else t.removeAttribute('aria-current');
      });
    };
    thumbs.forEach((t, i) => t.addEventListener('click', () => { if (i !== index) show(i); }));
    const next = gallery.querySelector('.gallery-next');
    const prev = gallery.querySelector('.gallery-prev');
    if (next) next.addEventListener('click', () => show(index + 1));
    if (prev) prev.addEventListener('click', () => show(index - 1));
    if (slides.length < 2) [next, prev].forEach(b => b && (b.hidden = true));
    gallery.tabIndex = 0;
    gallery.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') show(index + 1);
      if (e.key === 'ArrowLeft') show(index - 1);
    });

    // Au doigt : la photo suit le doigt ; lâchée assez loin (ou d'un geste vif), la suivante arrive
    // du côté d'où vient le doigt, sinon elle revient. Le défilement vertical de la page reste libre.
    if (slides.length > 1) {
      let drag = null, swiped = false;
      gallery.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' || drag || e.target.closest('button')) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false, el: slides[index] };
      });
      gallery.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.on) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
          drag.on = true;
          gallery.setPointerCapture(e.pointerId);
          drag.el.style.transition = 'none';
        }
        drag.dx = dx;
        drag.el.style.translate = `${dx}px 0`;
      });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const { dx, on, t, el } = drag;
        drag = null;
        if (!on) return;
        swiped = true;
        setTimeout(() => { swiped = false; }, 0);
        const w = gallery.clientWidth || innerWidth;
        const fast = Math.abs(dx) / (performance.now() - t) > 0.11;
        el.style.transition = '';
        if (e.type !== 'pointercancel' && (Math.abs(dx) > w * 0.2 || (fast && Math.abs(dx) > 30))) {
          const d = dx < 0 ? 1 : -1;
          const inc = slides[(index + d + slides.length) % slides.length];
          inc.style.transition = 'none';
          inc.style.translate = `${d * 40}% 0`;
          inc.getBoundingClientRect();                  // position de départ prise en compte avant l'animation
          inc.style.transition = '';
          show(index + d);
          inc.style.translate = '';
          el.style.translate = `${-d * 40}% 0`;
          setTimeout(() => { el.style.translate = ''; }, 460);
        } else {
          el.style.translate = '';
        }
      };
      gallery.addEventListener('pointerup', end);
      gallery.addEventListener('pointercancel', end);
      // le « clic » qui termine un glissement n'ouvre pas l'agrandissement
      gallery.addEventListener('click', e => { if (swiped) e.stopImmediatePropagation(); }, true);
    }
  }

  // Galerie : clic sur la photo = agrandissement (80 % de l'écran), sur fond sable.
  // On feuillette avec les flèches (boutons ou clavier), on ferme avec Échap, la croix ou un clic.
  if (gallery) {
    const gSlides = [...gallery.querySelectorAll('.slide')];
    const many = gSlides.length > 1;
    const A = (window.KUS_BASE || '') + 'assets/arrow-next.svg';
    const zoom = document.createElement('div');
    zoom.className = 'zoom';
    zoom.hidden = true;
    zoom.setAttribute('role', 'dialog');
    zoom.setAttribute('aria-modal', 'true');
    zoom.setAttribute('aria-label', gallery.getAttribute('aria-label') || '');
    zoom.innerHTML =
      '<img class="zoom-img" alt="">' +
      '<button type="button" class="zoom-close" aria-label="Fermer"><span class="designer-close-x" aria-hidden="true"></span></button>' +
      (many ? `<button type="button" class="zoom-arrow zoom-prev" aria-label="Photo précédente"><img src="${A}" alt="" width="44" height="53"></button>` +
              `<button type="button" class="zoom-arrow zoom-next" aria-label="Photo suivante"><img src="${A}" alt="" width="44" height="53"></button>` : '');
    document.body.appendChild(zoom);
    const zImg = zoom.querySelector('.zoom-img');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const activeIdx = () => Math.max(0, gSlides.findIndex(s => s.classList.contains('is-active')));
    const srcOf = s => s.currentSrc || s.src || (s.querySelector('img') || {}).src;
    const setImg = i => { const s = gSlides[i]; zImg.src = srcOf(s); zImg.alt = s.alt || (s.querySelector('img') || {}).alt || ''; };
    // la photo part du cadre de la galerie et s'agrandit jusqu'à sa place (transform seulement)
    const fromGallery = () => {
      const g = gallery.getBoundingClientRect(), z = zImg.getBoundingClientRect();
      const k = Math.max(g.width / z.width, g.height / z.height) || 1;
      return `translate(${g.left + g.width / 2 - (z.left + z.width / 2)}px, ${g.top + g.height / 2 - (z.top + z.height / 2)}px) scale(${Math.min(k, 1)})`;
    };
    let lastFocus = null;
    const open = () => {
      lastFocus = document.activeElement;
      setImg(activeIdx());
      zoom.hidden = false;
      document.documentElement.classList.add('zoom-open');
      const run = () => {
        zoom.animate([{ backgroundColor: 'rgba(214, 207, 199, 0)' }, { backgroundColor: 'rgba(214, 207, 199, .96)' }],
          { duration: 260, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'both' });
        zImg.animate(reduce.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: fromGallery() }, { transform: 'none' }],
          { duration: reduce.matches ? 200 : 380, easing: 'cubic-bezier(.32, .72, 0, 1)' });
        zoom.querySelectorAll('button').forEach(b => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 120, fill: 'backwards' }));
      };
      (zImg.complete && zImg.naturalWidth ? Promise.resolve() : zImg.decode().catch(() => {})).then(run);
      zoom.querySelector('.zoom-close').focus({ preventScroll: true });
    };
    const close = () => {
      if (zoom.hidden || zoom.classList.contains('is-closing')) return;
      zoom.classList.add('is-closing');
      const to = reduce.matches ? null : fromGallery();
      const end = zImg.animate(to ? [{ transform: 'none' }, { transform: to, opacity: 0 }] : [{ opacity: 1 }, { opacity: 0 }],
        { duration: 220, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' });
      zoom.animate([{ backgroundColor: 'rgba(214, 207, 199, .96)' }, { backgroundColor: 'rgba(214, 207, 199, 0)' }],
        { duration: 220, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' });
      zoom.querySelectorAll('button').forEach(b => b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
      end.finished.then(() => {
        zoom.hidden = true;
        zoom.classList.remove('is-closing');
        zoom.getAnimations({ subtree: true }).forEach(a => a.cancel());
        document.documentElement.classList.remove('zoom-open');
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      });
    };
    // feuilleter dans l'agrandissement : la galerie suit (vignettes, compteur)
    // fromSwipe : la nouvelle photo arrive du côté d'où vient le doigt, d'un peu plus loin
    const step = (d, fromSwipe) => {
      (d > 0 ? gallery.querySelector('.gallery-next') : gallery.querySelector('.gallery-prev')).click();
      setImg(activeIdx());
      if (!reduce.matches) zImg.animate([{ opacity: .4, transform: `translateX(${d * (fromSwipe ? 12 : 3)}%)` }, { opacity: 1, transform: 'none' }],
        { duration: fromSwipe ? 300 : 260, easing: 'cubic-bezier(.23, 1, .32, 1)' });
    };
    // Au doigt : la photo suit le doigt ; lâchée assez loin (ou d'un geste vif), on passe à la suivante,
    // sinon elle revient à sa place. Le pincement pour zoomer reste possible (touch-action: pinch-zoom).
    let swipe = null, swiped = false;
    zoom.addEventListener('pointerdown', e => {
      if (!many || e.pointerType === 'mouse' || swipe || e.target.closest('button')) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false };
    });
    zoom.addEventListener('pointermove', e => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (!swipe.on) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) { swipe = null; return; }   // geste vertical : on ne s'en occupe pas
        swipe.on = true;
        zoom.setPointerCapture(e.pointerId);
        zImg.getAnimations().forEach(a => a.cancel());
      }
      swipe.dx = dx;
      zImg.style.transform = `translateX(${dx}px)`;
      zImg.style.opacity = String(1 - Math.min(Math.abs(dx) / innerWidth, 1) * .5);
    });
    const endSwipe = e => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const { dx, on, t } = swipe;
      swipe = null;
      if (!on) return;
      swiped = true;                                    // le « clic » qui suit le geste ne ferme pas l'aperçu
      setTimeout(() => { swiped = false; }, 0);
      const fast = Math.abs(dx) / (performance.now() - t) > 0.11;
      const from = zImg.style.transform, op = zImg.style.opacity;
      zImg.style.transform = zImg.style.opacity = '';
      if (e.type !== 'pointercancel' && (Math.abs(dx) > innerWidth * 0.18 || (fast && Math.abs(dx) > 30))) {
        step(dx < 0 ? 1 : -1, true);
      } else {
        zImg.animate([{ transform: from, opacity: op }, { transform: 'none', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(.23, 1, .32, 1)' });
      }
    };
    zoom.addEventListener('pointerup', endSwipe);
    zoom.addEventListener('pointercancel', endSwipe);

    gallery.classList.add('is-zoomable');
    gallery.addEventListener('click', e => { if (!e.target.closest('.gallery-arrow')) open(); });
    gallery.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target === gallery) { e.preventDefault(); open(); } });
    zoom.addEventListener('click', e => {
      if (swiped) return;
      const arrow = e.target.closest('.zoom-arrow');
      if (arrow) step(arrow.classList.contains('zoom-next') ? 1 : -1);
      else close();
    });
    zoom.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      else if (many && e.key === 'ArrowRight') step(1);
      else if (many && e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Tab') {               // le focus reste dans l'agrandissement
        const f = [...zoom.querySelectorAll('button')];
        const i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
  }

  // Stock (champ CMS) : affiché dans la fiche, et plafond de la quantité
  const buyBtn = document.querySelector('[data-add-to-cart]');
  const stock = buyBtn && buyBtn.dataset.stock !== undefined ? Math.max(0, parseInt(buyBtn.dataset.stock, 10) || 0) : Infinity;
  document.querySelectorAll('[data-stock-display]').forEach(el => { el.textContent = stock === Infinity ? '' : stock; });

  // Quantite : - / +, entre 1 et le stock disponible
  const qty = document.querySelector('.qty');
  if (qty) {
    const out = qty.querySelector('.qty-value');
    const minus = qty.querySelector('[data-step="-1"]'), plus = qty.querySelector('[data-step="1"]');
    const sync = () => {
      const v = parseInt(out.textContent, 10) || 1;
      minus.disabled = v <= 1;
      plus.disabled = v >= stock;
    };
    qty.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => {
      const v = Math.min(stock, Math.max(1, (parseInt(out.textContent, 10) || 1) + Number(b.dataset.step)));
      out.textContent = v;
      sync();
    }));
    sync();
  }
  // Rupture de stock : achat impossible
  if (buyBtn && stock === 0) {
    buyBtn.disabled = true;
    if (qty) qty.querySelectorAll('button').forEach(b => { b.disabled = true; });
  }

  // ---------- Transition carte -> page produit ----------
  // Photo : un voile sable couvre la page, puis la fiche s'ouvre et fait glisser la photo depuis
  // la place de la carte jusqu'à la galerie, pendant que ses textes apparaissent.
  // Pièce détourée (SE40) : le fond grandit et l'objet glisse ici, puis la fiche s'ouvre.
  const PT_KEY = 'kus-page-transition';
  const ptEase = 'cubic-bezier(.76, 0, .24, 1)';

  let ptNav = false;                                          // un passage carte -> fiche est en cours
  let ptNames = [];                                           // noms de view-transition retirés le temps du passage
  const clearNames = () => {
    ptNames = [...document.querySelectorAll('[style*="view-transition-name"]')].map(el => [el, el.style.viewTransitionName]);
    ptNames.forEach(([el]) => { el.style.viewTransitionName = 'none'; });
  };

  const pageTransition = (link, card) => {
    const media = card.querySelector('.card-media');
    const imgBox = card.querySelector('.card-img');
    if (!media || !imgBox) return false;

    ptNav = true;

    const cw = document.documentElement.clientWidth;
    const u = Math.min(1, cw / 1450);                         // échelle de l'en-tête
    // la section produit est calée sur la largeur de l'en-tête et se réduit si l'écran est bas (produit.css)
    const up = Math.min(1351 * u / 1400, (innerHeight - 110 * u - 28) / 912);
    const stageLeft = Math.max(0, (cw - 1351 * u) / 2);      // bord gauche de l'en-tête (logo)
    // Positions de la page produit (maquette Figma, en-tête 110 + 120) : rectangle blanc aligné
    // sur le bord gauche de l'en-tête, la photo centrée dedans
    const top = 110 * u + 120 * up;
    const galW = 1351 * u - 665 * up - 40;                   // bloc image jusqu'à 40 px de la colonne de texte
    const bgTo = { left: stageLeft, top, width: galW, height: 800 * up };

    const overlay = document.createElement('div');
    overlay.className = 'pt-overlay';
    const veil = document.createElement('div');
    veil.className = 'pt-veil';
    const bg = document.createElement('div');
    bg.className = 'pt-bg';
    const mr = media.getBoundingClientRect();
    Object.assign(bg.style, { left: mr.left + 'px', top: mr.top + 'px', width: mr.width + 'px', height: mr.height + 'px',
      background: getComputedStyle(media).backgroundColor });

    const ir = imgBox.getBoundingClientRect();
    const box = document.createElement('div');
    box.className = 'pt-img';
    Object.assign(box.style, { left: ir.left + 'px', top: ir.top + 'px', width: ir.width + 'px', height: ir.height + 'px' });
    // La photo de la carte glisse jusqu'au cadre de la galerie produit : photo plein cadre (cover)
    // jusqu'au rectangle blanc entier ; pièce détourée (contain) jusqu'à sa vue centrée de 770 px au plus.
    const src = imgBox.querySelector('img');
    const contain = getComputedStyle(src).objectFit === 'contain';
    const cutout = imgBox.classList.contains('crop');          // pièce de référence détourée (SE40)
    const from = src.cloneNode();
    from.removeAttribute('class'); from.removeAttribute('loading');
    if (!cutout) Object.assign(from.style, { width: '100%', height: '100%', left: 0, top: 0, objectFit: contain ? 'contain' : 'cover' });
    box.append(from);
    // photo (non détourée) : pas de fond derrière, seule la photo se déplace
    const photo = media.classList.contains('is-photo');
    overlay.append(veil, ...(photo ? [] : [bg]), box);
    document.body.appendChild(overlay);
    media.style.visibility = 'hidden';

    // Tout est posé d'emblée à sa place finale : seuls transform et clip-path s'animent
    // (pas de recalcul de mise en page pendant que la fiche se charge).
    const place = (el, r) => Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    const from2 = (a, b) => `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    // la 3D s'arrête dès que le voile couvre la page : toute la puissance va au glissement de la photo
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' })
      .finished.then(() => root.classList.add('pt-leaving'));
    // seul le passage carte -> fiche garde la page affichée jusqu'à ce que la fiche soit prête (pageswap)
    clearNames();
    place(bg, bgTo);
    bg.style.transformOrigin = '0 0';
    bg.animate([{ transform: from2(mr, bgTo) }, { transform: 'none', backgroundColor: '#ffffff' }],
      { duration: 1000, easing: ptEase, fill: 'forwards' });

    const go = () => {
      try { sessionStorage.setItem(PT_KEY, '1'); } catch (e) {}
      location.href = link.href;
    };
    if (cutout) {
      // pièce détourée : l'image entière, à sa taille finale, glisse depuis la carte ; le cadre
      // (clip-path) passe du cadrage de la carte à celui de la galerie (mêmes valeurs que la fiche)
      const fb = { left: stageLeft + (galW - 495 * up) / 2, top, width: 495 * up, height: 749 * up };
      const E = { left: fb.left - .3091 * fb.width, top: fb.top - .0347 * fb.height, width: 1.5673 * fb.width, height: 1.0347 * fb.height };
      const S = from.getBoundingClientRect();
      const clip = (R, I) => {
        const kx = I.width / E.width, ky = I.height / E.height;
        return `inset(${(R.top - I.top) / ky}px ${E.width - (R.left + R.width - I.left) / kx}px ${E.height - (R.top + R.height - I.top) / ky}px ${(R.left - I.left) / kx}px)`;
      };
      box.remove();
      from.removeAttribute('style');
      from.className = 'pt-cut';
      place(from, E);
      overlay.append(from);
      from.animate([
        { transform: from2(S, E), clipPath: clip(ir, S) },
        { transform: 'none', clipPath: clip(fb, E) }
      ], { duration: 1100, delay: 120, easing: ptEase, fill: 'both' }).finished.then(go);
      return true;
    }
    // Photo : elle reste à sa place pendant que le voile couvre la page, puis la fiche s'ouvre
    // et fait tout le glissement elle-même, d'un seul mouvement, pendant que ses textes apparaissent.
    veil.getAnimations().forEach(a => a.updatePlaybackRate(650 / 380));   // voile plus court : 380 ms
    try {
      sessionStorage.setItem(PT_KEY + '-img', JSON.stringify({ l: ir.left, t: ir.top, w: ir.width, h: ir.height,
        src: src.currentSrc || src.src, nw: src.naturalWidth, nh: src.naturalHeight }));
    } catch (e) {}
    go();                    // la fiche se charge pendant le fondu : l'accueil reste affiché jusqu'à ce qu'elle soit prête
    return true;
  };

  // Délégation : vaut aussi pour les cartes créées après coup (copies du carrousel, filtres des catégories)
  document.addEventListener('click', e => {
    const link = e.target.closest && e.target.closest('.card a[href]');
    if (!link) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (reduced || innerWidth <= 760) return;                // mobile / animations réduites : navigation directe
    if (document.querySelector('.pt-overlay')) { e.preventDefault(); return; }
    if (pageTransition(link, link.closest('.card'))) e.preventDefault();
  });

  // Fiche préchargée au survol d'une carte (Chrome, Edge) : elle s'ouvre presque instantanément au clic
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    const rules = document.createElement('script');
    rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prefetch: [{ where: { selector_matches: '.card a[href]' }, eagerness: 'moderate' }] });
    document.head.append(rules);
  } else {
    // autres navigateurs : préchargement simple au survol
    const done = new Set();
    document.addEventListener('pointerover', e => {
      const a = e.target.closest && e.target.closest('.card a[href]');
      if (!a || done.has(a.href)) return;
      done.add(a.href);
      const l = document.createElement('link');
      l.rel = 'prefetch'; l.href = a.href;
      document.head.append(l);
    }, { passive: true });
  }

  // Changement de page : enchaînement sans écran vide seulement après la transition carte -> fiche
  addEventListener('pageswap', e => {
    if (e.viewTransition && !ptNav) e.viewTransition.skipTransition();
  });

  // Retour arrière (cache du navigateur) : on nettoie la transition
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    root.classList.remove('pt-leaving');
    ptNav = false;
    ptNames.forEach(([el, v]) => { el.style.viewTransitionName = v; });
    ptNames = [];
    document.querySelectorAll('.pt-overlay').forEach(o => o.remove());
    document.querySelectorAll('.card-media').forEach(m => { m.style.visibility = ''; });
  });

  // Arrivée sur la page produit après la transition
  if (root.classList.contains('pt-in')) {
    try { sessionStorage.removeItem(PT_KEY); } catch (e) {}
    document.querySelectorAll('.product-bg, .gallery').forEach(el => el.classList.add('is-in'));
    // La photo part de la place qu'elle avait sur la carte et glisse jusqu'à la galerie,
    // en se recadrant progressivement (cadrage de la carte -> cadrage de la galerie).
    // L'image est posée d'emblée à sa taille finale : seuls transform et clip-path s'animent
    // (pas de recalcul de mise en page), le mouvement reste fluide pendant le chargement de la fiche.
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(PT_KEY + '-img')); sessionStorage.removeItem(PT_KEY + '-img'); } catch (e) {}
    const gal = document.querySelector('.gallery');
    if (s && gal && s.src && !reduced) {
      const to = gal.getBoundingClientRect();
      // image entière (proportions d'origine) à la taille qui couvre la galerie : à l'arrivée,
      // le découpage montre exactement le cadrage de la galerie ; au départ, exactement celui de la carte
      const ratio = s.nw && s.nh ? s.nw / s.nh : to.width / to.height;
      const c = Math.max(to.width / ratio, to.height);       // hauteur de l'image entière en « cover »
      const Wn = c * ratio, Hn = c;
      const L = to.left - (Wn - to.width) / 2, T = to.top - (Hn - to.height) / 2;
      const k = Math.max(s.w / Wn, s.h / Hn);                // échelle de départ : l'image couvre la carte
      const tx = s.l + s.w / 2 - L - Wn * k / 2;
      const ty = s.t + s.h / 2 - T - Hn * k / 2;
      const clip = (w, h) => `inset(${Math.max(0, (Hn - h) / 2)}px ${Math.max(0, (Wn - w) / 2)}px)`;
      const img = new Image();
      img.className = 'pt-land';
      img.decoding = 'sync';
      img.alt = '';
      img.src = s.src;
      Object.assign(img.style, { left: L + 'px', top: T + 'px', width: Wn + 'px', height: Hn + 'px' });
      gal.style.visibility = 'hidden';
      document.body.append(img);
      img.animate([
        { transform: `translate(${tx}px, ${ty}px) scale(${k})`, clipPath: clip(s.w / k, s.h / k) },
        { transform: 'none', clipPath: clip(to.width, to.height) }
      ], { duration: 1000, easing: 'cubic-bezier(.5, 0, .15, 1)', fill: 'forwards' })   // départ franc, longue arrivée douce
        // la grande photo de la galerie doit être prête avant de remplacer la version de la carte
        .finished.then(() => {
          const ph = gal.querySelector('.slide.is-active');
          return ph && ph.decode ? ph.decode().catch(() => {}) : null;
        })
        .then(() => { gal.style.visibility = ''; img.remove(); });
    }
  }

  // ---------- Page produit : portrait du designer -> panneau « À propos » ----------
  // Ouverture sobre (tout est en CSS) : fondu du fond, photo dévoilée de haut en bas,
  // titre qui monte derrière un masque, paragraphes un à un. Fermeture : fondu court.
  const avatar = document.querySelector('.designer-avatar[aria-controls]');
  const panel = avatar && document.getElementById(avatar.getAttribute('aria-controls'));
  if (avatar && panel) {
    const closeBtn = panel.querySelector('.designer-close');
    let closing = 0;

    const open = () => {
      if (closing) {   // rouvert pendant la fermeture : on repart d'où l'on est
        clearTimeout(closing); closing = 0;
        panel.classList.remove('is-closing');
        panel.classList.add('is-open');
        avatar.setAttribute('aria-expanded', 'true');
        return;
      }
      if (!panel.hidden) return;
      panel.hidden = false;
      panel.scrollTop = 0;
      document.documentElement.classList.add('panel-open');
      avatar.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        panel.classList.add('is-open');
        closeBtn && closeBtn.focus({ preventScroll: true });
      }));
    };

    const close = () => {
      if (closing || panel.hidden) return;
      avatar.setAttribute('aria-expanded', 'false');
      panel.classList.add('is-closing');
      panel.classList.remove('is-open');
      closing = setTimeout(() => {
        closing = 0;
        panel.hidden = true;
        panel.classList.remove('is-closing');
        document.documentElement.classList.remove('panel-open');
        avatar.focus({ preventScroll: true });
      }, reduced ? 0 : 340);
    };

    avatar.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  // ---------- Défilement doux vers les ancres (chevron, menu…) ----------
  // Défilement lent et amorti au lieu du saut instantané ; interrompu si l'on fait défiler soi-même.
  (() => {
    if (reduced) return;
    const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    ['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, stop, { passive: true }));

    const scrollToY = targetY => {
      stop();
      const startY = scrollY;
      const dist = targetY - startY;
      if (Math.abs(dist) < 2) return;
      const duration = Math.min(800, Math.max(500, Math.abs(dist) * 0.35));   // court : on suit, on n'attend pas
      const t0 = performance.now();
      const step = now => {
        const t = Math.min((now - t0) / duration, 1);
        scrollTo(0, startY + dist * easeInOut(t));
        raf = t < 1 ? requestAnimationFrame(step) : 0;
      };
      raf = requestAnimationFrame(step);
    };

    document.addEventListener('click', e => {
      const a = e.target.closest('a[href*="#"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(a.href, location.href);
      const norm = p => p.replace(/index\.html$/, '');
      if (norm(url.pathname) !== norm(location.pathname) || !url.hash || url.hash === '#') return;
      const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      e.preventDefault();
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      scrollToY(target.getBoundingClientRect().top + scrollY - margin);
      history.replaceState(null, '', url.hash);
    });
  })();

  // ---------- Panier ----------
  // Contenu gardé dans le navigateur (localStorage). Tiroir à droite : liste, quantités, sous-total.
  (() => {
    const KEY = 'kus-cart';
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
    const save = items => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {} };
    const fmt = n => 'CHF ' + new Intl.NumberFormat('de-CH').format(n).replace(/['’]/g, '’') + '.–';
    let items = load();

    // Tiroir (créé une fois, identique sur toutes les pages)
    const drawer = document.createElement('aside');
    drawer.className = 'cart';
    drawer.id = 'cart';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'cart-title');
    drawer.hidden = true;
    drawer.innerHTML = `
      <div class="cart-veil" data-cart-close><span class="veil-blur b1"></span><span class="veil-blur b2"></span><span class="veil-blur b3"></span></div>
      <div class="cart-panel">
        <div class="cart-head">
          <h2 id="cart-title">Panier</h2>
          <button type="button" class="cart-close" data-cart-close aria-label="Fermer le panier"><span class="designer-close-x" aria-hidden="true"></span></button>
        </div>
        <ul class="cart-list"></ul>
        <p class="cart-empty">Votre panier est vide.</p>
        <div class="cart-foot">
          <p class="cart-total"><span>Sous-total</span><span class="cart-total-value"></span></p>
          <button type="button" class="cart-checkout">Commander</button>
        </div>
      </div>`;
    document.body.appendChild(drawer);
    const list = drawer.querySelector('.cart-list');
    const buttons = [...document.querySelectorAll('.cart-btn')];

    // Recadre une vignette détourée sur l'objet (ignore la marge transparente de l'image)
    const boxCache = {};
    const trim = img => {
      const src = img.getAttribute('src');
      const apply = b => { if (b) img.style.objectViewBox = `inset(${b.t}% ${b.r}% ${b.b}% ${b.l}%)`; };
      if (src in boxCache) return apply(boxCache[src]);
      const probe = new Image();
      probe.onload = () => {
        try {
          const w = probe.naturalWidth, h = probe.naturalHeight;
          const c = document.createElement('canvas'); c.width = w; c.height = h;
          const g = c.getContext('2d'); g.drawImage(probe, 0, 0);
          const d = g.getImageData(0, 0, w, h).data;
          let x0 = w, y0 = h, x1 = 0, y1 = 0;
          for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
            if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 <= x0 || y1 <= y0) { boxCache[src] = null; return; }
          const pad = 0.04 * Math.max(x1 - x0, y1 - y0);
          const pct = (v, t) => Math.max(0, (v / t) * 100).toFixed(2);
          boxCache[src] = { l: pct(x0 - pad, w), t: pct(y0 - pad, h), r: pct(w - x1 - pad, w), b: pct(h - y1 - pad, h) };
          document.querySelectorAll(`.cart-thumb img[src="${src}"]`).forEach(i => apply(boxCache[src]));
        } catch (e) { boxCache[src] = null; }
      };
      probe.src = src;
    };

    const render = () => {
      const count = items.reduce((s, i) => s + i.qty, 0);
      const total = items.reduce((s, i) => s + i.qty * i.price, 0);
      buttons.forEach(b => {
        const c = b.querySelector('.cart-count');
        c.textContent = count || '';
        b.classList.toggle('has-items', count > 0);
        b.setAttribute('aria-label', count ? `Panier, ${count} article${count > 1 ? 's' : ''}` : 'Panier');
      });
      drawer.classList.toggle('is-empty', !items.length);
      drawer.querySelector('.cart-total-value').textContent = fmt(total);
      list.innerHTML = items.map(i => `
        <li class="cart-item" data-id="${i.id}">
          <div class="cart-thumb"><img src="${i.image}" alt=""></div>
          <div class="cart-info">
            <p class="cart-name">${i.name}</p>
            <p class="cart-sku">SKU : ${i.sku}</p>
            <div class="cart-row">
              <div class="cart-qty" role="group" aria-label="Quantité">
                <button type="button" data-step="-1" aria-label="Retirer un"${i.qty <= 1 ? ' disabled' : ''}><span class="qty-minus"></span></button>
                <output>${i.qty}</output>
                <button type="button" data-step="1" aria-label="Ajouter un"${i.stock != null && i.qty >= i.stock ? ' disabled' : ''}><img src="${window.KUS_BASE || ''}assets/plus-small.svg" alt="" width="12" height="13"></button>
              </div>
              <p class="cart-price">${fmt(i.price * i.qty)}</p>
            </div>
          </div>
          <button type="button" class="cart-remove" aria-label="Retirer ${i.name} du panier"><span class="designer-close-x" aria-hidden="true"></span></button>
        </li>`).join('');
      list.querySelectorAll('.cart-thumb img').forEach(trim);
    };

    // Panier plein écran (téléphone) : les barres du navigateur (heure en haut, barre d'adresse en bas)
    // prennent le blanc du panier au lieu du sable de la page
    const fullCart = matchMedia('(max-width: 460px)');
    const barColor = on => {
      let m = document.querySelector('meta[name="theme-color"]');
      if (on && fullCart.matches) {
        if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
        m.content = '#ffffff';
      } else if (m) m.remove();
    };

    let lastFocus = null;
    let closing = 0;
    const open = () => {
      if (closing) { clearTimeout(closing); closing = 0; document.documentElement.classList.add('cart-open'); barColor(true); drawer.classList.add('is-open'); buttons.forEach(b => b.setAttribute('aria-expanded', 'true')); return; }
      if (!drawer.hidden) return;
      lastFocus = document.activeElement;
      drawer.hidden = false;
      document.documentElement.classList.add('panel-open', 'cart-open');
      barColor(true);
      buttons.forEach(b => b.setAttribute('aria-expanded', 'true'));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        drawer.classList.add('is-open');
        drawer.querySelector('.cart-close').focus({ preventScroll: true });
      }));
    };
    const close = () => {
      if (drawer.hidden || closing) return;
      drawer.classList.remove('is-open');
      buttons.forEach(b => b.setAttribute('aria-expanded', 'false'));
      document.documentElement.classList.remove('cart-open');
      barColor(false);
      closing = setTimeout(() => {
        closing = 0;
        drawer.hidden = true;
        if (!document.querySelector('.designer-panel:not([hidden])')) document.documentElement.classList.remove('panel-open');
        lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
      }, reduced ? 0 : 320);
    };

    const add = (product, qty) => {
      const found = items.find(i => i.id === product.id);
      const max = product.stock ?? Infinity;
      if (found) { found.stock = product.stock; found.qty = Math.min(max, found.qty + qty); }
      else items.push({ ...product, qty: Math.min(max, qty) });
      save(items); render(); open();
    };

    // Ajout depuis la page produit (bouton « Acquérir » + quantité choisie)
    document.querySelectorAll('[data-add-to-cart]').forEach(btn => btn.addEventListener('click', () => {
      const d = btn.dataset;
      const qtyOut = document.querySelector('.qty .qty-value');
      const qty = Math.max(1, parseInt(qtyOut && qtyOut.textContent, 10) || 1);
      const st = d.stock !== undefined ? Math.max(0, parseInt(d.stock, 10) || 0) : Infinity;
      if (st === 0) return;
      add({ id: d.id, wc: d.wc, name: d.name, sku: d.sku, price: Number(d.price), image: d.image, stock: st }, qty);
    }));

    // « Commander » : sous WordPress, le contenu du tiroir est envoyé au panier WooCommerce,
    // puis on passe à la page de paiement (window.KUS_WC fourni par le thème)
    drawer.querySelector('.cart-checkout').addEventListener('click', () => {
      const W = window.KUS_WC;
      if (!W || !items.length) return;
      const form = document.createElement('form');
      form.method = 'post';
      form.action = W.action;
      form.hidden = true;
      items.filter(i => i.wc).forEach(i => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = 'kus_items[' + i.wc + ']';
        input.value = i.qty;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    });
    // Commande terminée (page de confirmation WooCommerce) : on vide le tiroir
    if (window.KUS_WC && window.KUS_WC.done) { items = []; save(items); }

    buttons.forEach(b => b.addEventListener('click', open));
    drawer.addEventListener('click', e => {
      if (e.target.closest('[data-cart-close]')) return close();
      const li = e.target.closest('.cart-item');
      if (!li) return;
      const item = items.find(i => i.id === li.dataset.id);
      if (e.target.closest('.cart-remove')) {
        // la ligne s'efface puis se referme : les articles suivants remontent en douceur, sans saut
        const done = () => { items = items.filter(i => i !== item); save(items); render(); };
        if (reduced) return done();
        li.classList.add('is-leaving');
        const cs = getComputedStyle(li);
        li.style.overflow = 'hidden';
        li.animate([
          { height: li.offsetHeight + 'px', paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom },
          { height: '0px', paddingTop: '0px', paddingBottom: '0px', borderBottomWidth: '0px' }
        ], { duration: 300, delay: 150, easing: 'cubic-bezier(.23, 1, .32, 1)', fill: 'forwards' }).finished.then(done);
        return;
      }
      const step = e.target.closest('[data-step]');
      if (step && item) {
        const max = item.stock == null ? Infinity : item.stock;
        item.qty = Math.min(max, Math.max(1, item.qty + Number(step.dataset.step)));
        save(items); render();
      }
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    // Panier modifié dans un autre onglet
    addEventListener('storage', e => { if (e.key === KEY) { items = load(); render(); } });

    render();
  })();

  // ---------- Catégories : blob de couleur + produit au survol ----------
  // Dans la section, un blob de couleur suit le curseur (petit). Au survol d'un titre,
  // il rejoint le centre, grandit et prend la couleur de la catégorie ; le produit apparaît.
  // Hors de la section : retour à l'état de la maquette (rond terracotta + vase au centre).
  (() => {
    const cats = document.querySelector('.cats');
    // ≤ 760 px : version téléphone (forme 3D à droite du titre actif), voir plus bas
    if (!cats || reduced || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(max-width: 760px)').matches) return;
    // le rond derrière l'objet : blanc pur pour toutes les catégories
    const WHITE = '#ffffff';
    const COLORS = {
      textiles: WHITE, objets: WHITE, rangements: WHITE,
      art: WHITE, assises: WHITE, luminaires: WHITE
    };
    cats.classList.add('is-interactive');
    const blob = document.createElement('div');
    blob.className = 'cat-blob';
    blob.setAttribute('aria-hidden', 'true');
    cats.prepend(blob);
    // Masque des titres sur le rond : copie des titres en couleur sable, découpée au rond
    const list0 = cats.querySelector('.cat-list');
    const mask = list0.cloneNode(true);
    mask.classList.add('cat-list-mask');
    mask.setAttribute('aria-hidden', 'true');
    mask.querySelectorAll('[data-reveal], [data-stagger]').forEach(el => { el.removeAttribute('data-reveal'); el.removeAttribute('data-stagger'); });
    // copie purement visuelle : de simples <span> (pas de faux liens sans adresse)
    mask.querySelectorAll('a').forEach(a => {
      const s = document.createElement('span');
      s.className = a.className; s.style.cssText = a.style.cssText; s.style.removeProperty('--d');
      s.innerHTML = a.innerHTML;
      a.replaceWith(s);
    });
    mask.removeAttribute('data-stagger');
    cats.appendChild(mask);
    // chaque lettre masquée suit exactement son titre (le titre survolé glisse vers le centre)
    const origCats = [...list0.querySelectorAll('.cat')], maskCats = [...mask.querySelectorAll('.cat')];
    let syncUntil = 0;
    const syncMask = () => origCats.forEach((o, i) => { maskCats[i].style.translate = getComputedStyle(o).translate; });
    const keepSync = () => { syncUntil = performance.now() + 1200; kick(); };
    const products = [...cats.querySelectorAll('.cat-product')];
    const links = [...cats.querySelectorAll('.cat[data-cat]')];
    const HAS_3D = ['art', 'assises', 'luminaires', 'objets', 'rangements', 'textiles'];

    let inside = false, active = null;
    let tx = 0, ty = 0, ts = 1, x = 0, y = 0, s = 1, raf = 0, ready = false;
    let mxT = 0, myT = 0, mx = 0, my = 0;                    // curseur normalisé (-1…1) pour la parallaxe
    let stretch = 0, angle = 0;
    const unit = () => cats.getBoundingClientRect().width / 1450;
    const center = () => { const u = unit(); return [725 * u, 460 * u]; };

    const loop = () => {
      const k = active || !inside ? 0.075 : 0.11;           // plus posé quand il rejoint le centre
      const px0 = x, py0 = y;
      x += (tx - x) * k; y += (ty - y) * k; s += (ts - s) * 0.07;
      mx += (mxT - mx) * 0.06; my += (myT - my) * 0.06;
      // le blob s'étire légèrement dans le sens du mouvement, puis se reforme
      const vx = x - px0, vy = y - py0, speed = Math.hypot(vx, vy);
      stretch = 0;                                          // rond parfait : jamais étiré
      if (speed > 0.05) angle = Math.atan2(vy, vx) * 180 / Math.PI;
      const half = 220 * unit();
      const P = pulseAt(performance.now());
      blob.style.transform = `translate(${x - half}px, ${y - half}px) rotate(${angle}deg) scale(${s * P * (1 + stretch)}, ${s * P * (1 - stretch * 0.55)}) rotate(${-angle}deg)`;
      mask.style.clipPath = `circle(${(half * s * P).toFixed(2)}px at ${x.toFixed(2)}px ${y.toFixed(2)}px)`;   // même rond, même pulsation
      syncMask();
      cats.style.setProperty('--px', mx.toFixed(4));
      cats.style.setProperty('--py', my.toFixed(4));
      raf = (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3 || Math.abs(ts - s) > 0.002 ||
             Math.abs(mxT - mx) > 0.001 || Math.abs(myT - my) > 0.001 || stretch > 0.002 || P !== 1 || performance.now() < syncUntil) ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    // Pulsation à chaque changement de catégorie : le rond se resserre (180 ms), puis
    // rebondit — il regrandit en dépassant à peine sa taille avant de se poser (520 ms).
    const SHRINK = 180, GROW = 520, LOW = 0.7;
    let pulseT = -1e9;
    const pulseAt = now => {
      const t = now - pulseT;
      if (t >= SHRINK + GROW) return 1;
      if (t < SHRINK) { const p = t / SHRINK; return 1 - (1 - LOW) * p * p; }
      const u = (t - SHRINK) / GROW, c1 = 2.2, c3 = c1 + 1;          // retour avec léger rebond
      return LOW + (1 - LOW) * (1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));
    };
    const pulse = () => { pulseT = performance.now(); kick(); };
    const toCenter = scale => { [tx, ty] = center(); ts = scale; kick(); };
    // À l'arrivée sur la section, « Textiles » est déjà comme survolé (pré-survol) : son rond
    // et son objet sont là. Un survol change de catégorie ; hors écran, tout se replie, et
    // l'arrivée suivante repart de « Textiles ».
    const DEFAULT = 'textiles';
    let shown = false;
    const rest = () => { if (shown) { setActive(DEFAULT); toCenter(1); } else { setActive(null); toCenter(0); } };

    let side = 0;
    const setActive = key => {
      keepSync();                                             // les titres bougent : le masque suit
      if (key && active && key !== active) pulse();           // d'une catégorie à l'autre : le rond pulse
      active = key;
      cats.dataset.active = key || '';
      blob.style.setProperty('--c', COLORS[key] || COLORS.art);
      products.forEach(p => {
        const on = p.dataset.cat === key && !HAS_3D.includes(key);   // la photo seulement sans objet 3D
        if (on) p.style.setProperty('--from', side);          // arrive du côté du titre survolé
        p.classList.toggle('is-active', on);
      });
      // seule la catégorie survolée montre son objet (3D via cats3d.js, sinon sa photo) ; sans survol, rond vide
      cats.classList.toggle('show-vase', !!key && HAS_3D.includes(key));
      links.forEach(l => l.classList.toggle('is-current', l.dataset.cat === key));
    };

    // position initiale = rond de la maquette
    const init = () => { [x, y] = center(); [tx, ty] = [x, y]; s = ts = 0; ready = true; loop(); setActive(null); };
    init();
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting === shown) return;
      shown = e.isIntersecting;
      rest();
    }, { threshold: 0.35 }).observe(cats);
    addEventListener('resize', () => toCenter(shown ? 1 : 0));

    cats.addEventListener('pointerenter', () => { inside = true; });
    cats.addEventListener('pointermove', e => {
      const r0 = cats.getBoundingClientRect();
      mxT = ((e.clientX - r0.left) / r0.width - 0.5) * 2;
      myT = ((e.clientY - r0.top) / r0.height - 0.5) * 2;
      kick();                                                 // le rond, lui, reste au centre
    });
    // la dernière catégorie survolée reste affichée tant que la section est à l'écran
    cats.addEventListener('pointerleave', () => { inside = false; mxT = myT = 0; kick(); });

    cats.querySelectorAll('.cat[data-cat]').forEach(link => {
      const r0 = link.getBoundingClientRect(), rc = cats.getBoundingClientRect();
      link.dataset.side = (r0.left + r0.width / 2) < (rc.left + rc.width / 2) ? 'left' : 'right';
      link.addEventListener('pointerenter', () => {
        side = link.dataset.side === 'left' ? -1 : 1;
        setActive(link.dataset.cat); toCenter(1);
      });
    });
  })();

  // ---------- Logo « KUS » : longueur de chaque lettre pour le tracé (trim path) ----------
  // Tracé du logo à vitesse régulière (comme un seul geste de stylo)
  // K : jambage → la barre part de son milieu quand le jambage y passe → les deux branches
  //     s'ouvrent ensemble depuis la jonction (décélération douce à leurs extrémités).
  // U puis S : un geste continu chacun, enchaînés sans pause.
  (() => {
    const wm = document.querySelector('.wordmark[data-reveal="trace"]');
    if (!wm) return;
    const V = 640;                                            // unités du logo par seconde
    const ms = len => (len / V) * 1000;
    const set = (el, t, dur, ease) => {
      if (!el) return;
      let len = 0;
      try { len = Math.ceil(el.getTotalLength()); } catch (e) {}
      el.style.setProperty('--len', len);
      el.style.setProperty('--t', Math.round(t) + 'ms');
      el.style.setProperty('--dur', Math.round(dur) + 'ms');
      el.style.setProperty('--ease', ease);
    };
    const L = id => { try { return wm.querySelector('#' + id).getTotalLength(); } catch (e) { return 0; } };
    const LINEAR = 'linear';
    const EASE_IN = 'cubic-bezier(.45, 0, 1, 1)';             // départ en douceur, arrivée à vitesse de croisière
    const EASE_OUT = 'cubic-bezier(0, 0, .35, 1)';            // part à vitesse de croisière, se pose en douceur
    const EASE_INOUT = 'cubic-bezier(.45, 0, .35, 1)';

    // K
    const stemLen = L('wm-k-stem'), barLen = L('wm-k-bar');
    const stemT = 0, stemDur = ms(stemLen);
    // instant exact où le jambage (départ en douceur) atteint la barre (y = 173)
    const bezierTimeAt = (x1, y1, x2, y2, progress) => {
      const B = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
      let lo = 0, hi = 1;
      for (let i = 0; i < 40; i++) {                          // cherche le paramètre dont la progression vaut « progress »
        const m = (lo + hi) / 2;
        if (B(m, y1, y2) < progress) lo = m; else hi = m;
      }
      return B((lo + hi) / 2, x1, x2);                        // fraction du temps correspondante
    };
    const barT = stemDur * bezierTimeAt(.45, 0, 1, 1, (173 + 14) / stemLen);
    const barDur = ms(barLen);
    const armsT = barT + barDur;
    set(wm.querySelector('#wm-k-stem'), stemT, stemDur, EASE_IN);
    set(wm.querySelector('#wm-k-bar'), barT, barDur, LINEAR);
    set(wm.querySelector('#wm-k-up'), armsT, ms(L('wm-k-up')), EASE_OUT);
    set(wm.querySelector('#wm-k-low'), armsT, ms(L('wm-k-low')), EASE_OUT);
    const kEnd = Math.max(stemT + stemDur, armsT + ms(L('wm-k-up')), armsT + ms(L('wm-k-low')));

    // U puis S, chacun d'un seul geste, qui démarre quand le précédent se pose
    const u = wm.querySelector('.wm-mask[data-l="1"]'), sPath = wm.querySelector('.wm-mask[data-l="2"]');
    const uLen = u ? u.getTotalLength() : 0;
    const uT = kEnd - 250, uDur = ms(uLen);
    set(u, uT, uDur, EASE_INOUT);
    set(sPath, uT + uDur - 250, ms(sPath ? sPath.getTotalLength() : 0), EASE_INOUT);
  })();

  // ---------- Logo « KUS » : une fois tracé, on retire le masque ----------
  // Le logo affiché est alors exactement le fichier d'origine, sans aucune découpe.
  (() => {
    const wm = document.querySelector('.wordmark[data-reveal="trace"]');
    if (!wm) return;
    const masks = [...wm.querySelectorAll('.wm-mask')];
    const finish = () => wm.classList.add('is-drawn');
    if (reduced) return finish();
    // durée totale du tracé, lue sur les réglages de chaque geste (--t + --dur, en ms)
    const total = () => masks.reduce((m, p) => Math.max(m,
      (parseFloat(p.style.getPropertyValue('--t')) || 0) + (parseFloat(p.style.getPropertyValue('--dur')) || 0)), 0);
    const arm = () => setTimeout(finish, total() + 200 + (parseFloat(getComputedStyle(wm).getPropertyValue('--d')) || 0));
    if (wm.classList.contains('is-in')) arm();
    else new MutationObserver((_, obs) => { if (wm.classList.contains('is-in')) { obs.disconnect(); arm(); } })
      .observe(wm, { attributes: true, attributeFilter: ['class'] });
  })();

/* ---------- Nav : sous-menu « Catégories » ----------
   Survol (souris) ou clic / clavier : la colonne s'ouvre ; Échap ou clic ailleurs la referme. */
(() => {
  document.querySelectorAll('.main-nav .has-sub').forEach(item => {
    const btn = item.querySelector('.sub-toggle');
    if (!btn) return;
    let timer;
    const set = (open) => {
      clearTimeout(timer);
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    item.addEventListener('mouseenter', () => { if (fine.matches) set(true); });
    item.addEventListener('mouseleave', () => { if (fine.matches) timer = setTimeout(() => set(false), 180); });
    btn.addEventListener('click', e => (fine.matches && e.detail > 0) ? set(true) : set(!item.classList.contains('is-open')));
    item.addEventListener('focusout', e => { if (!item.contains(e.relatedTarget)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && item.classList.contains('is-open')) { set(false); btn.focus(); } });
    document.addEventListener('pointerdown', e => { if (!item.contains(e.target)) set(false); });
  });
})();

/* ---------- Hero : recul en profondeur au défilement ----------
   Une seule mise en scène, liée au défilement (aucun rebond) :
   « KUS » s'éloigne lentement (léger retrait d'échelle, parallaxe plus lente que la page),
   tandis que la caméra 3D fait un travelling compensé : elle avance vers le meuble en
   ouvrant l'objectif, si bien que le meuble garde sa taille mais que sa perspective se creuse. */
(() => {
  const wm = document.querySelector('.hero .wordmark');
  if (!wm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let cur = 0, raf = 0;
  const RANGE = () => innerHeight * 0.6;            // l'effet se joue tant que le logo est à l'écran
  const goal = () => Math.min(1, Math.max(0, scrollY / RANGE()));
  const smooth = x => x * x * (3 - 2 * x);
  // téléphone : « KUS » vertical, aucun recul (il glisserait sur le texte qui suit)
  const mobileHero = matchMedia('(max-width: 760px)');
  const tick = () => {
    if (mobileHero.matches) { wm.style.scale = ''; wm.style.translate = ''; window.KUS_HERO_P = 0; raf = 0; return; }
    const t = goal();
    cur += (t - cur) * 0.2;                       // lissage très court : suit le doigt, sans flottement
    if (Math.abs(t - cur) < 0.0003) cur = t;
    const e = smooth(cur);
    wm.style.scale = (1 - 0.14 * e).toFixed(4);
    wm.style.translate = `0 ${(cur * RANGE() * 0.32).toFixed(2)}px`;   // le logo descend à 1/3 de la vitesse de la page
    window.KUS_HERO_P = e;
    raf = cur !== t ? requestAnimationFrame(tick) : 0;
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(tick); });
  tick();
})();

/* ---------- Hero ↔ chiffres ↔ sections : passages aimantés, sans état intermédiaire ---------- */
(() => {
  /* ---------- Accueil : défilement section par section ----------
     Comme entre le héros et les chiffres : un geste vers le bas ou vers le haut fait glisser
     la page d'une section à la suivante, sans état intermédiaire.
     Une section plus haute que l'écran se lit normalement ; arrivé à son bas (ou à son haut),
     la page s'y arrête, et le geste suivant glisse vers la section voisine. */
  const stats = document.getElementById('chiffres');
  if (!stats || !document.querySelector('.hero') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // sur téléphone, défilement libre : les sections s'empilent et se lisent au doigt
  const mobile = matchMedia('(max-width: 760px)');
  const TALL = 120;       // dépassement en dessous duquel une section est traitée comme tenant dans l'écran
  const MERGE = 150;      // deux arrêts plus proches que ça n'en font qu'un
  const docTop = el => el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
  // arrêts : haut de page, ligne des chiffres, puis chaque section de <main>
  // (sauf data-snap="free" : contact + pied de page se lisent d'un seul défilement libre, dans la suite d'« À propos »)
  const sections = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const tops = [0, docTop(stats), ...[...document.querySelectorAll('main > section:not([data-snap="free"])')].map(docTop)]
      .map(Math.round).filter(t => t <= max + 1).sort((a, b) => a - b);
    const P = [];
    tops.forEach(t => { if (!P.length || t - P[P.length - 1] >= MERGE) P.push(t); });
    return P.map((top, i) => {
      const end = i + 1 < P.length ? P[i + 1] : max + innerHeight;   // bas de la section
      // section à « ensemble centré » : l'arrêt place ses éléments [data-snap-focus] au milieu de l'écran
      const sec = [...document.querySelectorAll('main > section:not([data-snap="free"])')].find(el => Math.abs(Math.round(docTop(el)) - top) < 2);
      const focus = sec ? sec.querySelectorAll('[data-snap-focus]') : [];
      if (focus.length) {
        let lo = Infinity, hi = -Infinity;
        // position de mise en page (hors translation d'apparition), relative à la section
        const off = el => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
        const base = off(sec);
        focus.forEach(el => {
          const y = off(el) - base;
          lo = Math.min(lo, y); hi = Math.max(hi, y + el.offsetHeight);
        });
        const stop = Math.round(Math.min(max, Math.max(0, top + (lo + hi) / 2 - innerHeight / 2)));
        return { top: stop, bottom: stop, at: top };
      }
      const bottom = Math.min(max, end - innerHeight);                  // arrêt « bas de section aligné sur l'écran »
      // le héros (i = 0) ne se lit jamais à moitié : il passe toujours d'un bloc aux chiffres
      return { top, bottom: i > 0 && bottom - top > TALL ? bottom : top, at: top };
    });
  };
  const indexAt = (S, y) => { let i = 0; while (i + 1 < S.length && y >= S[i + 1].top - 2) i++; return i; };

  const ease = t => t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2;   // départ et arrivée très doux
  let anim = 0, lockUntil = 0;
  const busy = () => anim || performance.now() < lockUntil;
  const glide = to => {
    cancelAnimationFrame(anim);
    const from = scrollY, dist = to - from;
    if (Math.abs(dist) < 2) return;
    const dur = Math.min(1250, 700 + Math.abs(dist) * .6), t0 = performance.now();
    const step = now => {
      const t = Math.min((now - t0) / dur, 1);
      scrollTo(0, from + dist * ease(t));
      if (t < 1) anim = requestAnimationFrame(step);
      else { anim = 0; lockUntil = performance.now() + 450; }   // absorbe l'inertie du pavé tactile
    };
    anim = requestAnimationFrame(step);
  };

  // dir > 0 : vers le bas ; delta : distance que le geste ferait parcourir ; fresh : nouveau geste.
  // Renvoie true si le geste est pris en charge (défilement natif bloqué).
  const handle = (dir, delta, fresh) => {
    if (mobile.matches) return false;
    if (busy()) return true;
    const S = sections(), y = scrollY, i = indexAt(S, y), s = S[i];
    if (dir > 0) {
      if (y < s.bottom - 2) {                                   // lecture libre dans une section haute
        if (y + delta > s.bottom) { scrollTo(0, s.bottom); return true; }   // on s'arrête net en bas
        return false;
      }
      if (i + 1 >= S.length) return false;                     // fin de page
      if (s.bottom > s.top && !fresh) return true;              // bas d'une section haute : attendre un nouveau geste
      glide(S[i + 1].top); return true;
    }
    if (y > s.top + 2 && s.bottom > s.top) {                    // remontée libre dans une section haute
      if (y - delta < s.top) { scrollTo(0, s.top); return true; }
      return false;
    }
    if (y > s.top + 2) { glide(s.top); return true; }           // entre deux arrêts : retour au haut de la section
    if (i === 0) return false;
    if (s.bottom > s.top && !fresh) return true;
    glide(S[i - 1].bottom); return true;                        // section précédente, vue par son bas
  };

  let lastWheel = 0;
  addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const now = performance.now(), fresh = now - lastWheel > 220;
    lastWheel = now;
    const px = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1;
    if (handle(Math.sign(e.deltaY), Math.abs(e.deltaY) * px, fresh)) e.preventDefault();
  }, { passive: false });
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.target.closest('input, textarea, select, [contenteditable]')) return;
    const down = ['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.shiftKey;
    const up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey);
    if (!down && !up) return;
    const delta = e.key.startsWith('Arrow') ? 40 : innerHeight * .85;
    if (handle(down ? 1 : -1, delta, true)) e.preventDefault();
  });
  let ty = null;
  addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => {
    if (ty == null) return;
    const dy = ty - e.touches[0].clientY;
    if (Math.abs(dy) > 12) {
      if (handle(Math.sign(dy), Math.abs(dy), true)) { e.preventDefault(); ty = null; }
      else ty = e.touches[0].clientY;
    }
  }, { passive: false });

  // barre de défilement, ancre, élan tactile… : si l'on s'arrête dans un entre-deux, on rejoint l'arrêt le plus proche
  let idle;
  addEventListener('scroll', () => {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (busy() || mobile.matches) return;
      const S = sections(), y = scrollY, i = indexAt(S, y), s = S[i];
      if (y <= s.bottom + 2) return;                            // sur un arrêt ou dans une section haute
      const next = i + 1 < S.length ? S[i + 1].top : null;
      if (next == null) return;
      glide(y - s.bottom < next - y ? s.bottom : next);
    }, 160);
  }, { passive: true });
})();

/* ---------- Apparitions rejouées ----------
   Les éléments [data-replay] se rejouent à chaque passage : quand ils sortent entièrement
   de l'écran, ils reviennent à leur état de départ (hors champ, donc invisible), puis
   s'animent de nouveau dès qu'ils réapparaissent, en descendant comme en remontant. */
(() => {
  const els = document.querySelectorAll('[data-replay]');
  if (!els.length || !('IntersectionObserver' in window)) return;
  // remise à zéro seulement une fois entièrement hors de l'écran (jamais sous les yeux)
  const out = new IntersectionObserver(entries => entries.forEach(e => {
    const el = e.target;
    if (!e.isIntersecting && el.classList.contains('is-in')) {
      el.classList.add('is-resetting');
      el.classList.remove('is-in');
      el.getBoundingClientRect();                       // applique l'état de départ sans transition
      requestAnimationFrame(() => el.classList.remove('is-resetting'));
      el.dataset.replayed = '1';
    }
  }));
  // relance dès que l'élément entre vraiment dans l'écran (même seuil que les apparitions)
  const back = new IntersectionObserver(entries => entries.forEach(e => {
    const el = e.target;
    if (e.isIntersecting && el.dataset.replayed && !el.classList.contains('is-in')) el.classList.add('is-in');
  }), { rootMargin: '0px 0px -10% 0px' });
  els.forEach(el => { out.observe(el); back.observe(el); });
})();

/* ---------- Textes : apparitions typographiques ----------
   [data-reveal="lines"] : le paragraphe est découpé en ses vraies lignes (recalculées si la
   largeur change) ; chaque ligne monte depuis derrière un cache, l'une après l'autre.
   [data-reveal="ring"] : le texte circulaire s'écrit lettre après lettre le long du cercle. */
(() => {
  // paragraphes ligne par ligne
  document.querySelectorAll('[data-reveal="lines"]').forEach(p => {
    const text = p.textContent.replace(/\s+/g, ' ').trim();
    // texte entier pour les lecteurs d'écran (les lignes découpées leur sont masquées)
    const sr = () => { const s = document.createElement('span'); s.className = 'sr-only'; s.textContent = text; p.appendChild(s); };
    const build = () => {
      p.textContent = '';
      const words = text.split(' ').map((w, i) => {
        const s = document.createElement('span');
        s.textContent = (i ? ' ' : '') + w;
        p.appendChild(s);
        return s;
      });
      const lines = [];
      words.forEach(s => {
        const top = s.offsetTop;
        const cur = lines[lines.length - 1];
        if (!cur || Math.abs(cur.top - top) > 2) lines.push({ top, words: [s] }); else cur.words.push(s);
      });
      p.textContent = '';
      lines.forEach((l, i) => {
        const line = document.createElement('span'), inner = document.createElement('span');
        line.className = 'line'; inner.className = 'line-in';
        line.setAttribute('aria-hidden', 'true');
        inner.style.setProperty('--i', i);
        inner.textContent = l.words.map(s => s.textContent).join('').replace(/^ /, '');
        line.appendChild(inner); p.appendChild(line);
      });
      sr();
    };
    const ready = document.fonts ? document.fonts.ready : Promise.resolve();
    ready.then(build);
    let w = p.clientWidth, t;
    new ResizeObserver(() => {
      if (Math.abs(p.clientWidth - w) < 1) return;
      w = p.clientWidth; clearTimeout(t); t = setTimeout(build, 120);
    }).observe(p);
  });
  // texte circulaire lettre par lettre
  document.querySelectorAll('[data-reveal="ring"] textPath').forEach(tp => {
    const chars = [...tp.textContent];
    tp.textContent = '';
    chars.forEach((c, i) => {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
      s.setAttribute('class', 'rc');
      s.style.setProperty('--i', i);
      s.textContent = c;
      tp.appendChild(s);
    });
  });
})();

/* ---------- Nav : champ de recherche ----------
   Pas encore de moteur de recherche : l'envoi ne recharge pas la page. */
// Recherche du menu : ouvre la page catégorie en mode recherche (categorie.js lit ?q=…)
document.querySelectorAll('.nav-search').forEach(f => f.addEventListener('submit', e => {
  e.preventDefault();
  const q = (f.querySelector('input[name="q"]').value || '').trim();
  if (!q) return;
  const base = (window.KUS && window.KUS.link && window.KUS.link.cat) || (window.KUS_LINKS || {}).cat || 'categorie.html';
  location.href = base + (base.includes('?') ? '&' : '?') + 'q=' + encodeURIComponent(q);
}));

/* ---------- Nav : soulignement glissant ----------
   Un seul trait sous les rubriques : il repose sous la page en cours, glisse jusqu'à la
   rubrique survolée (ou focalisée au clavier), puis revient en place quand on quitte la nav. */
(() => {
  const list = document.querySelector('.main-nav > ul');
  if (!list) return;
  const ink = document.createElement('span');
  ink.className = 'nav-ink no-anim';
  ink.setAttribute('aria-hidden', 'true');
  list.appendChild(ink);
  const items = [...list.children].filter(li => li.tagName === 'LI');
  const labelOf = li => li.querySelector(':scope > a, :scope > .sub-toggle .nav-label');
  const rectOf = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
  const home = items.find(li => li.querySelector(':scope > a[aria-current="page"]') || li.classList.contains('is-current'));
  const moveTo = (li, instant) => {
    if (!li) { ink.classList.remove('is-on'); return; }
    const t = rectOf(labelOf(li)), base = list.getBoundingClientRect();
    if (instant) ink.classList.add('no-anim');
    // largeur portée par scaleX (le trait fait 1 px) : seul transform s'anime, aucune mise en page
    ink.style.transform = `translate(${t.left - base.left}px, ${t.bottom - base.top + 3}px) scaleX(${t.width})`;
    ink.classList.add('is-on');
    if (instant) { ink.getBoundingClientRect(); ink.classList.remove('no-anim'); }
  };
  items.forEach(li => {
    li.addEventListener('mouseenter', () => moveTo(li));
    li.addEventListener('focusin', () => moveTo(li));
  });
  list.addEventListener('mouseleave', () => moveTo(home));
  list.addEventListener('focusout', e => { if (!list.contains(e.relatedTarget)) moveTo(home); });
  const place = () => moveTo(home, true);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(place);
  addEventListener('resize', place);
})();

/* ---------- Nouvelles Entrées : défilement infini ----------
   La série de cartes est doublée avant et après (copies muettes pour les lecteurs d'écran).
   On reste toujours dans la série du milieu : quand on arrive au bout, la vue est recalée
   d'une série entière, sans que rien ne bouge à l'écran — le premier objet revient donc
   dans la continuité du dernier, dans un sens comme dans l'autre. */
(() => {
  const track = document.getElementById('news-track');
  if (!track) return;
  const originals = [...track.children];
  if (originals.length < 2) return;
  const copy = () => originals.map(li => {
    const c = li.cloneNode(true);
    c.classList.add('is-clone');
    c.classList.remove('is-in');
    ['data-reveal', 'data-d', 'data-auto', 'style'].forEach(a => c.removeAttribute(a));
    c.setAttribute('aria-hidden', 'true');
    c.querySelectorAll('a, button').forEach(a => a.setAttribute('tabindex', '-1'));
    return c;
  });
  track.prepend(...copy());
  track.append(...copy());
  const setW = () => originals[0].offsetLeft - track.children[0].offsetLeft;   // largeur d'une série
  let W = setW();
  const jump = dx => {                                       // recalage invisible
    const snap = track.style.scrollSnapType;
    track.style.scrollSnapType = 'none';
    track.scrollTo({ left: track.scrollLeft + dx, behavior: 'instant' });   // jamais animé
    track.style.scrollSnapType = snap;
    return -dx;                                              // décalage à reporter (glisser)
  };
  track.loopWrap = () => {
    if (!W) return 0;
    // zone large (¼ à 1¾ de série) : les recalages des flèches ne la franchissent jamais
    if (track.scrollLeft < W * 0.25) return -jump(W);
    if (track.scrollLeft > W * 1.75) return -jump(-W);
    return 0;
  };
  // avant un défilement animé (flèches) : on se place pour que la destination reste dans la série du milieu
  track.loopPrepare = delta => {
    const to = track.scrollLeft + delta;
    if (to < W * 0.5) jump(W);
    else if (to > W * 1.5) jump(-W);
  };
  const place = () => {
    const rel = W ? track.scrollLeft - W : 0;
    W = setW();
    jump(W + Math.max(0, rel) - track.scrollLeft);
  };
  place();
  addEventListener('resize', () => requestAnimationFrame(place));
  if (document.fonts) document.fonts.ready.then(place);
  track.addEventListener('scroll', () => { if (!track.classList.contains('is-dragging')) track.loopWrap(); }, { passive: true });
})();

/* ---------- Nouvelles Entrées : défilement lent continu (ticker) ----------
   Les cartes glissent doucement vers la gauche, sans fin (boucle infinie ci-dessus).
   Le défilement ralentit jusqu'à l'arrêt au survol, pendant un glisser ou après un clic
   sur les flèches, puis repart en douceur. Arrêté hors écran et si l'on réduit les animations. */
(() => {
  const track = document.getElementById('news-track');
  if (!track || !track.loopWrap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const SPEED = 24;                                         // px par seconde
  let visible = false, hover = false, holdUntil = 0;
  let v = 0, pos = track.scrollLeft, last = 0, raf = 0;
  // scrollLeft ne bouge que par pixel entier (à 24 px/s : un saut visible toutes les 40 ms).
  // On défile donc à l'entier, et la fraction restante est rendue par une translation
  // sous-pixel des cartes : le mouvement devient parfaitement continu.
  const cards = [...track.children];
  const apply = () => {
    const whole = Math.floor(pos);
    track.scrollLeft = whole;
    pos += track.loopWrap();                                // recalage invisible de la boucle
    const frac = pos - Math.floor(pos);
    const tr = frac > 0.001 ? `translate3d(${(-frac).toFixed(3)}px,0,0)` : '';
    cards.forEach(c => { c.style.transform = tr; });
  };
  const hold = ms => { holdUntil = Math.max(holdUntil, performance.now() + ms); };
  const tick = now => {
    const dt = last ? Math.min(now - last, 64) / 1000 : 0;
    last = now;
    const busy = hover || track.classList.contains('is-dragging') || now < holdUntil;
    v += ((busy ? 0 : SPEED) - v) * Math.min(1, dt * 2.2);     // départ et arrêt progressifs
    if (Math.abs(track.scrollLeft - Math.floor(pos)) > 2) pos = track.scrollLeft;   // la vue a bougé autrement (flèches, glisser)
    // pendant un défilement animé (flèches), on ne touche plus à scrollLeft : ça l'interromprait
    if (v > 0.05 && !track.classList.contains('is-dragging') && now >= holdUntil) {
      pos += v * dt;                                        // y compris la fin de course pendant la décélération
      apply();
    }
    raf = visible && !document.hidden ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const start = () => { if (!raf && visible && !document.hidden) { pos = track.scrollLeft; raf = requestAnimationFrame(tick); } };
  track.classList.add('is-ticking');
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(track);
  document.addEventListener('visibilitychange', start);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    track.addEventListener('pointerenter', () => { hover = true; });
    track.addEventListener('pointerleave', () => { hover = false; hold(400); });
  }
  track.addEventListener('touchstart', () => hold(3500), { passive: true });
  track.addEventListener('focusin', () => hold(4000));
  // flèches : arrêt immédiat (sinon le défilement continu annule le glissement animé), reprise après
  document.querySelectorAll('.arrows [data-dir]').forEach(b => b.addEventListener('click', () => { v = 0; hold(2500); }, true));
})();

/* ---------- Formulaires (contact, newsletter) ----------
   Validation du navigateur (champs obligatoires, e-mail). Si data-endpoint est renseigné,
   le formulaire y est envoyé (service de formulaires) ; sinon, simple confirmation à l'écran. */
document.querySelectorAll('form.kus-form').forEach(form => {
  const done = form.querySelector('.form-done');
  // champ piège invisible (rempli par les robots seulement)
  const trap = document.createElement('input');
  trap.type = 'text'; trap.name = 'site'; trap.tabIndex = -1; trap.autocomplete = 'off';
  trap.setAttribute('aria-hidden', 'true');
  trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
  form.appendChild(trap);
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const url = form.dataset.endpoint || window.KUS_FORM;
    const btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      if (url) {
        const data = new FormData(form);
        data.append('type', form.classList.contains('contact-form') ? 'contact' : 'newsletter');
        const res = await fetch(url, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      }
      form.reset();
      if (done) done.hidden = false;
    } catch (err) {
      if (btn) btn.disabled = false;
      return;
    }
    if (btn) btn.disabled = false;
    setTimeout(() => { if (done) done.hidden = true; }, 6000);
  });
});

/* ---------- Mobile : navigation repliée derrière un bouton « burger » ----------
   Le bouton est ajouté à l'en-tête ; il ouvre la nav en plein écran (rubriques, catégories,
   recherche). Échap, un lien ou le bouton la referment. Sans effet au-dessus de 760 px. */
(() => {
  const nav = document.querySelector('.main-nav');
  const bar = nav && nav.closest('.hero, .site-header');
  if (!nav || !bar) return;
  if (!nav.id) nav.id = 'main-nav';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-burger';
  btn.setAttribute('aria-label', 'Menu');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', nav.id);
  btn.innerHTML = '<span aria-hidden="true"></span><span aria-hidden="true"></span>';
  bar.appendChild(btn);
  const root = document.documentElement;
  const set = open => {
    root.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Fermer le menu' : 'Menu');
    // le sous-menu Catégories est déplié d'office dans le menu mobile
    nav.querySelectorAll('.has-sub').forEach(li => li.classList.toggle('is-open', open));
  };
  btn.addEventListener('click', () => set(!root.classList.contains('nav-open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('nav-open')) { set(false); btn.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', e => { if (e.matches) set(false); });
})();

/* ---------- Catégories sur téléphone : petite forme 3D dans un rond blanc, à droite ----------
   Pas de survol au doigt : la catégorie la plus proche du milieu de l'écran s'active en défilant
   (comme un survol), et un premier toucher sur un titre l'active ; un second ouvre sa page.
   La forme vient de cats3d.js (même scène qu'en version bureau, en petit). */
(() => {
  const cats = document.querySelector('.cats');
  const mq = matchMedia('(max-width: 760px)');
  if (!cats || !mq.matches || cats.classList.contains('is-interactive')) return;
  const HAS_3D = ['art', 'assises', 'luminaires', 'objets', 'rangements', 'textiles'];
  const links = [...cats.querySelectorAll('.cat-list .cat[data-cat]')];
  if (!links.length) return;
  cats.classList.add('is-touch-cats');
  const dot = document.createElement('div');
  dot.className = 'cat-m-dot';
  dot.setAttribute('aria-hidden', 'true');
  cats.appendChild(dot);
  let current = null, holdUntil = 0;
  const activate = link => {
    if (link === current) return;
    current = link;
    links.forEach(l => l.classList.toggle('is-current', l === link));
    const key = link ? link.dataset.cat : '';
    cats.dataset.active = key;                                  // cats3d.js affiche l'objet de cette catégorie
    if (link) {
      const y = link.getBoundingClientRect().top - cats.getBoundingClientRect().top + link.offsetHeight / 2;
      cats.style.setProperty('--dot-y', y.toFixed(1) + 'px');
    }
    cats.classList.toggle('has-dot', !!link && HAS_3D.includes(key));
  };
  let raf = 0;
  const pick = () => {
    raf = 0;
    if (performance.now() < holdUntil) return;
    const r = cats.getBoundingClientRect(), mid = innerHeight / 2;
    if (r.bottom < mid * 0.6 || r.top > mid * 1.4) { activate(null); return; }
    let best = null, bd = Infinity;
    links.forEach(l => { const b = l.getBoundingClientRect(); const d = Math.abs(b.top + b.height / 2 - mid); if (d < bd) { bd = d; best = l; } });
    activate(best);
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(pick); }, { passive: true });
  addEventListener('resize', () => { current = null; pick(); });
  links.forEach(l => l.addEventListener('click', e => {
    if (l !== current) { e.preventDefault(); holdUntil = performance.now() + 1200; activate(l); }
  }));
  pick();
})();

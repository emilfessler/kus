// Tabouret 3D de la section d'intro (three.js)
// Modèle fourni par le client (textures ramenées en 2048 px).
// Remplace la photo une fois chargé ; la photo reste en secours (WebGL indisponible, erreur).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // modèles compressés par gltfpack
// Préfixe des fichiers (vide en statique ; dossier du thème sous WordPress)
const KUS_A = window.KUS_BASE || '';

// Fichiers partagés entre les scènes (HDRI, Wassily, échecs…) : téléchargés une seule fois
THREE.Cache.enabled = true;
// Chargement à l'approche : la promesse se résout quand l'élément arrive à moins d'un écran et demi
const near = el => new Promise(res => {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); res(); } },
    { rootMargin: '150% 0px 150% 0px' });
  io.observe(el);
});

const holder = document.querySelector('.intro .intro-img');
const MODEL = KUS_A + 'assets/3d/stool/swivel-stool.pack.glb';
const HDRI = KUS_A + 'assets/3d/hdri/studio_small_08_1k.hdr';
const FILL = 0.825;          // part de la hauteur du cadre occupée par le tabouret (comme sur la photo)
const TURN_S = 48;           // un tour complet, très lent

if (holder) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) {}

  if (renderer) {
    const canvas = renderer.domElement;
    canvas.className = 'stool-3d';
    canvas.setAttribute('aria-hidden', 'true');
    holder.appendChild(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 100);
    const key = new THREE.DirectionalLight(0xfff4e8, 1.2);
    key.position.set(2.5, 4, 3);
    scene.add(key);

    const pmrem = new THREE.PMREMGenerator(renderer);
    // éclairage studio : téléchargé seulement à l'approche de la section, comme le tabouret
    const envReady = near(holder).then(() => new RGBELoader().loadAsync(HDRI)).then(tex => {
      scene.environment = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
    }).catch(() => {});

    const pivot = new THREE.Group();
    scene.add(pivot);
    let dist = 5, elev = 0.12;

    // Cadrage exact sur la silhouette réelle : on projette les sommets du modèle pour
    // 24 angles de rotation, puis on règle le recul de la caméra pour que le tabouret occupe
    // FILL de la hauteur du cadre (et tienne en largeur) quel que soit l'angle, et on recentre
    // verticalement l'image sur sa silhouette (la perspective la décale un peu).
    let pts = null;                                           // [x, y, z, ...] échantillonnés
    const sample = () => {
      const out = [];
      pivot.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      pivot.traverse(o => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pos.count / 6000));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          out.push(v.x, v.y, v.z);
        }
      });
      return out;
    };
    const frame = () => {
      const w = holder.clientWidth, h = holder.clientHeight;
      if (!w || !h || !pts) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), tanH = tanV * camera.aspect;
      const ce = Math.cos(elev), se = Math.sin(elev);
      // extents projetés (NDC) pour un recul d donné, sur tous les angles
      const extents = d => {
        let yMin = Infinity, yMax = -Infinity, xMax = 0;
        for (let k = 0; k < 24; k++) {
          const a = k / 24 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          for (let i = 0; i < pts.length; i += 3) {
            const x = pts[i] * ca + pts[i + 2] * sa, z = -pts[i] * sa + pts[i + 2] * ca, y = pts[i + 1];
            const yc = y * ce - z * se, zc = d - (y * se + z * ce);
            const ny = yc / (zc * tanV), nx = Math.abs(x / (zc * tanH));
            if (ny < yMin) yMin = ny; if (ny > yMax) yMax = ny; if (nx > xMax) xMax = nx;
          }
        }
        return { yMin, yMax, xMax };
      };
      // recherche du recul : la silhouette doit faire FILL en hauteur et ≤ 0.96 en largeur
      let lo = 0.5, hi = 60, e;
      for (let it = 0; it < 28; it++) {
        const mid = (lo + hi) / 2; e = extents(mid);
        ((e.yMax - e.yMin) / 2 > FILL || e.xMax > 0.96) ? (lo = mid) : (hi = mid);
      }
      dist = hi; e = extents(dist);
      camera.position.set(0, se * dist, ce * dist);
      camera.lookAt(0, 0, 0);
      // recentrage vertical : décale la fenêtre de vue du demi-écart haut/bas
      const c = (e.yMax + e.yMin) / 2;
      camera.setViewOffset(w, h, 0, -c * h / 2, w, h);
      camera.updateProjectionMatrix();
    };

    let visible = false, running = false, ready = false, t0 = performance.now(), last = t0, angle = 0.6;
    // Entrée : à chaque apparition, le tabouret arrive en pivotant de trois quarts de tour,
    // légèrement incliné vers l'avant, et se pose en ralentissant jusqu'à sa position —
    // puis reprend sa rotation lente, sans à-coup.
    const INTRO_MS = 2600, INTRO_TURN = -Math.PI * 1.5, INTRO_TILT = 0.2;
    const easeOut = t => 1 - Math.pow(1 - t, 4);
    let introAt = reduced ? 0 : Infinity;                    // Infinity = en attente d'apparition
    const introOffset = now => {
      if (now < introAt) return 1;
      return 1 - easeOut(Math.min(1, (now - introAt) / INTRO_MS));
    };
    const delayOf = () => parseFloat(holder.style.getPropertyValue('--d')) || Number(holder.dataset.d) || 0;
    const armIntro = () => { if (!reduced) introAt = performance.now() + delayOf(); };
    new MutationObserver(() => {
      if (holder.classList.contains('is-in')) { if (introAt === Infinity) armIntro(); }
      else if (!reduced) introAt = Infinity;                 // sorti de l'écran : prêt à rejouer
    }).observe(holder, { attributes: true, attributeFilter: ['class'] });
    if (holder.classList.contains('is-in')) armIntro();

    const loop = now => {
      if (!reduced) angle += ((now - last) / 1000) * (Math.PI * 2 / TURN_S);
      last = now;
      const off = introOffset(now);
      pivot.rotation.y = angle + off * INTRO_TURN;
      pivot.rotation.x = off * INTRO_TILT;
      renderer.render(scene, camera);
      running = visible && !reduced;
      if (running) requestAnimationFrame(loop);
    };
    const start = () => {
      if (!ready) return;
      if (reduced) { renderer.render(scene, camera); return; }
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(holder);
    new ResizeObserver(() => { if (ready) { frame(); renderer.render(scene, camera); } }).observe(holder);

    // le tabouret ne se télécharge qu'à l'approche de la section
    near(holder).then(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(MODEL)).then(gltf => {
      const model = gltf.scene;
      // Axe de rotation = axe réel du tabouret (la vis centrale), pas le centre de la boîte
      // englobante : les trois pieds écartés décentrent la boîte. On prend le centre de l'assise
      // ronde (tranche du haut) pour X/Z, et le milieu de la hauteur pour Y.
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const yCut = box.max.y - (box.max.y - box.min.y) * 0.06;
      const seat = new THREE.Box3(), v = new THREE.Vector3();
      model.traverse(o => {
        if (!o.isMesh) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (v.y >= yCut) seat.expandByPoint(v);
        }
      });
      const axis = seat.isEmpty() ? box.getCenter(new THREE.Vector3()) : seat.getCenter(new THREE.Vector3());
      model.position.sub(new THREE.Vector3(axis.x, (box.min.y + box.max.y) / 2, axis.z));
      model.traverse(o => {
        if (o.isMesh && o.material) {
          o.material.side = THREE.FrontSide;
          if (o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        }
      });
      pivot.add(model);
      pts = sample();
      return envReady;
    }).then(() => {
      ready = true;
      frame();
      renderer.render(scene, camera);
      holder.classList.add('has-3d');
      start();
    }).catch(() => { canvas.remove(); });
  }
}

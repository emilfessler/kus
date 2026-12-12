// Fauteuil 3D du hero (three.js)
// Modèle : « Wassily Chair - Marcel Breuer » par Finlay Ross, Sketchfab (CC Attribution).
// Remplace la photo de la chaise une fois chargé ; la photo reste en secours
// (WebGL indisponible, erreur de chargement).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // modèles compressés par gltfpack
// Préfixe des fichiers (vide en statique ; dossier du thème sous WordPress)
const KUS_A = window.KUS_BASE || '';

// Fichiers partagés entre les scènes (HDRI, Wassily, échecs…) : téléchargés une seule fois
THREE.Cache.enabled = true;

const holder = document.querySelector('.hero .chair');
// Objets qui se relaient dans le hero :
// - « Wassily Chair - Marcel Breuer » par Finlay Ross, Sketchfab (CC Attribution)
// - « Mid Century Lounge Chair » par Kuutti Siitonen, Poly Haven (CC0)
// - « Chess game Bauhaus Schachfiguren » par UnitStudio, CGTrader (Royalty Free, no AI)
const MODELS = [
  { url: KUS_A + 'assets/3d/wassily/wassily-chair.pack.glb', leather: true },
  // textures 1k partout : à la taille où le fauteuil est affiché, la 2k ne se voit pas (7 Mo de moins)
  { url: KUS_A + 'assets/3d/lounge-chair/lounge-chair.pack.glb', leather: true },
  // le plateau est vu un peu plus du dessus pour bien lire les pièces
  { url: KUS_A + 'assets/3d/chess/bauhaus-chess.fbx', leather: false, tilt: 0.42, fit: 1.25 },
  // figurine en pierre (fournie par le client ; textures ramenées en 2048 px)
  { url: KUS_A + 'assets/3d/figurine/stone-figurine.pack.glb', leather: false }
];
// Éclairage studio réel (HDRI « Studio Small 08 », Poly Haven, CC0)
const HDRI = KUS_A + 'assets/3d/hdri/studio_small_08_1k.hdr';

// La 3D démarre une fois l'intro jouée : le logo et le « KUS » s'affichent d'abord, sans attendre
// le gros calcul de la scène (la photo du fauteuil tient la place, puis la 3D apparaît en fondu)
if (holder) await new Promise(res => {
  const root = document.documentElement;
  if (root.classList.contains('logo-landed')) return res();
  const mo = new MutationObserver(() => { if (root.classList.contains('logo-landed')) { mo.disconnect(); res(); } });
  mo.observe(root, { attributes: true, attributeFilter: ['class'] });
  setTimeout(res, 6000);
});

if (holder) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    renderer = null;
  }

  if (renderer) {
    const canvas = renderer.domElement;
    canvas.className = 'chair-3d';
    canvas.setAttribute('aria-hidden', 'true');
    holder.appendChild(canvas);

    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    // rendu « film » (ACES) : contraste et couleurs riches, hautes lumières douces
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.35, 4.2);
    camera.lookAt(0, 0, 0);

    // Éclairage : une vraie photo de studio (HDRI) pour la lumière et les reflets,
    // plus une lumière principale douce pour sculpter les volumes.
    const key = new THREE.DirectionalLight(0xfff4e8, 1.3);
    key.position.set(-2.5, 3.5, 3);
    // ombres douces (utilisées par le jeu d'échecs : les pièces se projettent sur le plateau)
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -1.4;
    key.shadow.camera.right = key.shadow.camera.top = 1.4;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 12;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    scene.add(key);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envReady = new Promise(resolve => {
      new RGBELoader().load(HDRI, tex => {
        const env = pmrem.fromEquirectangular(tex).texture;
        scene.environment = env;
        tex.dispose(); pmrem.dispose();
        resolve();
      }, undefined, () => {
        // secours si l'HDRI ne charge pas : lumière d'ambiance simple
        scene.add(new THREE.HemisphereLight(0xfff7ee, 0x6b6257, 1.6));
        resolve();
      });
    });

    const pivot = new THREE.Group();          // reçoit l'orientation et le mouvement
    scene.add(pivot);

    // Vue de trois-quarts, proche du cadrage de la photo d'origine
    const BASE_YAW = -0.62, BASE_PITCH = 0.06;
    let yaw = BASE_YAW, pitch = BASE_PITCH, tYaw = BASE_YAW, tPitch = BASE_PITCH;

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;   // le canvas déborde du cadre (orbite)
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    new ResizeObserver(resize).observe(canvas);

    // La souris fait légèrement pivoter le fauteuil (en plus du déplacement existant)
    if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      addEventListener('pointermove', e => {
        const nx = (e.clientX / innerWidth) * 2 - 1;
        const ny = (e.clientY / innerHeight) * 2 - 1;
        tYaw = BASE_YAW + nx * 0.28;
        tPitch = BASE_PITCH + ny * 0.08;
      }, { passive: true });
    }

    const CAM_D = camera.position.length(), CAM_EL = Math.asin(camera.position.y / CAM_D);
    const CAM_TAN = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    let lastHp = 0;
    let composite = () => renderer.render(scene, camera);   // remplacée une fois le masque prêt
    let visible = true, running = false, t0 = performance.now();
    const frame = now => {
      const t = (now - t0) / 1000;
      yaw += (tYaw - yaw) * 0.04;
      pitch += (tPitch - pitch) * 0.04;
      // très lente respiration de l'orientation, à peine perceptible
      const idle = reduced ? 0 : Math.sin(t * 0.25) * 0.05;
      updateNodes(t, pitch, yaw + idle);
      // au défilement : travelling compensé (la caméra avance et l'objectif s'ouvre d'autant) —
      // même taille à l'écran, perspective plus profonde, et la caméra s'élève à peine
      const hp = window.KUS_HERO_P || 0;
      if (hp !== lastHp) {
        lastHp = hp;
        const d = CAM_D * (1 - 0.5 * hp), el = CAM_EL + hp * 0.2;
        camera.position.set(0, Math.sin(el) * d, Math.cos(el) * d);
        camera.lookAt(0, 0, 0);
        camera.fov = 2 * Math.atan(CAM_TAN * CAM_D / d) * 180 / Math.PI;
        camera.updateProjectionMatrix();
      }
      composite();
      running = visible;
      if (running) requestAnimationFrame(frame);
    };
    const start = () => { if (!running) { running = true; requestAnimationFrame(frame); } };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); })
      .observe(holder);

    // Prépare un modèle : centré, à la même emprise que la chaise de la maquette, cuir mat
    const prepare = (root, opt) => {
      const model = root;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      model.position.sub(center);
      const wrap = new THREE.Group();
      wrap.add(model);
      wrap.userData.fit = (opt.fit || 1.05) / Math.max(size.x, size.y, size.z);
      wrap.scale.setScalar(wrap.userData.fit);
      wrap.position.set(0, 0, 0);                // centré dans le cadre
      if (opt.tilt) {                              // inclinaison propre à l'objet (plateau d'échecs)
        const tiltG = new THREE.Group();
        wrap.remove(model); tiltG.add(model); wrap.add(tiltG);
        tiltG.rotation.x = opt.tilt;
      }
      if (opt.fbx) toStandard(model);
      model.traverse(o => {
        if (o.isMesh && o.material && opt.leather) {
          // Cuir mat, bois et métal inchangés : le cuir est repéré dans le shader par sa teinte
          // sombre et l'absence de métal, puis rendu rugueux.
          o.material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace(
              '#include <metalnessmap_fragment>',
              `#include <metalnessmap_fragment>
              float kusLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
              float kusLeather = smoothstep(0.11, 0.06, kusLum) * (1.0 - metalnessFactor);
              roughnessFactor = mix(roughnessFactor, 0.93, kusLeather);`
            );
          };
        }
        if (o.isMesh && o.material) {
          o.material.needsUpdate = true;
          o.material.envMapIntensity = 0.95;
          if (o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        }
      });
      wrap.visible = false;
      const node = new THREE.Group();
      node.add(wrap);
      pivot.add(node);
      wrap.userData.node = node;
      return wrap;
    };

    // Les matériaux FBX (Phong) sont convertis en matériaux physiques pour profiter de l'éclairage studio
    // Jeu d'échecs : matériaux physiques réalistes
    // - bois clair : veinage en couleur et en relief, vernis satiné
    // - pièces et cases noires : bois teinté noir (le veinage reste visible), laqué brillant
    // - ombres portées des pièces sur le plateau
    const texLoader = new THREE.TextureLoader();
    const woodMap = texLoader.load(KUS_A + 'assets/3d/chess/Wood_Diffuse.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; });
    const woodRelief = texLoader.load(KUS_A + 'assets/3d/chess/Wood_Diffuse.jpg');
    [woodMap, woodRelief].forEach(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    });
    woodMap.colorSpace = THREE.SRGBColorSpace;
    const toStandard = root => root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const conv = m => {
        const name = (m.name || '').toLowerCase();
        const black = name.includes('black');
        const map = m.map || woodMap;
        if (map) map.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshPhysicalMaterial({
          name: m.name,
          map,
          color: black ? new THREE.Color(0x1b1916) : 0xffffff,   // le noir teinte le bois sans effacer le veinage
          bumpMap: woodRelief,
          bumpScale: black ? 0.25 : 0.6,
          roughness: black ? 0.42 : 0.62,
          metalness: 0,
          clearcoat: black ? 1.0 : 0.35,                        // laque / vernis
          clearcoatRoughness: black ? 0.08 : 0.32,
          sheen: black ? 0 : 0.2,
          sheenRoughness: 0.8,
          sheenColor: new THREE.Color(0xfff1dc)
        });
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });

    const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const fbxManager = new THREE.LoadingManager();
    // les textures du FBX pointent vers d'anciens chemins réseau : on les redirige vers le dossier du modèle
    fbxManager.setURLModifier(url => {
      const m = url.match(/(Wood_Diffuse|Wood_Reflect)\.jpg$/i);
      return m ? KUS_A + 'assets/3d/chess/' + m[1] + '.jpg' : url;
    });
    const fbxLoader = new FBXLoader(fbxManager);
    const load = opt => new Promise((res, rej) => {
      if (/\.fbx$/i.test(opt.url)) fbxLoader.load(opt.url, o => res(prepare(o, { ...opt, fbx: true })), undefined, rej);
      else gltfLoader.load(opt.url, g => res(prepare(g.scene, opt)), undefined, rej);
    });

    // Même présence à l'écran pour tous les objets : on mesure leur emprise vue par la caméra
    // (largeur × hauteur projetées, dans l'orientation de départ) et on ajuste leur échelle
    // pour que cette emprise soit identique, quel que soit le format de l'objet.
    const TARGET = 1.2;                                        // racine de l'aire projetée (unités écran)
    const normalize = wrap => {
      const vis = wrap.visible;
      wrap.visible = true;
      const node = wrap.userData.node;
      const keep = { p: node.position.clone(), s: node.scale.x, r: node.rotation.clone() };
      node.position.set(0, 0, 0); node.scale.setScalar(1); node.rotation.set(BASE_PITCH, BASE_YAW, 0);
      wrap.scale.setScalar(wrap.userData.fit);
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const v = new THREE.Vector3(x, y, z).project(camera);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const w = (x1 - x0) * camera.aspect, h = (y1 - y0);
      const mass = Math.max(w, h) * 0.8;                       // même encombrement maximal à l'écran pour tous
      wrap.userData.proj = { w, h };
      wrap.userData.fit *= TARGET / mass;
      wrap.scale.setScalar(wrap.userData.fit);
      // rayon de survol : demi-encombrement à l'écran, en unités du monde à la distance du centre
      wrap.userData.hitR = Math.max(w, h) / 2 * TARGET / mass * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.position.length();
      node.position.copy(keep.p); node.scale.setScalar(keep.s); node.rotation.copy(keep.r);
      wrap.visible = vis;
    };

    // ---------- Orbite ----------
    // Un objet en grand au centre ; les autres gravitent autour, en petit, sur un anneau
    // incliné (ils passent derrière l'objet principal). Survoler un satellite le fait venir
    // en grand au centre, et l'objet principal part rejoindre l'orbite à sa place.
    const SAT = 0.3;                                          // taille des satellites
    const ORBIT = { rx: 1.2, rz: 0.62, y: -0.04, lift: 0.16, period: 52 };
    const EASE_RATE = 3.2;                                    // amorti des déplacements (par seconde)
    const nodes = [];                                         // { wrap, node, pos, s, rx, ry }
    const order = [];                                         // order[0] = objet en grand
    const ZERO = new THREE.Vector3(), tgt = new THREE.Vector3();
    const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
    const applySize = () => {};
    const addNode = (wrap, main) => {
      wrap.visible = true;
      const o = { wrap, node: wrap.userData.node, pos: new THREE.Vector3(), s: main ? 1 : 0, rx: BASE_PITCH, ry: BASE_YAW, tr: null };
      // encombrement à l'échelle 1 (objet centré) : rayon horizontal (cylindre, quelle que soit
      // l'orientation) et demi-hauteur — sert à empêcher les objets de se traverser
      // rayon horizontal exact : distance maximale des sommets à l'axe vertical (vaut pour toute rotation)
      o.node.position.set(0, 0, 0); o.node.scale.setScalar(1); o.node.rotation.set(0.1, 0, 0);
      o.node.updateMatrixWorld(true);
      let rH = 0, y0 = Infinity, y1 = -Infinity;
      const vv = new THREE.Vector3();
      o.node.traverse(m => {
        if (!m.isMesh) return;
        const pa = m.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 20000));
        for (let i = 0; i < pa.count; i += step) {
          vv.fromBufferAttribute(pa, i).applyMatrix4(m.matrixWorld);
          rH = Math.max(rH, Math.hypot(vv.x, vv.z)); y0 = Math.min(y0, vv.y); y1 = Math.max(y1, vv.y);
        }
      });
      o.rH = rH; o.cy = (y0 + y1) / 2; o.hH = (y1 - y0) / 2;
      o.node.scale.setScalar(o.s);
      nodes.push(o);
      order.push(nodes.length - 1);
      return o;
    };
    let lastT = null;
    const updateNodes = (t, mPitch, mYaw) => {
      const dt = lastT === null ? 0.016 : Math.min(0.1, Math.max(0, t - lastT));
      lastT = t;
      const EASE = 1 - Math.exp(-EASE_RATE * dt);         // même vitesse quel que soit le nombre d'images/s
      const n = order.length - 1;
      const phase = reduced ? 0.4 : (t / ORBIT.period) * Math.PI * 2;
      const main = nodes[order[0]];
      order.forEach((idx, slot) => {
        const o = nodes[idx];
        let ts, trx, tryw;
        if (slot === 0) { tgt.copy(ZERO); ts = 1; trx = mPitch; tryw = mYaw; }
        else {
          const a = phase + (slot - 1) / n * Math.PI * 2;
          // sin(a) > 0 : devant ; l'arrière de l'anneau est un peu plus haut (vu d'au-dessus)
          tgt.set(Math.cos(a) * ORBIT.rx, ORBIT.y - Math.sin(a) * ORBIT.lift, Math.sin(a) * ORBIT.rz);
          ts = SAT; trx = 0.1; tryw = BASE_YAW + (reduced ? 0 : t * 0.3) + slot * 1.7;
        }
        if (o.tr) {
          // Échange : trajectoires en arc qui ne se croisent pas — l'objet appelé passe
          // par-dessus, l'objet qui part en orbite passe par-dessous ; le premier ne grandit
          // qu'en fin de course, le second rapetisse dès le départ.
          const p = Math.min(1, Math.max(0, (t - o.tr.t0) / o.tr.dur));
          const e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          mid.copy(o.tr.from).add(tgt).multiplyScalar(0.5).add(o.tr.bend);
          const u = 1 - e;
          o.pos.set(0, 0, 0)
            .addScaledVector(o.tr.from, u * u).addScaledVector(mid, 2 * u * e).addScaledVector(tgt, e * e);
          const k = o.tr.in ? e * e * e : 1 - Math.pow(1 - e, 3);
          o.s = o.tr.s0 + (ts - o.tr.s0) * k;
          if (p >= 1) o.tr = null;
        } else {
          o.pos.lerp(tgt, EASE);
          o.s += (ts - o.s) * EASE;
          // Anti-traversée : un satellite qui entrerait dans l'encombrement de l'objet central
          // (cylindre) est repoussé vers l'extérieur, horizontalement.
          if (slot > 0 && main && !main.tr) {
            const minR = main.rH * main.s + o.rH * o.s + 0.04;
            const dy = Math.abs((o.pos.y + o.cy * o.s) - (main.pos.y + main.cy * main.s));
            const h = Math.hypot(o.pos.x, o.pos.z);
            if (dy < main.hH * main.s + o.hH * o.s && h < minR) {
              const f = minR / Math.max(h, 1e-4);
              o.pos.x *= f; o.pos.z *= f;
              if (h < 1e-4) o.pos.x = minR;
            }
          }
        }
        o.rx += (trx - o.rx) * EASE;
        o.ry += wrapA(tryw - o.ry) * EASE;
        o.node.position.copy(o.pos);
        o.node.scale.setScalar(o.s);
        o.node.rotation.set(o.rx, o.ry, 0);
      });
    };
    const mid = new THREE.Vector3();

    // Survol (ou toucher) d'un satellite : il prend la place centrale
    let swapUntil = 0, hoverSlot = -1, armed = true;
    const vW = new THREE.Vector3();
    const pick = (cx, cy) => {
      if ((window.KUS_HERO_P || 0) > 0.3 || order.length < 2) return -1;
      const r = canvas.getBoundingClientRect();
      if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return -1;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      let best = -1, bd = Infinity;
      for (let slot = 1; slot < order.length; slot++) {
        const o = nodes[order[slot]];
        o.node.getWorldPosition(vW);
        const dist = camera.position.distanceTo(vW);
        const c = vW.clone().project(camera);
        const px = r.left + (c.x + 1) / 2 * r.width, py = r.top + (1 - c.y) / 2 * r.height;
        const pr = (o.wrap.userData.hitR || 0.5) * o.s * r.height / (2 * tanV * dist);
        const d = Math.hypot(cx - px, cy - py);
        if (d < Math.max(pr, 28) && d < bd) { bd = d; best = slot; }
      }
      return best;
    };
    const promote = slot => {
      const now = performance.now();
      if (slot < 1 || now < swapUntil) return;
      swapUntil = now + 1700;                                 // laisse l'échange se poser
      const incoming = nodes[order[slot]], outgoing = nodes[order[0]];
      const t = lastT || 0;
      // l'objet appelé monte en arc et en arrière ; l'objet sortant descend en arc et en avant
      incoming.tr = { t0: t + 0.12, dur: 1.45, from: incoming.pos.clone(), bend: new THREE.Vector3(0, 0.85, -0.45), s0: incoming.s, in: true };
      outgoing.tr = { t0: t, dur: 1.35, from: outgoing.pos.clone(), bend: new THREE.Vector3(0, -0.7, 0.35), s0: outgoing.s, in: false };
      [order[0], order[slot]] = [order[slot], order[0]];
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const slot = pick(e.clientX, e.clientY);
      if (slot !== hoverSlot) {
        hoverSlot = slot;
        document.documentElement.classList.toggle('is-orbit-hover', slot > 0);
      }
      // un échange par survol : il faut quitter les satellites avant d'en appeler un autre
      // (sinon l'objet qui part en orbite, en passant sous le curseur, reviendrait aussitôt)
      if (slot <= 0) armed = true;
      else if (armed && performance.now() >= swapUntil) { armed = false; promote(slot); }
    }, { passive: true });
    addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      promote(pick(e.clientX, e.clientY));
    }, { passive: true });

    load(MODELS[0]).then(first => {
      normalize(first);
      addNode(first, true);
      envReady.then(() => { holder.classList.add('has-3d'); start(); });
      // les autres objets entrent en orbite au fur et à mesure de leur chargement
      // (une fois le premier affiché et le navigateur au repos, pour ne pas ralentir la page)
      const later = cb => setTimeout(() => (window.requestIdleCallback || setTimeout)(cb, { timeout: 3000 }), 1500);
      later(() => MODELS.slice(1).forEach(m => load(m).then(w => { normalize(w); addNode(w, false); }).catch(() => {})));
    }).catch(() => {
      canvas.remove();                           // erreur : on garde la photo
    });

    // ---------- Lettres « KUS » en masque ----------
    // Là où le siège croise les lettres du logo, il est redessiné en négatif teinté de vert :
    // le logo reste lisible, que le siège soit devant ou derrière.
    // Le siège est d'abord rendu dans une image intermédiaire (HDR, antialiasée), puis
    // recomposé à l'écran avec le même rendu « film » ; le négatif s'applique dans les lettres.
    // sur téléphone, le « KUS » est vertical (Figma 34:122) : c'est lui qui sert de masque
    const MOBILE_WORD = matchMedia('(max-width: 760px)').matches;
    const word = MOBILE_WORD
      ? document.querySelector('.hero .wordmark .wm-mobile')
      : document.querySelector('.hero .wordmark svg, .hero .wordmark img');
    const wordBox = document.querySelector('.hero .wordmark');
    // Le logo se dévoile par un volet (clip-path inset, de gauche à droite) :
    // on lit la part visible pour que le masque n'apparaisse pas avant les lettres.
    // Logo tracé lettre par lettre : le masque s'étend à chaque lettre remplie (K, puis U, puis S)
    const LETTER_END = [0.30, 0.66, 1.0];
    const letters = MOBILE_WORD ? [] : [...document.querySelectorAll('.hero .wordmark .wm-letter')];
    const revealOf = (el, width) => {
      if (letters.length) {
        // une lettre compte comme dessinée quand tous ses tracés masques sont arrivés au bout
        let r = 0;
        [0, 1, 2].forEach(i => {
          const strokes = document.querySelectorAll(`.hero .wordmark .wm-mask[data-l="${i}"]`);
          const done = strokes.length && [...strokes].every(p => (parseFloat(getComputedStyle(p).strokeDashoffset) || 0) < 2);
          if (done) r = LETTER_END[i];
        });
        return r;
      }
      if (!el) return 1;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.opacity) === 0) return 0;
      const cp = cs.clipPath;
      if (!cp || cp === 'none' || !cp.startsWith('inset(')) return 1;
      const parts = cp.slice(6, cp.indexOf(')')).trim().split(/\s+/);
      const right = parts.length >= 2 ? parts[1] : parts[0];
      const v = parseFloat(right) || 0;
      const px = right.endsWith('%') ? v / 100 * width : v;
      return Math.max(0, Math.min(1, 1 - px / (width || 1)));
    };
    // Mobile : le « KUS » vertical se dévoile de haut en bas (clip-path sur l'image elle-même)
    const revealDown = (el, height) => {
      const cp = getComputedStyle(el).clipPath;
      if (!cp || !cp.startsWith('inset(')) return 1;
      const parts = cp.slice(6, cp.indexOf(')')).trim().split(/\s+/);
      const bottom = parts.length >= 3 ? parts[2] : parts[0];
      const v = parseFloat(bottom) || 0;
      const px = bottom.endsWith('%') ? v / 100 * height : v;
      return Math.max(0, Math.min(1, 1 - px / (height || 1)));
    };
    const maskCanvas = document.createElement('canvas');
    const maskTex = new THREE.CanvasTexture(maskCanvas);
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const overlayMat = new THREE.ShaderMaterial({
      uniforms: {
        uFrame: { value: rt.texture },
        uMask: { value: maskTex },
        uHasMask: { value: 0 },
        uReveal: { value: 1 },                     // part du logo déjà dévoilée (0 → 1, de gauche à droite)
        uRevealY: { value: 1 },                    // idem de haut en bas (« KUS » vertical, mobile)
        uCanvas: { value: new THREE.Vector4() },   // position du canvas à l'écran (px)
        uWord: { value: new THREE.Vector4() }      // position du logo à l'écran (px)
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D uFrame; uniform sampler2D uMask; uniform float uHasMask; uniform float uReveal; uniform float uRevealY;
        uniform vec4 uCanvas; uniform vec4 uWord; varying vec2 vUv;
        void main() {
          vec4 f = texture2D(uFrame, vUv);
          float a = clamp(f.a, 0.0, 1.0);
          vec3 c = a > 0.001 ? f.rgb / a : vec3(0.0);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          float m = 0.0;
          if (uHasMask > 0.5) {
            vec2 p = vec2(uCanvas.x + vUv.x * uCanvas.z, uCanvas.y + (1.0 - vUv.y) * uCanvas.w);
            vec2 w = (p - uWord.xy) / uWord.zw;
            if (w.x >= 0.0 && w.x <= uReveal && w.y >= 0.0 && w.y <= uRevealY) m = texture2D(uMask, vec2(w.x, 1.0 - w.y)).a;
          }
          vec3 col = gl_FragColor.rgb;
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          // L'objet passe DERRIÈRE les lettres : la lettre reste un aplat vert plein, et l'objet
          // n'y apparaît qu'en négatif léger (le sombre éclaircit à peine le vert, le clair le laisse intact).
          vec3 letter = vec3(0.188, 0.271, 0.200);              // vert du logo (#304533)
          vec3 neg = mix(vec3(0.300, 0.400, 0.315), letter, l);
          gl_FragColor = vec4(mix(col, neg, m) * a, a);
        }`,
      depthTest: false, depthWrite: false, blending: THREE.NoBlending
    });
    const overlayScene = new THREE.Scene();
    overlayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overlayMat));
    const overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const dbSize = new THREE.Vector2();

    // Masque vivant : redessiné à chaque image depuis l'état réel du tracé du logo
    // (mêmes tracés, mêmes découpes, même avancement), pour que le négatif suive
    // les lettres pendant qu'elles se dessinent, dès le premier trait.
    let liveMask = null;
    if (word && letters.length && word.tagName.toLowerCase() === 'svg') {
      const vb = word.viewBox.baseVal;
      const W = 2048, H = Math.round(2048 * vb.height / vb.width), S = W / vb.width;
      maskCanvas.width = W; maskCanvas.height = H;
      const ctx = maskCanvas.getContext('2d');
      const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
      const tctx = tmp.getContext('2d');
      const clipRect = (p) => {
        const ref = (p.getAttribute('clip-path') || '').match(/#([^)]+)/);
        const r = ref && word.querySelector(`#${ref[1]} rect`);
        return r ? [+r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height')] : null;
      };
      const groups = letters.map(el => {
        const id = (el.getAttribute('mask') || '').match(/#([^)]+)/);
        const strokes = id ? [...word.querySelectorAll(`#${id[1]} .wm-mask`)] : [];
        return {
          shape: new Path2D(el.getAttribute('d')),
          strokes: strokes.map(p => ({ el: p, path: new Path2D(p.getAttribute('d')), clip: clipRect(p) }))
        };
      });
      let sig = '';
      liveMask = () => {
        const drawn = wordBox && wordBox.classList.contains('is-drawn');
        const vals = drawn ? 'drawn' : groups.map(g => g.strokes.map(s => {
          const cs = getComputedStyle(s.el);
          return (parseFloat(cs.strokeDashoffset) || 0).toFixed(1) + '/' + (parseFloat(cs.strokeDasharray) || 0).toFixed(0);
        }).join(',')).join(';');
        if (vals === sig) return;
        sig = vals;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.setTransform(S, 0, 0, S, 0, 0);
        ctx.fillStyle = '#fff';
        if (drawn) { groups.forEach(g => ctx.fill(g.shape)); }
        else {
          groups.forEach(g => {
            tctx.setTransform(1, 0, 0, 1, 0, 0);
            tctx.globalCompositeOperation = 'source-over';
            tctx.clearRect(0, 0, W, H);
            tctx.setTransform(S, 0, 0, S, 0, 0);
            tctx.strokeStyle = '#fff'; tctx.lineWidth = 48; tctx.lineCap = 'butt'; tctx.lineJoin = 'round';
            g.strokes.forEach(s => {
              const cs = getComputedStyle(s.el);
              const len = parseFloat(cs.strokeDasharray) || 0, off = parseFloat(cs.strokeDashoffset) || 0;
              if (len && off >= len - 0.5) return;               // pas encore commencé
              tctx.save();
              if (s.clip) { tctx.beginPath(); tctx.rect(...s.clip); tctx.clip(); }
              tctx.setLineDash(len ? [len, len] : []);
              tctx.lineDashOffset = off;
              tctx.stroke(s.path);
              tctx.restore();
            });
            tctx.globalCompositeOperation = 'destination-in';  // garde la forme exacte de la lettre
            tctx.fill(g.shape);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(tmp, 0, 0);
            ctx.setTransform(S, 0, 0, S, 0, 0);
          });
        }
        maskTex.needsUpdate = true;
        overlayMat.uniforms.uHasMask.value = 1;
      };
    } else if (word) {
      const img = new Image();
      img.onload = () => {
        maskCanvas.width = 2048;
        maskCanvas.height = Math.round(2048 * (img.naturalHeight || 463) / (img.naturalWidth || 1363));
        maskCanvas.getContext('2d').drawImage(img, 0, 0, maskCanvas.width, maskCanvas.height);
        maskTex.needsUpdate = true;
        overlayMat.uniforms.uHasMask.value = 1;
      };
      img.src = word.getAttribute('src') || word.getAttribute('data-src') || KUS_A + 'assets/kus-wordmark.svg';
    }

    // chaque image : taille lissée, siège dans l'image intermédiaire, puis recomposition à l'écran
    // (fonction dédiée : le moteur garde son rendu normal pour ses calculs internes, ex. l'éclairage HDRI)
    composite = () => {
      applySize();
      renderer.getDrawingBufferSize(dbSize);
      if (rt.width !== dbSize.x || rt.height !== dbSize.y) rt.setSize(dbSize.x, dbSize.y);
      if (word) {
        const cr = canvas.getBoundingClientRect(), wr = word.getBoundingClientRect();
        overlayMat.uniforms.uCanvas.value.set(cr.left, cr.top, cr.width, cr.height);
        overlayMat.uniforms.uWord.value.set(wr.left, wr.top, wr.width, wr.height);
        if (liveMask) { liveMask(); overlayMat.uniforms.uReveal.value = 1; }
        else overlayMat.uniforms.uReveal.value = revealOf(wordBox, wr.width);
        if (MOBILE_WORD) overlayMat.uniforms.uRevealY.value = revealDown(word, wr.height);
      }
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(overlayScene, overlayCam);
    };
  }
}

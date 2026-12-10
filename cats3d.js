// Section Catégories : un objet 3D au centre, propre à chaque catégorie (three.js).
// Survoler un titre fait apparaître au centre l'objet de cette catégorie, sur le rond de
// couleur : l'objet précédent s'efface en pivotant, le nouveau arrive en tournant puis se pose
// et tourne lentement sur lui-même. Sans survol : aucun objet, le rond reste vide.
// Les catégories sans modèle 3D gardent leur photo (voir main.js).
// La photo du vase reste en secours si la 3D n'est pas disponible.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';   // modèles compressés par gltfpack
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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

const cats = document.querySelector('.cats');
const holder = cats && cats.querySelector('.vase');
const HDRI = KUS_A + 'assets/3d/hdri/studio_small_08_1k.hdr';
const DEFAULT_KEY = 'textiles';   // pré-survolé à l'arrivée : chargé en premier
// roll : inclinaison de l'axe (comme la photo du vase) ; tilt : vu un peu du dessus (plateau)
// fill : part de la hauteur du cadre ; matte : céramique mate
const MODELS = {
  art:     { url: KUS_A + 'assets/3d/vase/ceramic-vase.pack.glb', roll: 0.32, fill: 0.62, matte: true },
  assises: { url: KUS_A + 'assets/3d/wassily/wassily-chair.pack.glb', fill: 0.5, yaw: -0.6 },
  objets:  { url: KUS_A + 'assets/3d/chess/bauhaus-chess.fbx', tilt: 0.42, fill: 0.42, fbx: true },
  rangements: { proc: true, tilt: 0.16, fill: 0.36, yaw: -0.5 },   // buffet Bauhaus construit en code (makeCabinet)
  luminaires: { proc: 'lamp', tilt: 0.1, roll: 6 * Math.PI / 180, fill: 0.5 },   // inclinée de 6°
  // lampe Bauhaus construite en code (makeLamp), chaînette simulée
  // drap au vent sur une sphère : vraie simulation de tissu, calculée ici (voir makeClothSim)
  textiles: { sim: true, fill: 0.62, scale: 1.4 }   // 40 % plus grand que le cadrage automatique
};
const TURN_S = 40;                 // un tour complet, très lent
const IN_MS = 1250, OUT_MS = 420;  // arrivée / sortie d'un objet
const D = 6;                       // recul fixe de la caméra (chaque objet est mis à l'échelle)

if (holder && getComputedStyle(holder).display !== 'none') {   // masqué sur mobile : rien à charger
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) {}

  if (renderer) {
    const canvas = renderer.domElement;
    canvas.className = 'vase-3d';
    canvas.setAttribute('aria-hidden', 'true');
    holder.appendChild(canvas);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 100);
    const ELEV = 0.12;
    camera.position.set(0, Math.sin(ELEV) * D, Math.cos(ELEV) * D);
    camera.lookAt(0, 0, 0);
    const key = new THREE.DirectionalLight(0xfff4e8, 1.2);
    key.position.set(2.5, 4, 3);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -1.6;
    key.shadow.camera.right = key.shadow.camera.top = 1.6;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 14;
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
    scene.add(key);
    const pmrem = new THREE.PMREMGenerator(renderer);
    // éclairage studio et textures : téléchargés seulement à l'approche de la section
    const envReady = near(cats).then(() => new RGBELoader().loadAsync(HDRI)).then(tex => {
      scene.environment = pmrem.fromEquirectangular(tex).texture;
      tex.dispose();
    }).catch(() => scene.add(new THREE.HemisphereLight(0xfff7ee, 0x6b6257, 1.6)));

    const resize = () => {
      const w = holder.clientWidth, h = holder.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      Object.values(entries).forEach(fit);
    };

    // ---------- chargement ----------
    // Jeu d'échecs (FBX) : matériaux physiques (bois clair verni, bois noir laqué)
    const texLoader = new THREE.TextureLoader();
    const woodMap = new THREE.Texture(), woodRelief = new THREE.Texture();
    woodMap.colorSpace = THREE.SRGBColorSpace;
    near(cats).then(() => texLoader.load(KUS_A + 'assets/3d/chess/Wood_Diffuse.jpg', t => {
      [woodMap, woodRelief].forEach(w => { w.image = t.image; w.needsUpdate = true; });
    }));
    [woodMap, woodRelief].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); });
    const toStandard = root => root.traverse(o => {
      if (!o.isMesh) return;
      const conv = m => {
        const black = (m.name || '').toLowerCase().includes('black');
        const map = m.map || woodMap;
        if (map) map.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshPhysicalMaterial({
          name: m.name, map,
          color: black ? new THREE.Color(0x1b1916) : 0xffffff,
          bumpMap: woodRelief, bumpScale: black ? 0.25 : 0.6,
          roughness: black ? 0.42 : 0.62, metalness: 0,
          clearcoat: black ? 1.0 : 0.35, clearcoatRoughness: black ? 0.08 : 0.32
        });
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
    const fbxManager = new THREE.LoadingManager();
    fbxManager.setURLModifier(url => {
      const m = url.match(/(Wood_Diffuse|Wood_Reflect)\.jpg$/i);
      return m ? KUS_A + 'assets/3d/chess/' + m[1] + '.jpg' : url;
    });
    const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), fbxLoader = new FBXLoader(fbxManager);


    // ---------- Textiles : simulation de tissu ----------
    // Un drap carré (73 × 73 points) tombe sur une sphère, se drape sous son propre poids et
    // réagit au vent. Vraie simulation, image par image : intégration de Verlet, contraintes de
    // longueur (trame, biais, flexion), contact et frottement sur la sphère, portance du vent
    // calculée triangle par triangle (le vent pousse selon l'orientation du tissu, comme une
    // voile). Le centre du drap est retenu sur le sommet pour qu'il ne s'envole pas.
    // Rendu : laine bouclée à deux faces (Poly Haven), normales lissées recalculées à
    // chaque image, ombres portées du drap sur lui-même et sur la sphère.
    const makeClothSim = () => new Promise(resolve => {
      const N = 72, M = N + 1, COUNT = M * M, SIDE = 4.5, REST = SIDE / N;
      const RC = 1.03;                                   // rayon de contact (sphère + épaisseur du tissu)
      const DT = 1 / 60, DT2 = DT * DT, GRAV = 7.5, DAMP = 0.988, ITER = 8, FRICTION = 0.55;
      const pos = new Float32Array(COUNT * 3), prev = new Float32Array(COUNT * 3), acc = new Float32Array(COUNT * 3);
      const nrm = new Float32Array(COUNT * 3), inv = new Float32Array(COUNT), touch = new Uint8Array(COUNT);
      const uvs = new Float32Array(COUNT * 2);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const k = j * M + i, x = (i / N - 0.5) * SIDE, z = (j / N - 0.5) * SIDE, d = Math.hypot(x, z);
        // départ : drap à plat, tangent au sommet, à peine froissé pour un drapé naturel
        pos[k * 3] = x; pos[k * 3 + 1] = RC + 0.005 + Math.sin(x * 3.1 + z * 1.7) * 0.004; pos[k * 3 + 2] = z;
        inv[k] = d < 0.11 ? 0 : 1;                       // le centre reste posé sur le sommet
        if (!inv[k]) pos[k * 3 + 1] = Math.sqrt(RC * RC - d * d);
        uvs[k * 2] = i / N; uvs[k * 2 + 1] = j / N;
      }
      prev.set(pos);
      // contraintes : trame + chaîne, biais, flexion (un point sur deux, plus souple)
      const cA = [], cB = [], cR = [], cK = [];
      const link = (a, b, r, k) => { cA.push(a); cB.push(b); cR.push(r); cK.push(k); };
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const k = j * M + i;
        if (i < N) link(k, k + 1, REST, 1);
        if (j < N) link(k, k + M, REST, 1);
        if (i < N && j < N) { link(k, k + M + 1, REST * Math.SQRT2, 0.8); link(k + 1, k + M, REST * Math.SQRT2, 0.8); }
        if (i < N - 1) link(k, k + 2, REST * 2, 0.22);
        if (j < N - 1) link(k, k + 2 * M, REST * 2, 0.22);
      }
      const CA = Uint16Array.from(cA), CB = Uint16Array.from(cB), CR = Float32Array.from(cR), CK = Float32Array.from(cK), NC = CA.length;
      const index = new Uint16Array(N * N * 6);
      for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = j * M + i, b = a + 1, c = a + M, d = c + 1;
        index[q++] = a; index[q++] = c; index[q++] = b; index[q++] = b; index[q++] = c; index[q++] = d;
      }
      const NT = index.length / 3;

      // un pas de simulation (1/60 s) ; (wx, wy, wz) = vent dans le repère du drap, t = temps
      const step = (wx, wy, wz, t) => {
        acc.fill(0);
        if (wx || wy || wz) {
          const C = 1.15 / 6;                            // portance, répartie sur les 6 triangles d'un point
          for (let q = 0; q < NT; q++) {
            const a = index[q * 3] * 3, b = index[q * 3 + 1] * 3, c = index[q * 3 + 2] * 3;
            const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
            const e1x = pos[b] - ax, e1y = pos[b + 1] - ay, e1z = pos[b + 2] - az;
            const e2x = pos[c] - ax, e2y = pos[c + 1] - ay, e2z = pos[c + 2] - az;
            let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
            const len = Math.sqrt(nx * nx + ny * ny + nz * nz);   // (Math.hypot est bien plus lent)
            if (len < 1e-9) continue;
            nx /= len; ny /= len; nz /= len;
            // turbulence : le vent varie dans l'espace et le temps (remous)
            const tu = Math.sin(ax * 1.9 + t * 2.3) * Math.sin(az * 1.4 - t * 1.7) * 0.55;
            const tv = Math.sin(ay * 2.6 + t * 3.1 + az) * 0.35;
            // vitesse du triangle (moyenne des trois points)
            const vx = (pos[a] - prev[a] + pos[b] - prev[b] + pos[c] - prev[c]) / (3 * DT);
            const vy = (pos[a + 1] - prev[a + 1] + pos[b + 1] - prev[b + 1] + pos[c + 1] - prev[c + 1]) / (3 * DT);
            const vz = (pos[a + 2] - prev[a + 2] + pos[b + 2] - prev[b + 2] + pos[c + 2] - prev[c + 2]) / (3 * DT);
            const rx = wx * (1 + tu) - vx, ry = wy + tv - vy, rz = wz * (1 + tu) + tv - vz;
            const f = (nx * rx + ny * ry + nz * rz) * C * (len / (REST * REST));
            const fx = nx * f, fy = ny * f, fz = nz * f;
            acc[a] += fx; acc[a + 1] += fy; acc[a + 2] += fz;
            acc[b] += fx; acc[b + 1] += fy; acc[b + 2] += fz;
            acc[c] += fx; acc[c + 1] += fy; acc[c + 2] += fz;
          }
        }
        // intégration de Verlet
        for (let k = 0; k < COUNT; k++) {
          if (!inv[k]) continue;
          const o = k * 3;
          const x = pos[o], y = pos[o + 1], z = pos[o + 2];
          pos[o] = x + (x - prev[o]) * DAMP + acc[o] * DT2;
          pos[o + 1] = y + (y - prev[o + 1]) * DAMP + (acc[o + 1] - GRAV) * DT2;
          pos[o + 2] = z + (z - prev[o + 2]) * DAMP + acc[o + 2] * DT2;
          prev[o] = x; prev[o + 1] = y; prev[o + 2] = z;
        }
        touch.fill(0);
        for (let it = 0; it < ITER; it++) {
          // longueurs — un passage dans un sens, le suivant dans l'autre : converge plus vite
          for (let n = 0; n < NC; n++) {
            const q = (it & 1) ? NC - 1 - n : n;
            const a = CA[q], b = CB[q], wa = inv[a], wb = inv[b], w = wa + wb;
            if (!w) continue;
            const ao = a * 3, bo = b * 3;
            const dx = pos[bo] - pos[ao], dy = pos[bo + 1] - pos[ao + 1], dz = pos[bo + 2] - pos[ao + 2];
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
            const g = (d - CR[q]) / d * CK[q] / w;
            pos[ao] += dx * g * wa; pos[ao + 1] += dy * g * wa; pos[ao + 2] += dz * g * wa;
            pos[bo] -= dx * g * wb; pos[bo + 1] -= dy * g * wb; pos[bo + 2] -= dz * g * wb;
          }
          // contact avec la sphère
          for (let k = 0; k < COUNT; k++) {
            if (!inv[k]) continue;
            const o = k * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2], d2 = x * x + y * y + z * z;
            if (d2 < RC * RC) {
              const g = RC / (Math.sqrt(d2) || 1e-9);
              pos[o] = x * g; pos[o + 1] = y * g; pos[o + 2] = z * g; touch[k] = 1;
            }
          }
        }
        // frottement : le tissu au contact de la sphère est freiné, il ne glisse pas
        for (let k = 0; k < COUNT; k++) {
          if (!touch[k]) continue;
          const o = k * 3;
          prev[o] = pos[o] - (pos[o] - prev[o]) * (1 - FRICTION);
          prev[o + 1] = pos[o + 1] - (pos[o + 1] - prev[o + 1]) * (1 - FRICTION);
          prev[o + 2] = pos[o + 2] - (pos[o + 2] - prev[o + 2]) * (1 - FRICTION);
        }
      };

      // normales lissées (moyenne pondérée par l'aire des triangles voisins)
      const normals = () => {
        nrm.fill(0);
        for (let q = 0; q < NT; q++) {
          const a = index[q * 3] * 3, b = index[q * 3 + 1] * 3, c = index[q * 3 + 2] * 3;
          const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
          const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
          const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
          nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz;
          nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz;
          nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
        }
        for (let k = 0; k < COUNT; k++) {
          const o = k * 3, l = Math.sqrt(nrm[o] * nrm[o] + nrm[o + 1] * nrm[o + 1] + nrm[o + 2] * nrm[o + 2]) || 1;
          nrm[o] /= l; nrm[o + 1] /= l; nrm[o + 2] /= l;
        }
      };

      // vent : direction fixe à l'écran, force qui respire (rafales lentes + à-coups)
      const WIND = new THREE.Vector3(1, 0.06, 0.32).normalize();
      let simT = 0, carry = 0;
      const windAt = (t, spinAngle, out) => {
        const force = 3.4 + 1.5 * Math.sin(t * 0.55) + 0.9 * Math.sin(t * 1.35 + 1.3) + 0.5 * Math.sin(t * 2.9 + 0.4);
        const c = Math.cos(spinAngle), s2 = Math.sin(spinAngle);
        out[0] = (WIND.x * c - WIND.z * s2) * force;       // vent ramené dans le repère du drap, qui tourne
        out[1] = WIND.y * force;
        out[2] = (WIND.x * s2 + WIND.z * c) * force;
      };
      const w3 = [0, 0, 0];

      // ---------- rendu ----------
      const geo = new THREE.BufferGeometry();
      const pAttr = new THREE.BufferAttribute(pos, 3), nAttr = new THREE.BufferAttribute(nrm, 3);
      pAttr.setUsage(THREE.DynamicDrawUsage); nAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', pAttr); geo.setAttribute('normal', nAttr);
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(new THREE.BufferAttribute(index, 1));
      // Laine bouclée « Wool Boucle » (Poly Haven, CC0) : couleur, relief des boucles (normales),
      // occlusion / rugosité (carte ARM). Échantillon de 31,5 × 39 cm répété sur le drap.
      const WB = KUS_A + 'assets/3d/textures/wool_boucle/wool_boucle_';
      const wbTex = (name, srgb) => {
        const t = texLoader.load(WB + name + '_1k_web.jpg');   // version allégée (1,2 Mo au lieu de 4)
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(6, 6 * 314.8 / 390.1);
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        return t;
      };
      const arm = wbTex('arm');
      const cloth = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
        map: wbTex('diff', true),
        normalMap: wbTex('nor_gl'), normalScale: new THREE.Vector2(1.1, 1.1),
        aoMap: arm, aoMapIntensity: 0.9, roughnessMap: arm, roughness: 1,
        metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.8,
        sheen: 0.7, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xf6efe4)   // duvet de la laine
      }));
      cloth.frustumCulled = false; cloth.castShadow = true; cloth.receiveShadow = true;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1, 128, 96),
        new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0xc8bba6), roughness: 0.78, metalness: 0 })
      );
      ball.castShadow = true; ball.receiveShadow = true;
      const group = new THREE.Group(); group.add(ball, cloth);
      const refresh = () => { normals(); pAttr.needsUpdate = true; nAttr.needsUpdate = true; };

      group.userData.sim = {
        // avance la simulation du temps écoulé (pas fixes de 1/60 s, deux au plus par image)
        advance(dt, spinAngle) {
          carry = Math.min(carry + dt, DT * 2.01);
          let did = false;
          while (carry >= DT) {
            carry -= DT; simT += DT;
            windAt(simT, spinAngle, w3);
            step(w3[0], w3[1], w3[2], simT);
            did = true;
          }
          if (did) refresh();
        },
        // silhouette pour le cadrage : la sphère et le drap, avec une marge pour les pans au vent
        fitPts() {
          const out = [];
          for (let k = 0; k < COUNT; k += 7) out.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
          for (let a = 0; a < 24; a++) for (let b = 1; b < 12; b++) {
            const th = b / 12 * Math.PI, ph = a / 24 * Math.PI * 2;
            out.push(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
          }
          return out;
        }
      };

      // mise en place avant le premier affichage : le drap tombe et se drape (sans vent),
      // puis prend le vent — par petits lots pour ne pas bloquer la page
      const CALM = 170, WINDY = 130, LOT = 12;
      let done = 0;
      const warm = () => {
        for (let n = 0; n < LOT && done < CALM + WINDY; n++, done++) {
          simT += DT;
          if (done < CALM) step(0, 0, 0, simT);
          else { windAt(simT, 0.6, w3); const k = Math.min(1, (done - CALM) / 90); step(w3[0] * k, w3[1] * k, w3[2] * k, simT); }
        }
        if (done < CALM + WINDY) setTimeout(warm, 0);
        else { refresh(); resolve(group); }
      };
      setTimeout(warm, 200);                                     // la section approche déjà : on démarre vite
    });

    // ---------- Rangements : buffet Bauhaus construit en code ----------
    // Caisson laqué noir sur piètement traîneau en tube d'acier chromé (esprit Breuer),
    // façades aux couleurs primaires : porte rouge, tiroirs jaune et blanc, porte bleue
    // sous une niche ouverte. Boutons ronds chromés. Aucune donnée à télécharger.
    const makeCabinet = () => {
      const g = new THREE.Group();
      const lacquer = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18 });
      const BLACK = lacquer(0x1c1b19), RED = lacquer(0xb8322a), YELLOW = lacquer(0xe2a91f),
            BLUE = lacquer(0x1f4a8f), WHITE = lacquer(0xece6da);
      const CHROME = new THREE.MeshPhysicalMaterial({ color: 0x8e9196, metalness: 1, roughness: 0.22, envMapIntensity: 0.9 });   // acier un peu sombre : lisible sur le rond blanc
      const box = (w, h, d, mat, x, y, z, r = 0.006) => {
        const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat);
        m.position.set(x, y, z); g.add(m); return m;
      };
      const W = 1.5, H = 0.6, Dp = 0.42, T = 0.022, LEG = 0.24, GAP = 0.006;
      const y0 = LEG, y1 = LEG + H, zf = Dp / 2;
      // caisson
      box(W, T, Dp, BLACK, 0, y1 - T / 2, 0);                       // dessus
      box(W, T, Dp, BLACK, 0, y0 + T / 2, 0);                       // fond
      box(T, H, Dp, BLACK, -W / 2 + T / 2, y0 + H / 2, 0);          // côtés
      box(T, H, Dp, BLACK, W / 2 - T / 2, y0 + H / 2, 0);
      box(W - 2 * T, H - 2 * T, T, BLACK, 0, y0 + H / 2, -zf + T / 2, 0.002);   // dos
      // trois colonnes : largeurs intérieures
      const cols = [0.5, 0.48], xA = -W / 2 + T, x1 = xA + cols[0], x2 = x1 + T + cols[1], xB = W / 2 - T;
      box(T, H - 2 * T, Dp - T, BLACK, x1 + T / 2, y0 + H / 2, T / 2, 0.002);   // séparations
      box(T, H - 2 * T, Dp - T, BLACK, x2 + T / 2, y0 + H / 2, T / 2, 0.002);
      const iy0 = y0 + T, iy1 = y1 - T, ih = iy1 - iy0, FD = 0.02, fz = zf - FD / 2;
      const front = (xa, xb, ya, yb, mat) => box(xb - xa - GAP, yb - ya - GAP, FD, mat, (xa + xb) / 2, (ya + yb) / 2, fz, 0.004);
      const knob = (x, y) => {
        const k = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 32), CHROME);
        k.rotation.x = Math.PI / 2; k.position.set(x, y, zf + 0.011); g.add(k);
      };
      // colonne 1 : porte rouge
      front(xA, x1, iy0, iy1, RED); knob(x1 - 0.045, iy0 + ih / 2);
      // colonne 2 : deux tiroirs, jaune puis blanc
      const ym = iy0 + ih / 2, xm = (x1 + T + x2) / 2;
      front(x1 + T, x2, ym, iy1, YELLOW); knob(xm, ym + ih / 4);
      front(x1 + T, x2, iy0, ym, WHITE); knob(xm, iy0 + ih / 4);
      // colonne 3 : niche ouverte en haut (tablette), porte bleue dessous
      const yn = iy0 + ih * 0.62;
      box(xB - x2 - T, T * 0.8, Dp - T, BLACK, (x2 + T + xB) / 2, yn + T * 0.4, T / 2, 0.002);
      front(x2 + T, xB, iy0, yn, BLUE); knob(x2 + T + 0.045, iy0 + (yn - iy0) / 2);
      // piètement traîneau : un tube continu de chaque côté (pied avant, patin, pied arrière)
      const R = 0.016, rc = 0.05, zl = Dp / 2 - 0.035, yb = R;
      const sled = x => {
        const P = (y, z) => new THREE.Vector3(x, y, z);
        const path = new THREE.CurvePath();
        path.add(new THREE.LineCurve3(P(y0, zl), P(yb + rc, zl)));
        path.add(new THREE.QuadraticBezierCurve3(P(yb + rc, zl), P(yb, zl), P(yb, zl - rc)));
        path.add(new THREE.LineCurve3(P(yb, zl - rc), P(yb, -zl + rc)));
        path.add(new THREE.QuadraticBezierCurve3(P(yb, -zl + rc), P(yb, -zl), P(yb + rc, -zl)));
        path.add(new THREE.LineCurve3(P(yb + rc, -zl), P(y0, -zl)));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(path, 96, R, 20, false), CHROME));
      };
      sled(-W / 2 + 0.09); sled(W / 2 - 0.09);
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return g;
    };

    // ---------- Luminaires : lampe de table Bauhaus (type Wagenfeld, 1924), construite en code ----------
    // Globe en verre opalin, tige et socle en verre clair (on voit le tube chromé du fil au
    // travers), bague et douille chromées, petite chaînette à billes.
    const makeLamp = () => {
      const g = new THREE.Group();
      const CHROME = new THREE.MeshPhysicalMaterial({ color: 0x8e9196, metalness: 1, roughness: 0.2, envMapIntensity: 0.9 });
      const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xdfe6e4, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.32,
        clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false });
      const OPAL = new THREE.MeshPhysicalMaterial({ color: 0xe9e4da, metalness: 0, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12,
        sheen: 0.4, sheenColor: new THREE.Color(0xfff6e8), emissive: new THREE.Color(0xffe2b8), emissiveIntensity: 0.08 });
      const lathe = (pts, mat, seg = 96) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat); g.add(m); return m; };
      const cyl = (r, h, y, mat, rt = r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, r, h, 64), mat); m.position.y = y; g.add(m); return m; };
      // socle : disque de verre aux bords adoucis
      cyl(0.03, 0.004, 0.002, CHROME);                                    // petite rondelle sous la tige
      lathe([[0, 0.004], [0.066, 0.004], [0.07, 0.008], [0.07, 0.014], [0.066, 0.018], [0, 0.018]], GLASS);
      cyl(0.016, 0.008, 0.022, CHROME);                                   // pied de la tige
      // tige : tube de verre, avec le tube chromé du fil visible à l'intérieur
      const S0 = 0.026, S1 = 0.245;
      cyl(0.011, S1 - S0, (S0 + S1) / 2, GLASS);
      cyl(0.0035, S1 - S0, (S0 + S1) / 2, CHROME);
      // bague et douille sous le globe
      cyl(0.022, 0.012, S1 + 0.006, CHROME);
      cyl(0.03, 0.006, S1 + 0.015, CHROME, 0.026);
      // globe opalin : trois quarts de sphère, ouvert en bas sur la bague
      const R = 0.09, cy = S1 + 0.018 + R * 0.72, pts = [];
      const a0 = Math.acos(-0.72);                                         // angle depuis le haut jusqu'au bord bas
      for (let i = 0; i <= 48; i++) { const a = a0 * (1 - i / 48); pts.push([Math.sin(a) * R, cy + Math.cos(a) * R]); }
      lathe(pts, OPAL).material.side = THREE.DoubleSide;
      // chaînette d'allumage, riguée : une chaîne de billes accrochée à la douille, simulée comme
      // un vrai pendule (Verlet + longueurs fixes) dans le repère du monde. Elle pend toujours à
      // la verticale, quelle que soit l'inclinaison de la lampe, et se balance quand la lampe
      // arrive en tournant ou pivote, puis se calme.
      const NB = 16, LINK = 0.0055, PULL_H = 0.014;
      const bead = new THREE.SphereGeometry(0.0022, 12, 8);
      const anchor = new THREE.Vector3(0.024, S1 + 0.012, 0);
      const beads = [];
      for (let i = 0; i < NB; i++) { const b = new THREE.Mesh(bead, CHROME); b.position.set(anchor.x, anchor.y - (i + 1) * LINK, 0); g.add(b); beads.push(b); }
      const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, PULL_H, 24), CHROME);
      pull.position.set(anchor.x, anchor.y - NB * LINK - LINK * 0.5 - PULL_H / 2, 0); g.add(pull);
      const nodes = [...beads, pull];
      const lens = nodes.map((_, i) => i < NB ? LINK : LINK * 0.5 + PULL_H / 2);
      let P = null, Q = null;
      const A = new THREE.Vector3(), tmp = new THREE.Vector3(), dir = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
      const inv = new THREE.Matrix4(), rotInv = new THREE.Quaternion(), sc = new THREE.Vector3();
      g.userData.tick = dt => {
        g.updateWorldMatrix(true, false);
        const s = sc.setFromMatrixScale(g.matrixWorld).x;
        if (s < 1e-4) return;
        A.copy(anchor).applyMatrix4(g.matrixWorld);
        if (!P) {                                                  // départ : la chaîne pend droit sous la douille
          P = nodes.map((_, i) => new THREE.Vector3(A.x, A.y - lens.slice(0, i + 1).reduce((a, b) => a + b) * s, A.z));
          Q = P.map(p => p.clone());
        }
        const SUB = 3, h = Math.min(dt, 0.05) / SUB, gy = 9.8 * s * h * h;
        for (let k = 0; k < SUB; k++) {
          for (let i = 0; i < P.length; i++) {                     // Verlet, léger amortissement de l'air
            tmp.subVectors(P[i], Q[i]).multiplyScalar(0.985);
            Q[i].copy(P[i]); P[i].add(tmp); P[i].y -= gy;
          }
          for (let it = 0; it < 12; it++) {                        // longueurs fixes, accroche à la douille
            for (let i = 0; i < P.length; i++) {
              const a = i ? P[i - 1] : A, L = lens[i] * s;
              dir.subVectors(P[i], a); const d = dir.length() || 1e-9;
              const corr = (d - L) / d;
              if (i) { P[i - 1].addScaledVector(dir, corr * 0.5); P[i].addScaledVector(dir, -corr * 0.5); }
              else P[i].addScaledVector(dir, -corr);
            }
          }
        }
        // retour dans le repère de la lampe
        inv.copy(g.matrixWorld).invert();
        g.matrixWorld.decompose(tmp, rotInv, sc); rotInv.invert();
        nodes.forEach((n, i) => n.position.copy(P[i]).applyMatrix4(inv));
        dir.subVectors(P[NB], P[NB - 1]).applyQuaternion(rotInv).normalize().negate();
        pull.quaternion.setFromUnitVectors(UP, dir);              // la tirette suit le dernier maillon
      };
      g.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== GLASS; o.receiveShadow = true; } });
      return g;
    };

    const loadRaw = opt => opt.proc === 'lamp' ? Promise.resolve(makeLamp()) : opt.proc ? Promise.resolve(makeCabinet()) : opt.sim ? makeClothSim() : opt.fbx
      ? fbxLoader.loadAsync(opt.url).then(o => { toStandard(o); return o; })
      : gltfLoader.loadAsync(opt.url).then(g => g.scene);

    // Chaque objet : root (position, échelle) → tiltG (inclinaison fixe) → spin (rotation propre) → modèle
    const entries = {};
    const build = (k, opt, model) => {
      const box = new THREE.Box3().setFromObject(model);
      if (!opt.sim) model.position.sub(box.getCenter(new THREE.Vector3()));
      model.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (!opt.sim) m.side = THREE.FrontSide;
          if (m.map) m.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
          if (opt.matte) {
            m.metalness = 0; m.metalnessMap = null; m.roughness = 0.96; m.roughnessMap = null;
            m.envMapIntensity = 0.75; m.needsUpdate = true;
          }
        });
      });
      const spin = new THREE.Group(); spin.add(model);
      const tiltG = new THREE.Group(); tiltG.add(spin);
      tiltG.rotation.set(opt.tilt || 0, 0, -(opt.roll || 0));
      const root = new THREE.Group(); root.add(tiltG);
      root.visible = false;
      scene.add(root);
      // points du modèle (échantillon) pour le cadrage exact
      const pts = model.userData.sim ? model.userData.sim.fitPts() : [], v = new THREE.Vector3();
      model.updateMatrixWorld(true);
      if (!model.userData.sim) model.traverse(o => {
        if (!o.isMesh) return;
        const pa = o.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 5000));
        for (let i = 0; i < pa.count; i += step) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); pts.push(v.x, v.y, v.z); }
      });
      const e = { k, opt, root, spin, pts, base: 1, f: 0, inAt: 0, outAt: 0, state: 'off', angle: opt.yaw || 0.6, sim: model.userData.sim || null, tick: model.userData.tick || null };
      entries[k] = e;
      fit(e);
      return e;
    };

    // Cadrage : le recul nécessaire à cet objet (silhouette sur 24 angles de rotation, avec son
    // inclinaison) donne son échelle à recul fixe ; la silhouette est recentrée verticalement.
    function fit(e) {
      if (!e || !e.pts.length || !camera.aspect) return;
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), tanH = tanV * camera.aspect;
      const ce = Math.cos(ELEV), se = Math.sin(ELEV);
      const tx = e.opt.tilt || 0, ctx = Math.cos(tx), stx = Math.sin(tx);
      const r = e.opt.roll || 0, cr = Math.cos(r), sr = Math.sin(r);
      const P = e.pts;
      const extents = d => {
        let yMin = Infinity, yMax = -Infinity, xMax = 0;
        for (let k = 0; k < 24; k++) {
          const a = k / 24 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          for (let i = 0; i < P.length; i += 3) {
            let x = P[i] * ca + P[i + 2] * sa, z = -P[i] * sa + P[i + 2] * ca, y = P[i + 1];
            const y1 = y * ctx - z * stx, z1 = y * stx + z * ctx; y = y1; z = z1;          // inclinaison x
            const x2 = x * cr + y * sr, y2 = -x * sr + y * cr; x = x2; y = y2;             // inclinaison z
            const yc = y * ce - z * se, zc = d - (y * se + z * ce);
            const ny = yc / (zc * tanV), nx = Math.abs(x / (zc * tanH));
            if (ny < yMin) yMin = ny; if (ny > yMax) yMax = ny; if (nx > xMax) xMax = nx;
          }
        }
        return { yMin, yMax, xMax };
      };
      let lo = 0.3, hi = 80, ex;
      for (let it = 0; it < 26; it++) {
        const mid = (lo + hi) / 2; ex = extents(mid);
        // largeur limitée à 0,56 du cadre : l'objet ne mord pas sur les titres
        ((ex.yMax - ex.yMin) / 2 > e.opt.fill || ex.xMax > 0.56) ? (lo = mid) : (hi = mid);
      }
      ex = extents(hi);
      e.base = D / hi * (e.opt.scale || 1);                    // échelle équivalente au recul trouvé (× réglage)
      e.root.position.y = e.opt.sim
        ? -(45 / 429.45) * tanV * D                            // la sphère au centre du rond (pas la silhouette)
        : -((ex.yMax + ex.yMin) / 2) * tanV * D;
    }

    // ---------- choix de l'objet ----------
    let want = null;
    const pick = () => {
      const a = cats.dataset.active;
      return MODELS[a] ? a : null;                               // sans survol (ou sans 3D) : aucun objet
    };
    const show = k => {
      const now = performance.now();
      Object.values(entries).forEach(e => {
        if (e.k === k) {
          if (e.state !== 'in') { e.state = 'in'; e.inAt = now + (anyVisible(k) ? OUT_MS * 0.6 : 0); }
        } else if (e.state === 'in') { e.state = 'out'; e.outAt = now; }
      });
      start();
    };
    const anyVisible = except => Object.values(entries).some(e => e.k !== except && e.state === 'in');
    new MutationObserver(() => { const k = pick(); if (k !== want) { want = k; show(k); } })
      .observe(cats, { attributes: true, attributeFilter: ['data-active'] });

    // ---------- animation ----------
    const easeOut = t => 1 - Math.pow(1 - t, 4);
    const easeIn = t => t * t * t;
    let visible = false, running = false, last = performance.now();
    const loop = now => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      Object.values(entries).forEach(e => {
        if (!reduced) e.angle += dt * (Math.PI * 2 / TURN_S);
        let f = 0, spinOff = 0, tiltOff = 0;
        if (e.state === 'in') {
          const p = reduced ? 1 : Math.min(1, Math.max(0, (now - e.inAt) / IN_MS));
          const k = easeOut(p);
          f = k; spinOff = (1 - k) * -Math.PI * 1.3; tiltOff = (1 - k) * 0.25;
        } else if (e.state === 'out') {
          const p = reduced ? 1 : Math.min(1, (now - e.outAt) / OUT_MS);
          f = 1 - easeIn(p); spinOff = easeIn(p) * Math.PI * 0.6;
          if (p >= 1) e.state = 'off';
        }
        e.f = f;
        e.root.visible = f > 0.002;
        e.root.scale.setScalar(e.base * Math.max(f, 0.0001));
        e.spin.rotation.y = e.angle + spinOff;
        e.spin.rotation.x = tiltOff;
        if (e.sim && e.state !== 'off') e.sim.advance(reduced ? 0 : dt, e.angle);
        if (e.tick && e.root.visible) e.tick(dt);                 // chaînette de la lampe
      });
      renderer.render(scene, camera);
      running = visible;
      if (running) requestAnimationFrame(loop);
    };
    const start = () => { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }).observe(holder);
    new ResizeObserver(resize).observe(holder);

    // ---------- chargement : l'objet par défaut d'abord, les autres ensuite ----------
    resize();
    const loadEntry = k => loadRaw(MODELS[k]).then(m => build(k, MODELS[k], m));
    // rien ne se charge avant l'approche de la section ; les autres objets suivent le premier
    near(cats).then(() => Promise.all([loadEntry(DEFAULT_KEY), envReady])).then(() => {
      holder.classList.add('has-3d');
      if (want === DEFAULT_KEY) show(DEFAULT_KEY);
      start();
      Object.keys(MODELS).filter(k => k !== DEFAULT_KEY).forEach(k => loadEntry(k).then(() => { if (want === k) show(k); }).catch(() => {}));
    }).catch(() => canvas.remove());
  }
}

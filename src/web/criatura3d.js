// Criatura 3D del entrenamiento: el modelo real de Meshy (GLB) renderizado en vivo dentro del anillo de progreso,
// con emociones legibles aunque los ojos y la boca vengan pintados en la textura:
//  · lenguaje corporal (squash & stretch, saltitos, inclinar la cabeza, tambaleo, cabeceo de sueño, inclinarse al escuchar)
//  · calcomanías proyectadas sobre los ojos (DecalGeometry): un parche del color de la piel que tapa el ojo pintado
//    y dibuja ojos nuevos (^ ^ feliz, ‿ ‿ dormido/parpadeo, espirales confundido, ojos grandes sorprendido, mirada arriba pensativo)
//  · boca que se abre con el volumen de la voz, gota de sudor, corona y chapita de nivel.
// Los signos flotantes (? ! z z puntos brillos) siguen saliendo del SVG del anillo, que se queda debajo.
// index.html solo llama a poner(contenedor, nombre, op) y nivel(n); el resto se lee del DOM de #criatura
// (data-emocion, data-estado, .pensando y el radio de #boca, que index.html ya mueve con el audio).
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { MODELOS, cargarGLB } from './personajes3d.js';

// Cara de cada modelo medida en su vista frontal de test-glb.html (600×600, cámara fov 30 a 2.2·alto del centro).
// ojos: centros en px; ojo: ancho×alto del ojo pintado; boca: centro y ancho; k: tamaño del parche respecto al ojo.
const CARAS = {
  Pixel:  { ojos: [[225, 242], [375, 242]], ojo: [56, 78], boca: [300, 323, 62], k: 1.7 },
  Luna:   { ojos: [[230, 281], [370, 281]], ojo: [50, 70], boca: [300, 355, 55], k: 1.7 },
  Nova:   { ojos: [[237, 270], [362, 270]], ojo: [48, 70], boca: [300, 344, 48], k: 1.55 },
  Chispa: { ojos: [[228, 277], [375, 277]], ojo: [55, 72], boca: [298, 350, 68], k: 1.95, sube: 16 },
  Rayo:   { ojos: [[190, 290], [335, 290]], ojo: [48, 68], boca: [262, 339, 60], k: 1.95, sube: 16 },
  Turbo:  { ojos: [[225, 279], [377, 279]], ojo: [55, 82], boca: [300, 352, 70], k: 1.6 },
};
const TINTA = '#1b1c22';

let R = null;          // { renderer, env } compartido (un solo contexto WebGL)
let actual = null;     // estado de la criatura montada
let nivelPendiente = 0;
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

let Rp = null;   // promesa: dos poner() seguidos no crean dos contextos
function renderer() { return R ? Promise.resolve(R) : (Rp = Rp || crearRenderer().catch(e => { Rp = null; throw e; })); }
async function crearRenderer() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  // si el navegador tira el contexto, se vuelve al dibujo SVG (que siempre está debajo)
  r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); const c = actual; desmontar(); R = null; Rp = null; if (c && c.cont) c.cont.classList.remove('con-3d'); });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  r.domElement.className = 'c3d';
  return (R = { r, env });
}

// ---------- texturas dibujadas ----------
function lienzo(px = 256) { const c = document.createElement('canvas'); c.width = c.height = px; return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
// parche de piel con borde difuminado + dibujo encima
function parche(piel, dibujo, dy = 0, esc = 1) {
  const c = lienzo(), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, piel); gr.addColorStop(0.6, piel); gr.addColorStop(1, piel.replace('rgb(', 'rgba(').replace(')', ',0)'));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = g.fillStyle = TINTA; g.lineCap = 'round'; g.lineJoin = 'round';
  g.translate(128, 128 + dy); g.scale(esc, esc); g.translate(-128, -128); dibujo(g); return tex(c);
}
const brillo = (g, x, y, r) => { g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); };
const DIBUJOS = {
  feliz: g => { g.lineWidth = 24; g.beginPath(); g.arc(128, 160, 52, Math.PI + 0.32, -0.32); g.stroke(); },
  dormido: g => { g.lineWidth = 20; g.beginPath(); g.arc(128, 96, 54, 0.38, Math.PI - 0.38); g.stroke(); },
  confundido: g => { g.lineWidth = 15; g.beginPath(); for (let a = 0; a < Math.PI * 5.2; a += 0.08) { const r = 6 + a * 5.4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 1.12); } g.stroke(); },
  sorprendido: g => { g.beginPath(); g.ellipse(128, 128, 74, 86, 0, 0, 7); g.fill(); brillo(g, 102, 96, 22); brillo(g, 154, 164, 10); },
  pensativo: g => { g.beginPath(); g.ellipse(112, 108, 44, 56, 0, 0, 7); g.fill(); brillo(g, 98, 88, 13); },
};
function texBoca() {
  const c = lienzo(128), g = c.getContext('2d');
  g.fillStyle = '#3b1d24'; g.beginPath(); g.ellipse(64, 64, 58, 58, 0, 0, 7); g.fill();
  g.save(); g.clip(); g.fillStyle = '#f07a8c'; g.beginPath(); g.ellipse(64, 122, 46, 34, 0, 0, 7); g.fill(); g.restore();
  return tex(c);
}
function texGota() {
  const c = lienzo(128), g = c.getContext('2d');
  g.fillStyle = '#9fd8ff'; g.strokeStyle = '#4a9fd8'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(64, 10); g.bezierCurveTo(78, 40, 104, 62, 104, 86); g.arc(64, 86, 40, 0, Math.PI); g.bezierCurveTo(24, 62, 50, 40, 64, 10); g.fill(); g.stroke();
  brillo(g, 50, 84, 9); return tex(c);
}
function texSombra() {
  const c = lienzo(128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(0.55, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c);
}

// color de piel: muestrea la textura alrededor del ojo (descarta píxeles oscuros: cejas pintadas, pupilas)
function lectorTextura(mapa) {
  const img = mapa && mapa.image; if (!img) return null;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true });
  try { g.drawImage(img, 0, 0, 512, 512); const d = g.getImageData(0, 0, 512, 512).data; return uv => { const x = Math.min(511, Math.max(0, Math.floor(uv.x * 512))), y = Math.min(511, Math.max(0, Math.floor((mapa.flipY ? 1 - uv.y : uv.y) * 512))), i = (y * 512 + x) * 4; return [d[i], d[i + 1], d[i + 2]]; }; }
  catch (e) { return null; }
}

// ---------- montaje ----------
function construir(escenaGLB, nombre, env) {
  const cara = CARAS[nombre];
  const m = escenaGLB.clone(true);
  m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.set(1, 1, 1);
  let malla = null;
  m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.roughness = Math.max(0.5, o.material.roughness ?? 0.6); o.material.metalness = 0; malla = malla || o; } });
  m.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(m), tam = caja.getSize(new THREE.Vector3()), cen = caja.getCenter(new THREE.Vector3());
  const h = tam.y, desechar = [];

  // ----- calcomanías: se proyectan desde la misma cámara con la que se midió la cara -----
  const ojos = [], piezas = {};
  let boca = null;
  if (cara && malla) {
    const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100); cam.position.set(cen.x, cen.y, cen.z + h * 2.2); cam.lookAt(cen); cam.updateMatrixWorld();
    const ray = new THREE.Raycaster(), leer = lectorTextura(malla.material.map);
    const golpe = (px, py) => { ray.setFromCamera(new THREE.Vector2(px / 300 - 1, 1 - py / 300), cam); return ray.intersectObject(malla, false)[0]; };
    const upx = d => 2 * d * Math.tan(THREE.MathUtils.degToRad(15)) / 600;
    // piel media alrededor de los ojos
    const muestras = [];
    if (leer) cara.ojos.forEach(([x, y]) => [[-1, 0], [1, 0], [0, -1], [-0.8, 0.5], [0.8, 0.5]].forEach(([dx, dy]) => {
      const gp = golpe(x + dx * cara.ojo[0] * 0.95, y + dy * cara.ojo[1] * 0.85); if (!gp || !gp.uv) return;
      const c = leer(gp.uv); if (c[0] + c[1] + c[2] > 160) muestras.push(c);
    }));
    let piel = 'rgb(200,200,200)';
    if (muestras.length) { const med = k => muestras.map(c => c[k]).sort((a, b) => a - b)[Math.floor(muestras.length * 0.4)]; piel = `rgb(${med(0)},${med(1)},${med(2)})`; }
    const matDecal = mapa => new THREE.MeshStandardMaterial({ map: mapa, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: malla.material.roughness, metalness: 0 });
    const sube = cara.sube || 0, ladoPx = Math.max(cara.ojo[0], cara.ojo[1] * 0.92) * cara.k, esc = 1.75 / cara.k;
    for (const k in DIBUJOS) piezas[k] = parche(piel, DIBUJOS[k], sube / ladoPx * 256, esc);
    cara.ojos.forEach(([x, y]) => {
      const gp = golpe(x, y - sube); if (!gp) return; const u = upx(gp.distance);
      const w = cara.ojo[0] * cara.k * u, hh = cara.ojo[1] * cara.k * 0.92 * u, tamano = Math.max(w, hh);
      const geo = new DecalGeometry(malla, gp.point, new THREE.Euler(), new THREE.Vector3(tamano, tamano, tamano * 0.9));
      const mat = matDecal(piezas.feliz); const d = new THREE.Mesh(geo, mat); d.visible = false; d.renderOrder = 2; m.add(d); ojos.push(d); desechar.push(geo, mat);
    });
    const [bx, by, bw] = cara.boca, gb = golpe(bx, by);
    if (gb) {
      const u = upx(gb.distance), s = bw * 0.95 * u;
      const geo = new DecalGeometry(malla, gb.point, new THREE.Euler(), new THREE.Vector3(s, s * 0.8, s));
      geo.translate(-gb.point.x, -gb.point.y, -gb.point.z);
      const mat = matDecal(texBoca()); boca = new THREE.Mesh(geo, mat); boca.position.copy(gb.point); boca.visible = false; boca.renderOrder = 3; m.add(boca); desechar.push(geo, mat, mat.map);
    }
    Object.values(piezas).forEach(t => desechar.push(t));
  }

  // ----- jerarquía: raiz (vista 3/4) > salto (altura) > pose (inclinación y squash desde los pies) > norm (alto 1) > modelo -----
  const escena = new THREE.Scene(); escena.environment = env; escena.environmentIntensity = 0.55;
  const raiz = new THREE.Group(); raiz.rotation.y = -0.32; escena.add(raiz);
  const salto = new THREE.Group(), pose = new THREE.Group(), norm = new THREE.Group();
  raiz.add(salto); salto.add(pose); pose.add(norm); norm.add(m);
  const s = 1 / h; norm.scale.setScalar(s); norm.position.set(-cen.x * s, -caja.min.y * s, -cen.z * s);

  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.002; const anchoS = Math.max(tam.x, tam.z) * s;
  sombra.userData.base = anchoS * 1.15; raiz.add(sombra); desechar.push(sombra.geometry, sombra.material, sombra.material.map);

  const gota = new THREE.Sprite(new THREE.SpriteMaterial({ map: texGota(), transparent: true, depthTest: false }));
  gota.scale.setScalar(0.13); gota.visible = false; gota.renderOrder = 5; pose.add(gota); desechar.push(gota.material, gota.material.map);

  // corona dorada (nivel 4+)
  const corona = new THREE.Group(); const oro = new THREE.MeshPhysicalMaterial({ color: '#ffc531', metalness: 0.85, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.35 });
  const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.06, 24, 1, true), oro); aro.material.side = THREE.DoubleSide; corona.add(aro);
  const cono = new THREE.ConeGeometry(0.03, 0.09, 10); desechar.push(oro, aro.geometry, cono);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, p = new THREE.Mesh(cono, oro); p.position.set(Math.cos(a) * 0.125, 0.07, Math.sin(a) * 0.125); corona.add(p); }
  corona.position.set(0.04, 0.99, 0); corona.rotation.z = -0.18; corona.visible = false; pose.add(corona);

  // luces de estudio (como retrato())
  const key = new THREE.DirectionalLight('#fff4e8', 2.2); key.position.set(2.5, 3, 4); escena.add(key);
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.7); fill.position.set(-3, 1, 2); escena.add(fill);
  const rim = new THREE.DirectionalLight('#ffffff', 1.6); rim.position.set(-1.5, 2.5, -4); escena.add(rim);
  escena.add(new THREE.HemisphereLight('#ffffff', '#3a4050', 0.35));

  // cámara: el lienzo es 1.2× el anillo (sobresale arriba para saltos y corona); el muñeco ocupa ~60 % del anillo
  const ancho = Math.max(tam.x, tam.z * 0.8) * s, alto = Math.max(1, ancho * 1.05);
  const camara = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
  const dist = (alto * 0.74 * 1.2) / Math.tan(THREE.MathUtils.degToRad(12));
  camara.position.set(0, 0.5 + alto * 0.28, dist); camara.lookAt(0, 0.5 + alto * 0.14, 0);

  return { nombre, escena, camara, raiz, salto, pose, sombra, gota, corona, ojos, boca, piezas, desechar, m,
    cur: { rx: 0, rz: 0, ry: 0, s: 1, sy: 1, y: 0 }, emo: null, t0: 0, estado: 'idle', pensando: false, parpadeo: 2 + Math.random() * 2, nivel: 0 };
}

// ---------- animación ----------
const ease = (a, b, k) => a + (b - a) * k;
function saltito(tl, dur, alto) {          // anticipación → vuelo → aterrizaje
  const p = tl / dur; if (p < 0 || p >= 1) return { y: 0, sx: 1, sy: 1 };
  if (p < 0.2) { const q = Math.sin(p / 0.2 * Math.PI); return { y: 0, sx: 1 + 0.1 * q, sy: 1 - 0.15 * q }; }
  if (p < 0.8) { const a = (p - 0.2) / 0.6, v = Math.sin(a * Math.PI), st = a < 0.5 ? 0.1 * (1 - a * 2) + 0.03 : 0.03; return { y: alto * v, sx: 1 - st * 0.6, sy: 1 + st }; }
  const q = Math.sin((p - 0.8) / 0.2 * Math.PI); return { y: 0, sx: 1 + 0.07 * q, sy: 1 - 0.1 * q };
}
function cuadro(c, t, dt) {
  const tl = t - c.emo0, e = c.emo, st = c.estado;
  // objetivo de la pose (suavizado) e impulso (directo)
  let rx = 0, rz = Math.sin(t * 0.9) * 0.025, ry = 0, sc = 1, ojos = null, imp = { y: 0, sx: 1, sy: 1 }, resp = 0.018, gota = false;
  const habla = Math.min(1, Math.max(0, c.voz));
  if (st === 'escucha') { rx = 0.13; rz = 0.06; sc = 1.04; }
  else if (st === 'piensa') { rx = -0.07; rz = 0.1; ry = -0.12; ojos = 'pensativo'; }
  else if (st === 'habla') { imp.y = Math.abs(Math.sin(t * 7)) * 0.012; }
  if (c.pensando) { rx = 0.1 + Math.sin(t * 9) * 0.05; }
  switch (e) {
    case 'feliz': ojos = 'feliz'; rx = 0.04; imp = tl < 1.65 ? saltito(tl % 0.55, 0.55, 0.15) : { y: Math.abs(Math.sin(t * 5)) * 0.02, sx: 1, sy: 1 }; rz = Math.sin(t * 5) * 0.06; break;
    case 'orgulloso': ojos = 'feliz'; rx = -0.13; sc = 1.06; ry = 0.12; imp = saltito(tl, 0.7, 0.11); rz = 0.04; break;
    case 'curioso': rz = -0.24 + Math.sin(t * 2) * 0.03; rx = 0.14; ry = 0.18; imp = saltito(tl, 0.35, 0.03); break;
    case 'confundido': ojos = 'confundido'; rz = Math.sin(t * 7) * 0.13; rx = -0.03; gota = true; break;
    case 'sorprendido': ojos = 'sorprendido'; rx = -0.15; sc = 1.05; imp = saltito(tl, 0.42, 0.09); if (tl < 0.42) imp.sy *= 1.06; break;
    case 'pensativo': ojos = 'pensativo'; rz = 0.11 + Math.sin(t * 1.3) * 0.03; rx = -0.08; ry = -0.15; break;
    case 'dormido': ojos = 'dormido'; rz = 0.13 + Math.sin(t * 1.1) * 0.05; rx = 0.12; sc = 0.97; resp = 0.04; break;
  }
  // parpadeo cuando los ojos no están ocupados
  c.parpadeo -= dt; if (c.parpadeo < 0) c.parpadeo = 2.5 + Math.random() * 3;
  if (!ojos && c.parpadeo < 0.12 && e !== 'sorprendido') ojos = 'dormido';
  if (reducido) { imp = { y: 0, sx: 1, sy: 1 }; }
  const k = 1 - Math.exp(-dt * 9), cur = c.cur;
  cur.rx = ease(cur.rx, rx, k); cur.rz = ease(cur.rz, rz, k); cur.ry = ease(cur.ry, ry, k); cur.s = ease(cur.s, sc, k);
  const respira = Math.sin(t * (e === 'dormido' ? 1.4 : 2.3)) * resp;
  const sy = cur.s * imp.sy * (1 + respira + habla * 0.07), sx = cur.s * imp.sx * (1 - respira * 0.5 - habla * 0.03);
  c.pose.scale.set(sx, sy, sx); c.pose.rotation.set(cur.rx, cur.ry, cur.rz);
  c.salto.position.y = imp.y;
  const sh = c.sombra.userData.base * (1 - Math.min(0.45, imp.y * 2.4)); c.sombra.scale.set(sh, sh * 0.8, 1); c.sombra.material.opacity = 1 - Math.min(0.6, imp.y * 3);
  // ojos
  c.ojos.forEach(o => { o.visible = !!ojos; if (ojos && o.material.map !== c.piezas[ojos]) { o.material.map = c.piezas[ojos]; o.material.needsUpdate = true; } });
  // boca: se abre con la voz
  if (c.boca) { const ab = habla > 0.06 ? habla : 0; c.boca.visible = ab > 0 && e !== 'dormido'; c.boca.scale.set(0.75 + 0.25 * ab, 0.2 + 0.8 * ab, 1); }
  // gota de sudor
  c.gota.visible = gota; if (gota) { const f = (tl * 0.6) % 1; c.gota.position.set(0.36, 0.86 - f * 0.18, 0.18); c.gota.material.opacity = f < 0.75 ? 1 : 1 - (f - 0.75) * 4; }
  c.corona.visible = c.nivel >= 4;
}

function visible(cont) { return !document.hidden && cont.isConnected && cont.getClientRects().length > 0 && getComputedStyle(cont).visibility !== 'hidden'; }
function bucle() {
  const c = actual; if (!c || c.parado) return;
  const t = performance.now() / 1000, dt = Math.min(0.05, t - (c.tPrev || t)); c.tPrev = t;
  if (!visible(c.cont)) { c.tPrev = 0; c.timer = setTimeout(bucle, 300); return; }          // pausa: pantalla oculta
  const { r } = R, px = Math.round(c.cont.clientWidth * 1.2 * Math.min(2, devicePixelRatio || 1));
  if (px > 0 && r.domElement.width !== px) r.setSize(px, px, false);
  if (r.domElement.parentNode !== c.cont) colocarLienzo(c.cont);
  leerDOM(c); cuadro(c, t, dt || 0.016);
  r.render(c.escena, c.camara);
  c.raf = requestAnimationFrame(bucle);
}
function leerDOM(c) {
  const el = c.cont, e = el.getAttribute('data-emocion') || null;
  if (e !== c.emo) { c.emo = e; c.emo0 = performance.now() / 1000; }
  c.estado = el.getAttribute('data-estado') || 'idle'; c.pensando = el.classList.contains('pensando');
  const b = el.querySelector('#boca'); const ry = b ? parseFloat(b.getAttribute('ry')) || 3 : 3;
  c.voz = c.vozForzada != null ? c.vozForzada : (ry - 3) / 14;
}
function colocarLienzo(cont) {
  const cv = R.r.domElement; cont.appendChild(cv);
  let nv = cont.querySelector('.c3d-nivel'); if (!nv) { nv = document.createElement('span'); nv.className = 'c3d-nivel'; cont.appendChild(nv); }
  pintarNivel();
}
function pintarNivel() {
  const c = actual; if (!c) return; const nv = c.cont.querySelector('.c3d-nivel'); if (!nv) return;
  const n = c.nivel; nv.textContent = n >= 4 ? '★ Sabio' : n >= 1 ? 'Nivel ' + n : 'Recién nacido';
}

function desmontar() {
  const c = actual; if (!c) return; c.parado = true; cancelAnimationFrame(c.raf); clearTimeout(c.timer);
  c.desechar.forEach(x => x && x.dispose && x.dispose());
  c.m.traverse(o => { if (o.isMesh && o.material && !c.desechar.includes(o.material)) o.material.dispose(); });
  c.escena.clear();
  if (c.cont) { c.cont.classList.remove('con-3d'); c.cont.querySelectorAll('canvas.c3d,.c3d-nivel').forEach(x => x.remove()); }
  actual = null;
}

// ---------- API ----------
export const tieneModelo3D = nombre => !!MODELOS[nombre];
let pedido = 0;
export async function poner(cont, nombre) {
  const mio = ++pedido;
  if (!MODELOS[nombre]) { desmontar(); return false; }
  if (actual && actual.nombre === nombre) {                    // mismo aprendiz: index.html rehízo el SVG, vuelvo a colocar el lienzo
    actual.cont = cont; colocarLienzo(cont); cont.classList.add('con-3d'); if (actual.parado) { actual.parado = false; bucle(); } return true;
  }
  desmontar();
  // Si falla WebGL o la descarga del modelo, se queda el SVG (no se pone .con-3d, que es lo que lo oculta).
  try {
    const [{ env }, glb] = await Promise.all([renderer(), cargarGLB(MODELOS[nombre])]);
    if (mio !== pedido) return false;                            // cambiaron de aprendiz mientras cargaba
    if (R.r.getContext().isContextLost()) throw new Error('contexto WebGL perdido');
    const c = construir(glb, nombre, env); c.cont = cont; c.nivel = nivelPendiente; c.voz = 0; c.emo0 = performance.now() / 1000;
    actual = c; colocarLienzo(cont); cont.classList.add('con-3d'); bucle();
    return true;
  } catch (e) {
    if (mio === pedido) { desmontar(); cont.classList.remove('con-3d'); cont.querySelectorAll('canvas.c3d,.c3d-nivel').forEach(x => x.remove()); }
    return false;
  }
}
export function nivel(n) { nivelPendiente = n || 0; if (actual) { actual.nivel = nivelPendiente; pintarNivel(); } }
export function quitar() { pedido++; desmontar(); }
// para pruebas sin micrófono: Criatura3D.voz(0..1) simula el volumen de la voz (null = volver al audio real)
export function voz(v) { if (actual) actual.vozForzada = v; }
window.Criatura3D = { poner, nivel, quitar, voz, tieneModelo3D };

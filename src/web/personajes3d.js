// Aprendices 3D gorditos (juguete de vinilo), medidos sobre la referencia de Diego.
// Se modela en unidades normalizadas (alto total = 1) y se escala por ALTO al final.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ALTO = 1.5;                       // alto total en unidades de la escena
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function texturaRadial(rgb, a0, a1) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${rgb},${a0})`); gr.addColorStop(0.55, `rgba(${rgb},${a1})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let BLUSH, SOMBRA;

// Perfil del cuerpo (radio, altura): base redondeada, lados casi rectos y cabeza ancha y redonda.
const PERFIL = [[0, 0.1], [0.16, 0.105], [0.27, 0.13], [0.34, 0.18], [0.39, 0.25], [0.42, 0.34], [0.432, 0.45], [0.425, 0.56], [0.398, 0.66], [0.345, 0.755], [0.255, 0.84], [0.13, 0.9], [0, 0.925]];
const PROF = 0.92;                      // profundidad relativa (z)
function radioEn(y) {
  for (let i = 1; i < PERFIL.length; i++) { const [r1, y1] = PERFIL[i - 1], [r2, y2] = PERFIL[i]; if (y <= y2) return r1 + (r2 - r1) * (y - y1) / (y2 - y1); }
  return 0;
}
// punto sobre la superficie frontal en (x, y), con un pequeño despegue
function superficie(x, y, despegue = 0.004) {
  const r = radioEn(y); const z = Math.sqrt(Math.max(0, r * r - x * x)) * PROF; return new THREE.Vector3(x, y, z + despegue);
}

export function crearAprendiz(op) {
  BLUSH = BLUSH || texturaRadial('242,154,166', 0.95, 0.7); SOMBRA = SOMBRA || texturaRadial('0,0,0', 0.5, 0.25);
  const conAud = op.acc === 'audifonos';
  const base = new THREE.Color(op.c), claro = base.clone().lerp(new THREE.Color('#ffffff'), 0.2);
  const g = new THREE.Group();
  const escala = new THREE.Group(); escala.scale.setScalar(ALTO); g.add(escala);
  const cuerpoG = new THREE.Group(); escala.add(cuerpoG);
  const sombra = (m) => { m.castShadow = true; return m; };

  // ---- cuerpo con el parche pintado en los vértices ----
  const pts = new THREE.SplineCurve(PERFIL.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(160);
  pts[0].set(0, PERFIL[0][1]); pts[pts.length - 1].set(0, 1.0);
  const geo = new THREE.LatheGeometry(pts, 200); geo.scale(1, 1, PROF);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = Math.sqrt((x / 0.225) ** 2 + ((y - 0.342) / 0.152) ** 2);
    const t = (1 - suave(0.9, 1.0, d)) * suave(0.08, 0.22, z);
    c.copy(base).lerp(claro, t); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const piel = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7, specularIntensity: 0.18, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff'), emissive: base.clone().multiplyScalar(0.12) });
  const cuerpo = sombra(new THREE.Mesh(geo, piel)); cuerpo.receiveShadow = true; cuerpoG.add(cuerpo);

  const pielLisa = new THREE.MeshPhysicalMaterial({ color: base.clone().multiplyScalar(0.95), roughness: 0.7, specularIntensity: 0.18, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), emissive: base.clone().multiplyScalar(0.1) });

  // ---- patas cortas y gruesas ----
  [-0.175, 0.175].forEach(x => { const p = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.06, 10, 24), pielLisa)); p.position.set(x, 0.1, 0.03); escala.add(p); });

  // ---- cresta: 3 pinchos redondeados (Pixel) o un mechón (Luna) ----
  const perfilP = [[0, 0], [1, 0], [0.92, 0.3], [0.7, 0.6], [0.42, 0.84], [0.22, 0.96], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y));
  const geoP = new THREE.LatheGeometry(new THREE.SplineCurve(perfilP).getPoints(16), 24);
  const pincho = (alto, ancho, x, rotZ, rotX = -0.12) => {
    const m = sombra(new THREE.Mesh(geoP, pielLisa)); m.scale.set(ancho / 2, alto, ancho / 2);
    const y = 0.925 - 0.03 - Math.abs(x) * 0.3; m.position.set(x, y, -0.045); m.rotation.set(rotX, 0, rotZ); cuerpoG.add(m); return m;
  };
  if (conAud) { pincho(0.12, 0.1, 0, 0); }
  else { pincho(0.135, 0.12, -0.005, 0.05); pincho(0.085, 0.08, -0.09, 0.44); pincho(0.085, 0.08, 0.085, -0.44); }
  // colita trasera (solo se ve de lado y de espaldas)
  const cola = sombra(new THREE.Mesh(geoP, pielLisa)); cola.scale.set(0.05, 0.1, 0.05); cola.position.set(0, 0.25, -0.37); cola.rotation.x = -2.1; cuerpoG.add(cola);

  // ---- cara ----
  const negro = new THREE.MeshPhysicalMaterial({ color: '#1b1c21', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const OJO_Y = 0.6;
  const TOPE = 0.925;
  const ojos = new THREE.Group(); ojos.position.y = OJO_Y; cuerpoG.add(ojos);
  [-0.13, 0.13].forEach(x => {
    const p = superficie(x, OJO_Y, -0.006);
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), negro); o.scale.set(0.055, 0.066, 0.026);
    o.position.set(p.x, 0, p.z); o.lookAt(p.x * 2.2, 0, p.z + 1); ojos.add(o);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); b.position.set(p.x - 0.016, 0.025, p.z + 0.022); ojos.add(b);
  });
  [-0.225, 0.225].forEach(x => {
    const p = superficie(x, 0.49, 0.006);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.07), new THREE.MeshBasicMaterial({ map: BLUSH, transparent: true, depthWrite: false }));
    m.position.copy(p); m.lookAt(p.x * 3.2, p.y, p.z + 2); cuerpoG.add(m);
  });
  const pb = superficie(0, 0.49, 0.002);
  const boca = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.045, 4, 8), negro); boca.rotation.z = Math.PI / 2; boca.position.copy(pb); cuerpoG.add(boca);

  // ---- accesorios ----
  const acc = new THREE.Group(); cuerpoG.add(acc);
  const plastico = new THREE.MeshPhysicalMaterial({ color: '#2b2d33', roughness: 0.32, clearcoat: 0.4 });
  const goma = new THREE.MeshPhysicalMaterial({ color: '#3a3d45', roughness: 0.85 });
  if (conAud) {
    const yA = OJO_Y;
    // diadema: arco que rodea la cabeza dejando un margen pequeño
    const arcoPts = []; const rx = radioEn(yA) + 0.045, ry = 0.96 - yA; for (let k = 0; k <= 48; k++) { const a = Math.PI * k / 48; arcoPts.push(new THREE.Vector3(Math.cos(a) * rx, yA + Math.sin(a) * ry, -0.02)); }
    acc.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcoPts), 80, 0.02, 12), plastico)));
    const rOjo = radioEn(yA);
    [-1, 1].forEach(s => {
      const cup = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.085, 40), plastico)); cup.rotation.z = Math.PI / 2; cup.position.set(s * (rOjo + 0.035), yA, -0.01); acc.add(cup);
      const bis = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 12, 40), goma); bis.rotation.y = Math.PI / 2; bis.position.set(s * (rOjo + 0.005), yA, -0.01); acc.add(bis);
      const tapa = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 40), plastico); tapa.rotation.y = Math.PI / 2; tapa.position.set(s * (rOjo + 0.08), yA, -0.01); acc.add(tapa);
    });
    const ini = new THREE.Vector3(-(rOjo + 0.05), yA - 0.07, 0.05), fin = superficie(-0.09, 0.47, 0.08);
    const mic = new THREE.CatmullRomCurve3([ini, new THREE.Vector3(-(rOjo + 0.04), yA - 0.15, 0.22), new THREE.Vector3(-0.27, 0.45, fin.z - 0.04), fin]);
    acc.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(mic, 32, 0.0075, 8), plastico)));
    const punta = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.025, 4, 10), goma); punta.rotation.z = Math.PI / 2; punta.position.copy(fin); acc.add(punta);
  } else if (op.acc === 'gorra') {
    const cop = sombra(new THREE.Mesh(new THREE.SphereGeometry(0.37, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: op.o, roughness: 0.6 }))); cop.position.y = 0.8; cop.scale.set(1.08, 0.7, 1.0); acc.add(cop);
    const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 28, 1, false, -Math.PI / 2, Math.PI), cop.material); vis.position.set(0, 0.81, 0.25); acc.add(vis);
  } else if (op.acc === 'gafas') {
    [-0.125, 0.125].forEach(x => { const p = superficie(x, OJO_Y, 0.02); const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.025), plastico); l.position.copy(p); acc.add(l); });
  } else if (op.acc === 'mono' || op.acc === 'corbatin') {
    const esMono = op.acc === 'mono', col2 = esMono ? '#E86FA6' : '#D9465B';
    const p0 = esMono ? new THREE.Vector3(0.24, 0.9, 0.12) : superficie(0, 0.17, 0.03);
    [-1, 1].forEach(s => { const cc = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 18), new THREE.MeshPhysicalMaterial({ color: col2, roughness: 0.45 })); cc.rotation.z = s * Math.PI / 2; cc.position.set(p0.x + s * 0.065, p0.y, p0.z); acc.add(cc); });
  } else if (op.acc === 'flor') {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#FFB627', roughness: 0.5 })); p.position.set(-0.22 + Math.cos(a) * 0.05, 0.86 + Math.sin(a) * 0.05, 0.18); acc.add(p); }
  }

  // ---- corona (solo al ganar) ----
  const corona = new THREE.Group(); const oro = new THREE.MeshPhysicalMaterial({ color: '#ffc531', metalness: 0.9, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.3 });
  corona.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.08, 24, 1, true), oro));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const p = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 10), oro); p.position.set(Math.cos(a) * 0.16, 0.09, Math.sin(a) * 0.16); corona.add(p); }
  corona.position.y = 1.1; corona.visible = false; cuerpoG.add(corona);

  // ---- sombra de contacto ----
  const contacto = new THREE.Mesh(new THREE.CircleGeometry(0.55, 40), new THREE.MeshBasicMaterial({ map: SOMBRA, transparent: true, depthWrite: false }));
  contacto.rotation.x = -Math.PI / 2; contacto.position.set(-0.08, 0.004, 0.12); contacto.scale.set(1.15, 0.9, 1); escala.add(contacto);

  g.userData = { cuerpoG, ojos, ojoY: OJO_Y, boca, corona, piel, colorBase: new THREE.Color('#ffffff') };
  return g;
}

// ---- modelos de Meshy (GLB) ----
export const MODELOS = { Pixel: './modelos/pixel.glb?v=3', Luna: './modelos/luna.glb?v=3', Nova: './modelos/nova.glb?v=1', Chispa: './modelos/chispa.glb?v=1', Rayo: './modelos/rayo.glb?v=1', Turbo: './modelos/turbo.glb?v=1', Profe: './modelos/profe.glb?v=1', 'Cohetín': './modelos/cohetin.glb?v=1', 'Predi': './modelos/predi.glb?v=1', 'Preguntín': './modelos/preguntin.glb?v=1', 'Nubi': './modelos/nubi.glb?v=1', 'Chati': './modelos/chati.glb?v=1', 'Lemi': './modelos/lemi.glb?v=1', 'Tuerqui': './modelos/tuerqui.glb?v=1', 'Norti': './modelos/norti.glb?v=1' };
const cacheGLB = {};
const cargador = new GLTFLoader();
// El servidor local (python http.server) atiende de a uno: muchas descargas a la vez dan ERR_CONNECTION_RESET.
// Cola de 2 descargas simultáneas y un reintento si falla.
const COLA_MAX = 2; let enCurso = 0; const espera = [];
function turnoCola() { while (enCurso < COLA_MAX && espera.length) { enCurso++; espera.shift()(); } }
function bajar(url) {
  return new Promise((ok, mal) => { espera.push(() => cargador.load(url, g => { enCurso--; turnoCola(); ok(g.scene); }, undefined, e => { enCurso--; turnoCola(); mal(e); })); turnoCola(); });
}
export function cargarGLB(url) {
  if (!cacheGLB[url]) cacheGLB[url] = bajar(url).catch(() => new Promise(r => setTimeout(r, 400)).then(() => bajar(url))).catch(e => { delete cacheGLB[url]; throw e; });
  return cacheGLB[url];
}
// Crea el aprendiz: si hay un modelo de Meshy para ese nombre, lo usa; si no, el procedural.
export function crearAprendizConModelo(op, nombre) {
  const g = crearAprendiz(op);
  const url = MODELOS[nombre];
  if (!url) return g;
  cargarGLB(url).then(escena => {
    const m = escena.clone(true);
    const caja = new THREE.Box3().setFromObject(m), tam = caja.getSize(new THREE.Vector3()), centro = caja.getCenter(new THREE.Vector3());
    const esc = ALTO * 1.02 / tam.y;
    m.scale.setScalar(esc); m.position.set(-centro.x * esc, -caja.min.y * esc, -centro.z * esc);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) { o.material.roughness = Math.max(0.55, o.material.roughness ?? 0.6); o.material.metalness = 0; } } });
    const u = g.userData, cuerpoG = u.cuerpoG;
    // ocultar el procedural, conservar corona; ojos y boca quedan ocultos (vienen pintados en la textura)
    cuerpoG.children.forEach(c => { if (c !== u.corona) c.visible = false; });
    g.children[0].children.forEach(c => { if (c !== cuerpoG) c.visible = (c.geometry && c.geometry.type === 'CircleGeometry'); });
    const cont = new THREE.Group(); cont.add(m); cont.scale.setScalar(1 / ALTO); cuerpoG.add(cont);
    u.modelo = m;
  }).catch(() => {});
  return g;
}

// ---- retratos: foto de estudio del modelo 3D para el carrusel del inicio y otras tarjetas ----
export const tieneModelo = nombre => !!MODELOS[nombre];
let rendRetrato = null, rendRetratoP = null; const cacheRetrato = {};
// UN solo WebGLRenderer para todos los retratos (antes, varias llamadas simultáneas creaban uno cada una y Chrome
// avisaba «Too many active WebGL contexts»). Se crea una vez y se reutiliza; las fotos se sacan de a una.
function rendererRetrato() {
  if (!rendRetratoP) rendRetratoP = (async () => {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
    const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    return (rendRetrato = { r, env });
  })().catch(e => { rendRetratoP = null; throw e; });
  return rendRetratoP;
}
let colaFoto = Promise.resolve();
export function retrato(nombre, px = 512) {
  const url = MODELOS[nombre]; if (!url) return Promise.resolve(null);
  const clave = nombre + '|' + px;
  if (cacheRetrato[clave]) return cacheRetrato[clave];
  const foto = cargarGLB(url).then(escenaGLB => (colaFoto = colaFoto.catch(() => {}).then(async () => {
    const { r, env } = await rendererRetrato();
    if (r.getContext().isContextLost()) return null;
    r.setSize(px, px, false); r.setClearColor(0x000000, 0);
    const esc = new THREE.Scene(); esc.environment = env; esc.environmentIntensity = 0.55;
    const m = escenaGLB.clone(true);
    m.traverse(o => { if (o.isMesh && o.material) { o.material = o.material.clone(); o.material.roughness = Math.max(0.5, o.material.roughness ?? 0.6); o.material.metalness = 0; } });
    const caja = new THREE.Box3().setFromObject(m), tam = caja.getSize(new THREE.Vector3()), cen = caja.getCenter(new THREE.Vector3());
    m.position.sub(cen); m.rotation.y = -0.32;                       // tres cuartos: se ve el volumen y los accesorios
    esc.add(m);
    // luces de estudio: principal cálida, relleno frío y contraluz para separar del fondo
    const key = new THREE.DirectionalLight('#fff4e8', 2.2); key.position.set(2.5, 3, 4); esc.add(key);
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.7); fill.position.set(-3, 1, 2); esc.add(fill);
    const rim = new THREE.DirectionalLight('#ffffff', 1.6); rim.position.set(-1.5, 2.5, -4); esc.add(rim);
    esc.add(new THREE.HemisphereLight('#ffffff', '#3a4050', 0.35));
    const alto = Math.max(tam.y, tam.x * 0.95), cam = new THREE.PerspectiveCamera(24, 1, 0.01, 100);
    const dist = (alto * 0.62) / Math.tan(THREE.MathUtils.degToRad(12));
    cam.position.set(0, alto * 0.16, dist); cam.lookAt(0, -alto * 0.02, 0);
    r.render(esc, cam);
    const datos = r.domElement.toDataURL('image/png');
    esc.remove(m); m.traverse(o => { if (o.isMesh && o.material) o.material.dispose(); });
    return datos && datos.length > 200 ? datos : null;   // «data:,» = lienzo vacío (contexto perdido): no sirve
  }))).catch(() => null);
  // si falló, no se queda en caché: se puede volver a intentar más tarde
  return (cacheRetrato[clave] = foto.then(d => { if (!d) delete cacheRetrato[clave]; return d; }));
}

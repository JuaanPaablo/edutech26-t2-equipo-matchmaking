// Arena en 3D real (three.js). Dibuja el ring y a los aprendices detrás de la interfaz.
// Lee el estado del combate desde el DOM que ya maneja index.html (#lA, #lB, .mini[data-emocion], #totA, #totB).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { crearAprendizConModelo } from './personajes3d.js';

const vista = document.getElementById('vArena');
const escena3d = document.getElementById('escena3d');
const lienzo = document.createElement('canvas');
lienzo.className = 'lienzo3d';
vista.prepend(lienzo);

const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const FONDO = new THREE.Color('#1b212d');
scene.background = FONDO;
scene.fog = new THREE.Fog(FONDO, 26, 54);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;

const camara = new THREE.PerspectiveCamera(22, 16 / 9, 0.1, 140);
const MIRA = new THREE.Vector3(0, 0.45, 0.2);
const CAM = { y: 7.85, z: 18.65 }; // lente más larga (tele): menos distorsión, look de maqueta
camara.position.set(0, CAM.y, CAM.z);
camara.lookAt(MIRA);

// ---------- luces ----------
const hemi = new THREE.HemisphereLight('#8ea2c8', '#0a0e16', 0.1); scene.add(hemi);
const sol = new THREE.DirectionalLight('#f4f7ff', 1.7);
const contraluz = new THREE.DirectionalLight('#8fb0ff', 0.9); contraluz.position.set(0, 5, -9); scene.add(contraluz);
const relleno = new THREE.DirectionalLight('#ffe9d6', 0.55); relleno.position.set(-3, 4, 10); scene.add(relleno);
sol.position.set(4, 6.5, -8.5);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
sol.shadow.bias = -0.0004;
sol.shadow.radius = 1.6;
scene.add(sol);
const foco = new THREE.SpotLight('#eef3ff', 13, 30, 0.3, 0.9, 1.6);
foco.castShadow = true; foco.shadow.mapSize.set(2048, 2048); foco.shadow.bias = -0.0004; foco.shadow.radius = 4;
foco.position.set(3, 13, -3);
foco.target.position.set(0, 0, 0);
scene.add(foco, foco.target);

// ---------- piso circular y paredes ----------
function texturaRadial(c1, c2, a1, a2) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d'); const gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  gr.addColorStop(0, `rgba(${c1},${a1})`); gr.addColorStop(1, `rgba(${c2},${a2})`);
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const piso = new THREE.Mesh(new THREE.CircleGeometry(30, 96), new THREE.MeshStandardMaterial({ color: '#1c2230', roughness: 0.92, metalness: 0.05 }));
piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; scene.add(piso);
const luzPiso = new THREE.Mesh(new THREE.CircleGeometry(10, 96), new THREE.MeshBasicMaterial({ map: texturaRadial('200,212,235', '200,212,235', 0.07, 0), transparent: true, depthWrite: false }));
luzPiso.rotation.x = -Math.PI / 2; luzPiso.position.y = 0.005; scene.add(luzPiso);
const aro = new THREE.Mesh(new THREE.TorusGeometry(12.5, 0.025, 6, 160), new THREE.MeshBasicMaterial({ color: '#56607a' }));
aro.rotation.x = -Math.PI / 2; aro.position.y = 0.01; aro.visible = false;

const pared = new THREE.Mesh(new THREE.CylinderGeometry(19, 19, 14, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#1f2531', roughness: 0.95, side: THREE.BackSide }));
pared.position.y = 7; scene.add(pared);
const matPanel = new THREE.MeshStandardMaterial({ color: '#262d3b', roughness: 0.9 });
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  if (Math.cos(a) > 0.9) continue; // el panel de adelante quedaría frente a la cámara
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 14, 0.4), matPanel);
  p.position.set(Math.sin(a) * 18.7, 7, Math.cos(a) * 18.7); p.lookAt(0, 7, 0); scene.add(p);
}
const zocalo = new THREE.Mesh(new THREE.CylinderGeometry(18.6, 18.6, 1.2, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#2d3648', roughness: 0.8, side: THREE.BackSide }));
zocalo.position.y = 0.6; scene.add(zocalo);

// ---------- ring ----------
const ring = new THREE.Group(); ring.rotation.y = Math.PI / 4; scene.add(ring);
const LED = new THREE.MeshStandardMaterial({ color: '#1a1e26', emissive: '#f2f6ff', emissiveIntensity: 1.35, roughness: 0.4 });
const LED2 = new THREE.MeshStandardMaterial({ color: '#1a1e26', emissive: '#dfe7ff', emissiveIntensity: 0.6, roughness: 0.4 });
function marcoLED(lado, y, grosor, mat) {
  const h = lado / 2;
  [[0, h], [0, -h], [h, 0], [-h, 0]].forEach(([x, z], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(i < 2 ? lado + grosor : grosor, grosor, i < 2 ? grosor : lado + grosor), mat);
    m.position.set(x, y, z); ring.add(m);
  });
}
const escalon = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.08, 8.1), new THREE.MeshStandardMaterial({ color: '#202634', roughness: 0.7, metalness: 0.2 }));
escalon.position.y = 0.04; escalon.receiveShadow = true; ring.add(escalon);
const matEsc = new THREE.MeshStandardMaterial({ color: '#202736', roughness: 0.8, metalness: 0.1 });
[[10.2, 0.03], [12.6, 0.015]].forEach(([l, h]) => { const e = new THREE.Mesh(new THREE.BoxGeometry(l, h, l), matEsc); e.position.y = h / 2; e.receiveShadow = true; ring.add(e);
  const borde = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(l, h, l)), new THREE.LineBasicMaterial({ color: '#3a4459', transparent: true, opacity: 0.5 })); borde.position.y = h / 2; ring.add(borde); });
const base = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.3, 7.5), new THREE.MeshStandardMaterial({ color: '#1f232c', roughness: 0.6, metalness: 0.25 }));
base.position.y = 0.23; base.castShadow = true; base.receiveShadow = true; ring.add(base);
marcoLED(7.5, 0.385, 0.024, LED2);
marcoLED(7.52, 0.095, 0.014, LED2); // línea fina abajo: define el borde de la base
const LONA_Y = 0.43;
const lona = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.1, 7.1), new THREE.MeshStandardMaterial({ color: '#434956', roughness: 0.85, metalness: 0.04 }));
lona.position.y = LONA_Y - 0.05; lona.receiveShadow = true; ring.add(lona);
marcoLED(6.4, LONA_Y + 0.006, 0.022, LED);
// tinte suave del color de cada luchador en su mitad
const tinte = (color, signo) => {
  const t = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 7.0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, depthWrite: false }));
  t.rotation.x = -Math.PI / 2; t.position.set(signo * 1.75, LONA_Y + 0.004, 0); return t;
};

const vidrio = new THREE.MeshPhysicalMaterial({ color: '#f2f6ff', roughness: 0.04, metalness: 0, transmission: 0.95, ior: 1.45, thickness: 0.35, transparent: true, opacity: 0.9, emissive: '#b8c6e2', emissiveIntensity: 0.05, clearcoat: 1, specularIntensity: 0.35 });
const ALTO_POSTE = 1.2, ESQ = 3.3;
const esquinas = [[ESQ, ESQ], [ESQ, -ESQ], [-ESQ, -ESQ], [-ESQ, ESQ]];
esquinas.forEach(([x, z]) => {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, ALTO_POSTE, 24), vidrio);
  p.position.set(x, LONA_Y + ALTO_POSTE / 2, z); p.castShadow = true; ring.add(p);
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20), vidrio); tapa.position.set(x, LONA_Y + ALTO_POSTE, z); ring.add(tapa);
});
const matCuerda = new THREE.MeshPhysicalMaterial({ color: '#eef2fa', roughness: 0.06, transmission: 0.85, ior: 1.4, thickness: 0.1, transparent: true, opacity: 0.72, emissive: '#c2cde4', emissiveIntensity: 0.05, clearcoat: 1 });
[0.32, 0.58, 0.84, 1.1].forEach(h => {
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = esquinas[i], [x2, z2] = esquinas[(i + 1) % 4];
    const largo = Math.hypot(x2 - x1, z2 - z1);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, largo, 12), matCuerda);
    c.position.set((x1 + x2) / 2, LONA_Y + h, (z1 + z2) / 2);
    c.rotation.z = Math.PI / 2; c.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
    ring.add(c);
  }
});

// ---------- escenas: cada arena es un grupo; piso, pared, luces, cámara y aprendices se comparten ----------
const escenas = { ring };
const animEscena = {}; // id -> (t) => {} ; solo corre la de la escena visible
let escenaActual = 'ring';
function texCanvas(w, h, dibujar) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; dibujar(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const geoCache = {};
const geoCaja = (w, h, d) => geoCache[`${w}|${h}|${d}`] || (geoCache[`${w}|${h}|${d}`] = new THREE.BoxGeometry(w, h, d));
function caja(padre, w, h, d, mat, x, y, z, sombra = true) {
  const m = new THREE.Mesh(geoCaja(w, h, d), mat); m.position.set(x, y, z);
  if (sombra) { m.castShadow = true; m.receiveShadow = true; } padre.add(m); return m;
}
function cilindro(padre, rt, rb, h, mat, x, y, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; padre.add(m); return m;
}
function tubo(padre, puntos, r, mat) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.04);
  const m = new THREE.Mesh(new THREE.TubeGeometry(curva, 64, r, 12, false), mat); m.castShadow = true; padre.add(m); return m;
}
const texRayas = (c1, c2, n = 8) => texCanvas(256, 64, (g, w, h) => { g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; for (let i = -1; i < n + 1; i++) { g.beginPath(); const x = i * w / n; g.moveTo(x, h); g.lineTo(x + w / n / 2, h); g.lineTo(x + w / n, 0); g.lineTo(x + w / n / 2, 0); g.fill(); } });

// ---------- escena: fábrica de chocolate ----------
{
  const fab = new THREE.Group(); fab.visible = false; scene.add(fab); escenas.fabrica = fab;
  const M = {
    acero: new THREE.MeshStandardMaterial({ color: '#9aa2ae', metalness: 0.85, roughness: 0.32 }),
    aceroOsc: new THREE.MeshStandardMaterial({ color: '#4b525e', metalness: 0.75, roughness: 0.45 }),
    amarillo: new THREE.MeshStandardMaterial({ color: '#f0b429', metalness: 0.25, roughness: 0.45 }),
    goma: new THREE.MeshStandardMaterial({ color: '#2a2523', roughness: 0.85 }),
    choco: new THREE.MeshPhysicalMaterial({ color: '#5b2f1a', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 }),
    chocoClaro: new THREE.MeshPhysicalMaterial({ color: '#7a4224', roughness: 0.35, clearcoat: 0.8 }),
    cobre: new THREE.MeshStandardMaterial({ color: '#c98552', metalness: 0.9, roughness: 0.28 }),
    rojo: new THREE.MeshStandardMaterial({ color: '#d9534f', roughness: 0.5 }),
  };
  // pasarela metálica de la sala de control (los aprendices se paran aquí, arriba en LONA_Y)
  const texChapa = texCanvas(256, 256, (g, w, h) => {
    g.fillStyle = '#868e9a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 5; g.lineCap = 'round';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * 32 + 16, cy = y * 32 + 16, d = (x + y) % 2 ? 1 : -1; g.beginPath(); g.moveTo(cx - 7, cy - 7 * d); g.lineTo(cx + 7, cy + 7 * d); g.stroke(); }
  });
  texChapa.wrapS = texChapa.wrapT = THREE.RepeatWrapping; texChapa.repeat.set(7, 3);
  const matChapa = new THREE.MeshStandardMaterial({ map: texChapa, metalness: 0.7, roughness: 0.42 });
  const PZ = -0.35, PW = 8.2, PD = 3.4;
  caja(fab, PW, 0.14, PD, matChapa, 0, LONA_Y - 0.07, PZ);
  const texPeligro = texRayas('#f0b429', '#1d1b1a', 16); texPeligro.wrapS = THREE.RepeatWrapping;
  const matPeligro = new THREE.MeshStandardMaterial({ map: texPeligro, roughness: 0.6 });
  caja(fab, PW + 0.02, 0.15, 0.03, matPeligro, 0, LONA_Y - 0.07, PZ + PD / 2 + 0.01, false);
  caja(fab, PW - 0.4, LONA_Y - 0.14, PD - 0.6, M.aceroOsc, 0, (LONA_Y - 0.14) / 2, PZ);
  // barandas a los lados y atrás
  [-1, 1].forEach(s => {
    [PZ - PD / 2 + 0.1, PZ + PD / 2 - 0.1].forEach(z => cilindro(fab, 0.035, 0.035, 0.95, M.amarillo, s * (PW / 2 - 0.1), LONA_Y + 0.475, z, 10));
    [0.5, 0.92].forEach(h => { const r = cilindro(fab, 0.03, 0.03, PD - 0.2, M.amarillo, s * (PW / 2 - 0.1), LONA_Y + h, PZ, 10); r.rotation.x = Math.PI / 2; });
  });
  // consola de control al fondo de la pasarela
  [-1, 1].forEach(s => {
    const con = caja(fab, 1.3, 0.75, 0.55, M.aceroOsc, s * 3.1, LONA_Y + 0.375, PZ - PD / 2 + 0.38);
    const pan = caja(fab, 1.2, 0.04, 0.5, new THREE.MeshStandardMaterial({ color: '#141a22', emissive: '#ffb15a', emissiveIntensity: 0.25 }), s * 3.1, LONA_Y + 0.77, PZ - PD / 2 + 0.38, false); pan.rotation.x = 0.35;
    [-0.35, 0, 0.35].forEach((dx, i) => { const b = cilindro(fab, 0.05, 0.05, 0.05, [M.rojo, M.amarillo, new THREE.MeshStandardMaterial({ color: '#2ec27e', emissive: '#2ec27e', emissiveIntensity: 0.8 })][i], s * 3.1 + dx, LONA_Y + 0.81, PZ - PD / 2 + 0.42, 12); b.rotation.x = 0.35; });
  });

  // dos cintas transportadoras con barritas de chocolate
  const texCinta = texCanvas(256, 32, (g, w, h) => { g.fillStyle = '#2b2725'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d3734'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 5, h); });
  texCinta.wrapS = THREE.RepeatWrapping;
  const geoBarra = new THREE.BoxGeometry(0.46, 0.09, 0.26), geoBarraTop = new THREE.BoxGeometry(0.4, 0.05, 0.2);
  const cintas = [];
  [[-9.5, -2.95], [2.95, 9.5]].forEach(([x0, x1], k) => {
    const L = x1 - x0, cx = (x0 + x1) / 2, CZ = -3.7, CY = 1.0;
    caja(fab, L, 0.22, 1.0, M.aceroOsc, cx, CY - 0.11, CZ);
    [-1, 1].forEach(s => caja(fab, L, 0.12, 0.06, M.amarillo, cx, CY + 0.02, CZ + s * 0.5, false));
    const tex = texCinta.clone(); tex.needsUpdate = true; tex.repeat.set(L / 1.2, 1);
    const banda = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.86), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    banda.rotation.x = -Math.PI / 2; banda.position.set(cx, CY + 0.005, CZ); banda.receiveShadow = true; fab.add(banda);
    for (let x = x0 + 0.4; x < x1; x += 1.6) [-0.38, 0.38].forEach(dz => caja(fab, 0.1, CY - 0.2, 0.1, M.aceroOsc, x, (CY - 0.2) / 2, CZ + dz));
    [x0, x1].forEach(x => { const r = cilindro(fab, 0.13, 0.13, 1.02, M.acero, x, CY - 0.08, CZ, 16); r.rotation.x = Math.PI / 2; });
    const barras = [];
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group(); const m1 = new THREE.Mesh(geoBarra, M.choco), m2 = new THREE.Mesh(geoBarraTop, M.chocoClaro);
      m1.castShadow = true; m2.position.y = 0.06; b.add(m1, m2); b.position.set(0, CY + 0.05, CZ); fab.add(b); barras.push(b);
    }
    cintas.push({ x0: x0 + 0.3, L: L - 0.6, barras, tex, dir: k === 0 ? -1 : 1 });
  });

  // la gran olla de chocolate al fondo, con remolino brillante
  const OZ = -9.8, OR = 1.9, OH = 1.3;
  const olla = cilindro(fab, OR, OR * 0.92, OH, M.acero, 0, OH / 2 + 0.25, OZ, 48);
  const borde = new THREE.Mesh(new THREE.TorusGeometry(OR, 0.09, 12, 64), M.cobre); borde.rotation.x = Math.PI / 2; borde.position.set(0, OH + 0.25, OZ); fab.add(borde);
  [0.35, 0.95].forEach(h => { const a = new THREE.Mesh(new THREE.TorusGeometry(OR * (0.96 + h * 0.01), 0.05, 8, 64), M.cobre); a.rotation.x = Math.PI / 2; a.position.set(0, h + 0.25, OZ); fab.add(a); });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4; caja(fab, 0.18, 0.3, 0.18, M.aceroOsc, Math.sin(a) * OR * 0.8, 0.15, OZ + Math.cos(a) * OR * 0.8); }
  const texRemolino = texCanvas(512, 512, (g, w, h) => {
    const gr = g.createRadialGradient(256, 256, 10, 256, 256, 256); gr.addColorStop(0, '#8a4a28'); gr.addColorStop(1, '#4a2413'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { g.beginPath(); for (let a = 0; a < 9; a += 0.05) { const r = 12 + a * 26, an = a + k * Math.PI / 2; g.lineTo(256 + Math.cos(an) * r, 256 + Math.sin(an) * r); } g.strokeStyle = 'rgba(170,100,60,.55)'; g.lineWidth = 14; g.stroke(); }
  });
  const liquido = new THREE.Mesh(new THREE.CircleGeometry(OR - 0.06, 64), new THREE.MeshPhysicalMaterial({ map: texRemolino, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
  liquido.rotation.x = -Math.PI / 2; liquido.position.set(0, OH + 0.12, OZ); fab.add(liquido);
  // chorro que cae desde arriba
  const BOQ = OH + 1.05, LIQ = OH + 0.12;
  tubo(fab, [[0, 7, OZ - 1.0], [0, BOQ + 0.35, OZ - 1.0], [0, BOQ + 0.1, OZ - 0.5]], 0.14, M.acero).castShadow = false; // su sombra larga cruzaba la escena en vertical
  cilindro(fab, 0.18, 0.12, 0.22, M.cobre, 0, BOQ, OZ - 0.5, 16);
  const chorro = cilindro(fab, 0.08, 0.11, BOQ - 0.11 - LIQ, M.choco, 0, (BOQ - 0.11 + LIQ) / 2, OZ - 0.5, 16);
  // tuberías
  tubo(fab, [[-OR + 0.1, 1.2, OZ], [-4.2, 1.2, OZ], [-4.2, 6, OZ]], 0.14, M.cobre);
  tubo(fab, [[OR - 0.1, 0.7, OZ], [4.4, 0.7, OZ], [4.4, 6, OZ]], 0.12, M.acero);
  tubo(fab, [[-9, 2.6, OZ + 0.4], [-4.6, 2.6, OZ + 0.4], [-4.6, 0.25, OZ + 0.4]], 0.09, M.amarillo);
  // engranajes que giran despacio
  function engranaje(r, dientes, grosor, mat) {
    const s = new THREE.Shape(), ri = r * 0.84, paso = (Math.PI * 2) / dientes;
    for (let i = 0; i < dientes; i++) {
      const a = i * paso; [[ri, 0], [r, 0.22], [r, 0.5], [ri, 0.72]].forEach(([rr, f], j) => { const an = a + f * paso; (i === 0 && j === 0 ? s.moveTo : s.lineTo).call(s, Math.cos(an) * rr, Math.sin(an) * rr); });
    }
    s.holes.push(new THREE.Path().absarc(0, 0, r * 0.18, 0, Math.PI * 2, true));
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; s.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.16, 0, Math.PI * 2, true)); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }); geo.translate(0, 0, -grosor / 2);
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m;
  }
  const muro = new THREE.Group(); muro.position.set(-6.9, 0, -7.4); muro.rotation.y = 0.4; fab.add(muro);
  caja(muro, 3.6, 2.45, 0.2, M.aceroOsc, 0, 1.22, -0.3);
  const g1 = engranaje(1.05, 14, 0.16, M.amarillo), g2 = engranaje(0.66, 9, 0.16, M.acero);
  g1.position.set(-0.45, 1.5, 0); g2.position.set(0.98, 0.65, 0.02); muro.add(g1, g2);
  [g1, g2].forEach(g => cilindro(muro, 0.12, 0.12, 0.3, M.cobre, g.position.x, g.position.y, 0, 16).rotation.x = Math.PI / 2);
  // lámparas industriales colgantes, cálidas
  const matFoco = new THREE.MeshStandardMaterial({ color: '#fff2d6', emissive: '#ffc56b', emissiveIntensity: 3.2 });
  const geoPantalla = new THREE.ConeGeometry(0.42, 0.32, 24, 1, true);
  const matPantalla = new THREE.MeshStandardMaterial({ color: '#2f3a35', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide });
  [[-3.7, 2.6, -2.6], [3.7, 2.6, -2.6]].forEach(([x, y, z], i) => {
    const cable = cilindro(fab, 0.012, 0.012, 6, M.goma, x, y + 3.15, z, 6); cable.castShadow = false;
    const p = new THREE.Mesh(geoPantalla, matPantalla); p.position.set(x, y, z); fab.add(p);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), matFoco); b.position.set(x, y - 0.13, z); fab.add(b);
    if (i < 2) { const l = new THREE.PointLight('#ffb35a', 5, 9, 1.6); l.position.set(x, y - 0.3, z); fab.add(l); }
  });
  // tablero digital de indicadores (KPI) al fondo, a la derecha
  const texKPI = texCanvas(1024, 576, (g, w, h) => {
    g.fillStyle = '#0d1116'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0b429'; g.fillRect(0, 0, w, 78);
    g.fillStyle = '#1d1b1a'; g.font = '800 44px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('LÍNEA 2 · PRODUCCIÓN EN VIVO', 32, 41);
    g.fillStyle = '#2ec27e'; g.beginPath(); g.arc(w - 46, 40, 16, 0, Math.PI * 2); g.fill();
    const kpis = [['CAPACIDAD', '1.200', 'u/h', '#ffd27a'], ['MERMA', '8', '%', '#ff8f6b'], ['COSTO', '0,42', 'US$', '#8fd3ff'], ['CALIDAD', '7', '/10', '#9cf0b0'], ['SEGURIDAD', '7', '/10', '#c9b2ff']];
    kpis.forEach(([n, v, u, c], i) => {
      const big = i < 3, cw = big ? (w - 64) / 3 : (w - 48) / 2, x = big ? 24 + i * (cw + 8) : 24 + (i - 3) * (cw + 0), y = big ? 98 : 360, ch = big ? 248 : 196;
      g.fillStyle = '#18202a'; g.fillRect(x, y, cw - 8, ch);
      g.fillStyle = '#9aa6b5'; g.font = '700 30px system-ui, sans-serif'; g.fillText(n, x + 22, y + 38);
      g.fillStyle = c; g.font = `800 ${big ? 104 : 84}px system-ui, sans-serif`; g.fillText(v, x + 20, y + (big ? 140 : 120));
      const vw = g.measureText(v).width; g.font = '700 36px system-ui, sans-serif'; g.fillStyle = '#c7cfda'; g.fillText(u, x + 34 + vw, y + (big ? 156 : 134));
      if (big) { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); for (let k = 0; k < 10; k++) g.lineTo(x + 22 + k * (cw - 60) / 9, y + 220 - Math.sin(k * 1.3 + i) * 14 - k * 2); g.stroke(); }
    });
  });
  const tablero = new THREE.Group(); tablero.position.set(7.0, 0, -6.6); tablero.rotation.y = -0.45; fab.add(tablero);
  caja(tablero, 3.95, 2.32, 0.2, M.aceroOsc, 0, 1.3, -0.12);
  const pantKPI = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 2.11), new THREE.MeshBasicMaterial({ map: texKPI, color: '#d8d8d8' }));
  pantKPI.position.set(0, 1.3, 0.0); tablero.add(pantKPI);
  [-1.6, 1.6].forEach(x => caja(tablero, 0.14, 0.3, 0.14, M.aceroOsc, x, 0.22, -0.12));
  // líneas de seguridad en el piso
  const matLinea = new THREE.MeshBasicMaterial({ color: '#c9962a', transparent: true, opacity: 0.55, depthWrite: false });
  [-3.0, -4.4].forEach(z => { const l = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.08), matLinea); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.012, z); fab.add(l); });

  animEscena.fabrica = t => {
    cintas.forEach(c => {
      c.tex.offset.x = -c.dir * t * 0.35;
      c.barras.forEach((b, i) => { const f = ((t * 0.42 / c.L) + i / c.barras.length) % 1; b.position.x = c.x0 + (c.dir > 0 ? f : 1 - f) * c.L; });
    });
    liquido.rotation.z = -t * 0.25;
    chorro.scale.x = chorro.scale.z = 1 + Math.sin(t * 7) * 0.06;
    g1.rotation.z = t * 0.35; g2.rotation.z = -t * 0.35 * 14 / 9 + 0.2;
  };
}

// ---------- escena: hackathon ----------
{
  const hk = new THREE.Group(); hk.visible = false; scene.add(hk); escenas.hackathon = hk;
  const M = {
    tarima: new THREE.MeshStandardMaterial({ color: '#1d1a36', roughness: 0.32, metalness: 0.35 }),
    tarimaTop: new THREE.MeshStandardMaterial({ color: '#2a2648', roughness: 0.5, metalness: 0.2 }),
    negro: new THREE.MeshStandardMaterial({ color: '#121220', roughness: 0.6, metalness: 0.3 }),
    mesa: new THREE.MeshStandardMaterial({ color: '#e9e6f2', roughness: 0.45 }),
    pata: new THREE.MeshStandardMaterial({ color: '#3a3656', roughness: 0.4, metalness: 0.6 }),
    silla: new THREE.MeshStandardMaterial({ color: '#4a37b8', roughness: 0.55 }),
    gris: new THREE.MeshStandardMaterial({ color: '#b9bccb', roughness: 0.35, metalness: 0.7 }),
    ledCian: new THREE.MeshStandardMaterial({ color: '#0d1020', emissive: '#4fd8ff', emissiveIntensity: 1.6 }),
    ledMorado: new THREE.MeshStandardMaterial({ color: '#0d1020', emissive: '#a77bff', emissiveIntensity: 1.6 }),
  };
  // escenario con podio bajo (arriba en LONA_Y)
  const SZ = -0.35, SW = 9.4, SD = 4.0;
  caja(hk, SW, LONA_Y - 0.06, SD, M.tarima, 0, (LONA_Y - 0.06) / 2, SZ);
  caja(hk, SW - 0.3, 0.06, SD - 0.3, M.tarimaTop, 0, LONA_Y - 0.03, SZ);
  caja(hk, SW, 0.035, 0.035, M.ledCian, 0, LONA_Y - 0.06, SZ + SD / 2 + 0.01, false);
  caja(hk, SW, 0.02, 0.02, M.ledMorado, 0, 0.03, SZ + SD / 2 + 0.01, false);
  // aros de luz donde se para cada aprendiz
  [-1, 1].forEach(s => {
    const aroP = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), s < 0 ? M.ledCian : M.ledMorado);
    aroP.rotation.x = -Math.PI / 2; aroP.position.set(s * 1.95, LONA_Y + 0.004, SZ); hk.add(aroP);
  });
  // pantalla LED grande
  const texPantalla = texCanvas(2048, 400, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2b1870'); gr.addColorStop(0.5, '#132a78'); gr.addColorStop(1, '#4a1468'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,170,255,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.lineWidth = 10; [[230, 270, 95, '#4fd8ff'], [1830, 120, 70, '#ff7ad9'], [1700, 300, 36, '#a77bff'], [380, 95, 30, '#ff7ad9']].forEach(([x, y, r, c]) => { g.strokeStyle = c; g.globalAlpha = 0.55; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); });
    g.globalAlpha = 0.5; g.strokeStyle = '#4fd8ff'; g.beginPath(); g.moveTo(1490, 345); g.lineTo(1570, 215); g.lineTo(1650, 345); g.closePath(); g.stroke();
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 56px ui-monospace, Menlo, monospace'; g.fillStyle = 'rgba(79,216,255,.75)'; g.fillText('</>', 520, 300);
    g.shadowColor = 'rgba(200,170,255,.9)'; g.shadowBlur = 40;
    const gt = g.createLinearGradient(0, 70, 0, 220); gt.addColorStop(0, '#ffffff'); gt.addColorStop(1, '#cdb8ff'); g.fillStyle = gt;
    g.font = '900 150px system-ui, -apple-system, sans-serif'; g.fillText('HACKATHON', w / 2, 145);
    g.shadowBlur = 0; g.font = '700 44px system-ui, sans-serif'; g.fillStyle = '#9fe6ff'; g.fillText('DEMO DAY  ·  2026', w / 2, 258);
  });
  const PANT_Z = -6.0, PANT_W = 12.4, PANT_H = PANT_W * 400 / 2048, PANT_Y = 0.3 + PANT_H / 2;
  caja(hk, PANT_W + 0.35, PANT_H + 0.35, 0.3, M.negro, 0, PANT_Y, PANT_Z - 0.18);
  const pantalla = new THREE.Mesh(new THREE.PlaneGeometry(PANT_W, PANT_H), new THREE.MeshBasicMaterial({ map: texPantalla, color: '#e0e0e0' }));
  pantalla.position.set(0, PANT_Y, PANT_Z); hk.add(pantalla);
  const barrido = new THREE.Mesh(new THREE.PlaneGeometry(0.9, PANT_H), new THREE.MeshBasicMaterial({ map: texCanvas(64, 4, (g, w) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(190,210,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 4); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  barrido.position.set(0, PANT_Y, PANT_Z + 0.01); hk.add(barrido);
  [-1, 1].forEach(s => caja(hk, 0.3, 0.55, 0.3, M.negro, s * (PANT_W / 2 - 0.6), 0.27, PANT_Z - 0.18));

  // mesas de equipos con laptops encendidas a los lados
  const texCodigo = texCanvas(256, 160, (g, w, h) => {
    g.fillStyle = '#0e1430'; g.fillRect(0, 0, w, h); const cs = ['#4fd8ff', '#ff7ad9', '#a77bff', '#9cf0b0', '#ffd27a'];
    for (let i = 0; i < 9; i++) { g.fillStyle = cs[i % cs.length]; g.globalAlpha = 0.85; g.fillRect(14 + (i % 3) * 18, 14 + i * 15, 40 + ((i * 37) % 120), 7); }
  });
  const matPantLap = new THREE.MeshBasicMaterial({ map: texCodigo, color: '#c8c8c8' });
  const geoPantLap = new THREE.PlaneGeometry(0.52, 0.33);
  function laptop(padre, x, z) {
    const lp = new THREE.Group(); lp.position.set(x, 0.79, z); padre.add(lp);
    caja(lp, 0.56, 0.025, 0.38, M.gris, 0, 0.012, 0.05);
    const tapa = new THREE.Group(); tapa.position.set(0, 0.02, -0.14); tapa.rotation.x = -0.25; lp.add(tapa);
    caja(tapa, 0.56, 0.36, 0.02, M.gris, 0, 0.18, -0.012);
    const sc = new THREE.Mesh(geoPantLap, matPantLap); sc.position.set(0, 0.18, 0.001); tapa.add(sc);
  }
  function mesaEquipo(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; hk.add(g);
    caja(g, 2.0, 0.06, 0.8, M.mesa, 0, 0.76, 0);
    [[-0.92, -0.34], [0.92, -0.34], [-0.92, 0.34], [0.92, 0.34]].forEach(([px, pz]) => caja(g, 0.05, 0.73, 0.05, M.pata, px, 0.365, pz));
    caja(g, 1.9, 0.3, 0.02, M.silla, 0, 0.55, -0.39, false);
    // las pantallas miran hacia la cámara: el brillo de las laptops se ve desde la sala
    laptop(g, -0.48, -0.02); laptop(g, 0.48, -0.02);
  }
  mesaEquipo(-6.2, -1.3, 0.55); mesaEquipo(-6.8, -4.0, 0.45);
  mesaEquipo(6.2, -1.3, -0.55); mesaEquipo(6.8, -4.0, -0.45);

  // mesa del jurado al frente, con tres sillas y letreros
  const jurado = new THREE.Group(); jurado.position.set(0, 0, 3.25); hk.add(jurado);
  caja(jurado, 6.2, 0.07, 0.85, M.negro, 0, 0.74, 0);
  caja(jurado, 6.1, 0.55, 0.04, M.tarima, 0, 0.42, -0.38);
  caja(jurado, 6.1, 0.025, 0.025, M.ledMorado, 0, 0.7, -0.41, false);
  [-2.9, 2.9].forEach(x => caja(jurado, 0.06, 0.72, 0.7, M.pata, x, 0.36, 0));
  [['Inversionista', '#ffd27a'], ['Experta técnica', '#4fd8ff'], ['Usuaria', '#ff7ad9']].forEach(([n, c], i) => {
    const x = (i - 1) * 2.05;
    const tex = texCanvas(512, 128, (g, w, h) => { g.fillStyle = '#f7f5ff'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, h - 18, w, 18); g.fillStyle = '#15122b'; g.font = '800 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 - 8); });
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.29), new THREE.MeshBasicMaterial({ map: tex, color: '#c4c2d0' }));
    // el letrero mira hacia la cámara (lado del público) para que se lea
    letrero.position.set(x, 0.93, 0.18); letrero.rotation.x = -0.32; jurado.add(letrero);
    caja(jurado, 1.15, 0.29, 0.02, M.negro, x, 0.925, 0.165, false).rotation.x = -0.32;
    // silla del juez (detrás de la mesa, hacia la cámara)
    caja(jurado, 0.55, 0.07, 0.5, M.silla, x, 0.48, 0.85);
    caja(jurado, 0.55, 0.42, 0.06, M.silla, x, 0.76, 1.1);
    cilindro(jurado, 0.035, 0.035, 0.45, M.pata, x, 0.23, 0.85, 8);
    // vaso de agua
    cilindro(jurado, 0.05, 0.04, 0.14, new THREE.MeshPhysicalMaterial({ color: '#dfe8ff', transmission: 0.9, roughness: 0.05, transparent: true, opacity: 0.6 }), x + 0.75, 0.85, -0.05, 12);
  });

  // focos del escenario con conos de luz suaves (aditivos)
  const texCono = texCanvas(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const conos = [];
  [[-1.95, '#8fd8ff', -3.4], [1.95, '#c4a6ff', 3.4]].forEach(([tx, c, ax]) => {
    const tope = new THREE.Vector3(ax, 5.4, -1.6), objetivo = new THREE.Vector3(tx, LONA_Y, SZ);
    const dirV = new THREE.Vector3().subVectors(tope, objetivo), largo = dirV.length();
    const cono = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1.05, largo, 40, 1, true), new THREE.MeshBasicMaterial({ color: c, map: texCono, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cono.position.copy(tope).add(objetivo).multiplyScalar(0.5); cono.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirV.normalize()); cono.renderOrder = 2; hk.add(cono); conos.push(cono);
    const sp = new THREE.SpotLight(c, 16, 14, 0.32, 0.7, 1.4); sp.position.copy(tope); sp.target.position.copy(objetivo); hk.add(sp, sp.target);
    const lamp = cilindro(hk, 0.16, 0.2, 0.35, M.negro, tope.x, tope.y, tope.z, 16); lamp.quaternion.copy(cono.quaternion);
  });
  // charcos de luz de colores en el piso
  [[-7, -2.6, '#4fd8ff'], [7, -2.6, '#a77bff']].forEach(([x, z, c]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ color: c, map: texturaRadial('255,255,255', '255,255,255', 0.22, 0), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); hk.add(m); });

  animEscena.hackathon = t => {
    barrido.position.x = ((t * 0.12) % 1.2 - 0.6) * PANT_W * 1.1;
    conos.forEach((c, i) => { c.material.opacity = 0.14 + Math.sin(t * 1.3 + i * 2) * 0.025; });
  };
}

// ---------- cambio de escena: muestra un grupo y ajusta luces, niebla y fondo ----------
const matPared = pared.material, matZocalo = zocalo.material, matPiso = piso.material, matLuzPiso = luzPiso.material;
const ajustes = escena => ({
  fondo: escena.background.getHexString(), hemiCielo: hemi.color.getHexString(), hemiSuelo: hemi.groundColor.getHexString(), hemiI: hemi.intensity,
  sol: sol.color.getHexString(), solI: sol.intensity, foco: foco.color.getHexString(), focoI: foco.intensity, relleno: relleno.color.getHexString(), rellenoI: relleno.intensity,
  contraluz: contraluz.color.getHexString(), contraluzI: contraluz.intensity, pared: matPared.color.getHexString(), panel: matPanel.color.getHexString(), zocalo: matZocalo.color.getHexString(),
  piso: matPiso.color.getHexString(), luzPiso: matLuzPiso.color.getHexString(), expo: renderer.toneMappingExposure, bloom: bloom.strength, niebla: [scene.fog.near, scene.fog.far],
});
const AJUSTES = {
  fabrica: { fondo: '2a1c14', hemiCielo: 'ffcf9a', hemiSuelo: '1a0f08', hemiI: 0.22, sol: 'ffdcb0', solI: 1.35, foco: 'ffc887', focoI: 12, relleno: 'ffd1a1', rellenoI: 0.6,
    contraluz: 'ff9d5c', contraluzI: 0.8, pared: '2e2219', panel: '3d2d22', zocalo: '4d3727', piso: '2b231d', luzPiso: 'ffc890', expo: 0.66, bloom: 0.3, niebla: [24, 48] },
  hackathon: { fondo: '0f0b22', hemiCielo: '9a8cff', hemiSuelo: '05040c', hemiI: 0.14, sol: 'dcd6ff', solI: 1.1, foco: 'cdbcff', focoI: 10, relleno: 'a9c8ff', rellenoI: 0.55,
    contraluz: '7a5cff', contraluzI: 1.2, pared: '17132c', panel: '231c40', zocalo: '2b2252', piso: '15122b', luzPiso: 'b9a6ff', expo: 0.64, bloom: 0.36, niebla: [24, 48] },
};
function aplicarAjustes(a) {
  scene.background.set('#' + a.fondo); scene.fog.color.set('#' + a.fondo); scene.fog.near = a.niebla[0]; scene.fog.far = a.niebla[1];
  hemi.color.set('#' + a.hemiCielo); hemi.groundColor.set('#' + a.hemiSuelo); hemi.intensity = a.hemiI;
  sol.color.set('#' + a.sol); sol.intensity = a.solI; foco.color.set('#' + a.foco); foco.intensity = a.focoI;
  relleno.color.set('#' + a.relleno); relleno.intensity = a.rellenoI; contraluz.color.set('#' + a.contraluz); contraluz.intensity = a.contraluzI;
  matPared.color.set('#' + a.pared); matPanel.color.set('#' + a.panel); matZocalo.color.set('#' + a.zocalo); matPiso.color.set('#' + a.piso); matLuzPiso.color.set('#' + a.luzPiso);
  renderer.toneMappingExposure = a.expo; bloom.strength = a.bloom;
}
function cambiarEscena(id) {
  if (!escenas[id]) id = 'ring';
  if (!AJUSTES.ring) AJUSTES.ring = ajustes(scene); // la primera vez guarda el ring tal cual está
  Object.entries(escenas).forEach(([k, g]) => { g.visible = k === id; });
  aplicarAjustes(AJUSTES[id]); escenaActual = id;
}

// ---------- aprendices (modelo en personajes3d.js) ----------
const POS = { A: -1.95, B: 1.95 };
const ESC_P = 1.2;
const luchadores = { A: null, B: null };
const sombras = { A: null, B: null };
const texSombra = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 64, 0, 128, 64, 128); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.5, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.setTransform(1, 0, 0, 0.5, 0, 32); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(cv); })();
function colocar(lado, op) {
  if (luchadores[lado]) scene.remove(luchadores[lado]);
  const g = crearAprendizConModelo(op, op.nombre); g.scale.setScalar(ESC_P); g.position.set(POS[lado], LONA_Y, -0.35); g.rotation.y = lado === 'A' ? 0.38 : -0.38;
  g.userData.lado = lado; g.userData.x = POS[lado]; luchadores[lado] = g; scene.add(g);
  if (sombras[lado]) scene.remove(sombras[lado]);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.7 * ESC_P, 1.25 * ESC_P), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: 0.9 }));
  sh.rotation.x = -Math.PI / 2; sh.rotation.z = Math.atan2(0.91, 0.42); sh.renderOrder = 1; sombras[lado] = sh; scene.add(sh);
}

// ---------- brillo (bloom) ----------
// MSAA en el render target: sin esto el composer pierde el antialias y todo se ve borroso
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
composer.addPass(new RenderPass(scene, camara));
const bloom = new UnrealBloomPass(new THREE.Vector2(1024, 1024), 0.32, 0.22, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- etiquetas sobre la cabeza (puntaje y signos de emoción) ----------
const etiquetas = {};
['A', 'B'].forEach(l => { const e = document.createElement('div'); e.className = 'etq3d'; e.innerHTML = '<b class="tot"></b><span class="sig"></span>'; vista.appendChild(e); etiquetas[l] = e; });
const SIGNOS = { curioso: '?', confundido: '¿?', sorprendido: '!', dormido: 'z z', pensativo: '…', feliz: '✦', orgulloso: '✦' };

function tam() {
  const w = vista.clientWidth, h = vista.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); composer.setSize(w, h); camara.aspect = w / h;
  // en pantallas angostas la cámara se aleja para que entre el ring
  // en vez de alejar la cámara (se salía de la pared y un panel tapaba la vista), se abre el ángulo
  const asp = w / h, tBase = Math.tan(THREE.MathUtils.degToRad(11));
  const t = tBase * Math.max(1, (16 / 9) / asp) * (asp < 1.2 ? 0.8 : 1);
  camara.fov = THREE.MathUtils.radToDeg(2 * Math.atan(t));
  camara.position.set(0, CAM.y, CAM.z); camara.lookAt(MIRA); camara.updateProjectionMatrix();
}
new ResizeObserver(tam).observe(vista);
tam();

const reloj = new THREE.Clock(); const v3 = new THREE.Vector3();
function estadoDe(lado) {
  const el = document.getElementById(lado === 'A' ? 'lA' : 'lB'); const mini = el && el.querySelector('.mini');
  const c = el ? el.classList : { contains: () => false };
  return { ataca: c.contains('ataca'), recibe: c.contains('recibe'), gana: c.contains('gana'), pierde: c.contains('pierde'), espera: c.contains('esperando') || c.contains('pide'), total: c.contains('con-total'), emo: mini ? mini.getAttribute('data-emocion') : null, tot: (document.getElementById(lado === 'A' ? 'totA' : 'totB') || {}).textContent };
}
function animar() {
  requestAnimationFrame(animar);
  if (vista.classList.contains('oculto')) return;
  const t = reloj.getElapsedTime(), dt = Math.min(0.05, reloj.getDelta ? 0.016 : 0.016);
  ['A', 'B'].forEach(l => {
    const g = luchadores[l]; if (!g) return; const s = estadoDe(l), u = g.userData, dir = l === 'A' ? 1 : -1;
    const meta = s.ataca ? POS[l] + dir * 1.0 : s.recibe ? POS[l] - dir * 0.45 : POS[l];
    g.position.x += (meta - g.position.x) * 0.12;
    const sh = sombras[l]; if (sh) { sh.position.set(g.position.x - 0.47 * ESC_P, LONA_Y + 0.008, g.position.z + 1.02 * ESC_P); }
    let y = 0, rz = 0, sy = 1 + Math.sin(t * 2.2 + (l === 'A' ? 0 : 1.3)) * 0.02, esc = 1, ojoY = 1, ojoS = 1, ojoDy = 0;
    if (s.espera) y += Math.abs(Math.sin(t * 6)) * 0.22;
    if (s.ataca) { y += Math.abs(Math.sin(t * 9)) * 0.06; u.boca.scale.x = 1 + Math.abs(Math.sin(t * 14)) * 3; } else u.boca.scale.x += (1 - u.boca.scale.x) * 0.3;
    if (s.recibe) rz = -dir * 0.12;
    switch (s.emo) {
      case 'curioso': rz += dir * 0.2; break;
      case 'confundido': rz += Math.sin(t * 9) * 0.12; ojoY = 0.55; break;
      case 'sorprendido': ojoS = 1.35; break;
      case 'dormido': ojoY = 0.12; rz += dir * 0.08; y -= 0.03; break;
      case 'pensativo': ojoDy = 0.05; break;
      case 'feliz': case 'orgulloso': y += Math.abs(Math.sin(t * 5)) * 0.3; ojoY = 0.35; break;
    }
    if (s.gana) { esc = 1.12; y += Math.abs(Math.sin(t * 3)) * 0.12; }
    if (s.pierde) esc = 0.92;
    u.corona.visible = s.gana;
    u.corona.rotation.y = t * 1.2;
    u.piel.color.copy(u.colorBase); if (s.pierde) u.piel.color.lerp(new THREE.Color('#8a8f99'), 0.55);
    u.cuerpoG.position.y += (y / 1.5 - u.cuerpoG.position.y) * 0.35;
    u.cuerpoG.rotation.z += (rz - u.cuerpoG.rotation.z) * 0.15;
    u.cuerpoG.scale.set(esc, esc * sy, esc);
    u.ojos.scale.set(ojoS, ojoS * ojoY, ojoS); u.ojos.position.y = u.ojoY + ojoDy * 0.5;
    // etiqueta
    v3.set(g.position.x, g.position.y + (1.95 * esc + u.cuerpoG.position.y * 1.5) * ESC_P, g.position.z).project(camara);
    const e = etiquetas[l], w = vista.clientWidth, h = vista.clientHeight;
    e.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
    e.querySelector('.tot').textContent = s.total ? s.tot : ''; e.querySelector('.sig').textContent = SIGNOS[s.emo] || '';
    e.classList.toggle('gana', s.gana);
  });
  const anim = animEscena[escenaActual]; if (anim) anim(t);
  composer.render();
}

window.Arena3D = { _debug: () => ({ scene, camara, THREE }),
  luchadores(A, B) { colocar('A', A); colocar('B', B); },
  escena(id) { cambiarEscena(id); return escenaActual; },
  get escenaActual() { return escenaActual; },
};
document.body.classList.add('con-3d');
window.dispatchEvent(new Event('arena3d-lista'));
animar();

// Música y efectos de La Arena.
// Archivos CC0 en audio/ (ver audio/CREDITS.txt) mezclados con Web Audio: reverb por convolución
// (respuesta al impulso sintética), compresor de "pegamento", limitador final, ducking de la música
// bajo los efectos y capas que suben con la intensidad. Si un archivo no carga, suena la versión
// procedural de antes, así que nunca queda en silencio.
// API global: window.Sonido = { iniciar(), musica(escena), intensidad(0..1), parar(), sfx(nombre, ...),
//                               silencio(bool), estaSilenciado(), _estado() }
(() => {
  const RUTA = 'audio/';
  // Estilo minimalista (pedido de Diego): sin público de fondo, sin aplausos ni ovaciones; tonos suaves y limpios.
  const MINIMO = true;
  const ARCHIVOS = [
    'music_ring_a', 'music_ring_b', 'music_fabrica', 'music_hackathon',
    'amb_ring', 'amb_hackathon', 'amb_fabrica',
    'ooh_1', 'ooh_2', 'ooh_3', 'cheer', 'applause_big', 'applause_small',
    'bell_1', 'bell_3', 'whistle', 'riser', 'drumroll', 'crash', 'fanfare', 'hit_cine',
    'whoosh_1', 'whoosh_2', 'punch_000', 'punch_001', 'punch_002', 'soft_000', 'soft_001',
    'ui_click', 'ui_sube', 'ui_tecla',
  ];
  // Cada escena del catálogo usa uno de los tres mundos sonoros
  const MUNDO = { ring: 'ring', fabrica: 'fabrica', hackathon: 'hackathon', aula: 'fabrica', ciudad: 'hackathon', salud: 'hackathon', laboratorio: 'hackathon' };
  const AJUSTE = { music_ring_a: 1.35, music_ring_b: 1.1 };   // la orquesta pierde cuerpo con el filtro: un poco más
  const PISTAS = { ring: ['music_ring_a', 'music_ring_b'], fabrica: ['music_fabrica'], hackathon: ['music_hackathon'] };

  let ctx = null, master, mezcla, glue, limitador, medidor, musBus, musFiltro, musDuck, ambBus, ambDuck, sfxBus, revEnvio;
  let mudo = false, escena = 'ring', inten = 0.25, sonando = false, ronda = 0;
  const buf = {}, fallidos = [], pendientes = new Set();
  let pista = null;      // {nombre, src, g}
  let ambiente = null;   // {nombre, src, g}
  let redoble = null;    // {src, g, t}
  let picoMax = -120;
  try { mudo = localStorage.getItem('arena-mudo') === '1'; } catch (e) {}

  /* ---------- grafo ---------- */
  function iniciar() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = mudo ? 0 : 1;
    limitador = ctx.createDynamicsCompressor();
    limitador.threshold.value = -4; limitador.knee.value = 0; limitador.ratio.value = 20; limitador.attack.value = 0.001; limitador.release.value = 0.12;
    glue = ctx.createDynamicsCompressor(); glue.threshold.value = -14; glue.knee.value = 8; glue.ratio.value = 2.5; glue.attack.value = 0.01; glue.release.value = 0.25;
    mezcla = ctx.createGain(); mezcla.gain.value = 0.8;
    mezcla.connect(glue); glue.connect(limitador); limitador.connect(master); master.connect(ctx.destination);
    medidor = ctx.createAnalyser(); medidor.fftSize = 2048; limitador.connect(medidor);
    // reverb de sala (respuesta al impulso generada aquí)
    const rev = ctx.createConvolver(); rev.buffer = impulso(2.4, 2.6);
    const revVuelta = ctx.createGain(); revVuelta.gain.value = 0.55;
    revEnvio = ctx.createGain(); revEnvio.gain.value = 1; revEnvio.connect(rev); rev.connect(revVuelta); revVuelta.connect(mezcla);
    // música: filtro de intensidad → ducking
    musBus = ctx.createGain(); musBus.gain.value = 0;
    musFiltro = ctx.createBiquadFilter(); musFiltro.type = 'lowpass'; musFiltro.Q.value = 0.6; musFiltro.frequency.value = corte(inten);
    musDuck = ctx.createGain();
    musBus.connect(musFiltro); musFiltro.connect(musDuck); musDuck.connect(mezcla);
    // ambiente de público / máquinas
    ambBus = ctx.createGain(); ambBus.gain.value = 0; ambDuck = ctx.createGain();
    ambBus.connect(ambDuck); ambDuck.connect(mezcla);
    const ambRev = ctx.createGain(); ambRev.gain.value = 0.25; ambDuck.connect(ambRev); ambRev.connect(revEnvio);
    // efectos
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(mezcla);
    setInterval(medir, 50);
    cargar();
  }
  function impulso(seg, caida) {
    const n = Math.floor(ctx.sampleRate * seg), ir = ctx.createBuffer(2, n, ctx.sampleRate), pre = Math.floor(ctx.sampleRate * 0.012);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / ctx.sampleRate, env = Math.pow(1 - (i - pre) / (n - pre), caida) * Math.exp(-t * 1.2);
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.4 * t / seg);   // se oscurece al apagarse
        d[i] = lp * env;
      }
      // primeras reflexiones
      [0.017, 0.029, 0.041, 0.058, 0.073].forEach((s, k) => { const i = Math.floor(ctx.sampleRate * (s + c * 0.003)); if (i < n) d[i] += (0.5 - k * 0.07) * (k % 2 ? -1 : 1); });
    }
    return ir;
  }
  function medir() {
    if (!medidor) return; const a = new Float32Array(medidor.fftSize); medidor.getFloatTimeDomainData(a);
    let p = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > p) p = v; }
    const db = 20 * Math.log10(p + 1e-9); if (db > picoMax) picoMax = db;
  }
  const corte = v => 650 + Math.pow(v, 1.6) * 17000;

  /* ---------- carga perezosa ---------- */
  function cargar() {
    const prioridad = [...(PISTAS[MUNDO[escena] || 'ring']), 'amb_' + (MUNDO[escena] || 'ring')];
    const orden = [...prioridad, ...ARCHIVOS.filter(n => !prioridad.includes(n))];
    orden.forEach(n => {
      pendientes.add(n);
      fetch(RUTA + n + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((ok, mal) => { const p = ctx.decodeAudioData(ab, ok, mal); if (p && p.catch) p.catch(mal); }))
        .then(b => { buf[n] = b; pendientes.delete(n); if (n.startsWith('music_') || n.startsWith('amb_')) actualizar(); })
        .catch(() => { pendientes.delete(n); fallidos.push(n); });
    });
  }

  /* ---------- utilidades ---------- */
  const ahora = () => ctx.currentTime;
  const azar = (a, b) => a + Math.random() * (b - a);
  const uno = arr => arr[Math.floor(Math.random() * arr.length)];
  // reproduce un buffer cargado; devuelve {src, g} o null si no existe
  function tocar(nombre, o = {}) {
    const b = buf[nombre]; if (!b) return null;
    const t = ahora() + (o.retraso || 0), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.playbackRate.value = o.vel || 1;
    if (o.bucle) { src.loop = true; if (o.desde != null) { src.loopStart = o.desde; src.loopEnd = o.hasta || b.duration; } }
    g.gain.value = o.vol == null ? 1 : o.vol;
    let salida = g;
    if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); salida = p; }
    src.connect(g); salida.connect(o.bus || sfxBus);
    if (o.rev) { const s = ctx.createGain(); s.gain.value = o.rev; salida.connect(s); s.connect(revEnvio); }
    src.start(t, o.inicio || 0); return { src, g };
  }
  function soltar(v, seg = 0.5) {
    if (!v) return; const t = ahora();
    v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0.0001, t + seg);
    try { v.src.stop(t + seg + 0.05); } catch (e) {}
  }
  // baja la música (y un poco el público) para que se oiga el efecto
  function duck(nivel, sostener = 0.3, soltarSeg = 0.8, ambTambien = 0.8) {
    const t = ahora();
    [[musDuck, nivel], [ambDuck, Math.max(nivel, ambTambien)]].forEach(([n, v]) => {
      n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t);
      n.gain.linearRampToValueAtTime(v, t + 0.04); n.gain.setValueAtTime(v, t + 0.04 + sostener); n.gain.linearRampToValueAtTime(1, t + 0.04 + sostener + soltarSeg);
    });
  }
  // el público se emociona un momento
  function oleada(cuanto = 1.8, seg = 1.6) {
    if (!ambiente) return; const t = ahora(), base = volAmb();
    ambBus.gain.cancelScheduledValues(t); ambBus.gain.setValueAtTime(ambBus.gain.value, t);
    ambBus.gain.linearRampToValueAtTime(base * cuanto, t + 0.12); ambBus.gain.setTargetAtTime(base, t + 0.4, seg / 3);
  }
  function sub(t0, vol = 0.6, f0 = 95, f1 = 38) {   // capa sub de los golpes
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ahora() + t0; o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.22);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.4);
  }

  /* ---------- música por capas ---------- */
  const mundo = () => MUNDO[escena] || 'ring';
  const volMus = () => 0.6 + 0.35 * inten;
  const volAmb = () => (mundo() === 'fabrica' ? 0.12 : 0.16) + 0.3 * inten;
  function pistaDeseada() {
    const ps = PISTAS[mundo()]; if (ps.length < 2) return ps[0];
    if (pista && pista.nombre === ps[1]) return inten < 0.6 ? ps[0] : ps[1];   // histéresis
    return inten >= 0.75 ? ps[1] : ps[0];
  }
  function actualizar() {
    if (!ctx || !sonando) return;
    const t = ahora();
    // pista: cambio con fundido cruzado
    const quiero = pistaDeseada();
    if (buf[quiero] && (!pista || pista.nombre !== quiero)) {
      const vieja = pista; procParar();
      const nueva = tocar(quiero, { bus: musBus, bucle: true, vol: 0.0001 });
      if (nueva) { nueva.nombre = quiero; nueva.g.gain.setValueAtTime(0.0001, t); nueva.g.gain.exponentialRampToValueAtTime(AJUSTE[quiero] || 1, t + (vieja ? 2.2 : 1.2)); pista = nueva; }
      if (vieja) soltar(vieja, 2.4);
    } else if (!buf[quiero] && !pista) procIniciar();   // aún cargando o falló: música procedural
    // ambiente de la escena
    const amb = 'amb_' + mundo();
    if (!MINIMO && buf[amb] && (!ambiente || ambiente.nombre !== amb)) {
      const viejo = ambiente; const a = tocar(amb, { bus: ambBus, bucle: true, inicio: azar(0, 8) });
      if (a) { a.nombre = amb; ambiente = a; } if (viejo) soltar(viejo, 2);
    }
    musBus.gain.cancelScheduledValues(t); musBus.gain.setTargetAtTime(volMus(), t, 0.5);
    ambBus.gain.cancelScheduledValues(t); ambBus.gain.setTargetAtTime(ambiente ? volAmb() : 0, t, 0.8);
    musFiltro.frequency.cancelScheduledValues(t); musFiltro.frequency.setTargetAtTime(corte(inten), t, 0.6);
    // la fábrica acelera un poquito en la ronda final
    if (pista && mundo() === 'fabrica') pista.src.playbackRate.setTargetAtTime(1 + Math.max(0, inten - 0.6) * 0.15, t, 1.5);
  }
  function musica(nuevaEscena) {
    iniciar(); if (!ctx) return;
    const antes = mundo();
    if (nuevaEscena) escena = MUNDO[nuevaEscena] ? nuevaEscena : 'ring';
    if (!sonando) {   // combate nuevo: ronda 0, sin ducking colgado de un veredicto anterior
      ronda = 0; pararRedoble(); const t = ahora();
      [musDuck, ambDuck].forEach(n => { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(1, t, 0.2); });
    }
    sonando = true;
    if (antes !== mundo() && pista) { soltar(pista, 1.8); pista = null; }
    actualizar();
  }
  function intensidad(v) { inten = Math.max(0, Math.min(1, v)); if (ctx) actualizar(); }
  function parar(suave = true) {
    if (!ctx) return; sonando = false; const s = suave ? 3 : 0.15;
    soltar(pista, s); pista = null; soltar(ambiente, s + 2); ambiente = null; procParar(suave);
  }

  /* ---------- respaldo procedural (la versión anterior) ---------- */
  const ESTILOS = {
    ring:      { bpm: 112, raiz: 45, escala: [0, 3, 5, 7, 10], onda: 'square',   pad: 'sawtooth', progresion: [0, 5, 3, 7] },
    fabrica:   { bpm: 100, raiz: 48, escala: [0, 2, 4, 7, 9],  onda: 'triangle', pad: 'triangle', progresion: [0, 7, 9, 5] },
    hackathon: { bpm: 122, raiz: 50, escala: [0, 2, 3, 7, 10], onda: 'sawtooth', pad: 'sine',     progresion: [0, 8, 3, 10] },
  };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  let timer = null, paso = 0, siguiente = 0, procBus = null;
  function procIniciar() {
    if (timer) return; procBus = ctx.createGain(); procBus.gain.value = 0.8; procBus.connect(musBus);
    siguiente = ahora() + 0.05; paso = 0; timer = setInterval(programar, 60);
  }
  function procParar(suave) {
    if (!timer) return; const t = timer, b = procBus; timer = null; procBus = null;
    b.gain.setTargetAtTime(0, ahora(), suave ? 0.4 : 0.05); setTimeout(() => { clearInterval(t); b.disconnect(); }, suave ? 1500 : 200);
  }
  function nota(dest, f, t, dur, tipo, vol, ataque = 0.005, filtro = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tipo; o.frequency.value = f;
    let salida = o;
    if (filtro) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = filtro; o.connect(lp); salida = lp; }
    salida.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function ruido(dest, t, dur, vol, tipoFiltro = 'highpass', fFiltro = 6000) {
    const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = tipoFiltro; f.frequency.value = fFiltro;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t); s.stop(t + dur);
  }
  function bombo(dest, t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.32);
  }
  function programar() {
    if (!procBus) return;
    const bus = procBus, E = ESTILOS[mundo()] || ESTILOS.ring, dur16 = 60 / E.bpm / 4;
    while (siguiente < ahora() + 0.25) {
      const t = siguiente, s = paso % 16, compas = Math.floor(paso / 16) % 4, acorde = E.raiz + E.progresion[compas];
      if (s === 0) [0, 7, 12].forEach((iv, k) => nota(bus, hz(acorde + iv), t, dur16 * 16, E.pad, 0.035 - k * 0.008, 0.25, 900));
      if (s % 4 === 0) nota(bus, hz(acorde - 12), t, dur16 * 3, 'triangle', 0.13, 0.01, 500);
      if (inten > 0.15 && s % 4 === 0) bombo(bus, t, 0.35 + inten * 0.35);
      if (inten > 0.35 && (s === 4 || s === 12)) ruido(bus, t, 0.12, 0.10 + inten * 0.08, 'bandpass', 1800);
      if (inten > 0.25 && s % 2 === 1) ruido(bus, t, 0.035, 0.03 + inten * 0.05, 'highpass', 8000);
      const densidad = inten > 0.7 ? 1 : inten > 0.45 ? 2 : 4;
      if (s % densidad === 0) {
        const grado = E.escala[(s * 3 + compas * 2) % E.escala.length];
        nota(bus, hz(acorde + 12 + grado + (s > 8 && inten > 0.6 ? 12 : 0)), t, dur16 * 1.6, E.onda, 0.03 + inten * 0.035, 0.004, 2200 + inten * 2500);
      }
      siguiente += dur16; paso++;
    }
  }
  const PROC = {
    click() { nota(sfxBus, 880, ahora(), 0.06, 'sine', 0.12); },
    tecla() { ruido(sfxBus, ahora(), 0.015, 0.03, 'highpass', 5000); },
    sube() { const t = ahora(); [0, 4, 7, 12].forEach((iv, k) => nota(sfxBus, hz(72 + iv), t + k * 0.07, 0.18, 'sine', 0.1)); },
    gong() { const t = ahora(); [110, 165.8, 221, 277].forEach((f, k) => nota(sfxBus, f, t, 2.2 - k * 0.3, 'sine', 0.22 - k * 0.04, 0.005)); ruido(sfxBus, t, 0.4, 0.08, 'bandpass', 900); },
    campana() { const t = ahora(); [0, 0.18, 0.36].forEach(d => { nota(sfxBus, 1320, t + d, 0.5, 'sine', 0.22); nota(sfxBus, 2640, t + d, 0.3, 'sine', 0.06); }); },
    embestida() { ruido(sfxBus, ahora(), 0.25, 0.1, 'bandpass', 2500); },
    golpe(v = 0.6) { sub(0, 0.5 * v + 0.2, 220, 55); ruido(sfxBus, ahora(), 0.09, 0.25 * v + 0.05, 'lowpass', 3000); },
    redoble() { const t = ahora(); for (let i = 0; i < 26; i++) ruido(sfxBus, t + i * 0.055, 0.05, 0.04 + i * 0.006, 'bandpass', 1500); },
    victoria() { const t = ahora(); const m = [60, 64, 67, 72, 67, 72, 76]; m.forEach((n, k) => { nota(sfxBus, hz(n), t + k * 0.13, k === m.length - 1 ? 1.2 : 0.2, 'square', 0.09, 0.005, 3000); nota(sfxBus, hz(n - 12), t + k * 0.13, 0.25, 'triangle', 0.08); }); },
    aplausos() { const t = ahora(); for (let i = 0; i < 70; i++) ruido(sfxBus, t + Math.random() * 2.4, 0.03 + Math.random() * 0.03, 0.05 + Math.random() * 0.05, 'bandpass', 1200 + Math.random() * 2500); },
  };

  /* ---------- efectos ---------- */
  function pararRedoble(seg = 0.06) { if (pulso) { clearTimeout(pulso); pulso = null; } if (redoble) { clearTimeout(redoble.t); soltar(redoble, seg); redoble = null; } }
  // sting de empate: dos notas de metal "¿eh?" con reverb (no hay archivo)
  function stingEmpate() {
    const t = ahora() + 0.15;
    [[67, 0, 0.32], [66, 0.34, 0.9]].forEach(([n, d, dur]) => [0, 7, 12].forEach((iv, k) => {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = hz(n + iv - 12); o.detune.value = azar(-6, 6);
      f.type = 'lowpass'; f.frequency.setValueAtTime(600, t + d); f.frequency.linearRampToValueAtTime(2400, t + d + 0.08); f.frequency.setTargetAtTime(900, t + d + 0.1, dur / 2);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.07 - k * 0.015, t + d + 0.03); g.gain.setTargetAtTime(0.0001, t + d + dur * 0.6, dur / 4);
      s.gain.value = 0.5; o.connect(f); f.connect(g); g.connect(sfxBus); g.connect(s); s.connect(revEnvio); o.start(t + d); o.stop(t + d + dur + 1);
    }));
  }
  // campanita limpia: seno + parcial suave, ataque corto y cola larga con un poco de sala
  function campanita(notas, o = {}) {
    const t0 = ahora() + (o.retraso || 0), vol = o.vol || 0.12, paso = o.paso == null ? 0.11 : o.paso, dur = o.dur || 1.4;
    notas.forEach((n, i) => {
      const t = t0 + i * paso, f = hz(n);
      [[1, 1], [2.0, 0.18], [3.01, 0.05]].forEach(([mult, a]) => {
        const osc = ctx.createOscillator(), g = ctx.createGain(), r = ctx.createGain(); osc.type = 'sine'; osc.frequency.value = f * mult;
        const d = dur / (mult * 0.8);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        r.gain.value = o.rev == null ? 0.18 : o.rev; osc.connect(g); g.connect(sfxBus); g.connect(r); r.connect(revEnvio); osc.start(t); osc.stop(t + d + 0.05);
      });
    });
  }
  function pop(f0 = 900, f1 = 420, vol = 0.07) {   // "pop" corto y redondo para los impactos
    const t = ahora(), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.15);
  }
  let pulso = null;
  const SFX_MIN = {
    click() { return tocar('ui_click', { vol: 0.35 }) || true; },
    tecla() { return tocar('ui_tecla', { vol: 0.12, vel: azar(0.95, 1.05) }) || true; },
    sube() { campanita([79, 84], { vol: 0.08, paso: 0.07, dur: 0.6 }); return true; },
    // inicio de ronda: dos o tres notas que suben (la ronda final, una más)
    gong() { ronda++; campanita(ronda >= 3 ? [72, 76, 79, 84] : [72, 79], { vol: 0.13, paso: 0.12, dur: 1.6 }); duck(0.7, 0.3, 0.8); return true; },
    // tiempo fuera: doble tic suave
    campana() { campanita([88, 88], { vol: 0.09, paso: 0.16, dur: 0.5, rev: 0.1 }); duck(0.5, 1, 1.5); return true; },
    // ataque: soplo corto y discreto
    embestida() { return tocar('whoosh_2', { vol: 0.28, vel: azar(1.0, 1.15), pan: azar(-0.2, 0.2), rev: 0.06 }) || true; },
    // impacto: golpe blando + pop redondo, sin público
    golpe(v = 0.6) {
      v = Math.max(0.2, Math.min(1, v));
      tocar(uno(['soft_000', 'soft_001']), { vol: 0.22 + v * 0.18, vel: azar(0.95, 1.1), rev: 0.08 });
      pop(760 + v * 300, 380, 0.05 + v * 0.04); sub(0, 0.12 + v * 0.12, 120, 50); duck(0.8, 0.1, 0.4);
      return true;
    },
    // veredicto: pulso suave que se acelera hasta el resultado (máx. 14 s)
    redoble() {
      pararRedoble(); let k = 0; const inicio = Date.now();
      const tic = () => { if (Date.now() - inicio > 14000) { pulso = null; return; }
        campanita([k % 2 ? 76 : 79], { vol: 0.045, dur: 0.25, rev: 0.05 }); k++; pulso = setTimeout(tic, Math.max(140, 520 - k * 22)); };
      tic(); const t = ahora(); musDuck.gain.cancelScheduledValues(t); musDuck.gain.setTargetAtTime(0.4, t, 0.3);
      return true;
    },
    // ganador: arpegio limpio que sube y queda sonando
    victoria() { pararRedoble(); campanita([72, 76, 79, 84, 88], { vol: 0.13, paso: 0.09, dur: 2.4, rev: 0.28 }); sub(0, 0.15, 70, 40); duck(0.45, 1.5, 2); return true; },
    // empate: dos notas neutras
    empate() { pararRedoble(); campanita([76, 74], { vol: 0.11, paso: 0.22, dur: 1.4 }); duck(0.5, 1.2, 1.5); return true; },
    aplausos() { campanita([79, 84, 88], { vol: 0.09, paso: 0.08, dur: 1.6 }); return true; },
  };
  const SFX = {
    click() { return tocar('ui_click', { vol: 0.6 }); },
    tecla() { return tocar('ui_tecla', { vol: 0.25, vel: azar(0.9, 1.1) }); },
    sube() { return tocar('ui_sube', { vol: 0.7, rev: 0.2 }); },
    // inicio de ronda: campana del ring / silbato de la fábrica / riser del hackathon, + stinger
    gong() {
      ronda++; const m = mundo(), final = ronda >= 3;
      let ok;
      if (m === 'fabrica') { ok = tocar('whistle', { vol: 0.7, rev: 0.35 }); tocar('soft_000', { vol: 0.5, retraso: 0.05 }); }
      else if (m === 'hackathon') { ok = tocar('riser', { vol: 0.65, rev: 0.3 }); if (ok) { tocar('punch_002', { vol: 0.45, vel: 0.7, retraso: 2.75, rev: 0.4 }); sub(2.75, 0.5); } }
      else { ok = tocar('bell_1', { vol: 0.95, rev: 0.45 }); setTimeout(oleada, 150, 2.2, 2.5); }
      if (!ok) return null;
      tocar('hit_cine', { vol: final ? 0.7 : 0.38, rev: 0.25, retraso: m === 'hackathon' ? 2.7 : 0 });
      duck(final ? 0.45 : 0.65, 0.6, 1.4);
      return ok;
    },
    // tiempo fuera
    campana() {
      const ok = mundo() === 'fabrica' ? tocar('whistle', { vol: 0.65, vel: 1.25, rev: 0.3 }) : tocar('bell_3', { vol: 0.9, rev: 0.4 });
      if (ok) duck(0.4, 1.2, 2);
      return ok;
    },
    // ataque
    embestida() {
      const ok = tocar(uno(['whoosh_1', 'whoosh_2']), { vol: 0.85, vel: azar(0.82, 1.12), pan: azar(-0.4, 0.4), rev: 0.2 });
      if (ok && mundo() === 'hackathon') tocar('whoosh_1', { vol: 0.3, vel: 1.6, retraso: 0.03 });
      return ok;
    },
    // impacto: golpe + capa sub + reacción del público
    golpe(v = 0.6) {
      v = Math.max(0.2, Math.min(1, v)); const m = mundo();
      const ok = m === 'fabrica'
        ? tocar(uno(['soft_000', 'soft_001']), { vol: 0.55 + v * 0.4, vel: azar(0.9, 1.15), rev: 0.3 })
        : tocar(uno(['punch_000', 'punch_001', 'punch_002']), { vol: 0.55 + v * 0.4, vel: azar(0.85, 1.05), rev: 0.25 });
      if (!ok) return null;
      sub(0, 0.28 + v * 0.3, m === 'fabrica' ? 140 : 95, m === 'fabrica' ? 60 : 38);
      if (m !== 'fabrica') tocar(uno(['ooh_1', 'ooh_2', 'ooh_3']), { vol: 0.25 + v * 0.35, retraso: 0.08, rev: 0.2 });
      oleada(1.4 + v, 1.8); duck(0.6, 0.15, 0.6);
      return ok;
    },
    // antes del veredicto: redoble sostenido hasta victoria/empate (máx. 14 s)
    redoble() {
      pararRedoble();
      const b = buf.drumroll; if (!b) return null;
      const r = tocar('drumroll', { vol: 0.8, bucle: true, desde: b.duration - 1.25, hasta: b.duration - 0.05, rev: 0.25 });
      if (!r) return null;
      redoble = r; r.t = setTimeout(() => { if (redoble === r) { pararRedoble(); tocar('crash', { vol: 0.6, rev: 0.3 }); } }, 14000);
      const t = ahora(); [[musDuck, 0.35], [ambDuck, 0.6]].forEach(([n, v]) => { n.gain.cancelScheduledValues(t); n.gain.setTargetAtTime(v, t, 0.3); });
      return r;
    },
    victoria() {
      const venia = !!redoble; pararRedoble();
      if (!buf.fanfare) return null;
      const m = mundo();
      tocar('crash', { vol: venia ? 0.75 : 0.5, rev: 0.35 });
      tocar('fanfare', { vol: 0.9, rev: 0.4, retraso: 0.05 });
      sub(0, 0.6, 80, 32);
      tocar(m === 'hackathon' ? 'applause_big' : 'cheer', { vol: 0.75, retraso: 0.35, rev: 0.2 });
      if (m === 'fabrica') tocar('whistle', { vol: 0.35, retraso: 1.6, vel: 1.1, rev: 0.4 });
      duck(0.25, 3, 2, 0.5);
      return true;
    },
    empate() {
      pararRedoble();
      if (!buf.ooh_2) return null;
      tocar('crash', { vol: 0.35, rev: 0.4 });
      tocar('ooh_2', { vol: 0.65, retraso: 0.1, rev: 0.25 });
      stingEmpate();
      tocar('applause_small', { vol: 0.6, retraso: 1.4, rev: 0.2 });
      duck(0.3, 2.5, 2, 0.5);
      return true;
    },
    aplausos() { return tocar(mundo() === 'ring' ? 'cheer' : 'applause_big', { vol: 0.7, rev: 0.2 }); },
  };
  function sfx(nombre, ...args) {
    iniciar(); if (!ctx || mudo) return;
    try {
      const tabla = MINIMO ? SFX_MIN : SFX;
      const hecho = tabla[nombre] ? tabla[nombre](...args) : null;
      if (!hecho && PROC[nombre]) PROC[nombre](...args);   // respaldo si el archivo no está
      if (!MINIMO && nombre === 'victoria' && !hecho && buf.applause_big == null) setTimeout(() => PROC.aplausos(), 600);
    } catch (e) {}
  }
  function silencio(v) {
    mudo = v; try { localStorage.setItem('arena-mudo', v ? '1' : '0'); } catch (e) {}
    if (ctx) master.gain.setTargetAtTime(v ? 0 : 1, ctx.currentTime, 0.05);
    if (v) pararRedoble();
    document.querySelectorAll('[data-sonido]').forEach(b => { b.setAttribute('aria-pressed', !v); b.textContent = v ? '🔇' : '🔊'; b.title = v ? 'Activar sonido' : 'Silenciar'; });
  }
  // diagnóstico: qué cargó, qué falló, qué suena y el pico más alto medido a la salida
  function _estado(reiniciarPico) {
    const e = { contexto: ctx ? ctx.state : 'sin iniciar', cargados: Object.keys(buf).sort(), fallidos: fallidos.slice(), pendientes: [...pendientes],
      escena, mundo: mundo(), intensidad: inten, ronda, pista: pista ? pista.nombre : (timer ? 'procedural' : null), ambiente: ambiente ? ambiente.nombre : null,
      redoble: !!redoble, corteFiltro: musFiltro ? Math.round(musFiltro.frequency.value) : null, picoDbfs: Math.round(picoMax * 10) / 10, total: ARCHIVOS.length };
    if (reiniciarPico) picoMax = -120;
    return e;
  }
  window.Sonido = { iniciar, musica, intensidad, parar, sfx, silencio, estaSilenciado: () => mudo, _estado };
  // por la regla de autoplay: el contexto se reanuda con el primer toque del usuario
  document.addEventListener('pointerdown', () => { if (ctx && ctx.state === 'suspended') ctx.resume(); }, { passive: true });
  document.addEventListener('DOMContentLoaded', () => silencio(mudo));
})();

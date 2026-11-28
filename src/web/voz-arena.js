// voz-arena.js — cada aprendiz se OYE en La Arena con su propia voz de Gemini (la misma de su entrenamiento).
// El audio lo genera n8n (POST {BASE}/mascota-voz {texto, voz} → {audio base64, mime}); la clave nunca llega al navegador.
// Si Gemini falla (429, red, tarda), se usa la voz del navegador (speechSynthesis es-*) o silencio: el combate nunca se bloquea.
//
// API: VozArena.preparar(texto, voz, lado) → clip (pide el audio YA, en cola: una petición a Gemini a la vez)
//      VozArena.decir(clip) → Promise<ms>   espera al clip (máx. 9 s), lo empieza a sonar y devuelve su duración
//      VozArena.esperar()   → Promise       se resuelve cuando termina lo que está sonando
//      VozArena.parar(), VozArena.activa(), VozArena.log (diagnóstico)
(function () {
  const N8N = (typeof window.BASE_N8N === 'string' && window.BASE_N8N) || (typeof BASE === 'string' && BASE) || new URLSearchParams(location.search).get('n8n') || 'http://localhost:5678/webhook';
  const CLAVE = 'arena-voces-v2';   // v2: clave nueva para que quien la tenía encendida empiece con ella apagada
  // 1.º voz LOCAL: Qwen3-TTS en la Mac (mlx-audio server, sin límites ni internet). 2.º Gemini por n8n. 3.º voz del navegador.
  const LOCAL = new URLSearchParams(location.search).get('tts') || 'http://127.0.0.1:8766';
  // Kokoro-82M (súper ligero, ~15× más rápido que tiempo real) por defecto; ?tts_modelo=qwen usa Qwen3-TTS 1.7B (mejor timbre, más lento).
  const MOTOR = new URLSearchParams(location.search).get('tts_modelo') === 'qwen' ? 'qwen' : 'kokoro';
  const MODELO_LOCAL = MOTOR === 'qwen' ? 'mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-bf16' : 'mlx-community/Kokoro-82M-bf16';
  // Kokoro trae 3 voces en español: ef_dora (mujer), em_alex y em_santa (hombres); la velocidad distingue a cada aprendiz
  const VOZ_KOKORO = { Puck: ['em_alex', 1.12], Kore: ['ef_dora', 1.0], Aoede: ['ef_dora', 1.12], Leda: ['ef_dora', 1.2], Fenrir: ['em_santa', 1.05], Charon: ['em_santa', 0.95], Zephyr: ['ef_dora', 1.06], Orus: ['em_alex', 0.98] };
  const VOZ_QWEN = { Puck: 'aiden', Kore: 'serena', Aoede: 'vivian', Leda: 'vivian', Fenrir: 'dylan', Charon: 'uncle_fu', Zephyr: 'serena', Orus: 'eric' };
  const ESTILO_LOCAL = 'Habla en español latino neutro, con energía y claridad, como en un debate amistoso entre compañeros.';
  const cuerpoLocal = (texto, voz) => MOTOR === 'qwen'
    ? { model: MODELO_LOCAL, input: texto, voice: VOZ_QWEN[voz] || 'ryan', lang_code: 'spanish', instruct: ESTILO_LOCAL, response_format: 'wav' }
    : { model: MODELO_LOCAL, input: texto, voice: (VOZ_KOKORO[voz] || ['em_alex'])[0], speed: (VOZ_KOKORO[voz] || [0, 1.05])[1], lang_code: 'e', response_format: 'wav' };
  let localVivo = !window.ARENA;   // en producción (Cloudflare) no hay servidor de voz local: se va directo a Gemini
  async function pedirLocal(texto, voz) {
    if (!localVivo) return null;
    try {
      const r = await fetch(LOCAL + '/v1/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpoLocal(texto, voz)) });
      if (!r.ok) return null;
      const c = contexto(); return c ? await c.decodeAudioData(await r.arrayBuffer()) : null;
    } catch (e) { localVivo = false; setTimeout(() => { localVivo = true; }, 30000); return null; }   // servidor apagado: reintenta en 30 s
  }
  // calentar el modelo local al abrir la página (la primera frase tarda ~20 s en cargar)
  setTimeout(() => { if (leer()) fetch(LOCAL + '/v1/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpoLocal('Hola.', 'Kore')) }).catch(() => { localVivo = false; setTimeout(() => { localVivo = true; }, 30000); }); }, 1500);
  const ESPERA_MAX = 15000;           // si el audio no llega en este tiempo, habla el navegador
  const PAUSA_429 = 20000;           // tras un 429 (límite por minuto del free tier) no se pide a Gemini durante 20 s
  const TONO = { Puck: [1.25, 1.08], Kore: [1.0, 1.0], Aoede: [1.1, 0.98], Fenrir: [0.9, 1.12], Leda: [1.35, 1.05], Charon: [0.7, 0.92] };
  let ctx = null, sonando = null, cola = Promise.resolve(), sinGeminiHasta = 0, n = 0;
  const log = [];

  // APAGADA por defecto (generar voz hacía lento el combate): solo suena si la persona la enciende con 🗣️ o con ?voces=1
  const leer = () => { if (new URLSearchParams(location.search).get('voces') === '1') return true; try { return localStorage.getItem(CLAVE) === '1'; } catch (e) { return false; } };
  let activa = leer();
  const ahora = () => Math.round(performance.now());

  function contexto() {
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; }
    return ctx;
  }
  function aBuffer(b64, mime) {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const c = contexto(); if (!c) return Promise.reject(new Error('sin audio'));
    if (/l16|pcm/i.test(mime || '')) {         // PCM crudo 16 bits little-endian
      const rate = +((mime.match(/rate=(\d+)/) || [])[1] || 24000), dv = new DataView(u8.buffer), m = u8.length >> 1;
      const ab = c.createBuffer(1, m, rate), ch = ab.getChannelData(0);
      for (let i = 0; i < m; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
      return Promise.resolve(ab);
    }
    return c.decodeAudioData(u8.buffer);       // WAV / mp3
  }

  // --- ducking: mientras habla un aprendiz, la música baja (envuelve Sonido.intensidad sin tocar sonido.js) ---
  let pedida = null, envuelta = false;
  function envolver() {
    const S = window.Sonido; if (!S || envuelta) return; envuelta = true;
    const real = S.intensidad;
    S.intensidad = v => { pedida = v; return real(sonando ? Math.min(v, 0.05) : v); };
    S._intensidadReal = real;
  }
  function duck(on) {
    const S = window.Sonido; if (!S || !S._intensidadReal) return;
    try { if (pedida === null) pedida = S._estado().intensidad; S._intensidadReal(on ? Math.min(pedida, 0.05) : pedida); } catch (e) {}
  }

  // --- voz del navegador (respaldo) ---
  function vozNavegador() {
    const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
    const pref = ['es-419', 'es-MX', 'es-US', 'es-EC', 'es-CO', 'es-AR', 'es-ES'];
    for (const p of pref) { const v = vs.find(x => x.lang && x.lang.replace('_', '-').toLowerCase() === p.toLowerCase()); if (v) return v; }
    return vs.find(x => /^es/i.test(x.lang || '')) || null;
  }
  try { window.speechSynthesis && speechSynthesis.getVoices(); } catch (e) {}

  function hablarNavegador(clip) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return 0;
    const v = vozNavegador(); if (!v) return 0;
    const [pitch, rate] = TONO[clip.voz] || [1, 1];
    const u = new SpeechSynthesisUtterance(clip.texto); u.voice = v; u.lang = v.lang; u.pitch = pitch; u.rate = rate;
    const ms = Math.round(clip.texto.split(/\s+/).length / (2.6 * rate) * 1000);
    let fin; const p = new Promise(r => { fin = r; });
    u.onend = u.onerror = () => fin();
    setTimeout(fin, ms + 3000);
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { return 0; }
    clip.entrada.fuente = 'navegador:' + v.lang;
    sonando = { fin: p, parar: () => { try { speechSynthesis.cancel(); } catch (e) {} fin(); } };
    p.then(() => { clip.entrada.fin = ahora(); if (sonando && sonando.fin === p) { sonando = null; duck(false); } });
    duck(true);
    return ms;
  }

  function preparar(texto, voz, lado) {
    const entrada = { i: ++n, lado, voz, chars: (texto || '').length, pedido: ahora(), listo: null, inicio: null, fin: null, fuente: null, ms: 0, error: null };
    log.push(entrada);
    const clip = { texto: String(texto || ''), voz, entrada, buffer: null };
    if (!activa || !clip.texto) { entrada.fuente = 'apagado'; clip.listo = Promise.resolve(null); return clip; }
    contexto(); envolver();
    // Voz local por frases: Qwen genera más rápido que tiempo real, así que la 1.ª frase suena en ~3 s
    // y las siguientes se generan mientras suena la anterior.
    if (localVivo) {
      const frases = (clip.texto.match(/[^.!?¡¿…]+[.!?…]+["»”]?|[^.!?…]+$/g) || [clip.texto]).map(x => x.trim()).filter(Boolean);
      // juntar frases muy cortas para que no suene entrecortado
      const partes = []; frases.forEach(f => { if (partes.length && (partes[partes.length - 1].length < 40 || f.length < 25)) partes[partes.length - 1] += ' ' + f; else partes.push(f); });
      let ant = cola;
      clip.partes = partes.map(t => (ant = ant.then(() => pedirLocal(t, voz), () => pedirLocal(t, voz))));
      cola = ant.catch(() => null);
      clip.listo = clip.partes[0].then(b => {
        if (!b) return pedirRespaldo();
        entrada.fuente = 'qwen-local'; entrada.listo = ahora();
        entrada.ms = Math.round(b.duration * 1000 * clip.texto.length / Math.max(1, partes[0].length)); return 'partes';
      });
      return clip;
    }
    function pedirRespaldo() { clip.partes = null; return (cola = cola.then(pedirGemini, pedirGemini)); }
    function pedirGemini() { return pedir(true); }
    async function pedir(soloGemini) {
      if (!soloGemini) {
      const bl = await pedirLocal(clip.texto, voz);
      if (bl) { entrada.fuente = 'qwen-local'; entrada.listo = ahora(); entrada.ms = Math.round(bl.duration * 1000); return bl; }
      }
      if (Date.now() < sinGeminiHasta) { entrada.error = 'pausa tras 429'; return null; }
      try {
        const r = await fetch(N8N + '/mascota-voz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: clip.texto, voz }) });
        const j = await r.json();
        if (!j.audio) { entrada.error = j.error || ('http ' + r.status); if (+j.codigo === 429 || /quota|exhausted|429|spacing/i.test(entrada.error)) sinGeminiHasta = Date.now() + PAUSA_429; return null; }
        const b = await aBuffer(j.audio, j.mime); entrada.listo = ahora(); entrada.ms = Math.round(b.duration * 1000); return b;
      } catch (e) { entrada.error = String(e && e.message || e); return null; }
    };
    clip.listo = cola = cola.then(pedir, pedir);   // en fila: nunca dos llamadas TTS a la vez (free tier → 429)
    return clip;
  }

  async function decir(clip) {
    if (!clip || !activa) return 0;
    let tope; const b = await Promise.race([clip.listo, new Promise(r => { tope = setTimeout(() => r('tarde'), ESPERA_MAX); })]);
    clearTimeout(tope);
    if (b === 'tarde') clip.entrada.error = (clip.entrada.error || '') + 'tardó >' + ESPERA_MAX + 'ms';
    if (!activa) return 0;
    await esperar();
    clip.entrada.inicio = ahora();
    if (!b || b === 'tarde') return hablarNavegador(clip);
    const c = contexto(); if (!c) return hablarNavegador(clip);
    if (b === 'partes' && clip.partes) {
      let parado = false, srcAct = null, fin; const p = new Promise(r => { fin = r; });
      (async () => {
        // las partes ya se están generando en fila; cada una suena al terminar la anterior (pausa natural de 0,12 s)
        for (const pp of clip.partes) {
          const bb = await pp; if (parado) break; if (!bb) continue;
          const src = c.createBufferSource(); src.buffer = bb; src.connect(c.destination); srcAct = src;
          await new Promise(r => { src.onended = r; setTimeout(r, (bb.duration + 1) * 1000); src.start(); });
          if (parado) break; await new Promise(r => setTimeout(r, 120));
        }
        fin();
      })();
      sonando = { fin: p, parar: () => { parado = true; try { srcAct && srcAct.stop(); } catch (e) {} fin(); } };
      p.then(() => { clip.entrada.fin = ahora(); if (sonando && sonando.fin === p) { sonando = null; duck(false); } });
      duck(true);
      return clip.entrada.ms;
    }
    const src = c.createBufferSource(), g = c.createGain(); g.gain.value = 1; src.buffer = b; src.connect(g); g.connect(c.destination);
    let fin; const p = new Promise(r => { fin = r; });
    src.onended = () => fin(); setTimeout(fin, b.duration * 1000 + 2500);
    src.start();
    if (clip.entrada.fuente !== 'qwen-local') clip.entrada.fuente = 'gemini:' + clip.voz;
    sonando = { fin: p, parar: () => { try { src.stop(); } catch (e) {} fin(); } };
    p.then(() => { clip.entrada.fin = ahora(); if (sonando && sonando.fin === p) { sonando = null; duck(false); } });
    duck(true);
    return Math.round(b.duration * 1000);
  }

  function esperar() { return sonando ? sonando.fin : Promise.resolve(); }
  function parar() { if (sonando) sonando.parar(); try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }

  function pintar() {
    document.querySelectorAll('[data-voces]').forEach(b => {
      b.setAttribute('aria-pressed', String(activa)); b.textContent = activa ? '🗣️' : '🤐';
      b.title = activa ? 'Voces de los aprendices: encendidas' : 'Voces de los aprendices: apagadas';
    });
  }
  function alternar(v) {
    activa = typeof v === 'boolean' ? v : !activa;
    try { localStorage.setItem(CLAVE, activa ? '1' : '0'); } catch (e) {}
    if (!activa) parar(); else contexto();
    pintar();
  }
  function enganchar() { document.querySelectorAll('[data-voces]').forEach(b => { b.onclick = () => alternar(); }); pintar(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enganchar); else enganchar();

  window.VozArena = { preparar, decir, esperar, parar, alternar, activa: () => activa, log };
})();

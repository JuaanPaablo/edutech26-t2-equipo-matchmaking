// La Arena · Worker de Cloudflare
// Sirve la página (carpeta public/) y hace de intermediario seguro entre el navegador y n8n:
//   - verifica que el usuario inició sesión con Supabase (JWT firmado, comprobado con JWKS)
//   - limita la frecuencia por usuario (binding RATE_LIMITER)
//   - lee las notas de cada aprendiz desde Supabase con la clave secreta (el navegador nunca la ve)
//   - llama a n8n con una clave compartida (X-Arena-Secret) y guarda el resultado de las peleas
import { createRemoteJWKSet, jwtVerify } from 'jose';

let jwks = null;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

async function usuario(req, env) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return null;
  jwks = jwks || createRemoteJWKSet(new URL(env.SUPABASE_URL + '/auth/v1/.well-known/jwks.json'));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: env.SUPABASE_URL + '/auth/v1', audience: 'authenticated' });
    return { id: payload.sub, email: payload.email, nombre: (payload.user_metadata && (payload.user_metadata.full_name || payload.user_metadata.name)) || (payload.email || '').split('@')[0], token };
  } catch (e) {
    // Proyectos con firma HS256 antigua: se valida preguntándole a Supabase quién es el usuario.
    const r = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization: 'Bearer ' + token } });
    if (!r.ok) return null;
    const u = await r.json();
    return { id: u.id, email: u.email, nombre: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || (u.email || '').split('@')[0], token };
  }
}

async function supa(env, path, init = {}) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: 'Bearer ' + env.SUPABASE_SECRET_KEY, 'content-type': 'application/json', prefer: 'return=representation', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error('Supabase ' + r.status + ': ' + (await r.text()).slice(0, 200));
  return r.status === 204 ? null : r.json();
}

// Datos de un aprendiz y sus notas del tema, leídos en el servidor (no se pueden falsificar desde el navegador)
async function lado(env, x, tema) {
  if (!x || !x.id) throw new Error('Falta el aprendiz');
  const id = encodeURIComponent(x.id);
  const [a] = await supa(env, `aprendices?id=eq.${id}&select=id,nombre,personalidad,voz,owner,elo,profiles(display_name)`);
  if (!a) throw new Error('Aprendiz no encontrado');
  const notas = await supa(env, `lecciones?aprendiz_id=eq.${id}&tema=eq.${encodeURIComponent(tema)}&tipo=eq.idea&select=concepto,resumen,claridad&order=id`);
  return { id: a.id, mascota: a.nombre, alumno: (a.profiles && a.profiles.display_name) || 'su entrenador', owner: a.owner, elo: a.elo, notas, extra: Array.isArray(x.extra) ? x.extra.slice(0, 5).map(String) : [] };
}

// Llama a n8n con hasta 2 reintentos si falla por un momento (p. ej., límite por minuto de Gemini en el nivel gratuito)
async function n8n(env, ruta, cuerpo, usuarioId) {
  let ultimo = '';
  for (let intento = 0; intento < 3; intento++) {
    if (intento) await new Promise(r => setTimeout(r, 1500 * intento));
    const r = await fetch(env.N8N_BASE_URL.replace(/\/$/, '') + '/webhook/' + ruta, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-arena-secret': env.N8N_SHARED_SECRET, 'x-user-id': usuarioId },
      body: JSON.stringify(cuerpo),
    });
    const texto = await r.text();
    if (r.ok) { try { return JSON.parse(texto); } catch (e) { ultimo = 'respuesta inválida'; continue; } }
    ultimo = 'n8n ' + r.status + ': ' + texto.slice(0, 200);
    if (r.status < 500 && r.status !== 429) break;   // errores de pedido no se reintentan
  }
  throw new Error(ultimo || 'n8n no respondió');
}


// ===================== Entrenar por chat (en la app, Telegram, WhatsApp) =====================
// Un código de 6 letras (chat_vinculos) enlaza un chat con un aprendiz y un tema. Cada mensaje pasa por
// n8n (arena-chat, sin estado): aquí se cargan las notas y el historial desde Supabase y se guarda lo aprendido.
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), n => LETRAS[n % LETRAS.length]).join('');
const RE_CODIGO = /\b[A-HJ-NP-Z2-9]{6}\b/g;
const canalesPublicos = env => ({ telegram_bot: env.TELEGRAM_BOT || '', whatsapp_num: env.WHATSAPP_NUM || '' });
function base64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }

async function chatTurno(env, v, { texto = '', audio = '', mime = '', nuevo = false }) {
  const id = encodeURIComponent(v.aprendiz_id), tema = encodeURIComponent(v.tema || '');
  const [[a], notas, hist] = await Promise.all([
    supa(env, `aprendices?id=eq.${id}&select=id,nombre,personalidad,owner,profiles(display_name)`),
    supa(env, `lecciones?aprendiz_id=eq.${id}&tema=eq.${tema}&tipo=eq.idea&select=concepto,resumen,claridad&order=id`),
    supa(env, `chat_mensajes?aprendiz_id=eq.${id}&tema=eq.${tema}&select=de,texto&order=id.desc&limit=16`),
  ]);
  if (!a) throw new Error('Aprendiz no encontrado');
  const r = await n8n(env, 'arena-chat', { mascota: a.nombre, alumno: (a.profiles && a.profiles.display_name) || 'tu entrenador', personalidad: a.personalidad, tema: v.tema || '', canal: v.canal || 'app', conceptos: notas, historial: hist.reverse(), texto: String(texto).slice(0, 2000), audio, mime, nuevo }, a.owner);
  const base = { codigo: v.codigo, aprendiz_id: a.id, owner: a.owner, tema: v.tema || '', canal: v.canal || 'app' };
  const dijo = audio ? '🎤 ' + (r.transcripcion || 'nota de voz') : String(texto).trim();
  const filas = [];
  if (dijo && !(nuevo && !texto.trim())) filas.push({ ...base, de: 'alumno', texto: dijo.slice(0, 1000) });
  filas.push({ ...base, de: 'mascota', texto: String(r.respuesta || '…').slice(0, 600), emocion: r.emocion || 'curioso' });
  await supa(env, 'chat_mensajes', { method: 'POST', body: JSON.stringify(filas) });
  const lecc = (r.aprender || []).map(x => ({ aprendiz_id: a.id, owner: a.owner, tema: v.tema || '', tipo: 'idea', concepto: x.concepto, resumen: x.resumen, claridad: x.claridad }));
  if (r.corrigio_error) lecc.push({ aprendiz_id: a.id, owner: a.owner, tema: v.tema || '', tipo: 'error', concepto: r.corrigio_error, claridad: 0 });
  for (const l of lecc) await supa(env, 'lecciones', { method: 'POST', body: JSON.stringify(l) });   // de a una: la cadena de hashes va en orden
  return { respuesta: r.respuesta, emocion: r.emocion, aprendi: (r.aprender || []).map(x => x.concepto) };
}

async function telegram(env, metodo, datos) {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
  return r.json();
}

// Un mensaje que llega al bot de Telegram (webhook)
async function telegramMensaje(env, msg) {
  const chat = String(msg.chat && msg.chat.id || ''); if (!chat) return;
  const texto = String(msg.text || msg.caption || '');
  const decir = t => telegram(env, 'sendMessage', { chat_id: chat, text: t });
  const hace2dias = new Date(Date.now() - 2 * 864e5).toISOString();
  const cands = [...new Set((texto.toUpperCase().match(RE_CODIGO) || []))].slice(0, 5);
  let v = null, nuevo = false;
  if (cands.length) {
    const [hallado] = await supa(env, `chat_vinculos?codigo=in.(${cands.join(',')})&created_at=gt.${hace2dias}&select=*&limit=1`);
    if (hallado) {
      await supa(env, `chat_vinculos?canal=eq.telegram&chat_id=eq.${encodeURIComponent(chat)}`, { method: 'PATCH', body: JSON.stringify({ chat_id: null }) });
      const nombre = [msg.from && msg.from.first_name, msg.from && msg.from.last_name].filter(Boolean).join(' ').slice(0, 40);
      [v] = await supa(env, `chat_vinculos?codigo=eq.${hallado.codigo}`, { method: 'PATCH', body: JSON.stringify({ canal: 'telegram', chat_id: chat, nombre, conectado_at: new Date().toISOString() }) });
      nuevo = true;
    }
  }
  if (!v) {
    [v] = await supa(env, `chat_vinculos?canal=eq.telegram&chat_id=eq.${encodeURIComponent(chat)}&select=*&order=conectado_at.desc&limit=1`);
    if (v && /^\/(salir|stop)\b/i.test(texto)) { await supa(env, `chat_vinculos?codigo=eq.${v.codigo}`, { method: 'PATCH', body: JSON.stringify({ chat_id: null }) }); return decir('Listo, me despido 👋 Para volver a entrenar, escanea otra vez el QR en La Arena.'); }
    if (!v) return decir('¡Hola! 👋 Soy un aprendiz de La Arena. Para entrenarme, abre La Arena, entra a «Entrenar», elige «Telegram» y escanea el código QR.');
  }
  let audio = '', mime = '';
  const voz = msg.voice || msg.audio;
  if (voz) {
    if (voz.file_size > 15e6) return decir('Ese audio es muy largo 😅 ¿Me mandas uno más corto?');
    const f = await telegram(env, 'getFile', { file_id: voz.file_id });
    if (f.ok) { audio = base64(await (await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_TOKEN}/${f.result.file_path}`)).arrayBuffer()); mime = voz.mime_type || 'audio/ogg'; }
  }
  const limpio = texto.replace(/^\/start\s*\S*/i, '').trim();
  if (!limpio && !audio && !nuevo) return;
  telegram(env, 'sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  let r;
  try { r = await chatTurno(env, v, { texto: limpio, audio, mime, nuevo }); }
  catch (e) { r = { respuesta: 'Uy, me distraje un segundo 😅 ¿Me lo repites en un ratito?' }; console.log('chat telegram:', e.message); }
  await decir(r.respuesta || '…');
}

const elo = (a, b, sa, K = 32) => { const ea = 1 / (1 + 10 ** ((b - a) / 400)); return [Math.round(a + K * (sa - ea)), Math.round(b + K * ((1 - sa) - (1 - ea)))]; };

async function api(req, env, ruta) {
  if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
  const u = await usuario(req, env);
  if (!u) return json({ error: 'Inicia sesión con Google para continuar.' }, 401);
  if (env.RATE_LIMITER) {
    const { success } = await env.RATE_LIMITER.limit({ key: u.id + ':' + ruta });
    if (!success) return json({ error: 'Vas muy rápido. Espera unos segundos.' }, 429);
  }
  let b; try { b = await req.json(); } catch { return json({ error: 'Cuerpo inválido' }, 400); }
  const tema = String(b.tema || '').slice(0, 200);

  if (ruta === 'token') {
    // La persona y la voz salen del aprendiz guardado, no de lo que mande el navegador
    const [a] = await supa(env, `aprendices?id=eq.${encodeURIComponent(b.aprendiz_id || '')}&owner=eq.${u.id}&select=id,nombre,personalidad,voz`);
    if (!a) return json({ error: 'Ese aprendiz no es tuyo.' }, 403);
    // Se anota la sesión de entrenamiento (para el panel de seguimiento). Si falla, no frena la voz.
    try { await supa(env, 'sesiones', { method: 'POST', body: JSON.stringify({ aprendiz_id: a.id, owner: u.id, tema, minutos: Math.max(1, Math.min(15, parseInt(b.minutos) || 3)) }) }); } catch (e) {}
    return json(await n8n(env, 'arena-token', { alumno: u.nombre, mascota: a.nombre, personalidad: a.personalidad, voz: a.voz, tema, minutos: b.minutos }, u.id));
  }
  if (ruta === 'turno') {
    const [A, B] = await Promise.all([lado(env, b.a, tema), lado(env, b.b, tema)]);
    return json(await n8n(env, 'arena-turno', { tema, a: A, b: B, turnos: (b.turnos || []).slice(0, 8), lado: b.lado === 'B' ? 'B' : 'A', susurro: String(b.susurro || '').slice(0, 300), arena: b.arena }, u.id));
  }
  if (ruta === 'juez') {
    const [A, B] = await Promise.all([lado(env, b.a, tema), lado(env, b.b, tema)]);
    const turnos = (b.turnos || []).slice(0, 8);
    const v = await n8n(env, 'arena-juez', { tema, a: A, b: B, turnos, arena: b.arena }, u.id);
    // Guardar la pelea y actualizar el Elo (con la clave secreta, en el servidor)
    try {
      const [na, nb] = v.ganador === 'A' || v.ganador === 'B' ? elo(A.elo, B.elo, v.ganador === 'A' ? 1 : 0) : elo(A.elo, B.elo, 0.5);
      await supa(env, 'peleas', { method: 'POST', body: JSON.stringify({ owner: u.id, tema, a_id: A.id, b_id: B.id, a_nombre: A.mascota, b_nombre: B.mascota, a_entrenador: A.alumno, b_entrenador: B.alumno, elo_a_antes: A.elo, elo_a_despues: na, elo_b_antes: B.elo, elo_b_despues: nb, turnos, susurros: { A: A.extra, B: B.extra }, kpis: { A: v.A && v.A.kpis, B: v.B && v.B.kpis }, total_a: v.A && v.A.total, total_b: v.B && v.B.total, ganador: v.ganador, juez: v }) });
      await Promise.all([supa(env, `aprendices?id=eq.${A.id}`, { method: 'PATCH', body: JSON.stringify({ elo: na }) }), supa(env, `aprendices?id=eq.${B.id}`, { method: 'PATCH', body: JSON.stringify({ elo: nb }) })]);
      v.elo = { A: [A.elo, na], B: [B.elo, nb] };
    } catch (e) { v.aviso = 'No se pudo guardar la pelea: ' + e.message; }
    return json(v);
  }
  if (ruta === 'mascota-voz') {
    // Voz de los turnos de la Arena (TTS en n8n)
    return json(await n8n(env, 'arena-voz', { texto: String(b.texto || '').slice(0, 1200), voz: String(b.voz || 'Puck').slice(0, 20) }, u.id));
  }
  if (ruta === 'chat-vincular') {
    const [a] = await supa(env, `aprendices?id=eq.${encodeURIComponent(b.aprendiz_id || '')}&owner=eq.${u.id}&select=id`);
    if (!a) return json({ error: 'Ese aprendiz no es tuyo.' }, 403);
    let fila = null;
    for (let i = 0; i < 4 && !fila; i++) { try { [fila] = await supa(env, 'chat_vinculos', { method: 'POST', body: JSON.stringify({ codigo: nuevoCodigo(), aprendiz_id: a.id, owner: u.id, tema }) }); } catch (e) { if (i === 3) throw e; } }
    return json({ ok: true, codigo: fila.codigo, canales: canalesPublicos(env) });
  }
  if (ruta === 'chat-estado' || ruta === 'chat') {
    const codigo = String(b.codigo || '').toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6);
    const [v] = await supa(env, `chat_vinculos?codigo=eq.${codigo}&owner=eq.${u.id}&select=*`);
    if (!v) return json({ ok: false, error: 'código desconocido' }, 404);
    if (ruta === 'chat') {
      // Chat dentro de la app: el primer mensaje («/start CÓDIGO») conecta el vínculo al canal «app»
      const texto = String(b.texto || '').slice(0, 2000);
      const nuevo = /^\/start\b/i.test(texto) || !v.canal;
      if (!v.canal || v.canal !== 'app') { await supa(env, `chat_vinculos?codigo=eq.${codigo}`, { method: 'PATCH', body: JSON.stringify({ canal: 'app', chat_id: 'app', nombre: u.nombre.slice(0, 40), conectado_at: new Date().toISOString() }) }); v.canal = 'app'; }
      return json(await chatTurno(env, v, { texto: texto.replace(/^\/start\s*\S*/i, '').trim(), nuevo }));
    }
    const desde = Math.max(0, parseInt(b.desde) || 0), id = encodeURIComponent(v.aprendiz_id), tm = encodeURIComponent(v.tema || '');
    const [ms, notas, nv] = await Promise.all([
      supa(env, `chat_mensajes?codigo=eq.${codigo}&id=gt.${desde}&select=id,de,texto,emocion&order=id&limit=50`),
      supa(env, `lecciones?aprendiz_id=eq.${id}&tema=eq.${tm}&tipo=eq.idea&select=concepto,resumen,claridad&order=id`),
      supa(env, `aprendiz_nivel?aprendiz_id=eq.${id}&select=puntos,nivel`),
    ]);
    const ult = [...ms].reverse().find(m => m.de === 'mascota');
    return json({ ok: true, conectado: !!(v.canal && v.chat_id), canal: v.canal, nombre: v.nombre, emocion: ult ? ult.emocion : 'curioso', total: ms.length ? ms[ms.length - 1].id : desde, mensajes: ms, conceptos: notas, nivel: (nv[0] && nv[0].nivel) || 0, puntos: (nv[0] && nv[0].puntos) || 0, canales: canalesPublicos(env) });
  }
  return json({ error: 'Ruta desconocida' }, 404);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // Webhook del bot de Telegram: responde 200 al tiro y atiende el mensaje en segundo plano
    if (url.pathname === '/tg' && req.method === 'POST') {
      if (!env.TELEGRAM_WEBHOOK_SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.TELEGRAM_WEBHOOK_SECRET) return new Response('no', { status: 403 });
      const up = await req.json().catch(() => ({}));
      if (up.message) ctx.waitUntil(telegramMensaje(env, up.message).catch(e => console.log('telegram:', e.message)));
      return new Response('ok');
    }
    if (url.pathname === '/config.js') {
      // Valores públicos para la página (la clave publishable está pensada para el navegador)
      return new Response(`window.ARENA = ${JSON.stringify({ supabaseUrl: env.SUPABASE_URL, supabaseKey: env.SUPABASE_PUBLISHABLE_KEY })};`, { headers: { 'content-type': 'application/javascript', 'cache-control': 'no-store' } });
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url.pathname.slice(5)); }
      catch (e) { return json({ error: e.message }, 502); }
    }
    return env.ASSETS.fetch(req);
  },
};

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
  return json({ error: 'Ruta desconocida' }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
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

// La Arena · modo producción (solo se activa cuando la página la sirve el Worker de Cloudflare,
// que define window.ARENA en /config.js). En localhost no hace nada y todo sigue como antes.
//  - Login con Google (Supabase Auth) y consentimiento antes de usar la app
//  - Aprendices y memoria en Supabase (tablas aprendices, lecciones; vista aprendiz_nivel), con RLS
//  - Las llamadas a n8n van por /api/* con el token del usuario (el Worker las verifica)
(function () {
  if (!window.ARENA || !window.ARENA.supabaseUrl) return;
  window.BASE_N8N = '/api';
  let sb = null, sesion = null, perfil = null;

  // Toda llamada a /api/* lleva el token de la sesión
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = (url, opts = {}) => {
    if (typeof url === 'string' && url.startsWith('/api/') && sesion) {
      opts = { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + sesion.access_token } };
    }
    return fetchOriginal(url, opts);
  };

  const idDe = nombre => { const a = aprendices.find(x => x.nombre === nombre); return a && a.id; };
  const fila = a => ({ nombre: a.nombre, color: a.color || 0, accesorio: a.acc || 'ninguno', personalidad: a.pers || 'curioso', voz: a.voz || 'Puck' });
  const desdeFila = r => ({ id: r.id, nombre: r.nombre, color: r.color, acc: r.accesorio, pers: r.personalidad, voz: r.voz, dueno: (perfil && perfil.display_name) || 'Yo' });

  async function memoria(body) {
    const id = idDe(body.mascota); if (!id) return { conceptos: [], nivel: 0, puntos: 0, error: 'aprendiz sin guardar' };
    const a = body.args || {};
    if (body.name === 'guardar_aprendizaje') {
      await sb.from('lecciones').insert({ aprendiz_id: id, tema: body.tema || '', tipo: 'idea', concepto: String(a.concepto || '').slice(0, 80), resumen: String(a.resumen || '').slice(0, 400), claridad: Math.max(1, Math.min(5, parseInt(a.claridad) || 3)) });
    } else if (body.name === 'corrigio_error') {
      await sb.from('lecciones').insert({ aprendiz_id: id, tema: body.tema || '', tipo: 'error', concepto: String(a.concepto || 'error detectado').slice(0, 80), claridad: 0 });
    }
    const [{ data: ls }, { data: nv }] = await Promise.all([
      sb.from('lecciones').select('concepto,resumen,claridad,tema,created_at').eq('aprendiz_id', id).eq('tema', body.tema || '').eq('tipo', 'idea').order('id'),
      sb.from('aprendiz_nivel').select('puntos,nivel,errores_detectados').eq('aprendiz_id', id).maybeSingle(),
    ]);
    const conceptos = (ls || []).map(l => ({ concepto: l.concepto, resumen: l.resumen, claridad: l.claridad, tema: l.tema, fecha: l.created_at }));
    return { alumno: body.alumno, mascota: body.mascota, tema: body.tema, conceptos, nivel: (nv && nv.nivel) || 0, puntos: (nv && nv.puntos) || 0, errores_detectados: (nv && nv.errores_detectados) || 0, mensaje: body.name === 'recordar' ? 'Memoria cargada.' : 'Guardado.' };
  }

  async function api(ruta, body) {
    const r = await fetch('/api/' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({ error: 'Respuesta inválida' }));
    if (r.status === 401) mostrarLogin('Tu sesión venció. Entra otra vez con Google.');
    return j;
  }
  const lado = x => x && ({ id: idDe(x.mascota), extra: x.extra || [] });

  // Reemplaza post() de index.html: mismas rutas, otro destino
  window.post = post = async function (ruta, body) {
    if (ruta === '/mascota-tool') return memoria(body);
    if (ruta === '/mascota-token') return api('token', { aprendiz_id: idDe(body.mascota), tema: body.tema, minutos: body.minutos });
    if (ruta === '/mascota-turno') return api('turno', { tema: body.tema, a: lado(body.a), b: lado(body.b), turnos: body.turnos, lado: body.lado, susurro: body.susurro, arena: body.arena });
    if (ruta === '/mascota-juez') return api('juez', { tema: body.tema, a: lado(body.a), b: lado(body.b), turnos: body.turnos, arena: body.arena });
    return { error: 'Ruta no disponible en producción: ' + ruta };
  };

  // Guardar aprendices también en Supabase
  const guardarLocal = window.guardarAprendices;
  window.guardarAprendices = guardarAprendices = function () {
    guardarLocal();
    if (!sb || !sesion) return;
    aprendices.forEach(async a => {
      if (a.id) await sb.from('aprendices').update(fila(a)).eq('id', a.id);
      else { const { data } = await sb.from('aprendices').insert(fila(a)).select('id').single(); if (data) a.id = data.id; }
    });
  };
  window.setDueno = setDueno = function () { /* en producción el entrenador es la cuenta con la que entraste */ };

  async function cargarAprendices() {
    let { data } = await sb.from('aprendices').select('*').order('created_at');
    if (!data || !data.length) {
      // Primera vez: se crean los aprendices por defecto en tu cuenta
      const base = aprendices.map(fila);
      const r = await sb.from('aprendices').insert(base).select('*');
      data = r.data || [];
    }
    aprendices = data.map(desdeFila); reconstruir();
    if (!aprendices.some(a => a.nombre === mascota)) mascota = aprendices[0] && aprendices[0].nombre;
  }

  /* ---------- pantalla de entrada ---------- */
  function capa() {
    let c = document.getElementById('loginArena'); if (c) return c;
    c = document.createElement('div'); c.id = 'loginArena';
    c.innerHTML = `<div class="la-caja">
      <h1>La Arena</h1>
      <p class="la-sub">Enséñale a tu aprendiz y ponlo a prueba.</p>
      <label class="la-ok"><input type="checkbox" id="laConsent"> <span>Acepto que La Arena use mi voz <b>en vivo</b> para conversar (no se graba ni se guarda) y que guarde el <b>texto</b> de lo que le enseño a mi aprendiz. Si tengo menos de 15 años, mi representante está de acuerdo.</span></label>
      <button id="laGoogle" type="button" disabled><svg viewBox="0 0 48 48" width="20" height="20"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Entrar con Google</button>
      <p class="la-msg" id="laMsg"></p>
      <p class="la-pie">Solo para mayores de 18 años mientras dure la prueba con Gemini. <a href="/privacidad/" target="_blank">Privacidad</a> · <a href="/terminos/" target="_blank">Términos</a></p>
    </div>`;
    const st = document.createElement('style');
    st.textContent = `#loginArena{position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:16px;background:radial-gradient(110% 70% at 50% 40%,color-mix(in srgb,#3FAE8C 22%,var(--papel)) 0%,var(--papel) 62%)}
    #loginArena .la-caja{background:var(--hoja);border-radius:28px;padding:28px;width:min(440px,100%);text-align:center}
    #loginArena h1{margin:0;font:800 40px/1 var(--display)}#loginArena .la-sub{color:var(--tinta-2);margin:6px 0 18px}
    #loginArena .la-ok{display:flex;gap:10px;text-align:left;font-size:14px;color:var(--tinta-2);margin-bottom:16px;cursor:pointer}
    #loginArena .la-ok input{margin-top:3px;width:18px;height:18px;flex:none}
    #loginArena button{display:inline-flex;gap:10px;align-items:center;justify-content:center;width:100%;border:0;border-radius:999px;padding:14px 20px;font:700 17px var(--texto);background:var(--tinta);color:var(--hoja);cursor:pointer}
    #loginArena button:disabled{opacity:.4;cursor:default}
    #loginArena .la-msg{min-height:20px;color:var(--alerta);font-size:14px;margin:10px 0 0}
    #loginArena .la-pie{font-size:12px;color:var(--tinta-2);margin:8px 0 0}#loginArena a{color:var(--tinta)}`;
    document.head.appendChild(st); document.body.appendChild(c);
    c.querySelector('#laConsent').onchange = e => { c.querySelector('#laGoogle').disabled = !e.target.checked; };
    c.querySelector('#laGoogle').onclick = async () => {
      try { localStorage.setItem('arena-consent', new Date().toISOString()); } catch (e) {}
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (error) c.querySelector('#laMsg').textContent = 'No pude abrir Google: ' + error.message;
    };
    return c;
  }
  function mostrarLogin(msg) { const c = capa(); c.style.display = 'grid'; if (msg) c.querySelector('#laMsg').textContent = msg; }
  function ocultarLogin() { const c = document.getElementById('loginArena'); if (c) c.style.display = 'none'; }

  async function alEntrar(s) {
    sesion = s; ocultarLogin();
    const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
    perfil = data || { display_name: (s.user.user_metadata && s.user.user_metadata.full_name) || s.user.email };
    if (!perfil.consent_at) { try { await sb.from('profiles').update({ consent_at: localStorage.getItem('arena-consent') || new Date().toISOString() }).eq('id', s.user.id); } catch (e) {} }
    await cargarAprendices();
    try { modo('inicio'); } catch (e) {}
  }

  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js';
  s.onload = async () => {
    sb = window.supabase.createClient(ARENA.supabaseUrl, ARENA.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
    sb.auth.onAuthStateChange((ev, ses) => { if (ses && (!sesion || ses.access_token !== sesion.access_token)) { const nuevo = !sesion; sesion = ses; if (nuevo) alEntrar(ses); } if (!ses) { sesion = null; mostrarLogin(); } });
    const { data } = await sb.auth.getSession();
    if (data.session) alEntrar(data.session); else mostrarLogin();
  };
  s.onerror = () => mostrarLogin('No pude cargar el inicio de sesión. Revisa tu internet.');
  mostrarLogin(); document.head.appendChild(s);
})();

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

  /* ---------- portada (pantalla de inicio + entrada con Google) ---------- */
  function capa() {
    let c = document.getElementById('loginArena'); if (c) return c;
    c = document.createElement('div'); c.id = 'loginArena';
    const R = n => './retratos/' + n + '.webp?v=1';
    const fila15 = ['pixel', 'luna', 'nova', 'chispa', 'rayo', 'turbo', 'profe', 'cohetin', 'predi', 'preguntin', 'nubi', 'chati', 'lemi', 'tuerqui', 'norti'];
    c.innerHTML = `
    <header class="pt-barra">
      <span class="pt-marca">La Arena</span>
      <span class="pt-evento">Hackathon EduTech · Eight Academy · n8n · Quito 2026</span>
      <a class="pt-entrar" href="#laCta">Entrar</a>
    </header>

    <main class="pt-main">
      <section class="pt-texto">
        <p class="pt-antes">La evaluación de la era de la IA</p>
        <h1>ChatGPT ya saca 10 en la tarea. Aquí se mide cómo piensas tú.</h1>
        <p class="pt-sub">Tu aprendiz es una IA que no sabe nada. Le enseñas un tema hablando, debate contra el aprendiz de otra persona y un juez decide con indicadores. Gana quien mejor enseñó.</p>

        <ol class="pt-pasos">
          <li style="--c:var(--menta)"><span class="pt-n">1</span><div><b>Enséñale con tu voz</b><span>Tienes minutos contados para explicarle un problema real. Se equivoca a propósito: si lo corriges, sube de nivel.</span></div></li>
          <li style="--c:var(--coral)"><span class="pt-n">2</span><div><b>Llévalo a la Arena</b><span>Tres rondas de debate contra otro aprendiz. Solo puede usar lo que tú le enseñaste.</span></div></li>
          <li style="--c:var(--girasol)"><span class="pt-n">3</span><div><b>El juez te mide</b><span>Claridad, evidencia, viabilidad, fidelidad y refutación. Y te dice en qué fallaste.</span></div></li>
        </ol>

        <div class="pt-cta" id="laCta">
          <label class="la-ok" id="laOk"><input type="checkbox" id="laConsent"> <span>Acepto que La Arena use mi voz <b>en vivo</b> para conversar (no se graba ni se guarda) y que guarde el <b>texto</b> de lo que le enseño a mi aprendiz. Si tengo menos de 15 años, mi representante está de acuerdo.</span></label>
          <button id="laGoogle" type="button"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Entrar con Google</button>
          <p class="la-msg" id="laMsg" role="status"></p>
        </div>
        <p class="la-pie">Solo para mayores de 18 años mientras dure la prueba con Gemini. <a href="/privacidad/" target="_blank">Privacidad</a> · <a href="/terminos/" target="_blank">Términos</a></p>
      </section>

      <section class="pt-escena" aria-label="Ejemplo de un combate en la Arena">
        <div class="pt-ring">
          <div class="pt-tema"><small>Combate sobre</small>¿Cómo bajar la deserción en un colegio de Quito?</div>
          <div class="pt-peleadores">
            <figure class="pt-p a"><img src="${R('pixel')}" alt="" width="448" height="448"><figcaption><b>Pixel</b><span>entrenado por Mateo</span></figcaption></figure>
            <span class="pt-vs">VS</span>
            <figure class="pt-p b"><img src="${R('turbo')}" alt="" width="448" height="448"><figcaption><b>Turbo</b><span>entrenado por Sofía</span></figcaption></figure>
          </div>
          <p class="pt-burbuja a">«Según lo que me enseñó Mateo, los chicos se van cuando nadie nota que faltan. Propongo una alerta al tutor desde la segunda falta.»</p>
          <p class="pt-burbuja b">«Mi entrenadora no me enseñó cuánto cuesta eso. ¿Me lo explicas?»</p>
        </div>
        <div class="pt-juez">
          <div class="pt-juez-top"><b>El juez</b><span class="pt-ley"><em style="--c:var(--menta)">Pixel</em><em style="--c:var(--coral)">Turbo</em></span><span>Gana <i>Pixel</i>, 8,2 a 6,4</span></div>
          <div class="pt-kpi"><span>Claridad</span><i style="--a:86%;--b:70%"></i></div>
          <div class="pt-kpi"><span>Evidencia</span><i style="--a:78%;--b:52%"></i></div>
          <div class="pt-kpi"><span>Fidelidad</span><i style="--a:94%;--b:88%"></i></div>
        </div>
      </section>
    </main>

    <footer class="pt-fila" aria-label="Aprendices disponibles">
      <div class="pt-cinta">${fila15.concat(fila15).map(n => `<img src="${R(n)}" alt="" loading="lazy" width="448" height="448">`).join('')}</div>
      <span>15 aprendices para elegir. Hecho con n8n, Gemini Live, Supabase y Cloudflare.</span>
    </footer>`;

    const st = document.createElement('style');
    st.textContent = `
#loginArena{position:fixed;inset:0;z-index:100;overflow:auto;display:grid;grid-template-rows:auto 1fr auto;
  background:radial-gradient(60% 55% at 78% 45%,color-mix(in srgb,var(--menta) 16%,transparent),transparent 70%),radial-gradient(45% 45% at 95% 80%,color-mix(in srgb,var(--coral) 14%,transparent),transparent 70%),var(--papel);color:var(--tinta)}
#loginArena *{box-sizing:border-box}#loginArena{text-align:left}
.pt-barra{width:100%;max-width:1240px;margin:0 auto;padding:18px 24px 0;display:flex;align-items:center;gap:16px}
.pt-marca{font:800 24px/1 var(--display);letter-spacing:-.02em}
.pt-evento{flex:1;font-size:13px;color:var(--tinta-2)}
.pt-entrar{font-weight:700;color:var(--tinta);text-decoration:none;padding:9px 18px;border-radius:999px;background:var(--hoja)}
.pt-main{width:100%;max-width:1240px;margin:0 auto;padding:clamp(16px,3vh,40px) 24px;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:clamp(24px,4vw,64px);align-items:center}
.pt-antes{margin:0 0 10px;font-weight:700;color:var(--cuerpo-osc)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .pt-antes{color:var(--menta)}}
:root[data-theme="dark"] .pt-antes{color:var(--menta)}
.pt-texto h1{margin:0;font:800 clamp(34px,4.1vw,58px)/1.02 var(--display);letter-spacing:-.025em;text-wrap:balance}
.pt-sub{margin:14px 0 0;font-size:clamp(16px,1.3vw,19px);color:var(--tinta-2);max-width:52ch}
.pt-pasos{list-style:none;margin:clamp(14px,2.6vh,26px) 0 0;padding:0;display:grid;gap:10px}
.pt-pasos li{display:flex;gap:14px;align-items:flex-start}
.pt-n{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--c);color:#fff;font:800 16px/1 var(--display)}
.pt-pasos b{display:block;font:800 18px/1.2 var(--display)}
.pt-pasos li span:not(.pt-n){display:block;font-size:15px;color:var(--tinta-2);line-height:1.4}
.pt-cta{margin-top:clamp(16px,2.8vh,28px);background:var(--hoja);border-radius:var(--radio-grande);padding:16px 18px;max-width:560px}
#loginArena .la-ok{display:flex;gap:10px;text-align:left;font-size:13px;line-height:1.45;color:var(--tinta-2);margin-bottom:12px;cursor:pointer;border-radius:10px;transition:background .3s}
#loginArena .la-ok input{margin-top:2px;width:18px;height:18px;flex:none;accent-color:var(--menta)}
#loginArena .la-ok.falta{animation:pt-sacude .4s;background:var(--coral-2)}
@keyframes pt-sacude{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
#laGoogle{display:inline-flex;gap:10px;align-items:center;justify-content:center;width:100%;border:0;border-radius:999px;padding:15px 20px;font:700 17px var(--texto);background:var(--tinta);color:var(--hoja);cursor:pointer;transition:transform .15s}
#laGoogle:hover{transform:translateY(-1px)}#laGoogle:active{transform:translateY(1px) scale(.98)}
#loginArena .la-msg{min-height:0;color:var(--alerta);font-size:14px;margin:8px 0 0}
#loginArena .la-msg:empty{display:none}
#loginArena .la-pie{font-size:12px;color:var(--tinta-2);margin:10px 0 0 4px}#loginArena a{color:var(--tinta)}

.pt-escena{display:grid;gap:14px}
.pt-ring{background:var(--hoja);border-radius:var(--radio-grande);padding:18px 20px 20px;position:relative;overflow:hidden}
.pt-tema{font:700 16px/1.3 var(--display)}.pt-tema small{display:block;font:400 13px var(--texto);color:var(--tinta-2)}
.pt-peleadores{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;margin:6px 0 4px}
.pt-p{margin:0;text-align:center}
.pt-p img{width:min(150px,17vh,100%);height:auto;aspect-ratio:1;display:block;margin:0 auto;filter:drop-shadow(0 10px 14px rgba(0,0,0,.18));animation:pt-respira 4.2s ease-in-out infinite;transform-origin:50% 90%}
.pt-p.b img{animation-delay:-2.1s;transform:scaleX(-1)}
.pt-p.b img{animation-name:pt-respira-b}
@keyframes pt-respira{50%{transform:translateY(-4px) scale(1.02,.98)}}
@keyframes pt-respira-b{0%,100%{transform:scaleX(-1)}50%{transform:scaleX(-1) translateY(-4px) scale(1.02,.98)}}
.pt-p figcaption b{display:block;font:800 18px/1.1 var(--display)}
.pt-p figcaption span{font-size:13px;color:var(--tinta-2)}
.pt-vs{font:800 22px/1 var(--display);color:var(--tinta-2);padding:0 6px}
.pt-burbuja{margin:10px 0 0;padding:10px 14px;border-radius:18px;font-size:14.5px;line-height:1.4;max-width:88%;opacity:0;animation:pt-entra .5s ease-out forwards}
.pt-burbuja.a{background:var(--menta-2);border-bottom-left-radius:6px;animation-delay:.5s}
.pt-burbuja.b{background:var(--coral-2);border-bottom-right-radius:6px;margin-left:auto;animation-delay:1.4s}
@keyframes pt-entra{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.pt-juez{background:var(--hoja);border-radius:var(--radio-grande);padding:14px 20px 16px;display:grid;gap:8px}
.pt-juez-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:10px}
.pt-juez-top b{font:800 17px/1 var(--display)}.pt-ley{flex:1;display:flex;gap:12px}.pt-ley em{font-style:normal;font-size:13px;color:var(--tinta-2);display:inline-flex;align-items:center;gap:5px}.pt-ley em::before{content:"";width:10px;height:10px;border-radius:50%;background:var(--c)}.pt-juez-top span{font-size:14px;color:var(--tinta-2)}.pt-juez-top i{font-style:normal;font-weight:700;color:var(--tinta)}
.pt-kpi{display:grid;grid-template-columns:84px 1fr;align-items:center;gap:10px;font-size:13px;color:var(--tinta-2)}
.pt-kpi i{position:relative;height:16px;display:block}
.pt-kpi i::before,.pt-kpi i::after{content:"";position:absolute;left:0;height:6px;border-radius:9px;transform-origin:left;animation:pt-barra 1s cubic-bezier(.2,.8,.2,1) both}
.pt-kpi i::before{top:0;width:var(--a);background:var(--menta);animation-delay:2s}
.pt-kpi i::after{bottom:0;width:var(--b);background:var(--coral);animation-delay:2.15s}
@keyframes pt-barra{from{transform:scaleX(0)}}

.pt-fila{width:100%;max-width:1240px;margin:0 auto;padding:0 24px 16px;display:flex;align-items:center;gap:16px;overflow:hidden}
.pt-fila span{flex:none;font-size:13px;color:var(--tinta-2);max-width:30ch}
.pt-cinta{flex:1;min-width:0;display:flex;gap:6px;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.pt-cinta img{width:48px;height:48px;flex:none;animation:pt-cinta 40s linear infinite}
@keyframes pt-cinta{to{transform:translateX(calc(-15 * 54px))}}

@media (max-height:780px) and (min-width:861px){.pt-fila{display:none}.pt-pasos{gap:6px}.pt-pasos li span:not(.pt-n){font-size:14px}.pt-texto h1{font-size:clamp(32px,3.6vw,48px)}.pt-sub{font-size:16px;margin-top:10px}.pt-main{padding-top:8px;padding-bottom:8px}.pt-cta{padding:12px 16px}#loginArena .la-ok{margin-bottom:8px}}
@media (max-width:860px){
  .pt-evento{display:none}.pt-barra{justify-content:space-between}
  .pt-main{grid-template-columns:1fr;padding:16px}
  .pt-texto{display:contents}
  .pt-antes{order:1;margin:0}.pt-texto h1{order:2}.pt-sub{order:3;margin:0}
  .pt-escena{order:4}.pt-pasos{order:5;margin:0}.pt-cta{order:6;margin:0}.la-pie{order:7}
  .pt-main{display:flex;flex-direction:column;gap:14px}
  .pt-fila{flex-direction:column;align-items:stretch;padding:0 16px 20px}.pt-fila span{max-width:none;text-align:center}
}
@media (prefers-reduced-motion:reduce){#loginArena *{animation:none!important}.pt-burbuja{opacity:1}}`;
    document.head.appendChild(st); document.body.appendChild(c);
    const ok = c.querySelector('#laOk'), chk = c.querySelector('#laConsent'), msg = c.querySelector('#laMsg');
    chk.onchange = () => { ok.classList.remove('falta'); if (chk.checked) msg.textContent = ''; };
    c.querySelector('.pt-entrar').onclick = e => { e.preventDefault(); c.querySelector('#laCta').scrollIntoView({ behavior: 'smooth', block: 'center' }); chk.focus(); };
    c.querySelector('#laGoogle').onclick = async () => {
      if (!chk.checked) { ok.classList.remove('falta'); void ok.offsetWidth; ok.classList.add('falta'); msg.textContent = 'Marca la casilla para continuar.'; chk.focus(); return; }
      if (!sb) { msg.textContent = 'Todavía estoy cargando el inicio de sesión. Prueba en un segundo.'; return; }
      try { localStorage.setItem('arena-consent', new Date().toISOString()); } catch (e) {}
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (error) msg.textContent = 'No pude abrir Google: ' + error.message;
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

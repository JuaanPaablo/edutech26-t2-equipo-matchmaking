// Feynman · modo producción (solo se activa cuando la página la sirve el Worker de Cloudflare,
// que define window.ARENA en /config.js). En localhost no hace nada y todo sigue como antes.
//  - Login con Google (Supabase Auth) y consentimiento antes de usar la app
//  - Aprendices y memoria en Supabase (tablas aprendices, lecciones; vista aprendiz_nivel), con RLS
//  - Las llamadas a n8n van por /api/* con el token del usuario (el Worker las verifica)
(function () {
  if (!window.ARENA || !window.ARENA.supabaseUrl) {
    // En localhost, ?portada muestra la portada para revisarla (sin login real)
    if (new URLSearchParams(location.search).has('portada')) { const ver = () => mostrarLogin(); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ver); else ver(); }
    return;
  }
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
    // Entrenar por chat (en la app, Telegram, WhatsApp): todo pasa por el Worker y queda en Supabase
    if (ruta === '/mascota-chat-vincular') return api('chat-vincular', { aprendiz_id: idDe(body.mascota), tema: body.tema });
    if (ruta === '/mascota-chat-estado') return api('chat-estado', { codigo: body.codigo, desde: body.desde });
    if (ruta === '/mascota-chat') return api('chat', { codigo: body.codigo, texto: body.texto });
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
    // Elenco: Turbo (el del casco) al centro y los demás a los lados, cada vez más chicos
    const elenco = ['lemi', 'nubi', 'luna', 'pixel', 'chispa', 'turbo', 'nova', 'rayo', 'profe', 'predi', 'cohetin'];
    const centro = 5;
    const figuras = elenco.map((n, i) => {
      const d = Math.abs(i - centro);
      return `<img class="pt-a${d > 3 ? ' lejos' : ''}" src="${R(n)}" alt="" width="448" height="448" style="--d:${d};--i:${i};--k:${[1, .72, .58, .48, .4, .34][d]}">`;
    }).join('');
    c.innerHTML = `
    <div class="pt-hero">
    <header class="pt-barra">
      <span class="pt-marca">Feynman</span>
      <nav class="pt-nav"><a href="#ptComo">Cómo funciona</a><a href="#ptArenas">Arenas</a><a href="#ptPlanes">Planes</a></nav>
      <a class="pt-entrar" href="#laGoogle">Entrar</a>
    </header>

    <main class="pt-main">
      <h1>¿Sabes lo suficiente<br>para enseñarlo?</h1>
      <p class="pt-sub">Tu aprendiz no sabe nada. Enséñale, llévalo a la Arena y demuestra cómo piensas.</p>
      <div class="pt-cta">
        <button id="laGoogle" type="button"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg> Acepto el reto</button>
        <label class="la-ok" id="laOk"><input type="checkbox" id="laConsent"> <span>Acepto que use mi voz en vivo (no se graba) y guarde lo que le enseño. <a href="/privacidad/" target="_blank">Privacidad</a> · <a href="/terminos/" target="_blank">Términos</a></span></label>
        <p class="la-msg" id="laMsg" role="status"></p>
      </div>
    </main>

    <section class="pt-elenco" aria-hidden="true">${figuras}<div class="pt-piso"></div></section>
    <a class="pt-baja" href="#ptComo" aria-label="Ver más">Conoce cómo funciona <span aria-hidden="true">↓</span></a>
    <button class="pt-qr" id="ptQr" type="button" aria-label="Ver el código QR en grande para escanearlo con el celular"><span class="pt-qr-img"></span><b>Juega desde tu celular</b><small>Escanéalo con la cámara</small></button>
    </div>
    <div class="pt-qr-grande" id="ptQrGrande" role="dialog" aria-label="Código QR para abrir Feynman en el celular" hidden>
      <div class="pt-qr-caja"><span class="pt-qr-img"></span><b>Escanea y juega desde tu celular</b><small class="pt-qr-url"></small><span class="pt-qr-cerrar">Toca en cualquier parte o pulsa Esc para cerrar</span></div>
    </div>

    <section class="pt-sec" id="ptComo">
      <p class="pt-kicker">El aprendizaje pasivo está muriendo</p>
      <h2>Escuchar y copiar ya no alcanza.<br>Es la era del aprendizaje activo.</h2>
      <p class="pt-lead">Con la IA, cualquiera obtiene una respuesta en segundos. Lo que vale ahora es entenderla tan bien como para explicarla y defenderla. Eso solo se logra haciendo.</p>
      <div class="pt-datos">
        <div><b>1,5×</b><p>Más probabilidad de reprobar en clases magistrales que en clases con aprendizaje activo.</p><a href="https://www.pnas.org/doi/10.1073/pnas.1319030111" target="_blank" rel="noopener">Freeman et al., PNAS 2014</a></div>
        <div><b>−17 %</b><p>Peores notas en el examen para quienes practicaron con ChatGPT sin guías y luego lo perdieron: lo usaron como muleta.</p><a href="https://www.pnas.org/doi/10.1073/pnas.2422633122" target="_blank" rel="noopener">Bastani et al., PNAS 2025</a></div>
        <div><b>Enseñar</b><p>Explicarle algo a otro obliga a ordenar las ideas y encontrar los huecos: se aprende más enseñando que releyendo.</p><a href="https://doi.org/10.1016/j.cedpsych.2013.12.002" target="_blank" rel="noopener">Fiorella y Mayer, 2014</a></div>
      </div>
      <h2 class="pt-h2b">Aprender enseñando, en tres pasos</h2>
      <p class="pt-lead">La IA no puede hacerte la tarea, porque eres tú quien le enseña a la IA.</p>
      <ol class="pt-pasos">
        <li><b>1</b><h3>Enséñale</h3><p>Eliges un problema real y se lo explicas por voz a tu aprendiz. No sabe nada: solo aprende lo que tú le dices.</p></li>
        <li><b>2</b><h3>Llévalo a la Arena</h3><p>Tu aprendiz debate contra el de otro estudiante, en tres rondas, con lo que le enseñaste.</p></li>
        <li><b>3</b><h3>Los jueces deciden</h3><p>Un panel de jueces puntúa con criterios claros y te dice qué reforzar. Si pierdes, vuelves a entrenarlo.</p></li>
      </ol>
    </section>

    <section class="pt-sec" id="ptArenas">
      <h2>Cada problema tiene su arena</h2>
      <p class="pt-lead">Cada arena tiene sus propios jueces y su forma de medir. El ring de debate es la arena por defecto.</p>
      <ul class="pt-arenas">
        <li><span>🥊</span><b>Ring de debate</b><small>Claridad, evidencia y refutación</small></li>
        <li><span>🏭</span><b>Fábrica de chocolate</b><small>Capacidad, merma y costo</small></li>
        <li><span>💡</span><b>Hackathon</b><small>Barrera de entrada, impacto y viabilidad</small></li>
        <li><span>🏥</span><b>Centro de salud</b><small>Tiempo de espera y resultados</small></li>
        <li><span>🏛️</span><b>Concejo municipal</b><small>Presupuesto, cobertura y equidad</small></li>
        <li><span>🌱</span><b>Huerto y ambiente</b><small>Agua, CO₂ y biodiversidad</small></li>
      </ul>
      <p class="pt-nota">Y más: colegio, laboratorio, mercado, tribunal y sala de redacción. Además, torneos con llaves hasta el campeón.</p>
    </section>

    <section class="pt-sec" id="ptPlanes">
      <h2>Planes</h2>
      <p class="pt-lead">Empieza gratis con tu clase. Cuando quieras llevarlo a todo el colegio, hay un piloto sin costo.</p>
      <div class="pt-planes">
        <article class="pt-plan">
          <h3>Gratis</h3><p class="pt-para">Para un docente y su clase</p>
          <p class="pt-precio"><b>USD 0</b></p>
          <ul><li>1 docente y 1 clase de hasta 35 estudiantes</li><li>Ring de debate y 1 arena más</li><li>Combates y torneos dentro de la clase</li><li>Minutos de voz con tope mensual</li></ul>
          <a class="pt-btn" href="#laGoogle" data-entrar>Empezar gratis</a>
        </article>
        <article class="pt-plan pt-destacado">
          <span class="pt-tag">Recomendado</span>
          <h3>Pro</h3><p class="pt-para">Para colegios</p>
          <p class="pt-precio"><b>USD 2</b> por estudiante al mes</p>
          <p class="pt-fact">Facturado por año escolar (USD 20 por estudiante)</p>
          <ul><li>Todas las arenas y torneos entre cursos y colegios</li><li>Tablero docente: qué enseñó cada estudiante y qué errores tenía</li><li>Informe de evidencia de aprendizaje</li><li>20 minutos de voz por estudiante al mes</li><li>Capacitación para docentes</li></ul>
          <a class="pt-btn pt-btn-pri" href="#ptContacto">Pedir un piloto gratis</a>
          <p class="pt-fact">Piloto acompañado de 8 a 12 semanas</p>
        </article>
        <article class="pt-plan">
          <h3>Social</h3><p class="pt-para">Para colegios fiscomisionales</p>
          <p class="pt-precio"><b>USD 1</b> por estudiante al mes</p>
          <ul><li>Todo lo del plan Pro</li><li>Modo de dispositivo compartido: un equipo por grupo</li><li>Apoyo para conseguir fondos de cooperación</li></ul>
          <a class="pt-btn" href="#ptContacto">Hablemos</a>
        </article>
        <article class="pt-plan">
          <h3>Empresas</h3><p class="pt-para">Torneos patrocinados</p>
          <p class="pt-precio">Desde <b>USD 1.500</b> por torneo</p>
          <ul><li>Su problema real convertido en una arena, con sus indicadores</li><li>Torneo intercolegial transmitido</li><li>Informe con las mejores ideas de los estudiantes</li></ul>
          <a class="pt-btn" href="#ptContacto">Proponer un reto</a>
        </article>
      </div>
      <p class="pt-nota">Precios referenciales en dólares, sin IVA (15 %).</p>
    </section>

    <section class="pt-sec" id="ptFaq">
      <h2>Preguntas frecuentes</h2>
      <div class="pt-faq">
        <details><summary>¿La IA no le hace la tarea al estudiante?</summary><p>No. El aprendiz solo sabe lo que su entrenador le enseñó. Si le preguntan algo que no aprendió, lo reconoce.</p></details>
        <details><summary>¿Se graba la voz?</summary><p>No. La voz se usa en vivo para la conversación y no se guarda. Se guardan las ideas que el estudiante le enseñó a su aprendiz.</p></details>
        <details><summary>¿Necesito micrófono?</summary><p>Es lo ideal, pero también puedes entrenar escribiendo.</p></details>
        <details><summary>¿Quién puede usarlo hoy?</summary><p>Durante la prueba, personas mayores de 18 años. La versión para colegios, con consentimiento de las familias, viene con el piloto.</p></details>
      </div>
    </section>

    <section class="pt-sec pt-final" id="ptContacto">
      <h2>¿Colegio o empresa?</h2>
      <p class="pt-lead">Agenda una demo y armamos un piloto a la medida de tu institución.</p>
      <a class="pt-btn pt-btn-pri" href="#laGoogle" data-entrar>Probar ahora</a>
    </section>

    <footer class="pt-pie"><span>Hackathon EduTech · Eight Academy · n8n · Quito 2026</span><span>Para mayores de 18 años durante la prueba</span></footer>`;

    const st = document.createElement('style');
    st.textContent = `
#loginArena{position:fixed;inset:0;z-index:100;overflow-y:auto;scroll-behavior:smooth;display:block;text-align:center;color:var(--tinta);
  background:radial-gradient(70% 50% at 50% 100%,color-mix(in srgb,var(--menta) 22%,transparent),transparent 70%),radial-gradient(40% 35% at 15% 90%,color-mix(in srgb,var(--coral) 12%,transparent),transparent 70%),radial-gradient(40% 35% at 85% 90%,color-mix(in srgb,var(--girasol) 12%,transparent),transparent 70%),var(--papel)}
#loginArena *{box-sizing:border-box}
.pt-hero{position:relative;min-height:100svh;display:grid;grid-template-rows:auto auto 1fr auto}
/* QR para abrir la app en el celular (pensado para el proyector): solo en pantallas grandes */
.pt-qr{display:none;position:absolute;right:max(24px,calc((100vw - 1240px) / 2 + 24px));top:clamp(150px,36vh,330px);z-index:3;width:178px;padding:14px 14px 12px;border:0;border-radius:22px;background:var(--hoja);color:var(--tinta);cursor:zoom-in;text-align:center;box-shadow:0 14px 34px rgba(0,0,0,.16);transition:transform .2s;opacity:0;animation:pt-sube .8s cubic-bezier(.2,.8,.2,1) .6s forwards}
.pt-qr:hover{transform:translateY(-3px)}
.pt-qr .pt-qr-img{display:block;background:#fff;border-radius:12px;padding:8px;line-height:0}
.pt-qr .pt-qr-img svg,.pt-qr-grande .pt-qr-img svg{width:100%;height:auto;display:block}
.pt-qr b{display:block;margin-top:10px;font:800 15px/1.2 var(--display)}
.pt-qr small{display:block;margin-top:2px;font-size:12px;color:var(--tinta-2)}
@media (min-width:1180px) and (min-height:680px){.pt-qr{display:block}}
.pt-qr-grande{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:24px;background:color-mix(in srgb,var(--papel) 92%,transparent);backdrop-filter:blur(6px);cursor:zoom-out;animation:pt-entra-qr .25s ease-out}
.pt-qr-grande[hidden]{display:none}
@keyframes pt-entra-qr{from{opacity:0}}
.pt-qr-caja{background:#fff;color:#1E2A3A;border-radius:32px;padding:clamp(18px,3vh,32px);width:min(560px,82vh,92vw);text-align:center;box-shadow:0 30px 70px rgba(0,0,0,.3)}
.pt-qr-caja .pt-qr-img{display:block;line-height:0}
.pt-qr-caja b{display:block;margin-top:14px;font:800 clamp(22px,3.4vh,32px)/1.15 var(--display)}
.pt-qr-caja small{display:block;margin-top:6px;font-size:clamp(14px,2vh,18px);color:#55627A;word-break:break-all}
.pt-qr-cerrar{display:block;margin-top:10px;font-size:13px;color:#8A96AA}
.pt-nav{display:flex;gap:22px}.pt-nav a{color:var(--tinta-2);text-decoration:none;font-weight:700;font-size:15px}.pt-nav a:hover{color:var(--tinta)}
.pt-baja{justify-self:center;margin:4px 0 14px;color:var(--tinta-2);text-decoration:none;font-weight:700;font-size:14px;padding:8px 14px;border-radius:999px}
.pt-baja span{display:inline-block;animation:pt-rebota 1.8s ease-in-out infinite}@keyframes pt-rebota{50%{transform:translateY(4px)}}
.pt-sec{max-width:1120px;margin:0 auto;padding:clamp(56px,9vh,96px) 24px 0;scroll-margin-top:12px}
.pt-sec h2{margin:0;font:800 clamp(30px,3.6vw,48px)/1.05 var(--display);letter-spacing:-.02em}
.pt-lead{margin:12px auto 0;max-width:640px;font-size:clamp(16px,1.4vw,19px);color:var(--tinta-2);line-height:1.45}
.pt-nota{margin:18px auto 0;font-size:13.5px;color:var(--tinta-2)}
.pt-kicker{margin:0 0 10px;font-weight:800;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--coral)}
.pt-datos{margin:32px 0 0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px;text-align:left}
.pt-datos div{background:var(--hoja);border-radius:22px;padding:22px}
.pt-datos b{display:block;font:800 40px/1 var(--display);letter-spacing:-.02em}
.pt-datos p{margin:10px 0 12px;color:var(--tinta-2);line-height:1.45;font-size:15px}
.pt-datos a{font-size:12.5px;color:var(--tinta-2)}
.pt-h2b{margin-top:clamp(56px,8vh,88px)!important}
@media (max-width:700px){.pt-datos{grid-template-columns:1fr}}
.pt-pasos{list-style:none;padding:0;margin:36px 0 0;display:grid;grid-template-columns:repeat(3,1fr);gap:18px;text-align:left}
.pt-pasos li{background:var(--hoja);border-radius:22px;padding:24px}
.pt-pasos b{display:inline-grid;place-items:center;width:36px;height:36px;border-radius:50%;background:var(--tinta);color:var(--hoja);font:800 18px var(--display)}
.pt-pasos h3{margin:14px 0 6px;font:800 21px var(--display)}.pt-pasos p{margin:0;color:var(--tinta-2);line-height:1.45}
.pt-arenas{list-style:none;padding:0;margin:32px 0 0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;text-align:left}
.pt-arenas li{display:grid;grid-template-columns:auto 1fr;column-gap:12px;align-items:center;background:var(--hoja);border-radius:18px;padding:14px 16px}
.pt-arenas span{grid-row:span 2;font-size:28px}.pt-arenas b{font-size:16px}.pt-arenas small{color:var(--tinta-2);font-size:13.5px}
.pt-planes{margin:36px 0 0;display:grid;grid-template-columns:repeat(4,1fr);gap:16px;text-align:left;align-items:stretch}
.pt-plan{position:relative;display:flex;flex-direction:column;background:var(--hoja);border-radius:22px;padding:24px 20px;border:2px solid transparent}
.pt-destacado{border-color:var(--tinta);box-shadow:0 16px 40px color-mix(in srgb,var(--tinta) 14%,transparent)}
.pt-tag{position:absolute;top:-12px;left:20px;background:var(--tinta);color:var(--hoja);font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px}
.pt-plan h3{margin:0;font:800 24px var(--display)}.pt-para{margin:2px 0 0;color:var(--tinta-2);font-size:14px}
.pt-precio{margin:16px 0 0;font-size:14.5px;color:var(--tinta-2)}.pt-precio b{font:800 32px var(--display);color:var(--tinta);margin-right:4px}
.pt-fact{margin:4px 0 0;font-size:12.5px;color:var(--tinta-2)}
.pt-plan ul{margin:16px 0 18px;padding:0 0 0 18px;font-size:14.5px;line-height:1.45;flex:1}.pt-plan li{margin:0 0 7px}
.pt-btn{display:block;text-align:center;text-decoration:none;font-weight:800;padding:13px 16px;border-radius:999px;background:color-mix(in srgb,var(--tinta) 8%,transparent);color:var(--tinta)}
.pt-btn-pri{background:var(--tinta);color:var(--hoja)}.pt-btn:hover{transform:translateY(-1px)}
.pt-final .pt-btn{display:inline-block;margin-top:22px;padding:15px 30px}
.pt-faq{margin:28px auto 0;max-width:760px;text-align:left}
.pt-faq details{background:var(--hoja);border-radius:16px;padding:16px 20px;margin:0 0 10px}
.pt-faq summary{cursor:pointer;font-weight:800;font-size:16px}.pt-faq p{margin:10px 0 0;color:var(--tinta-2);line-height:1.45}
.pt-final{padding-bottom:56px}
@media (max-width:980px){.pt-planes{grid-template-columns:repeat(2,1fr)}.pt-arenas{grid-template-columns:repeat(2,1fr)}}
@media (max-width:700px){.pt-nav{display:none}.pt-pasos,.pt-planes,.pt-arenas{grid-template-columns:1fr}}
.pt-barra{width:100%;max-width:1240px;margin:0 auto;padding:18px 24px 0;display:flex;align-items:center;justify-content:space-between}
.pt-marca{font:800 24px/1 var(--display);letter-spacing:-.02em}
.pt-entrar{font-weight:700;color:var(--tinta);text-decoration:none;padding:9px 18px;border-radius:999px;background:var(--hoja)}
.pt-main{padding:clamp(20px,6vh,72px) 20px 0;display:flex;flex-direction:column;align-items:center}
.pt-main h1{margin:0;font:800 clamp(38px,5.6vw,84px)/1 var(--display);letter-spacing:-.025em;opacity:0;animation:pt-sube .8s cubic-bezier(.2,.8,.2,1) .05s forwards}
.pt-sub{margin:clamp(12px,2vh,20px) 0 0;font-size:clamp(17px,1.6vw,22px);color:var(--tinta-2);opacity:0;animation:pt-sube .8s cubic-bezier(.2,.8,.2,1) .2s forwards}
.pt-cta{margin-top:clamp(18px,3.4vh,32px);width:min(400px,100%);opacity:0;animation:pt-sube .8s cubic-bezier(.2,.8,.2,1) .35s forwards}
#laGoogle{display:inline-flex;gap:12px;align-items:center;justify-content:center;width:100%;border:0;border-radius:999px;padding:17px 28px;font:700 18px var(--texto);background:var(--tinta);color:var(--hoja);cursor:pointer;box-shadow:0 10px 30px color-mix(in srgb,var(--tinta) 22%,transparent);transition:transform .15s,box-shadow .2s}
#laGoogle:hover{transform:translateY(-2px);box-shadow:0 14px 34px color-mix(in srgb,var(--tinta) 28%,transparent)}
#laGoogle:active{transform:translateY(1px) scale(.98)}
#loginArena .la-ok{display:flex;gap:8px;justify-content:center;align-items:flex-start;text-align:left;font-size:13px;line-height:1.4;color:var(--tinta-2);margin:12px auto 0;padding:6px 8px;border-radius:10px;cursor:pointer;max-width:380px}
#loginArena .la-ok input{margin:1px 0 0;width:16px;height:16px;flex:none;accent-color:var(--menta)}
#loginArena .la-ok a{color:var(--tinta)}
#loginArena .la-ok.falta{animation:pt-sacude .4s;background:var(--coral-2)}
@keyframes pt-sacude{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
#loginArena .la-msg{color:var(--alerta);font-size:14px;margin:6px 0 0}
#loginArena .la-msg:empty{display:none}
@keyframes pt-sube{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}

.pt-elenco{position:relative;display:flex;justify-content:center;align-items:flex-end;min-height:0;padding:0 16px;overflow:hidden}
.pt-a{--s:clamp(150px,min(36vh,22vw),380px);width:calc(var(--s) * var(--k));height:auto;aspect-ratio:1;margin:0 calc(var(--s) * -0.06);position:relative;z-index:calc(10 - var(--d));
  filter:drop-shadow(0 14px 18px rgba(0,0,0,.18));opacity:0;animation:pt-llega .7s cubic-bezier(.3,1.4,.5,1) calc(.45s + var(--d) * .09s) forwards,pt-flota 4.6s ease-in-out calc(var(--i) * -.53s) infinite}
.pt-a:not([style*="--d:0"]){filter:drop-shadow(0 10px 14px rgba(0,0,0,.14)) saturate(.92)}
@keyframes pt-llega{from{opacity:0;transform:translateY(40px) scale(.9)}to{opacity:1}}
@keyframes pt-flota{0%,100%{translate:0 0}50%{translate:0 -7px}}
.pt-piso{position:absolute;left:50%;bottom:4px;width:min(900px,90%);height:40px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--tinta) 14%,transparent),transparent);z-index:0}

.pt-pie{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;width:100%;max-width:1240px;margin:0 auto;padding:10px 24px 16px;font-size:12px;color:var(--tinta-2)}
@media (max-height:820px) and (min-width:861px){.pt-a{--s:clamp(130px,min(29vh,20vw),380px)}.pt-main{padding-top:clamp(12px,4vh,40px)}}
@media (max-width:860px){
  .pt-a.lejos{display:none}
  .pt-a{--s:clamp(120px,25vw,240px)}.pt-a[style*="--d:4"],.pt-a[style*="--d:5"]{display:none}.pt-elenco{align-items:center;padding-bottom:16px}.pt-piso{bottom:calc(50% - 90px)}
  .pt-elenco{padding-top:24px}
  .pt-pie{justify-content:center;text-align:center}
}
@media (max-width:520px){.pt-elenco{padding:0 4px 16px}.pt-a[style*="--d:3"]{display:none}.pt-a{--s:33vw;margin:0 calc(var(--s) * -0.08)}.pt-piso{bottom:calc(50% - 70px)}}
@media (prefers-reduced-motion:reduce){#loginArena *{animation:none!important;opacity:1!important}}`;
    document.head.appendChild(st); document.body.appendChild(c);
    // QR con la dirección de la app: al escanearlo, se abre Feynman en el celular
    const urlApp = location.origin + '/';
    c.querySelector('.pt-qr-url').textContent = urlApp.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const pintarQR = () => {
      if (!window.qrcode) return false;
      const q = qrcode(0, 'M'); q.addData(urlApp); q.make();
      const svg = q.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
      c.querySelectorAll('.pt-qr-img').forEach(e => { e.innerHTML = svg; });
      return true;
    };
    if (!pintarQR()) {
      if (document.readyState === 'complete') { const js = document.createElement('script'); js.src = '/vendor/qr/qrcode.js'; js.onload = pintarQR; document.head.appendChild(js); }
      else window.addEventListener('load', () => { if (!pintarQR()) { const js = document.createElement('script'); js.src = '/vendor/qr/qrcode.js'; js.onload = pintarQR; document.head.appendChild(js); } });
    }
    const grande = c.querySelector('#ptQrGrande');
    const verGrande = on => { grande.hidden = !on; if (!on) c.querySelector('#ptQr').focus(); };
    c.querySelector('#ptQr').onclick = () => verGrande(true);
    grande.onclick = () => verGrande(false);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !grande.hidden) verGrande(false); });
    const ok = c.querySelector('#laOk'), chk = c.querySelector('#laConsent'), msg = c.querySelector('#laMsg');
    chk.onchange = () => { ok.classList.remove('falta'); if (chk.checked) msg.textContent = ''; };
    c.querySelector('.pt-entrar').onclick = e => { e.preventDefault(); c.querySelector('#laGoogle').click(); };
    c.querySelectorAll('[data-entrar]').forEach(a => a.onclick = e => { e.preventDefault(); c.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => c.querySelector('#laConsent').focus(), 500); });
    c.querySelector('#laGoogle').onclick = async () => {
      if (!chk.checked) { ok.classList.remove('falta'); void ok.offsetWidth; ok.classList.add('falta'); msg.textContent = 'Marca la casilla para continuar.'; chk.focus(); return; }
      if (!sb) { msg.textContent = 'Todavía estoy cargando el inicio de sesión. Prueba en un segundo.'; return; }
      try { localStorage.setItem('arena-consent', new Date().toISOString()); } catch (e) {}
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
      if (error) msg.textContent = 'No pude abrir Google: ' + error.message;
    };
    return c;
  }
  function mostrarLogin(msg) { const c = capa(); c.style.display = 'block'; if (msg) c.querySelector('#laMsg').textContent = msg; }
  function ocultarLogin() { const c = document.getElementById('loginArena'); if (c) c.style.display = 'none'; }

  /* ---------- botón de cuenta (círculo arriba a la derecha): vive en /cuenta.js, compartido con Mi panel ---------- */
  function cuenta(s) {
    const montar = () => window.ArenaCuenta && ArenaCuenta.montar({
      sesion: s, sb, nombre: perfil && perfil.display_name, contenedor: document.querySelector('header.barra'),
      antesDeSalir: () => { if (typeof activo !== 'undefined' && activo && typeof parar === 'function') parar(); },
    });
    if (window.ArenaCuenta) return montar();
    const js = document.createElement('script'); js.src = '/cuenta.js?v=1'; js.onload = montar; document.head.appendChild(js);
  }

  /* ---------- «Entrando a tu cuenta…»: si ya hay sesión guardada, no se muestra la portada ---------- */
  // Antes, al recargar con sesión iniciada, la portada quedaba encima varios segundos (mientras bajaba supabase-js,
  // se confirmaba la sesión y cargaban los aprendices) y parecía que la app estaba congelada.
  const claveSesion = 'sb-' + new URL(ARENA.supabaseUrl).hostname.split('.')[0] + '-auth-token';
  const haySesionGuardada = (() => { try { return !!localStorage.getItem(claveSesion) || /[?&]code=/.test(location.search); } catch (e) { return false; } })();
  function velo(on) {
    let v = document.getElementById('entrandoArena');
    if (!on) { if (v) { v.classList.add('fuera'); setTimeout(() => v.remove(), 300); } return; }
    if (v) return;
    v = document.createElement('div'); v.id = 'entrandoArena'; v.setAttribute('role', 'status');
    v.innerHTML = '<b>Feynman</b><i></i><span>Entrando a tu cuenta…</span>';
    const st = document.createElement('style');
    st.textContent = `#entrandoArena{position:fixed;inset:0;z-index:110;display:grid;place-content:center;justify-items:center;gap:14px;background:var(--papel);color:var(--tinta);transition:opacity .3s}
#entrandoArena.fuera{opacity:0;pointer-events:none}
#entrandoArena b{font:800 34px/1 var(--display);letter-spacing:-.02em}
#entrandoArena span{font-size:15px;color:var(--tinta-2)}
#entrandoArena i{width:28px;height:28px;border-radius:50%;border:3px solid var(--linea);border-top-color:var(--menta,#22A699);animation:ea-gira .8s linear infinite}
@keyframes ea-gira{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#entrandoArena i{animation-duration:2.4s}}`;
    document.head.appendChild(st); document.body.appendChild(v);
  }

  let entrando = null; // evita que la app arranque dos veces (onAuthStateChange y getSession llegan casi juntos)
  function alEntrar(s) {
    if (entrando) return entrando;
    entrando = (async () => {
      sesion = s; ocultarLogin();
      try {
        const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle();
        perfil = data || { display_name: (s.user.user_metadata && s.user.user_metadata.full_name) || s.user.email };
        if (!perfil.consent_at) { try { await sb.from('profiles').update({ consent_at: localStorage.getItem('arena-consent') || new Date().toISOString() }).eq('id', s.user.id); } catch (e) {} }
      } catch (e) { perfil = { display_name: (s.user.user_metadata && s.user.user_metadata.full_name) || s.user.email }; }
      try { cuenta(s); } catch (e) {}
      try { await cargarAprendices(); } catch (e) {}
      // «Mi panel» va dentro del menú de la cuenta (círculo de arriba a la derecha)
      try { modo('inicio'); } catch (e) {}
      velo(false);
    })();
    return entrando;
  }
  function sinSesion(msg) { sesion = null; entrando = null; velo(false); mostrarLogin(msg); }

  if (haySesionGuardada) {
    velo(true);
    // Si en 10 s no se confirma la sesión (internet lento o sesión vencida), se muestra la portada
    setTimeout(() => { if (!sesion) sinSesion(); }, 10000);
  } else mostrarLogin();

  // supabase-js servido desde nuestro dominio (sin la ida a jsdelivr); si falla, se usa el CDN
  const cargarSupabase = (src, siFalla) => { const js = document.createElement('script'); js.src = src; js.onload = iniciar; js.onerror = siFalla; document.head.appendChild(js); };
  async function iniciar() {
    sb = window.supabase.createClient(ARENA.supabaseUrl, ARENA.supabaseKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
    sb.auth.onAuthStateChange((ev, ses) => {
      if (ses) { if (sesion && ses.access_token !== sesion.access_token) sesion = ses; else if (!sesion) alEntrar(ses); }
      else if (ev === 'SIGNED_OUT' || !haySesionGuardada) sinSesion();
    });
    const { data } = await sb.auth.getSession();
    if (data.session) alEntrar(data.session); else sinSesion();
  }
  cargarSupabase('/vendor/supabase/supabase.js?v=2.49.4', () =>
    cargarSupabase('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js', () => sinSesion('No pude cargar el inicio de sesión. Revisa tu internet.')));
})();

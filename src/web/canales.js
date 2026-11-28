/* Entrenar por Telegram o WhatsApp: en el paso «¿Cuánto tiempo?» se elige por dónde entrenar.
   Voz = lo de siempre. Telegram/WhatsApp = un QR con un código de un solo uso que enlaza el chat del
   celular con este aprendiz, entrenador y tema (n8n: /mascota-chat-vincular). Mientras el estudiante
   escribe o manda notas de voz desde su celular, la pantalla de entrenamiento lo refleja en vivo
   (/mascota-chat-estado): mensajes, emociones e ideas aprendidas. La memoria es la misma que la de voz.
   Si el canal no está configurado (sin bot o sin número), se puede probar el chat aquí mismo. */
(function(){
  const $ = s => document.querySelector(s);
  const NOMBRE = {voz:'Hablando aquí', app:'Chat', telegram:'Telegram', whatsapp:'WhatsApp'};
  const ICONO = {
    app: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5" stroke-linecap="round"/></svg>',
    voz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 4 3 11l6 2.5M21 4l-3 16-9-6.5M21 4 9 13.5V19l3-3.2"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z"/><path d="M9 9.5c.3 2.2 2.3 4.4 5 5l1.2-1.3-1.8-1-.8.6c-.9-.4-1.7-1.2-2-2l.6-.8-1-1.8z" fill="currentColor" stroke="none"/></svg>'
  };
  let via = 'voz';
  try { via = localStorage.getItem('arena-via') || 'voz'; } catch(e) {}
  let vinculo = null;      // {codigo, canales, mascota, tema, alumno}
  let tick = null, sondeo = null, visto = 0, ideas = 0, espejo = false, simulado = false;

  function enlaces(v){
    const c = v.canales || {}, cod = v.codigo;
    const tg = c.telegram_bot ? `https://t.me/${c.telegram_bot}?start=${cod}` : '';
    const num = String(c.whatsapp_num || '').replace(/\D/g, '');
    const wa = num ? `https://wa.me/${num}?text=${encodeURIComponent(`¡Hola! Quiero entrenar a ${v.mascota} · código ${cod}`)}` : '';
    return {tg, wa};
  }
  function qrSvg(url){
    if (!window.qrcode) return '';
    const q = qrcode(0, 'M'); q.addData(url); q.make();
    return q.createSvgTag({cellSize: 6, margin: 2, scalable: true});
  }

  function pintarVia(){
    const caja = $('#via'); if (!caja) return;
    caja.innerHTML = '';
    ['voz','app','telegram','whatsapp'].forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === via);
      b.innerHTML = ICONO[k] + '<span>' + NOMBRE[k] + '</span>';
      b.onclick = () => { if (k === via) return; via = k; try { localStorage.setItem('arena-via', k); } catch(e) {} pintarPaso(); };
      caja.appendChild(b);
    });
  }

  function pintarPaso(){
    pintarVia();
    const chat = via !== 'voz';
    $('#paso4 h2').textContent = via === 'app' ? 'Entrénalo por chat' : chat ? `Entrénalo desde tu ${NOMBRE[via]}` : '¿Cuánto tiempo?';
    $('#paso4 .ayuda').textContent = via === 'app' ? 'Escríbele aquí mismo: te va a preguntar por el problema y anota lo que le enseñes.' : chat ? 'Escanea el código con la cámara de tu celular. Escríbele o mándale notas de voz: lo que aprenda llega aquí.' : 'Al terminar, tu aprendiz se despide y queda listo para la Arena.';
    ['#tiempos', '#empezarYa'].forEach(s => $(s).classList.toggle('oculto', chat));
    const pista = $('#paso4 .pista'); if (pista) pista.classList.toggle('oculto', chat);
    $('#viaChat').classList.toggle('oculto', !chat);
    pararSondeo();
    if (chat) vincular();
  }

  async function vincular(){
    const caja = $('#viaChat'); const canal = via;
    caja.innerHTML = '<div class="qr-carga">Preparando tu código…</div>';
    let r;
    try { r = await post('/mascota-chat-vincular', {alumno: dueno(mascota), mascota, tema, personalidad: (MASCOTAS[mascota] || {}).pers}); }
    catch(e) { caja.innerHTML = '<p class="qr-aviso">No encuentro el servidor de n8n. Revisa que esté encendido.</p>'; return; }
    if (canal !== via) return;
    if (!r || !r.codigo){ caja.innerHTML = `<p class="qr-aviso">No pude preparar el chat${r && r.error ? ': ' + r.error : ''}. Intenta otra vez en un momento.</p>`; return; }
    vinculo = {codigo: r.codigo, canales: r.canales || {}, mascota, tema, alumno: dueno(mascota)};
    if (canal === 'app'){
      caja.innerHTML = `<div class="qr-tarjeta sin"><div class="qr qr-vacio" aria-hidden="true">${ICONO.app}</div><div class="qr-info"><p>${mascota} te va a escribir primero. Respóndele con tus palabras, con ejemplos y el porqué.</p><button class="btn-pri" type="button" id="probarChat">Empezar el chat</button></div></div>`;
      $('#probarChat').onclick = () => abrirEspejo(true);
      return;
    }
    const {tg, wa} = enlaces(vinculo); const url = canal === 'telegram' ? tg : wa;
    if (url){
      const bot = vinculo.canales.telegram_bot;
      caja.innerHTML = `<div class="qr-tarjeta"><div class="qr">${qrSvg(url)}</div>
        <div class="qr-info"><ol><li>Abre la cámara de tu celular y apunta al código.</li>
        <li>${canal === 'telegram' ? 'Toca <b>Iniciar</b> en Telegram.' : 'Toca <b>Enviar</b> en WhatsApp.'}</li>
        <li>${mascota} te saluda y empieza a preguntarte.</li></ol>
        <p class="qr-cod">Tu código: <b>${r.codigo}</b>${canal === 'telegram' && bot ? ` · bot <b>@${bot}</b>` : ''}</p>
        <a class="btn-ter" href="${url}" target="_blank" rel="noopener">Abrir ${NOMBRE[canal]} en este equipo</a>
        <p class="qr-espera"><i></i><span>Esperando que escanees…</span></p></div></div>`;
      empezarSondeo();
    } else {
      const falta = canal === 'telegram'
        ? 'El bot de Telegram todavía no está encendido en esta computadora (canales/telegram-puente.mjs).'
        : 'WhatsApp necesita un número de empresa verificado por Meta. Lo activamos para el piloto con los colegios.';
      caja.innerHTML = `<div class="qr-tarjeta sin"><div class="qr qr-vacio" aria-hidden="true">${ICONO[canal]}</div>
        <div class="qr-info"><p>${falta}</p><p>Mientras tanto puedes entrenarlo por chat aquí mismo.</p>
        <button class="btn-pri" type="button" id="probarChat">Chatear aquí</button></div></div>`;
      $('#probarChat').onclick = () => { via = 'app'; pintarVia(); abrirEspejo(true); };
    }
  }

  function empezarSondeo(){
    pararSondeo(); visto = 0;
    const tic = tick = async () => {
      if (!vinculo) return;
      let e; try { e = await post('/mascota-chat-estado', {codigo: vinculo.codigo, desde: visto}); } catch(_) { return; }
      if (!e || !e.ok) return;
      if (!espejo && e.conectado){ abrirEspejo(false, e); }
      if (espejo) aplicar(e);
    };
    sondeo = setInterval(tic, 3000); tic();   // 3 s: en producción el Worker permite 30 pedidos por minuto por ruta
  }
  function empezarSondeoYa(){ /* fuerza una lectura inmediata tras enviar */ if (tick) tick(); }
  function pararSondeo(){ clearInterval(sondeo); sondeo = null; }

  function abrirEspejo(sim, e){
    espejo = true; simulado = sim; ideas = 0; visto = 0;
    nivelActual = null; conocidos = new Set(); pintarEleccion();
    entrarEnfoque();
    const canal = NOMBRE[via];
    chatDe(mascota).innerHTML = '';
    $('#enfReloj').textContent = (via === 'app' ? '💬 ' : '📱 ') + canal;
    $('#enfoque').classList.add('por-chat');
    $('#bMute').classList.add('oculto'); $('#bTeclado').classList.add('oculto');
    $('#enfTexto').classList.toggle('oculto', !sim);
    $('#enfTxt').placeholder = `Escríbele a ${mascota}…`;
    estado(sim ? `Chat con ${mascota}` : `Conectado por ${canal}${e && e.nombre ? ' · ' + e.nombre : ''}`, true);
    if (sim){
      setTimeout(() => $('#enfTxt').focus(), 80);
      if (!sondeo) empezarSondeo();
      enviar(`/start ${vinculo.codigo}`, true);
    }
    if (e) aplicar(e);
  }

  function aplicar(e){
    (e.mensajes || []).forEach(m => {
      if (m.de === 'alumno'){ burbuja('yo', m.texto); $('#capYo').textContent = m.texto.slice(-110); $('#capPix').textContent = ''; }
      else { burbuja('pixel', m.texto); $('#capPix').textContent = m.texto; emocion(m.emocion || 'curioso', 4000); if (window.Sonido && Sonido.sfx) try { Sonido.sfx('pop'); } catch(_) {} }
    });
    visto = e.total || visto;
    if (e.mensajes && e.mensajes.length) $('#cajonCuerpo').scrollTop = 1e9;
    const n = (e.conceptos || []).length;
    if (n > ideas && ideas >= 0 && visto > 0){ e.conceptos.slice(ideas).forEach(c => chipIdea(c.concepto)); }
    ideas = n;
    pintar({conceptos: e.conceptos || [], nivel: e.nivel || 0, puntos: e.puntos || 0, errores_detectados: 0});
    if (!simulado) estado(`Conectado por ${NOMBRE[via]}${e.nombre ? ' · ' + e.nombre : ''}`, true);
  }

  let enviando = false;
  async function enviar(t, inicio){
    if (!inicio){ $('#capYo').textContent = t.slice(-110); }
    // un mensaje a la vez: así el aprendiz responde en orden y no se pisa la memoria
    enviando = true; $('#enfTxt').disabled = true; estado(`${mascota} está escribiendo…`, true); emocion('pensativo', 0);
    let r;
    try { r = await post('/mascota-chat', {canal: via, codigo: vinculo.codigo, chat: 'web-' + vinculo.codigo, nombre: dueno(mascota), texto: t}); }
    catch(_) { r = null; }
    enviando = false; $('#enfTxt').disabled = false; $('#enfTxt').focus(); estado(`Chat con ${mascota}`, true);
    if (!r || !r.respuesta) toast(r && r.error ? r.error : 'No pude enviar el mensaje. Intenta otra vez.');
    else if (sondeo) setTimeout(() => sondeo && empezarSondeoYa(), 50);
  }

  function cerrarEspejo(){
    espejo = false; simulado = false; pararSondeo();
    $('#enfoque').classList.remove('por-chat');
    $('#bMute').classList.remove('oculto'); $('#bTeclado').classList.remove('oculto');
    $('#enfTxt').placeholder = 'Escribe lo que le quieres explicar…';
  }

  // --- enganches con la app ---
  const irOrig = window.irPaso;
  window.irPaso = function(n){ irOrig(n); if (n === 4) pintarPaso(); else pararSondeo(); };
  const form = $('#enfTexto'); const subOrig = form.onsubmit;
  form.onsubmit = ev => {
    if (!espejo) return subOrig(ev);
    ev.preventDefault(); const t = $('#enfTxt').value.trim(); if (!t || enviando) return;
    $('#enfTxt').value = ''; enviar(t);
  };
  const finOrig = $('#bFin').onclick;
  $('#bFin').onclick = ev => { if (!espejo) return finOrig(ev); cerrarEspejo(); mostrarResumen(true); };
  const salirOrig = window.salirEnfoque;
  window.salirEnfoque = function(){ if (espejo) cerrarEspejo(); salirOrig(); };
})();

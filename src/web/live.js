/* Modo Live: simulación de una transmisión vertical (9:16) del combate.
   NADA se transmite: público, comentarios, regalos y votos son simulados y reaccionan
   a lo que pasa de verdad en la arena (nombres, tema, ronda, barra de dominio, veredicto).
   Solo observa el DOM de #vArena; no toca la lógica del combate ni del torneo. */
(() => {
  const q = s => document.querySelector(s);
  const vista = q('#vArena'); if (!vista) return;
  const R = a => a[Math.floor(Math.random() * a.length)];
  const azar = (a, b) => a + Math.random() * (b - a);

  // ---------- público simulado (nombres genéricos, comentarios amables) ----------
  const GENTE = ['dani_uio','majo.ec','sofi_gye','nico.ambato','profe.andrea','luchito_cuenca','vale.loja','mateo.ibarra','cami_manabi','tío.pancho','ana.riobamba','santi.quito','abuela.rosa','pao_latacunga','javi.esmeraldas','meli.tena','lu_machala','fer.otavalo','isa.salinas','emi_portoviejo','caro.bogota','rodri.lima','pili.mx','gabo.chile'];
  const COLS = ['#22A699','#F2705E','#FFB627','#7C83FD','#E56BB0','#3DA5F4','#8BC34A','#FF8A3D'];
  const colDe = n => COLS[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % COLS.length];

  const st = { on: false, t0: 0, vistas: 0, likes: 0, calor: 0.2, vA: 0, vB: 0, ivs: [], usadas: new Set(), recientes: [], fase: 'previa', gan: null };
  const nA = () => (q('#dnA') || {}).textContent || 'A';
  const nB = () => (q('#dnB') || {}).textContent || 'B';
  const tema = () => ((q('#arTema') || {}).textContent || '').trim();
  const domPct = () => { const w = parseFloat((q('#domA') || {style:{}}).style.width); return isNaN(w) ? 50 : w; };
  const lider = () => { const d = domPct(); return d > 53 ? nA() : d < 47 ? nB() : null; };
  const otro = n => n === nA() ? nB() : nA();
  const tn = () => document.body.classList.contains('en-torneo') ? ((q('#tnBanda span') || {}).textContent || '').split(' · ')[0] : '';

  // pistas: [lo que comenta el público, lo que se le susurra al aprendiz]
  const PISTAS = [
    ['{X} debería dar un dato con números 📊', 'Da un dato con números concretos'], ['que {X} ponga un ejemplo de la vida real', 'Pon un ejemplo de la vida real'],
    ['que {X} le responda directo a {Y}', 'Respóndele directo a {Y}'], ['que {X} proponga un primer paso concreto', 'Propón un primer paso concreto'],
    ['{X}: di cuánto cuesta y quién lo paga', 'Di cuánto cuesta y quién lo paga'], ['que {X} cierre con una frase corta y clara', 'Cierra con una frase corta y clara'],
  ];
  const PISTAS_TEMA = [
    [/chocolate|cacao/i, [['que {X} hable de usar la cáscara del cacao como abono 🌱', 'La cáscara del cacao se puede usar como abono'], ['{X}: el chocolate que sale mal se puede refundir', 'El chocolate que sale mal se puede refundir en otra receta'], ['que {X} diga que hay que medir el desperdicio por turno', 'Medir el desperdicio en cada turno'], ['{X}: mantenimiento de máquinas = menos producto botado 🔧', 'Con buen mantenimiento de las máquinas se bota menos producto']]],
    [/agua/i, [['que {X} hable de reutilizar el agua de lluvia 🌧️', 'Reutilizar el agua de lluvia'], ['{X}: arreglar fugas primero, es lo más barato', 'Arreglar las fugas primero es lo más barato']]],
    [/basura|recicl|plástico|plastico/i, [['que {X} proponga separar en la fuente ♻️', 'Separar la basura en la fuente'], ['{X}: un punto de reciclaje en cada curso', 'Un punto de reciclaje en cada curso']]],
    [/colegio|escuela|estudiant|clase/i, [['que {X} pregunte qué opinan los estudiantes', 'Preguntar qué opinan los estudiantes'], ['{X}: empezar con un plan piloto en un curso', 'Empezar con un plan piloto en un curso']]],
  ];
  function pistas(){ const t = tema(); let p = PISTAS.slice(); PISTAS_TEMA.forEach(([re, l]) => { if (re.test(t)) p = l.concat(l, p); }); return p; }

  const C = {
    previa: ['¡Holaaa! Llegué temprano 🙌', 'Saludos desde {ciudad} 👋', '¿A qué hora empieza?', 'Vengo por {A} 💚', 'Team {B} 🔥', '¿De qué es el debate hoy?', 'Me encanta este formato 😍', 'Qué bacán la arena 🤩'],
    ronda: ['¡Arrancó la {ronda}! 🔔', 'Ya, ya, ¡{ronda}! 😬', 'Atentos que viene lo bueno', 'Achachay, qué nervios 🥶'],
    turnoA: ['¡Vamos {A}! 💪', 'Buena esa, {A} 👏', 'Ese argumento estuvo buenazo', 'Ñaño, {A} sí sabe 🤓', '{A} vino preparado 📚', 'Jajaja qué buena, {A}'],
    turnoB: ['¡Dale {B}! 🔥', '{B} no se deja 😎', 'Chuta, {B} se puso serio', 'Bien respondido, {B} 👏', 'De una, {B} 💥', '{B} con datos, me gusta'],
    pensando: ['{X} está pensando… 🤔', 'Dale tiempo a {X} 😂', 'Uy, a ver qué dice {X}', 'Silencio que {X} piensa 🤫'],
    lider: ['{L} va adelante en la barra 📈', '¡{L} está dominando!', '{O}, ¡tú puedes remontar! 💪', 'Está parejo pero {L} gana por poquito'],
    parejo: ['¡Está parejísimo! ⚖️', 'No sé quién va ganando 😅', 'Qué debate tan bueno los dos'],
    susurro: ['¡Tiempo fuera! ⏱ A ver qué le sopla su entrenador', 'Ese susurro va a servir 👀', 'Buena estrategia el tiempo fuera'],
    deliberan: ['Los jueces deliberan… 🧑‍⚖️', 'Yo digo que gana {L} 🙏', 'Ya quiero ver el resultado 😬', 'Los dos lo hicieron muy bien 👏'],
    gana: ['¡¡GANÓ {G}!! 🏆🎉', 'Felicitaciones {G} y su entrenador 👏👏', 'Merecido, {G} 💯', '{P} también lo hizo súper bien 💚', 'Revancha, revancha 🔁', 'Aprendí un montón de {temaCorto} 🤓'],
    empate: ['¡Empate! 🤝', 'Los dos se lo merecían 👏', 'Queremos desempate 🔁'],
    general: ['Me encanta cómo explican 😍', 'Esto debería hacerse en mi colegio', '¿Cómo entrenan a los aprendices?', 'Saludos a todos 👋', 'Qué lindos los personajes 🥰', 'Así sí dan ganas de aprender', '¿Esto es con IA? Qué bacán', 'Compartiendo con mis panas 📲', 'Aprendiendo de {temaCorto} 🤓'],
    torneo: ['¡Vamos en la {tn} del torneo! 🏆', '¿Quién llega a la final? 👀', 'El torneo está buenazo 🔥'],
  };
  const CIUDADES = ['Quito','Guayaquil','Cuenca','Ambato','Loja','Manta','Ibarra','Riobamba','Bogotá','Lima'];
  function rellenar(t, x = {}){
    const T = tema(); const pal = T.replace(/[¿?¡!]/g, '').split(/\s+/).filter(Boolean).slice(0, 4); while (pal.length && /^(con|de|del|la|el|más|en|y|a|los|las|por|para|un|una|menos)$/i.test(pal[pal.length - 1])) pal.pop(); const corto = (pal.join(' ') || 'este tema').toLowerCase();
    const L = lider() || nA();
    return t.replace(/\{A\}/g, nA()).replace(/\{B\}/g, nB()).replace(/\{L\}/g, L).replace(/\{O\}/g, otro(L)).replace(/\{X\}/g, x.X || nA()).replace(/\{Y\}/g, x.Y || otro(x.X || nA()))
      .replace(/\{G\}/g, x.G || '').replace(/\{P\}/g, x.P || '').replace(/\{ronda\}/g, x.ronda || 'ronda').replace(/\{ciudad\}/g, R(CIUDADES)).replace(/\{temaCorto\}/g, corto).replace(/\{tn\}/g, tn() || 'ronda');
  }

  // ---------- capa visual ----------
  let capa, chat, ojos, reloj, vbar, vtot, corazones, regalos, likesEl, fondo, fueraI, fueraD;
  function montar(){
    fondo = document.createElement('div'); fondo.className = 'live-fondo'; document.body.appendChild(fondo);
    fueraI = document.createElement('div'); fueraI.className = 'live-fuera izq';
    fueraI.innerHTML = '<b>Modo Live</b><p>Transmisión vertical 9:16 del combate. El público, los comentarios, los regalos y los votos son simulados y reaccionan a lo que pasa en la arena.</p><p>Durante tu tiempo fuera, toca una <b style="display:inline;font:inherit;color:#FFD27A">💡 pista del chat</b> para usarla como susurro.</p><span class="aviso-tt">Simulación — no se transmite a TikTok</span>';
    fueraD = document.createElement('div'); fueraD.className = 'live-fuera der';
    fueraD.innerHTML = '<button type="button" class="live-salir" id="liveSalir">✕ Salir del Live</button>';
    document.body.append(fueraI, fueraD);
    q('#liveSalir').onclick = salir;

    capa = document.createElement('div'); capa.className = 'live-capa'; capa.id = 'liveCapa'; capa.setAttribute('aria-label', 'Simulación de transmisión en vivo');
    capa.innerHTML = `
      <div class="lv-top">
        <div class="lv-host"><i>🏟️</i><div><b>La Arena</b><small id="lvTema"></small></div></div>
        <div class="lv-vivo"><span class="lv-badge">EN VIVO <em id="lvReloj">00:00</em></span><span class="lv-ojos" id="lvOjos">👁 0</span></div>
      </div>
      <span class="aviso-tt lv-aviso">Simulación — no se transmite</span>
      <div class="lv-regalos" id="lvRegalos"></div>
      <div class="lv-corazones" id="lvCorazones"></div>
      <div class="lv-voto" id="lvVoto"><header>📊 Vota quién gana <small id="lvVtot">0 votos</small></header><div class="lv-vbar"><button type="button" class="a" id="lvVA"></button><button type="button" class="b" id="lvVB"></button></div></div>
      <div class="lv-chat" id="lvChat" aria-live="off"></div>
      <div class="lv-col"><button type="button" id="lvLike" aria-label="Me gusta">❤️</button><small id="lvLikes">0</small><button type="button" id="lvRegalar" aria-label="Enviar un regalo">🎁</button><small>Regalo</small></div>`;
    vista.appendChild(capa);
    chat = q('#lvChat'); ojos = q('#lvOjos'); reloj = q('#lvReloj'); vtot = q('#lvVtot'); corazones = q('#lvCorazones'); regalos = q('#lvRegalos'); likesEl = q('#lvLikes');
    q('#lvLike').onclick = () => { for (let i = 0; i < 3; i++) setTimeout(corazon, i * 90); st.likes += 3; pintarLikes(); };
    q('#lvRegalar').onclick = () => regalo('tú', R(REGALOS));
    q('#lvVA').onclick = () => { st.vA += 1; pintarVoto(); };
    q('#lvVB').onclick = () => { st.vB += 1; pintarVoto(); };
    chat.addEventListener('click', e => { const c = e.target.closest('.lv-com.pista.usable'); if (c) usarPista(c); });
  }

  const fmt = n => n >= 10000 ? (n / 1000).toFixed(0) + ' mil' : n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + ' mil' : String(Math.round(n));
  function pintarOjos(sube){ ojos.textContent = '👁 ' + fmt(st.vistas); if (sube){ ojos.classList.remove('sube'); void ojos.offsetWidth; ojos.classList.add('sube'); } }
  function pintarLikes(){ likesEl.textContent = fmt(st.likes); }
  function pintarVoto(){
    const t = st.vA + st.vB, pa = t ? Math.round(st.vA / t * 100) : 50;
    const a = q('#lvVA'), b = q('#lvVB'); a.style.flexGrow = Math.max(pa, 8); b.style.flexGrow = Math.max(100 - pa, 8);
    a.textContent = `${nA()} ${pa}%`; b.textContent = `${100 - pa}% ${nB()}`; vtot.textContent = fmt(t) + ' votos';
  }

  function comentar(texto, quien, cls){
    if (!st.on || !texto || st.recientes.includes(texto)) return null; st.recientes.push(texto); if (st.recientes.length > 6) st.recientes.shift();
    const n = quien || R(GENTE), d = document.createElement('div'); d.className = 'lv-com' + (cls ? ' ' + cls : '');
    d.innerHTML = '<span class="av"></span><div><b></b><span></span></div>';
    d.querySelector('.av').textContent = n.replace(/[^a-záéíóúñ]/gi, '').slice(0, 1).toUpperCase(); d.querySelector('.av').style.background = colDe(n);
    d.querySelector('b').textContent = n; d.querySelector(':scope > div > span').textContent = texto;
    chat.appendChild(d); while (chat.children.length > 14) chat.firstChild.remove();
    return d;
  }
  const decir = (k, x) => comentar(rellenar(R(C[k]), x));

  function pista(X){
    const Y = otro(X), disp = pistas().filter(p => !st.usadas.has(rellenar(p[1], {X, Y})));
    const p = R(disp.length ? disp : pistas());
    const d = comentar('💡 ' + rellenar(p[0], {X, Y}), null, 'pista'); if (!d) return;
    d.dataset.pista = rellenar(p[1], {X, Y}); d.dataset.para = X; d.title = 'Durante tu tiempo fuera, tócala para usarla como susurro';
    marcarUsables();
  }
  function pausaAbierta(){ const p = q('#pausa'); return p && !p.classList.contains('oculto'); }
  function marcarUsables(){ const ab = pausaAbierta(); chat.querySelectorAll('.lv-com.pista:not(.usada)').forEach(c => c.classList.toggle('usable', ab)); }
  function usarPista(c){
    const t = q('#txtTf'); if (!t || !pausaAbierta()) return;
    t.value = (t.value ? t.value.trim() + ' ' : '') + c.dataset.pista; t.focus();
    c.classList.remove('usable'); c.classList.add('usada'); st.usadas.add(c.dataset.pista);
  }

  function corazon(){
    if (!st.on) return; const h = document.createElement('i');
    h.textContent = R(['❤️','💖','💛','💚','💙','💜','🧡']); h.style.setProperty('--dx', azar(-40, 30) + 'px'); h.style.setProperty('--rot', azar(-25, 25) + 'deg');
    corazones.appendChild(h); setTimeout(() => h.remove(), 2700);
  }
  const REGALOS = [{n:'Rosa', e:'🌹', v:1}, {n:'Rosa', e:'🌹', v:1}, {n:'Rosa', e:'🌹', v:1}, {n:'Corona', e:'👑', v:5}, {n:'Trofeo', e:'🏆', v:10}];
  function regalo(quien, g, para){
    if (!st.on) return; const n = quien || R(GENTE); const x = g.v > 1 ? 1 : Math.ceil(azar(1, 6));
    const d = document.createElement('div'); d.className = 'lv-regalo' + (g.v >= 5 ? ' grande' : '');
    d.innerHTML = '<span class="av"></span><div><b></b><small></small></div><span class="em"></span><span class="x"></span>';
    d.querySelector('.av').textContent = n.replace(/[^a-záéíóúñ]/gi, '').slice(0, 1).toUpperCase() || '★'; d.querySelector('.av').style.background = colDe(n);
    d.querySelector('b').textContent = n; d.querySelector('small').textContent = `envió ${g.n}${para ? ' para ' + para : ''}`;
    d.querySelector('.em').textContent = g.e; d.querySelector('.x').textContent = x > 1 ? '×' + x : '';
    regalos.appendChild(d); while (regalos.children.length > 2) regalos.firstChild.remove(); setTimeout(() => d.remove(), 3500);
    st.likes += g.v * 5 * x; pintarLikes(); for (let i = 0; i < 4 + g.v; i++) setTimeout(corazon, i * 120);
  }

  // ---------- emoción: sube con cada evento y cae sola ----------
  function emocion(cuanto, vistasExtra){
    st.calor = Math.min(1, st.calor + cuanto);
    const extra = Math.round((vistasExtra || 0) * azar(.5, 1.1));
    if (extra > 0){ st.vistas += extra; pintarOjos(true); }
  }
  function votar(n){
    const d = domPct(); const pA = Math.min(.85, Math.max(.15, .5 + (d - 50) / 100 * 1.1));
    for (let i = 0; i < n; i++) (Math.random() < pA ? st.vA++ : st.vB++); pintarVoto();
  }

  function tick(){
    if (!st.on) return; st.calor = Math.max(0.12, st.calor * 0.93);
    const s = Math.floor((Date.now() - st.t0) / 1000); reloj.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    // público: crece despacio siempre, más con emoción; algunos se van
    const crece = Math.round(azar(-1.2, 2.2) + st.calor * azar(0, 4));
    if (crece){ st.vistas = Math.max(5, st.vistas + crece); pintarOjos(false); }
    if (Math.random() < .25 + st.calor * .6) corazon();
    if (Math.random() < st.calor * .5){ st.likes += Math.round(azar(1, 8)); pintarLikes(); }
    if (st.fase === 'combate' || st.fase === 'jueces') votar(Math.round(azar(0, 3 + st.calor * 12)));
    // comentarios de relleno según fase
    if (Math.random() < .2 + st.calor * .45){
      if (st.fase === 'previa') decir(Math.random() < .7 ? 'previa' : 'general');
      else if (st.fase === 'combate'){
        const r = Math.random();
        if (r < .14) pista(Math.random() < .5 ? nA() : nB());
        else if (r < .4){ const l = lider(); l ? decir('lider') : decir('parejo'); }
        else if (r < .5 && tn()) decir('torneo');
        else decir('general');
      } else if (st.fase === 'jueces') decir('deliberan');
      else if (st.gan) Math.random() < .6 ? decir('gana', {G: st.gan, P: otro(st.gan)}) : decir('general');
      else decir(Math.random() < .5 ? 'general' : 'empate');
    }
    if (Math.random() < .03 + st.calor * .06) regalo(null, R(REGALOS), Math.random() < .5 ? (lider() || nA()) : null);
  }

  // ---------- ganchos: solo observamos el DOM de la arena ----------
  function enRonda(){
    const t = (q('#arRonda') || {}).textContent || '';
    if (/Ronda/i.test(t)){
      if (st.fase !== 'combate'){ st.fase = 'combate'; st.gan = null; emocion(.4, 15); comentar(`🔔 Empieza: ${nA()} vs ${nB()}`, 'La Arena', 'sistema'); }
      emocion(.25, 8); decir('ronda', {ronda: t.split(' · ')[0].toLowerCase()});
    } else if (/Veredicto/i.test(t)){ st.fase = 'jueces'; emocion(.5, 20); setTimeout(() => decir('deliberan'), 700); }
    else if (/Listos/i.test(t)){ st.fase = 'previa'; st.gan = null; }
  }
  function enEstado(){
    const t = (q('#arenaEstado') || {}).textContent || ''; if (!st.on) return;
    const m = t.match(/^(\S+) piensa/); if (m){ if (Math.random() < .6) setTimeout(() => decir('pensando', {X: m[1]}), azar(500, 1600)); if (Math.random() < .35) setTimeout(() => pista(m[1]), azar(1200, 2600)); }
    if (/Tiempo fuera/i.test(t)) emocion(.3, 8);
  }
  function enHilo(muts){
    muts.forEach(mu => mu.addedNodes.forEach(n => {
      if (!(n instanceof HTMLElement) || !n.classList.contains('arg')) return;
      const lado = n.classList.contains('A') ? 'A' : 'B';
      if (n.classList.contains('susurro')){ emocion(.35, 10); setTimeout(() => decir('susurro'), 600); return; }
      emocion(.35, 12); setTimeout(() => decir(lado === 'A' ? 'turnoA' : 'turnoB'), azar(900, 2200)); setTimeout(() => decir(lado === 'A' ? 'turnoA' : 'turnoB'), azar(2600, 4200));
    }));
  }
  let ultImpacto = 0;
  function enImpacto(){ if (!st.on || Date.now() - ultImpacto < 800) return; ultImpacto = Date.now(); emocion(.3, 10); for (let i = 0; i < 6; i++) setTimeout(corazon, i * 70); if (Math.random() < .3) regalo(null, R(REGALOS)); }
  function enVeredicto(){
    const capaV = q('#veredictoCapa'); if (!st.on || !capaV || capaV.classList.contains('oculto') || st.fase === 'final') return;
    const h = ((q('#resultado h4') || {}).textContent || ''); if (!h) return;
    st.fase = 'final'; emocion(1, 60);
    const m = h.match(/Gana (.+?),/); const G = m ? m[1] : null; st.gan = G;
    if (G){
      const P = otro(G); comentar(`🏆 Veredicto: ¡gana ${G}!`, 'La Arena', 'sistema');
      const extra = Math.round((st.vA + st.vB) * .25 + 30); for (let i = 0; i < extra; i++) (Math.random() < .8 ? (G === nA() ? st.vA++ : st.vB++) : (G === nA() ? st.vB++ : st.vA++)); pintarVoto();
      [300, 1100, 1900, 2800, 3800].forEach((t, i) => setTimeout(() => decir('gana', {G, P}), t + i * 80));
      setTimeout(() => regalo(null, REGALOS[4], G), 900); setTimeout(() => regalo(null, REGALOS[3], G), 2200);
    } else { comentar('🤝 Veredicto: ¡empate!', 'La Arena', 'sistema'); [400, 1400, 2500].forEach(t => setTimeout(() => decir('empate'), t)); }
    for (let i = 0; i < 18; i++) setTimeout(corazon, i * 90);
  }
  function enDominio(){ if (st.on && st.fase === 'combate') votar(Math.round(azar(2, 8))); }

  const obs = [];
  function observar(sel, fn, opts){ const el = q(sel); if (!el) return; const o = new MutationObserver(m => st.on && fn(m)); o.observe(el, opts); obs.push(o); }

  // ---------- entrar / salir ----------
  function entrar(){
    if (st.on) return; if (!capa) montar();
    Object.assign(st, { on: true, t0: Date.now(), vistas: Math.round(azar(9, 24)), likes: 0, calor: .3, vA: 0, vB: 0, usadas: new Set(), recientes: [], gan: null });
    st.fase = q('#veredictoCapa') && !q('#veredictoCapa').classList.contains('oculto') ? 'final' : /Ronda/.test((q('#arRonda') || {}).textContent || '') ? 'combate' : 'previa';
    chat.innerHTML = ''; regalos.innerHTML = ''; corazones.innerHTML = '';
    q('#lvTema').textContent = tema() || 'Debate en vivo';
    document.body.classList.add('modo-live'); capa.style.display = '';
    pintarOjos(); pintarLikes(); pintarVoto();
    comentar('Bienvenidos al Live de La Arena 👋 Comenten con respeto 💚', 'La Arena', 'sistema');
    setTimeout(() => decir('previa'), 900); setTimeout(() => decir('previa'), 2000);
    observar('#arRonda', enRonda, { childList: true, characterData: true, subtree: true });
    observar('#arenaEstado', enEstado, { childList: true, characterData: true, subtree: true });
    observar('#hilo', enHilo, { childList: true });
    observar('#impacto', enImpacto, { attributes: true, attributeFilter: ['class'] });
    observar('#veredictoCapa', () => setTimeout(enVeredicto, 200), { attributes: true, attributeFilter: ['class'] });
    observar('#domA', enDominio, { attributes: true, attributeFilter: ['style'] });
    observar('#pausa', () => { marcarUsables(); if (pausaAbierta()){ const t = (q('#pausaSub') || {}).textContent || ''; const m = t.match(/Susúrrale a (\S+)/); const X = m ? m[1] : nA(); setTimeout(() => pista(X), 400); setTimeout(() => pista(X), 1800); } }, { attributes: true, attributeFilter: ['class'] });
    st.ivs.push(setInterval(tick, 1000));
    window.dispatchEvent(new Event('resize'));
  }
  function salir(){
    if (!st.on) return; st.on = false;
    st.ivs.forEach(clearInterval); st.ivs = []; obs.forEach(o => o.disconnect()); obs.length = 0;
    document.body.classList.remove('modo-live'); if (capa) capa.style.display = 'none';
    window.dispatchEvent(new Event('resize'));
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.on && !pausaAbierta() && q('#veredictoCapa').classList.contains('oculto')) salir(); });
  const b = q('#arLive'); if (b) b.onclick = entrar;
  window.ModoLive = { entrar, salir, activo: () => st.on };
})();

/* ===== Modo Torneo =====
   Eliminación simple: siembra por ideas enseñadas (recordar en n8n), byes para los mejores sembrados
   cuando no hay potencia de 2, partido opcional por el 3er lugar. Cada combate es el combate normal
   de la Arena (combatir() en index.html). El estado vive en localStorage 'arena-torneo'.
   Desempate (si el juez dice empate): 1) mayor total del juez, 2) más impacto sumado en sus turnos,
   3) moneda al aire. Se anota el motivo en el cuadro.
   Usa los globales de index.html: aprendices, MASCOTAS, dueno, post, tema, CAT, arenaSelId, arenaA, arenaB,
   pintarSelArena, svgMascota, chispas, toast, modo, limpiarArena, combatir, espera, guardar. */
(() => {
  const CLAVE = 'arena-torneo', MIN = 3, MAX = 8, SEG_VEREDICTO = 6, SEG_AUTO = 4;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let T = null, corriendo = false, cuentaId = null, ideasCache = {};
  try { T = JSON.parse(localStorage.getItem(CLAVE)) || null; } catch(e) { T = null; }
  const guardarT = () => { try { T ? localStorage.setItem(CLAVE, JSON.stringify(T)) : localStorage.removeItem(CLAVE); } catch(e) {} };

  /* ---------- lógica del cuadro ---------- */
  const ORDEN = {2:[1,2], 4:[1,4,2,3], 8:[1,8,4,5,2,7,3,6]};
  function nombreRonda(r, total){ const k = total - 1 - r; return k === 0 ? 'Final' : k === 1 ? 'Semifinal' : k === 2 ? 'Cuartos' : 'Ronda ' + (r + 1); }
  function crearCuadro(parts){
    let P = 2; while (P < parts.length) P *= 2;
    const porSeed = s => parts[s - 1] ? parts[s - 1].m : null;
    const slots = ORDEN[P].map(porSeed), rondas = [], R = Math.log2(P);
    rondas.push([]); for (let i = 0; i < P; i += 2) rondas[0].push({a: slots[i], b: slots[i + 1], ganador: null});
    for (let r = 1; r < R; r++){ rondas.push([]); for (let i = 0; i < P / 2 ** (r + 1); i++) rondas[r].push({a: null, b: null, ganador: null}); }
    return rondas;
  }
  // propaga ganadores y resuelve byes; prepara el 3er lugar
  function propagar(){
    const R = T.rondas;
    for (let r = 0; r < R.length; r++){
      R[r].forEach((x, i) => {
        if (r > 0){ const p1 = R[r - 1][2 * i], p2 = R[r - 1][2 * i + 1]; x.a = p1.ganador || null; x.b = p2.ganador || null; x.esperaA = !p1.ganador; x.esperaB = !p2.ganador; }
        const hijosListos = r === 0 || (!x.esperaA && !x.esperaB);
        if (!x.ganador && hijosListos && (!x.a || !x.b) && (x.a || x.b)){ x.ganador = x.a || x.b; x.bye = true; }
      });
    }
    if (T.conTercer && R.length >= 2){
      const semis = R[R.length - 2];
      const reales = semis.every(s => !s.bye);
      if (!reales) { T.tercer = null; return; }
      if (!T.tercer) T.tercer = {a: null, b: null, ganador: null};
      const perd = s => s.ganador ? (s.ganador === s.a ? s.b : s.a) : null;
      T.tercer.a = perd(semis[0]); T.tercer.b = perd(semis[1]); T.tercer.esperaA = !semis[0].ganador; T.tercer.esperaB = !semis[1].ganador;
    }
  }
  // lista ordenada de combates por jugar: ronda a ronda; el 3er lugar va antes de la final
  function cola(){
    const out = [], R = T.rondas;
    R.forEach((ron, r) => {
      if (r === R.length - 1 && T.tercer) out.push({r: 'tercer', i: 0, x: T.tercer, etiqueta: 'Tercer lugar'});
      ron.forEach((x, i) => out.push({r, i, x, etiqueta: nombreRonda(r, R.length) + (ron.length > 1 ? ' ' + (i + 1) : '')}));
    });
    return out.filter(c => !c.x.bye);
  }
  const pendiente = () => cola().find(c => !c.x.ganador && c.x.a && c.x.b) || null;
  const campeon = () => { const f = T.rondas[T.rondas.length - 1][0]; return f.ganador; };
  const terminado = () => !!campeon() && (!T.tercer || !!T.tercer.ganador);
  const part = m => T.participantes.find(p => p.m === m) || {m, dueno: '', ideas: 0, seed: '?'};
  const color = m => (MASCOTAS[m] && MASCOTAS[m].c) || '#888';

  function desempatar(res){
    if (res.ganador !== 'empate') return {g: res.ganador, motivo: ''};
    const r = res.r, tA = +((r.A || {}).total) || 0, tB = +((r.B || {}).total) || 0;
    if (tA !== tB) return {g: tA > tB ? 'A' : 'B', motivo: 'Empate: desempata por puntaje total'};
    const imp = r.impacto_turnos || []; let iA = 0, iB = 0; imp.forEach((v, k) => { if (k % 2 === 0) iA += +v || 0; else iB += +v || 0; });
    if (iA !== iB) return {g: iA > iB ? 'A' : 'B', motivo: 'Empate: desempata por impacto de sus turnos'};
    return {g: Math.random() < .5 ? 'A' : 'B', motivo: 'Empate total: lo decidió una moneda al aire'};
  }

  /* ---------- vista ---------- */
  const V = el('div', 'tn oculto'); V.id = 'vTorneo'; V.setAttribute('role', 'dialog'); V.setAttribute('aria-label', 'Torneo');
  document.body.appendChild(V);
  const banda = el('div', 'tn-banda oculto'); banda.id = 'tnBanda';
  const arTop = document.querySelector('#vArena .ar-top'); if (arTop) arTop.prepend(banda);

  function arenaInfo(){ const a = (typeof arenaActual === 'function' && arenaActual()) || {id: 'ring', emoji: '🥊', nombre: 'Ring de debate'}; return {id: a.id, emoji: a.emoji, nombre: a.nombre}; }
  function abrir(){ pararCuenta(); V.classList.remove('oculto'); document.body.classList.add('tn-abierto'); if (!T || T.fase === 'setup') pintarSetup(); else if (T.fase === 'campeon') pintarCampeon(); else pintarCuadro(); }
  function cerrar(){ pararCuenta(); V.classList.add('oculto'); document.body.classList.remove('tn-abierto'); }
  function top(titulo, sub, extra){
    const h = el('header', 'tn-top');
    h.innerHTML = `<button class="tn-icono" type="button" data-salir aria-label="Salir del torneo">←</button><div class="tn-tit"><small>${esc(sub)}</small><b>${esc(titulo)}</b></div>`;
    if (extra) h.appendChild(extra);
    h.querySelector('[data-salir]').onclick = () => { cerrar(); if (!document.querySelector('#vArena:not(.oculto)')) modo('inicio'); };
    return h;
  }

  /* --- inscripción --- */
  function pintarSetup(){
    V.innerHTML = '';
    const ar = arenaInfo();
    V.appendChild(top('Nuevo torneo', 'Torneo de la Arena'));
    const cuerpo = el('div', 'tn-setup');
    if (!tema){ cuerpo.innerHTML = '<div class="tn-card tn-vacio"><b>Primero elige un tema</b><p>El torneo es sobre un problema. Elígelo al entrenar a tu aprendiz.</p></div>'; V.appendChild(cuerpo); return; }
    const conDueno = aprendices.filter(a => a.dueno);
    cuerpo.innerHTML = `
      <div class="tn-card tn-datos">
        <label for="tnNombre">Nombre del torneo</label>
        <input class="tn-campo" id="tnNombre" maxlength="40" value="Copa de la Arena">
        <div class="tn-ficha"><span class="tn-emoji">${esc(ar.emoji)}</span><div><small>Arena</small><b>${esc(ar.nombre)}</b></div></div>
        <div class="tn-ficha"><span class="tn-emoji">💡</span><div><small>Problema</small><b>${esc(tema)}</b></div></div>
        <label class="tn-check"><input type="checkbox" id="tnTercer" checked> Partido por el 3er lugar</label>
        <p class="tn-nota">Eliminación directa: quien pierde, sale. Se siembra por ideas enseñadas: los más preparados se cruzan al final y, si faltan rivales, pasan directo (bye).</p>
      </div>
      <div class="tn-card tn-inscritos">
        <div class="tn-ins-top"><b>Inscritos</b><span id="tnCuenta"></span></div>
        <div class="tn-lista" id="tnLista"></div>
        <p class="tn-nota" id="tnAyuda"></p>
        <button class="tn-btn" id="tnEmpezar" type="button">Sortear el cuadro</button>
      </div>`;
    V.appendChild(cuerpo);
    const lista = cuerpo.querySelector('#tnLista'), sel = new Set(conDueno.slice(0, MAX).map(a => a.nombre));
    if (!conDueno.length) lista.innerHTML = '<p class="tn-nota">Ningún aprendiz tiene entrenador todavía. Entrena al menos a tres.</p>';
    conDueno.forEach(a => {
      const b = el('button', 'tn-ins'); b.type = 'button'; b.style.setProperty('--c', color(a.nombre)); b.dataset.m = a.nombre;
      b.innerHTML = `<span class="tn-cara">${svgMascota(a.nombre, false)}</span><span class="tn-ins-t"><b>${esc(a.nombre)}</b><small>de ${esc(a.dueno)}</small></span><span class="tn-ideas" data-ideas>…</span><span class="tn-tick">✓</span>`;
      b.setAttribute('aria-pressed', sel.has(a.nombre));
      b.onclick = () => { if (sel.has(a.nombre)) sel.delete(a.nombre); else if (sel.size < MAX) sel.add(a.nombre); else toast(`Máximo ${MAX} participantes.`); b.setAttribute('aria-pressed', sel.has(a.nombre)); act(); };
      lista.appendChild(b);
      ideas(a.nombre).then(j => { const s = b.querySelector('[data-ideas]'); s.textContent = j.ideas + (j.ideas === 1 ? ' idea' : ' ideas'); b.classList.toggle('tn-cero', !j.ideas); });
    });
    const act = () => { const n = sel.size; cuerpo.querySelector('#tnCuenta').textContent = `${n} de ${MAX}`; cuerpo.querySelector('#tnEmpezar').disabled = n < MIN;
      cuerpo.querySelector('#tnAyuda').textContent = n < MIN ? `Elige al menos ${MIN} aprendices.` : `${n - 1 + (n >= 4 && cuerpo.querySelector('#tnTercer').checked ? 1 : 0)} combates · unos ${Math.ceil((n) * 25 / 60)} min.`; };
    cuerpo.querySelector('#tnTercer').onchange = act; act();
    cuerpo.querySelector('#tnEmpezar').onclick = async () => {
      const btn = cuerpo.querySelector('#tnEmpezar'); btn.disabled = true; btn.textContent = 'Contando ideas…';
      const ms = [...sel], info = await Promise.all(ms.map(ideas));
      const parts = ms.map((m, k) => ({m, dueno: dueno(m), ideas: info[k].ideas, puntos: info[k].puntos}))
        .sort((x, y) => y.ideas - x.ideas || y.puntos - x.puntos || Math.random() - .5).map((p, k) => ({...p, seed: k + 1}));
      T = {nombre: cuerpo.querySelector('#tnNombre').value.trim() || 'Copa de la Arena', tema, arena: arenaInfo(), participantes: parts,
           conTercer: cuerpo.querySelector('#tnTercer').checked && parts.length >= 4, rondas: crearCuadro(parts), tercer: null, auto: false, fase: 'bracket', revelar: true, ultimo: null, inicio: Date.now()};
      propagar(); guardarT(); pintarCuadro();
    };
  }
  function ideas(m){
    const k = dueno(m) + '|' + m + '|' + tema; if (ideasCache[k]) return ideasCache[k];
    ideasCache[k] = post('/mascota-tool', {alumno: dueno(m), mascota: m, tema, name: 'recordar'})
      .then(j => ({ideas: (j.conceptos || []).length, puntos: +j.puntos || 0, nivel: +j.nivel || 0})).catch(() => ({ideas: 0, puntos: 0, nivel: 0}));
    return ideasCache[k];
  }

  /* --- cuadro --- */
  function slot(m, x, lado, seedVisible){
    const s = el('div', 'tn-slot');
    if (!m){ const espera = lado === 'a' ? x.esperaA : x.esperaB; s.classList.add(espera ? 'tn-por' : 'tn-bye'); s.innerHTML = `<i></i><b>${espera ? 'Por definir' : 'Pasa directo'}</b>`; return s; }
    const p = part(m); s.style.setProperty('--c', color(m)); s.dataset.m = m;
    if (x.ganador) s.classList.add(x.ganador === m ? 'tn-gana' : 'tn-pierde');
    const pts = x.tot ? x.tot[lado === 'a' ? 0 : 1] : '';
    s.innerHTML = `<i></i><span class="tn-st"><b>${esc(m)}</b><small>${esc(p.dueno)}</small></span>${seedVisible ? `<em class="tn-seed">#${p.seed}</em>` : ''}<span class="tn-pts">${pts === '' || pts === undefined ? '' : esc(pts)}</span>`;
    return s;
  }
  function tarjeta(x, r, i, sig){
    const c = el('div', 'tn-match'); c.dataset.r = r; c.dataset.i = i;
    if (x.bye) c.classList.add('tn-esbye'); if (x.ganador && !x.bye) c.classList.add('tn-hecho');
    if (sig && sig.r === r && sig.i === i) c.classList.add('tn-actual');
    c.append(slot(x.a, x, 'a', r === 0), slot(x.b, x, 'b', r === 0));
    if (x.motivo){ const n = el('div', 'tn-motivo'); n.textContent = x.motivo; c.appendChild(n); }
    return c;
  }
  function pintarCuadro(){
    pararCuenta(); propagar(); V.innerHTML = '';
    if (terminado()){ T.fase = 'campeon'; guardarT(); pintarCampeon(); return; }
    const sig = pendiente(), q = cola(), hechos = q.filter(c => c.x.ganador).length;
    const autoB = el('button', 'tn-auto'); autoB.type = 'button'; autoB.setAttribute('aria-pressed', !!T.auto); autoB.innerHTML = '<span class="tn-sw"></span> Auto';
    autoB.onclick = () => { T.auto = !T.auto; guardarT(); autoB.setAttribute('aria-pressed', T.auto); if (T.auto) programar(); else { pararCuenta(); pintarBoton(); } };
    V.appendChild(top(T.nombre, `${T.arena.emoji} ${T.arena.nombre} · ${T.participantes.length} aprendices`, autoB));
    // próximo combate
    const prox = el('section', 'tn-prox');
    if (sig){
      const A = sig.x.a, B = sig.x.b;
      prox.innerHTML = `<small class="tn-et">Combate ${hechos + 1} de ${q.length} · ${esc(sig.etiqueta)}</small>
        <div class="tn-vs"><div class="tn-lado" style="--c:${color(A)}"><span class="tn-cara">${svgMascota(A, false)}</span><b>${esc(A)}</b><small>${esc(part(A).dueno)}</small></div>
        <span class="tn-x">VS</span>
        <div class="tn-lado" style="--c:${color(B)}"><span class="tn-cara">${svgMascota(B, false)}</span><b>${esc(B)}</b><small>${esc(part(B).dueno)}</small></div></div>
        <div class="tn-acc"><button class="tn-btn" id="tnSig" type="button">${hechos ? 'Siguiente combate' : 'Empezar el torneo'}</button></div><button class="tn-abandonar" id="tnBorrar" type="button">Abandonar torneo</button>
        <p class="tn-nota tn-err oculto" id="tnErr"></p>`;
    }
    V.appendChild(prox);
    // columnas
    const wrap = el('div', 'tn-cuadro-wrap'), cuadro = el('div', 'tn-cuadro'); cuadro.style.setProperty('--cols', T.rondas.length + 1);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('tn-lineas'); cuadro.appendChild(svg);
    T.rondas.forEach((ron, r) => {
      const col = el('div', 'tn-col'); col.innerHTML = `<h3>${nombreRonda(r, T.rondas.length)}</h3>`;
      const pila = el('div', 'tn-pila'); ron.forEach((x, i) => pila.appendChild(tarjeta(x, r, i, sig)));
      col.appendChild(pila);
      if (r === T.rondas.length - 1 && T.tercer){ const t = el('div', 'tn-tercer'); t.innerHTML = '<h4>Tercer lugar</h4>'; t.appendChild(tarjeta(T.tercer, 'tercer', 0, sig)); col.appendChild(t); }
      cuadro.appendChild(col);
    });
    const cc = el('div', 'tn-col tn-col-copa'); cc.innerHTML = '<h3>Campeón</h3><div class="tn-pila"><div class="tn-copa" data-copa><span>🏆</span><b>?</b></div></div>'; cuadro.appendChild(cc);
    wrap.appendChild(cuadro); V.appendChild(wrap);
    if (T.tercer) cuadro.classList.add('tn-con-tercer');
    if (T.revelar){ cuadro.classList.add('tn-revela'); T.revelar = false; guardarT(); }
    // llegada animada del último ganador
    if (T.ultimo){
      const u = T.ultimo; T.ultimo = null; guardarT();
      const hecho = cuadro.querySelector(`.tn-match[data-r="${u.r}"][data-i="${u.i}"] .tn-gana`); if (hecho) hecho.classList.add('tn-flash');
      if (u.r !== 'tercer'){ const nr = +u.r + 1, ni = Math.floor(u.i / 2); const dest = cuadro.querySelector(`.tn-match[data-r="${nr}"][data-i="${ni}"] .tn-slot[data-m="${CSS.escape(u.g)}"]`); if (dest) dest.classList.add('tn-llega'); }
    }
    requestAnimationFrame(() => lineas(cuadro, svg)); setTimeout(() => lineas(cuadro, svg), 1300);
    const sigB = V.querySelector('#tnSig'); if (sigB) sigB.onclick = () => jugar();
    const bor = V.querySelector('#tnBorrar'); if (bor) bor.onclick = () => { if (confirm('¿Abandonar el torneo? Se borra el cuadro.')) { T = null; guardarT(); pintarSetup(); } };
    const act = V.querySelector('.tn-actual'); if (act) setTimeout(() => act.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'}), 400);
    if (T.auto) programar();
  }
  function lineas(cuadro, svg){
    const b = cuadro.getBoundingClientRect(); svg.setAttribute('width', b.width); svg.setAttribute('height', b.height); svg.innerHTML = '';
    const pos = (r, i) => { const c = cuadro.querySelector(`.tn-match[data-r="${r}"][data-i="${i}"]`); if (!c) return null; const k = c.getBoundingClientRect(); return {x1: k.left - b.left, x2: k.right - b.left, y: k.top - b.top + k.height / 2}; };
    const linea = (d, on) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('class', on ? 'on' : ''); svg.appendChild(p); };
    T.rondas.forEach((ron, r) => ron.forEach((x, i) => {
      const a = pos(r, i); if (!a) return;
      let dest;
      if (r < T.rondas.length - 1) dest = pos(r + 1, Math.floor(i / 2));
      else { const c = cuadro.querySelector('[data-copa]'); if (!c) return; const k = c.getBoundingClientRect(); dest = {x1: k.left - b.left, y: k.top - b.top + k.height / 2}; }
      if (!dest) return; const mx = (a.x2 + dest.x1) / 2;
      linea(`M${a.x2},${a.y} H${mx} V${dest.y} H${dest.x1}`, !!x.ganador);
    }));
  }
  window.addEventListener('resize', () => { const c = V.querySelector('.tn-cuadro'), s = V.querySelector('.tn-lineas'); if (c && s && !V.classList.contains('oculto')) lineas(c, s); });

  function pintarBoton(){ const b = V.querySelector('#tnSig'); if (b) b.textContent = (T && cola().some(c => c.x.ganador)) ? 'Siguiente combate' : 'Empezar el torneo'; }
  function pararCuenta(){ clearInterval(cuentaId); cuentaId = null; }
  function programar(){
    pararCuenta(); const b = V.querySelector('#tnSig'); if (!b || corriendo) return;
    let n = SEG_AUTO; b.textContent = `Siguiente en ${n}…`;
    cuentaId = setInterval(() => { n -= 1; if (n <= 0){ pararCuenta(); jugar(); } else b.textContent = `Siguiente en ${n}…`; }, 1000);
  }

  /* --- jugar un combate --- */
  async function jugar(){
    if (corriendo) return; pararCuenta(); propagar();
    const sig = pendiente(); if (!sig) { pintarCuadro(); return; }
    corriendo = true;
    // fija tema, arena y luchadores del torneo
    if (tema !== T.tema){ tema = T.tema; guardar('arena-tema', tema); }
    if (CAT && CAT.ARENAS[T.arena.id]){ arenaSelId = T.arena.id; guardar('arena-sel', T.arena.id); }
    arenaA = sig.x.a; arenaB = sig.x.b;
    const q = cola(), n = q.filter(c => c.x.ganador).length + 1;
    banda.innerHTML = `<b>🏆 ${esc(T.nombre)}</b><span>${esc(sig.etiqueta)} · combate ${n} de ${q.length}</span>`;
    document.body.classList.add('en-torneo'); banda.classList.remove('oculto');
    cerrar(); limpiarArena(); modo('arena');
    $('#arenaEstado').textContent = `${sig.etiqueta}: ${arenaA} contra ${arenaB}. ¡Que empiece!`;
    await espera(1800);
    let res = await combatir({autoCerrar: SEG_VEREDICTO, torneo: true});
    if (!res){ $('#arenaEstado').textContent = 'Algo falló. Reintentando el combate…'; await espera(1500); limpiarArena(); res = await combatir({autoCerrar: SEG_VEREDICTO, torneo: true}); }
    corriendo = false;
    if (!res){ T.auto = false; guardarT(); salirArena(); abrir(); const e = V.querySelector('#tnErr'); if (e){ e.textContent = 'El combate no terminó (revisa que n8n esté encendido). Puedes volver a intentarlo.'; e.classList.remove('oculto'); } return; }
    const d = desempatar(res), g = d.g === 'A' ? sig.x.a : sig.x.b;
    sig.x.ganador = g; sig.x.tot = [res.r.A ? res.r.A.total : '', res.r.B ? res.r.B.total : '']; sig.x.motivo = d.motivo; sig.x.por_que = res.r.por_que || '';
    T.ultimo = {r: sig.r, i: sig.i, g}; propagar(); guardarT();
    $('#arenaEstado').textContent = `¡${g} avanza!`;
    await espera(1200);
    salirArena(); abrir();
  }
  function salirArena(){ document.body.classList.remove('en-torneo'); banda.classList.add('oculto'); }

  /* --- campeón --- */
  function pintarCampeon(){ if (window.Sonido) setTimeout(() => Sonido.sfx("victoria"), 400);
    pararCuenta(); V.innerHTML = '';
    const c = campeon(), p = part(c), camino = [];
    T.rondas.forEach((ron, r) => ron.forEach(x => { if (!x.bye && x.ganador && (x.a === c || x.b === c)) camino.push({et: nombreRonda(r, T.rondas.length), rival: x.a === c ? x.b : x.a, tot: x.a === c ? x.tot : (x.tot || []).slice().reverse(), motivo: x.motivo}); }));
    const byes = T.rondas[0].some(x => x.bye && x.ganador === c);
    const ter = T.tercer && T.tercer.ganador, sub = T.rondas[T.rondas.length - 1][0], subc = sub.a === c ? sub.b : sub.a;
    V.appendChild(top(T.nombre, `${T.arena.emoji} ${T.arena.nombre}`));
    const s = el('section', 'tn-campeon'); s.style.setProperty('--c', color(c));
    s.innerHTML = `<div class="tn-confeti" aria-hidden="true"></div><div class="celebra" data-ch1></div><div class="celebra" data-ch2></div>
      <small class="tn-et">¡Campeón del torneo!</small>
      <div class="tn-grande"><span class="tn-corona">👑</span>${svgMascota(c, false)}</div>
      <h2>${esc(c)}</h2>
      <p class="tn-lema">Ganó ${camino.length} combate${camino.length === 1 ? '' : 's'} en la arena ${esc(T.arena.emoji)} ${esc(T.arena.nombre)}${byes ? ' (pasó directo una ronda)' : ''}</p>
      <p class="tn-ent">Entrenado por <b>${esc(p.dueno)}</b></p>
      <div class="tn-card tn-camino"><b>Su camino</b><ol></ol></div>
      <div class="tn-podio"></div>
      <div class="tn-acc"><button class="tn-btn" id="tnNuevo" type="button">Nuevo torneo</button><button class="tn-sec" id="tnVer" type="button">Ver el cuadro</button></div>`;
    const ol = s.querySelector('ol');
    camino.forEach(k => { const li = el('li'); li.innerHTML = `<span>${esc(k.et)}</span> venció a <b style="color:${color(k.rival)}">${esc(k.rival)}</b> <em>${esc((k.tot || []).join(' – '))}</em>${k.motivo ? `<small>${esc(k.motivo)}</small>` : ''}`; ol.appendChild(li); });
    const podio = s.querySelector('.tn-podio');
    [[c, '🥇'], [subc, '🥈'], ...(ter ? [[ter, '🥉']] : [])].forEach(([m, med]) => { const d = el('div', 'tn-pod'); d.style.setProperty('--c', color(m)); d.innerHTML = `<span>${med}</span><b>${esc(m)}</b><small>${esc(part(m).dueno)}</small>`; podio.appendChild(d); });
    V.appendChild(s);
    const conf = s.querySelector('.tn-confeti'), cols = ['#FFB627', color(c), '#22A699', '#FF8FA3', '#5B8DEF', '#fff'];
    for (let i = 0; i < 70; i++){ const k = el('i'); k.style.left = Math.random() * 100 + '%'; k.style.background = cols[i % cols.length]; k.style.animationDelay = (Math.random() * 2.5) + 's'; k.style.animationDuration = (2.8 + Math.random() * 2.4) + 's'; k.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); conf.appendChild(k); }
    let n = 0; const tiro = () => { chispas(s.querySelector(n % 2 ? '[data-ch2]' : '[data-ch1]')); if (++n < 6 && !V.classList.contains('oculto')) setTimeout(tiro, 700); }; tiro();
    s.querySelector('#tnNuevo').onclick = () => { T = null; guardarT(); pintarSetup(); };
    s.querySelector('#tnVer').onclick = () => { verCuadroFinal(); };
  }
  function verCuadroFinal(){
    // muestra el cuadro terminado sin saltar al campeón
    V.innerHTML = ''; V.appendChild(top(T.nombre, 'Cuadro final'));
    const wrap = el('div', 'tn-cuadro-wrap'), cuadro = el('div', 'tn-cuadro'); cuadro.style.setProperty('--cols', T.rondas.length + 1);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.classList.add('tn-lineas'); cuadro.appendChild(svg);
    T.rondas.forEach((ron, r) => { const col = el('div', 'tn-col'); col.innerHTML = `<h3>${nombreRonda(r, T.rondas.length)}</h3>`; const pila = el('div', 'tn-pila'); ron.forEach((x, i) => pila.appendChild(tarjeta(x, r, i, null))); col.appendChild(pila);
      if (r === T.rondas.length - 1 && T.tercer){ const t = el('div', 'tn-tercer'); t.innerHTML = '<h4>Tercer lugar</h4>'; t.appendChild(tarjeta(T.tercer, 'tercer', 0, null)); col.appendChild(t); } cuadro.appendChild(col); });
    const c = campeon(), cc = el('div', 'tn-col tn-col-copa'); cc.innerHTML = `<h3>Campeón</h3><div class="tn-pila"><div class="tn-copa tn-copa-si" data-copa style="--c:${color(c)}"><span>🏆</span><b>${esc(c)}</b></div></div>`; cuadro.appendChild(cc);
    if (T.tercer) cuadro.classList.add('tn-con-tercer');
    wrap.appendChild(cuadro); V.appendChild(wrap);
    const acc = el('div', 'tn-acc tn-acc-pie'); acc.innerHTML = '<button class="tn-btn" type="button">Volver al campeón</button>'; acc.firstChild.onclick = pintarCampeon; V.appendChild(acc);
    requestAnimationFrame(() => lineas(cuadro, svg));
  }

  /* ---------- entradas ---------- */
  const bA = document.getElementById('arTorneo'), bI = document.getElementById('irTorneo');
  if (bA) bA.onclick = () => { if (peleando) return; abrir(); };
  if (bI) bI.onclick = () => abrir();
  // una recarga a mitad de torneo vuelve al cuadro (con Auto en pausa)
  if (T && T.fase === 'bracket'){ T.auto = false; guardarT(); setTimeout(abrir, 300); }
  window.Torneo = {abrir, estado: () => T, _desempatar: desempatar};
})();

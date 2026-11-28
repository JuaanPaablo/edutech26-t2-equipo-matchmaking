// La Arena · botón de cuenta (círculo arriba a la derecha) con foto, nombre, correo y cerrar sesión.
// Lo usan la app (prod.js) y Mi panel (/panel/). Uso:
//   ArenaCuenta.montar({ sesion, sb, nombre, contenedor, enPanel, antesDeSalir })
(function () {
  const ICONOS = {
    panel: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    aprendices: '<circle cx="12" cy="13" r="7"/><path d="M12 6V3M9 12h.01M15 12h.01"/>',
    privacidad: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/>',
    salir: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[n]}</svg>`;

  function estilos() {
    if (document.getElementById('ctaCuentaCss')) return;
    const st = document.createElement('style'); st.id = 'ctaCuentaCss';
    st.textContent = `
#ctaCuenta{position:relative;margin-left:auto;z-index:60;flex:none}
.cc-boton{width:40px;height:40px;border-radius:50%;padding:0;border:2px solid var(--linea);background:var(--hoja);cursor:pointer;display:grid;place-items:center;overflow:hidden;transition:border-color .2s,transform .15s}
.cc-boton:hover,.cc-boton[aria-expanded="true"]{border-color:var(--menta,#22A699)}
.cc-boton:active{transform:scale(.95)}
.cc-av{width:100%;height:100%;border-radius:50%;object-fit:cover;display:grid;place-items:center;background:var(--menta,#22A699);color:#fff;font:800 15px/1 var(--display)}
.cc-menu{position:absolute;right:0;top:calc(100% + 10px);width:min(300px,calc(100vw - 32px));background:var(--hoja);color:var(--tinta);border:1px solid var(--linea);border-radius:20px;padding:8px;box-shadow:0 18px 40px rgba(0,0,0,.18);text-align:left;animation:cc-entra .18s ease-out}
.cc-menu.oculto{display:none}
@keyframes cc-entra{from{opacity:0;transform:translateY(-6px)}}
.cc-yo{display:flex;gap:12px;align-items:center;padding:10px 10px 12px}
.cc-yo .cc-av{width:48px;height:48px;flex:none;font-size:18px}
.cc-yo div{min-width:0}
.cc-nom{display:block;font:800 17px/1.2 var(--display);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cc-mail{display:block;font-size:13px;color:var(--tinta-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cc-sep{height:1px;background:var(--linea);margin:2px 6px 6px}
.cc-op{display:flex;gap:10px;align-items:center;width:100%;border:0;background:none;color:var(--tinta);font:600 15px var(--texto);text-decoration:none;padding:10px 12px;border-radius:12px;cursor:pointer;text-align:left}
.cc-op:hover,.cc-op:focus-visible{background:var(--papel)}
.cc-op svg{width:18px;height:18px;flex:none;color:var(--tinta-2)}
.cc-op.salir,.cc-op.salir svg{color:var(--alerta,var(--mal,#D9465B))}`;
    document.head.appendChild(st);
  }

  function montar({ sesion, sb, nombre, contenedor, enPanel, antesDeSalir }) {
    if (!sesion || !contenedor) return;
    const u = sesion.user || {}, md = u.user_metadata || {};
    nombre = nombre || md.full_name || md.name || (u.email || '').split('@')[0] || 'Tu cuenta';
    const correo = u.email || '', foto = md.avatar_url || md.picture || '';
    const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || '?';
    estilos();
    const viejo = document.getElementById('ctaCuenta'); if (viejo) viejo.remove();
    const w = document.createElement('div'); w.id = 'ctaCuenta';
    const av = () => foto ? `<img class="cc-av" src="${foto}" alt="" referrerpolicy="no-referrer">` : `<span class="cc-av">${iniciales}</span>`;
    const ir = enPanel
      ? `<a class="cc-op" role="menuitem" href="/">${svg('aprendices')}Mis aprendices</a>`
      : `<a class="cc-op" role="menuitem" href="/panel/" id="enlacePanel">${svg('panel')}Mi panel</a>`;
    w.innerHTML = `
      <button class="cc-boton" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Tu cuenta">${av()}</button>
      <div class="cc-menu oculto" role="menu">
        <div class="cc-yo">${av()}<div><b class="cc-nom"></b><span class="cc-mail"></span></div></div>
        <div class="cc-sep"></div>
        ${ir}
        <a class="cc-op" role="menuitem" href="/privacidad/" target="_blank">${svg('privacidad')}Privacidad y mis datos</a>
        <button class="cc-op salir" role="menuitem" type="button">${svg('salir')}<span>Cerrar sesión</span></button>
      </div>`;
    w.querySelector('.cc-nom').textContent = nombre;
    w.querySelector('.cc-mail').textContent = correo;
    // Si la foto de Google no carga, se muestran las iniciales
    w.querySelectorAll('img.cc-av').forEach(img => img.onerror = () => { const sp = document.createElement('span'); sp.className = 'cc-av'; sp.textContent = iniciales; img.replaceWith(sp); });
    const btn = w.querySelector('.cc-boton'), menu = w.querySelector('.cc-menu');
    const abrir = on => { menu.classList.toggle('oculto', !on); btn.setAttribute('aria-expanded', on); };
    btn.onclick = e => { e.stopPropagation(); abrir(menu.classList.contains('oculto')); };
    document.addEventListener('click', e => { if (!w.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.classList.contains('oculto')) { abrir(false); btn.focus(); } });
    w.querySelector('.salir').onclick = async () => {
      const b = w.querySelector('.salir'); b.disabled = true; b.querySelector('span').textContent = 'Cerrando sesión…';
      try { if (antesDeSalir) antesDeSalir(); } catch (e) {}
      try { if (sb) await sb.auth.signOut(); } catch (e) {}
      // Quita lo guardado en este navegador para que la próxima persona no vea tus aprendices
      try { Object.keys(localStorage).filter(k => /^(arena-aprendices|arena-consent|dueno-|sb-)/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
      location.replace('/');
    };
    contenedor.appendChild(w);
  }

  window.ArenaCuenta = { montar };
})();

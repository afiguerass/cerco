/* ================================================================
   CERCO · MENSAJES (lado clínica)
   Todas las conversaciones en un sitio, la más reciente arriba, con
   la última frase y cuántos mensajes nuevos tiene cada una.
   Antes había que ir abriendo ficha por ficha para ver si alguien
   había escrito.
   El chat sigue dentro de la ficha de cada persona, que es donde
   está todo lo demás de ese proceso: al tocar una conversación se
   abre ahí mismo, en los mensajes. Los botones de llamar, WhatsApp
   y correo siguen donde estaban, sin tocar.
   ================================================================ */
(function(){
  function $(id){ return document.getElementById(id); }
  // Cada archivo tiene sus iconos dentro, así que aquí va el que hace falta
  var ICO_MSG = '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>';
  function icono(d, col, s){
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(s||16)+'" height="'+(s||16)+'" viewBox="0 0 24 24" fill="none" stroke="'+(col||'currentColor')+'" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-0.15em;flex-shrink:0;">'+d+'</svg>';
  }
  function lista(){ try{ return (window.CERCO_candidaturas ? CERCO_candidaturas() : []) || []; }catch(x){ return []; } }
  function e(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(m){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]; }); }
  function ultimo(c){ var m = c.mensajes || []; return m.length ? m[m.length - 1] : null; }
  function sinLeer(c){ try{ return window.mensajesSinLeer ? mensajesSinLeer(c) : 0; }catch(x){ return 0; } }
  function hace(iso){
    var m = Math.round((Date.now() - new Date(iso)) / 60000);
    if(m < 1) return 'ahora';
    if(m < 60) return 'hace ' + m + ' min';
    var h = Math.round(m / 60); if(h < 24) return 'hace ' + h + ' h';
    var d = Math.round(h / 24); return d === 1 ? 'ayer' : 'hace ' + d + ' días';
  }

  /* Una conversación por candidatura: es una persona y una oferta. Las
     retiradas no, porque ahí ya no se puede escribir. */
  function conversaciones(){
    return lista().filter(function(c){
      return c.estado !== 'retirada' && (c.mensajes || []).length > 0;
    }).sort(function(a, b){ return new Date(ultimo(b).f) - new Date(ultimo(a).f); });
  }
  window.CERCO_conversacionesCl = conversaciones;
  window.CERCO_sinLeerTotalCl = function(){
    var n = 0; conversaciones().forEach(function(c){ n += sinLeer(c); }); return n;
  };

  function fila(c){
    var m = ultimo(c), n = sinLeer(c), mio = m.de === 'clinica';
    var ini = String(c.nombre || '?').trim().charAt(0).toUpperCase() || '?';
    return '<button class="clcv" onclick="CERCO_abrirConversacionCl(\''+e(c.id)+'\')">'
      + '<span class="clcv-av">'+e(ini)+'</span>'
      + '<span class="clcv-c">'
      +   '<span class="clcv-l1"><b>'+e(c.nombre || 'Candidato')+'</b><small>'+e(hace(m.f))+'</small></span>'
      +   (c.ofertaTitulo ? '<span class="clcv-of">'+e(c.ofertaTitulo)+'</span>' : '')
      +   '<span class="clcv-l2'+(n ? ' nuevo' : '')+'">'+(mio ? '<i>Tú: </i>' : '')+e(m.t)+'</span>'
      + '</span>'
      + (n ? '<span class="clcv-n">'+(n > 99 ? '99+' : n)+'</span>' : '')
      + '</button>';
  }

  window.CERCO_abrirConversacionCl = function(id){
    try{ abrirFichaCandidato(id, 'ver'); }catch(x){ return; }
    setTimeout(function(){
      var b = $('ficha-msgs');
      if(b){ b.scrollIntoView({behavior:'smooth', block:'center'}); b.scrollTop = b.scrollHeight; }
    }, 300);
  };

  function pintar(){
    var box = $('mensajes-box'); if(!box) return;
    var l = conversaciones();
    if(!l.length){
      box.innerHTML = '<h1 style="font-size:22px;font-weight:800;color:#111827;margin:0 0 16px;">Mensajes</h1>'
        + '<div style="background:#fff;border:1px solid #EAECF0;border-radius:16px;padding:28px 22px;text-align:center;">'
        + '<div style="font-size:16px;font-weight:800;color:#111827;margin-bottom:6px;">Todavía no hay ninguna conversación</div>'
        + '<div style="font-size:13.5px;color:#6B7280;line-height:1.55;max-width:480px;margin:0 auto;">Cuando escribas a alguien desde su ficha, o esa persona te escriba, la conversación aparecerá aquí: la más reciente arriba, con los mensajes nuevos marcados.</div>'
        + '</div>';
      return;
    }
    var n = CERCO_sinLeerTotalCl();
    box.innerHTML = '<h1 style="font-size:22px;font-weight:800;color:#111827;margin:0 0 4px;">Mensajes</h1>'
      + '<p style="font-size:13.5px;color:#6B7280;margin:0 0 16px;">'+(n ? (n === 1 ? 'Tienes 1 mensaje sin leer.' : 'Tienes ' + n + ' mensajes sin leer.') : 'No tienes mensajes sin leer.')+'</p>'
      + '<div class="clcv-lista">' + l.map(fila).join('') + '</div>'
      + '<div style="font-size:12px;color:#6B7280;margin-top:12px;line-height:1.5;">Para llamar, escribir por WhatsApp o mandar un correo, entra en la ficha: ahí tienes los botones de siempre.</div>';
  }
  window.CERCO_pintarMensajes = pintar;

  function montar(){
    if($('screen-mensajes')) return;
    var ref = $('screen-herramientas'); if(!ref || !ref.parentElement) return;
    var s = document.createElement('div');
    s.id = 'screen-mensajes'; s.className = 'app-screen';
    s.innerHTML = '<div id="mensajes-box"></div>';
    ref.parentElement.insertBefore(s, ref);
    try{ MTAB_TITLES.mensajes = 'Mensajes'; }catch(x){}
    // menú del ordenador, debajo de Candidatos
    var it = document.querySelector('.shell-nav-item[data-screen="portal"]');
    if(it && !document.querySelector('.shell-nav-item[data-screen="mensajes"]')){
      var n = it.cloneNode(true);
      n.dataset.screen = 'mensajes'; n.classList.remove('active');
      var ic = n.querySelector('.shell-nav-icon'), lb = n.querySelector('.shell-nav-label');
      if(ic) ic.innerHTML = icono(ICO_MSG, 'currentColor', 17);
      if(lb) lb.textContent = 'Mensajes';
      [].forEach.call(n.querySelectorAll('.shell-nav-badge,[class*="badge"],[class*="count"]'), function(x){ x.remove(); });
      n.addEventListener('click', function(){ showScreen('mensajes'); });
      it.parentElement.insertBefore(n, it.nextSibling);
    }
    // menú «Más» del móvil
    var ms = document.querySelector('#mobile-sheet .msheet-item');
    if(ms && !$('msheet-mensajes')){
      var m = ms.cloneNode(false);
      m.id = 'msheet-mensajes'; m.setAttribute('onclick', "mobileGo('mensajes')");
      m.innerHTML = '<span class="msheet-ico">'+icono(ICO_MSG,'currentColor',18)+'</span> Mensajes';
      ms.parentElement.insertBefore(m, ms);
    }
  }

  var css = document.createElement('style');
  css.textContent = ''
    + '.clcv-lista{border:1px solid #EAECF0;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.04);}'
    + '.clcv{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;background:none;border:none;'
    +   'border-top:1px solid #F3F4F6;padding:13px 16px;font:inherit;font-family:inherit;cursor:pointer;}'
    + '.clcv:first-child{border-top:none;}'
    + '.clcv:hover{background:#F8F9FB;}'
    + '.clcv-av{width:38px;height:38px;border-radius:50%;background:#EEF3FE;color:#1A56DB;font-weight:800;font-size:15px;'
    +   'display:flex;align-items:center;justify-content:center;flex-shrink:0;}'
    + '.clcv-c{flex:1;min-width:0;display:block;}'
    + '.clcv-l1{display:flex;align-items:baseline;gap:10px;justify-content:space-between;}'
    + '.clcv-l1 b{font-size:14.5px;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.clcv-l1 small{font-size:11.5px;color:#9CA3AF;flex-shrink:0;}'
    + '.clcv-of{display:block;font-size:12px;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px;}'
    + '.clcv-l2{display:block;font-size:13px;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px;}'
    + '.clcv-l2.nuevo{color:#111827;font-weight:600;}'
    + '.clcv-l2 i{font-style:normal;color:#9CA3AF;}'
    + '.clcv-n{background:#E02424;color:#fff;border-radius:99px;min-width:20px;height:20px;padding:0 6px;font-size:11px;'
    +   'font-weight:800;line-height:20px;text-align:center;flex-shrink:0;align-self:center;}';
  document.head.appendChild(css);

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();

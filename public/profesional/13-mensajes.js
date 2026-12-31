/* ================================================================
   CERCO · MENSAJES (lado profesional)
   Todas tus conversaciones en un sitio, como en el móvil: la más
   reciente arriba, con la última frase y cuántos mensajes nuevos
   tienes de esa clínica.
   Antes había que ir abriendo solicitud por solicitud para ver si
   alguien te había escrito.
   El chat en sí sigue dentro de cada solicitud, que es donde está
   todo lo demás de ese proceso: al tocar una conversación se abre
   ahí mismo, en los mensajes.
   ================================================================ */
(function(){
  function sols(){ return (window.S && S.sols) || []; }
  function ultimo(s){ var m = s.mensajes || []; return m.length ? m[m.length - 1] : null; }

  /* Una conversación por solicitud: es una clínica y una oferta. Las retiradas
     no, porque ahí ya no se puede escribir. */
  function conversaciones(){
    return sols().filter(function(s){
      return s.estado !== 'retirada' && (s.mensajes || []).length > 0;
    }).sort(function(a, b){
      return new Date(ultimo(b).f) - new Date(ultimo(a).f);
    });
  }
  window.CERCO_conversacionesPro = conversaciones;

  function sinLeer(s){ try{ return sinLeerC(s); }catch(e){ return 0; } }
  window.CERCO_sinLeerTotalPro = function(){
    var n = 0; conversaciones().forEach(function(s){ n += sinLeer(s); }); return n;
  };

  function fila(s){
    var m = ultimo(s), n = sinLeer(s), yo = m.de === 'candidato';
    var ini = String(s.clinicaNombre || '?').trim().charAt(0).toUpperCase() || '?';
    return '<button class="cv" onclick="CERCO_abrirConversacion(\''+esc(s.id)+'\')">'
      + '<span class="cv-av">'+esc(ini)+'</span>'
      + '<span class="cv-c">'
      +   '<span class="cv-l1"><b>'+esc(s.clinicaNombre || 'La clínica')+'</b><small>'+esc(cuando(m.f))+'</small></span>'
      +   (s.ofertaTitulo ? '<span class="cv-of">'+esc(s.ofertaTitulo)+'</span>' : '')
      +   '<span class="cv-l2'+(n ? ' nuevo' : '')+'">'+(yo ? '<i>Tú: </i>' : '')+esc(m.t)+'</span>'
      + '</span>'
      + (n ? '<span class="cv-n">'+(n > 99 ? '99+' : n)+'</span>' : '')
      + '</button>';
  }

  window.CERCO_abrirConversacion = function(id){
    ir('solicitud', id);
    setTimeout(function(){
      var b = document.getElementById('sd-msgs');
      if(b){ b.scrollIntoView({behavior:'smooth', block:'center'}); b.scrollTop = b.scrollHeight; }
    }, 250);
  };

  window.pintarMensajes = function(){
    var box = document.getElementById('mx-box'); if(!box) return;
    var l = conversaciones();
    if(!l.length){
      box.innerHTML = '<h1 class="t">Mensajes</h1>'
        + '<div class="vacio"><b>Todavía no tienes ninguna conversación</b>'
        + '<p>Cuando escribas a una clínica desde tu solicitud, o ella te escriba, la conversación aparecerá aquí: la más reciente arriba, con los mensajes nuevos marcados.</p>'
        + '<div style="margin-top:14px;"><button class="btn btn-p" onclick="ir(\'solicitudes\')">Ver mis solicitudes</button></div></div>';
      pintarIconos(box);
      return;
    }
    var n = CERCO_sinLeerTotalPro();
    box.innerHTML = '<h1 class="t">Mensajes</h1>'
      + '<p class="sub">'+(n ? (n === 1 ? 'Tienes 1 mensaje sin leer.' : 'Tienes ' + n + ' mensajes sin leer.') : 'No tienes mensajes sin leer.')+'</p>'
      + '<div class="cv-lista">' + l.map(fila).join('') + '</div>'
      + '<div class="hint" style="margin-top:14px;">Para llamar, escribir por WhatsApp o mandar un correo, entra en la solicitud: ahí tienes los botones de siempre.</div>';
    pintarIconos(box);
  };

  var css = document.createElement('style');
  css.textContent = ''
    + '.cv-lista{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff;}'
    + '.cv{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;background:none;border:none;'
    +   'border-top:1px solid #F3F4F6;padding:13px 15px;font:inherit;cursor:pointer;}'
    + '.cv:first-child{border-top:none;}'
    + '.cv:hover{background:#F8F9FB;}'
    + '.cv-av{width:38px;height:38px;border-radius:50%;background:var(--blue-soft);color:var(--blue);'
    +   'font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}'
    + '.cv-c{flex:1;min-width:0;display:block;}'
    + '.cv-l1{display:flex;align-items:baseline;gap:10px;justify-content:space-between;}'
    + '.cv-l1 b{font-size:14.5px;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
    + '.cv-l1 small{font-size:11.5px;color:#9CA3AF;flex-shrink:0;}'
    + '.cv-of{display:block;font-size:12px;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px;}'
    + '.cv-l2{display:block;font-size:13px;color:#6B7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px;}'
    + '.cv-l2.nuevo{color:var(--ink);font-weight:600;}'
    + '.cv-l2 i{font-style:normal;color:#9CA3AF;}'
    + '.cv-n{background:#E02424;color:#fff;border-radius:99px;min-width:20px;height:20px;padding:0 6px;font-size:11px;'
    +   'font-weight:800;line-height:20px;text-align:center;flex-shrink:0;align-self:center;}'
    + '.mtop-msg{position:relative;background:none;border:none;padding:6px;cursor:pointer;color:#374151;display:flex;align-items:center;}'
    + '.mtop-msg .cerco-cnt{position:absolute;top:0;right:0;margin:0;min-width:16px;height:16px;line-height:16px;font-size:10px;padding:0 4px;}';
  document.head.appendChild(css);
})();

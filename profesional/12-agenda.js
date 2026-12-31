/* ================================================================
   CERCO · AGENDA DEL PROFESIONAL
   Lo mismo que tiene la clínica, pero de este lado: todas tus
   entrevistas y visitas en un sitio, con el día, la hora, cómo es
   (videollamada, en la clínica o por teléfono) y el botón para
   apuntarla en el calendario del móvil.
   Antes solo salían dentro de cada solicitud y en el Inicio, así que
   había que ir abriéndolas una a una para saber qué tenías esta
   semana.
   ================================================================ */
(function(){
  function sols(){ return (window.S && S.sols) || []; }
  function vivas(){
    return sols().filter(function(s){
      return s.cita && s.cita.fecha && ['retirada','descartada','caducada'].indexOf(s.estado) === -1;
    });
  }
  // Las que todavía no han pasado, primero las más cercanas. Las pasadas,
  // debajo y de la más reciente a la más antigua.
  function ordenadas(){
    var corte = Date.now() - 3600000, prox = [], viejas = [];
    vivas().forEach(function(s){ (new Date(s.cita.fecha).getTime() >= corte ? prox : viejas).push(s); });
    prox.sort(function(a, b){ return new Date(a.cita.fecha) - new Date(b.cita.fecha); });
    viejas.sort(function(a, b){ return new Date(b.cita.fecha) - new Date(a.cita.fecha); });
    return { prox: prox, viejas: viejas };
  }
  window.CERCO_agendaPro = ordenadas;

  var ESTADO = {
    propuesta: ['Te la han propuesto', '#8A5A00', '#FFF8EC', '#FDE9C8'],
    confirmada: ['Confirmada', '#0B5B43', '#E8F8F1', '#CDEBE0'],
    cambio: ['Has pedido otro día', '#8A5A00', '#FFF8EC', '#FDE9C8']
  };

  function tarjeta(s, pasada){
    var t = s.cita, est = ESTADO[t.estado] || ESTADO.propuesta;
    var nuevo = window.CERCO_novedadAgendaPro && CERCO_novedadAgendaPro(s);
    var modo = (typeof MODO_C !== 'undefined' && MODO_C[t.modo]) || '';
    var ico = t.modo === 'video' ? 'video' : (t.modo === 'tel' ? 'phone' : 'pin');
    var h = '<div class="ag-card'+(pasada ? ' pasada' : '')+'">'
      + '<div class="ag-f">'+esc(fechaCitaC(t.fecha))+(nuevo ? '<span class="cerco-nuevo">Nuevo</span>' : '')+'</div>'
      + '<div class="ag-cl">'+svg('building','#6B7280',14)+'<span><b>'+esc(s.clinicaNombre || 'La clínica')+'</b>'+(s.ofertaTitulo ? ' · ' + esc(s.ofertaTitulo) : '')+'</span></div>'
      + '<div class="ag-m">'+svg(ico, '#4B5563', 14)+'<span>'+esc(modo)+(t.lugar ? ' · ' + esc(t.lugar) : '')
      + (t.modo === 'tel' ? ' · te llaman al ' + esc((S.perfil||{}).telefono || 'teléfono de tu perfil') : '')+'</span></div>'
      + '<div class="ag-e" style="color:'+est[1]+';background:'+est[2]+';border-color:'+est[3]+';">'+esc(pasada ? 'Ya pasó' : est[0])+'</div>'
      + '<div class="ag-acts">';
    if(!pasada && t.modo === 'video' && t.sala){
      h += '<a class="btn btn-p" href="'+esc(t.sala)+'" target="_blank" rel="noopener">'+svg('video','#fff',15)+'Entrar en la videollamada</a>';
    }
    if(!pasada && t.estado === 'confirmada'){
      h += '<a class="btn btn-s" href="'+esc(enlaceCalendario(s))+'" target="_blank" rel="noopener">'+svg('cal','currentColor',15)+'Google Calendar</a>'
        + '<button class="btn btn-s" onclick="icsCitaC(\''+esc(s.id)+'\')">'+svg('cal','currentColor',15)+'Apple u Outlook</button>';
    }
    h += '<button class="btn btn-g" onclick="ir(\'solicitud\',\''+esc(s.id)+'\')">Ver la solicitud</button>';
    return h + '</div></div>';
  }

  window.pintarAgenda = function(){
    var box = document.getElementById('ag-box'); if(!box) return;
    var l = ordenadas();
    if(!l.prox.length && !l.viejas.length){
      box.innerHTML = '<h1 class="t">Tu agenda</h1>'
        + '<div class="vacio"><b>Todavía no tienes ninguna entrevista</b>'
        + '<p>Cuando una clínica te proponga día y hora, la verás aquí con todo: el día, la hora, si es por videollamada, en la clínica o por teléfono, y el botón para apuntarla en el calendario de tu móvil.</p>'
        + '<div style="margin-top:14px;"><button class="btn btn-p" onclick="ir(\'ofertas\')">Ver ofertas</button></div></div>';
      pintarIconos(box);
      return;
    }
    var h = '<h1 class="t">Tu agenda</h1>';
    if(l.prox.length){
      h += '<p class="sub">'+(l.prox.length === 1 ? 'Tienes una entrevista por delante.' : 'Tienes ' + l.prox.length + ' entrevistas por delante.')+'</p>'
        + l.prox.map(function(s){ return tarjeta(s, false); }).join('');
    } else {
      h += '<p class="sub">No tienes ninguna entrevista por delante.</p>';
    }
    if(l.viejas.length){
      h += '<div class="ag-sep">Ya pasaron</div>' + l.viejas.map(function(s){ return tarjeta(s, true); }).join('');
    }
    box.innerHTML = h;
    pintarIconos(box);
  };

  var css = document.createElement('style');
  css.textContent = ''
    + '.ag-card{border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:12px;background:#fff;}'
    + '.ag-card.pasada{background:#FAFBFC;opacity:.75;}'
    + '.ag-f{font-size:16.5px;font-weight:800;color:var(--ink);line-height:1.35;margin-bottom:7px;}'
    + '.ag-cl,.ag-m{display:flex;gap:7px;align-items:flex-start;font-size:13.5px;color:#4B5563;line-height:1.45;margin-bottom:5px;}'
    + '.ag-cl .ico,.ag-m .ico{flex-shrink:0;margin-top:2px;}'
    + '.ag-e{display:inline-block;border:1px solid;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:700;margin:4px 0 10px;}'
    + '.ag-acts{display:flex;gap:8px;flex-wrap:wrap;}'
    + '.ag-acts .btn{flex:1 1 auto;}'
    + '.ag-sep{font-size:12px;font-weight:800;letter-spacing:.5px;text-transform:uppercase;color:#9CA3AF;margin:22px 0 10px;}';
  document.head.appendChild(css);
})();

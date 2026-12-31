/* ================================================================
   CERCO · AVISOS SIN LEER (lado clínica)
   Un número en el menú donde hay novedades, para no tener que entrar
   a mirar si la otra parte ha contestado:
     - Candidatos: solicitudes nuevas, mensajes nuevos, el profesional
       aceptó o cambió la entrevista, confirmó el contrato.
     - Buscar talento: aceptó o rechazó tu invitación.
     - Agenda: entrevista confirmada, cambiada de día u hora, o cancelada.
   Lo que ya se ha visto se guarda en la nube (comun/avisos.js), así que
   si lo lees en el móvil el número desaparece también en el ordenador.
   ================================================================ */
(function(){
  function db(){ try{ return Nube.db(); }catch(x){ return null; } }
  function uid(){ return (window.Nube && Nube.uid) || null; }
  function lista(){ try{ return (window.CERCO_candidaturas ? CERCO_candidaturas() : []) || []; }catch(x){ return []; } }
  function enDemo(){ try{ return CDB.demo(); }catch(x){ return true; } }

  /* ---------- qué cuenta como novedad ---------- */
  function msgsDelCandidato(c){ return (c.mensajes || []).filter(function(m){ return m.de === 'candidato'; }).length; }
  /* Una línea corta con lo que ha hecho EL PROFESIONAL. Solo eso: si metiéramos
     también lo que hace la clínica, abrir una ficha (que la pasa a «vista») o
     proponer una entrevista contarían como aviso para ella misma. */
  function firma(c){
    var citaSuya = (c.cita && ['confirmada','cambio'].indexOf(c.cita.estado) > -1) ? (c.cita.v + '-' + c.cita.estado) : '';
    var cerrada = (c.estado === 'retirada' || c.estado === 'caducada') ? c.estado : '';
    return [cerrada, citaSuya, c.contratoRecibido ? 1 : 0].join('|');
  }
  function marca(c){ return msgsDelCandidato(c) + '§' + firma(c); }
  // En la Agenda solo cuenta lo que mueve la cita de verdad: que la confirme,
  // que pida otro día o que se quede sin ella.
  function firmaCita(c){
    if(!c.cita) return 'sin';
    // si la persona retira la solicitud, o se cierra sola por plazo, la
    // entrevista desaparece de la Agenda: eso también hay que avisarlo
    if(c.estado === 'retirada' || c.estado === 'caducada') return 'fuera';
    return ['confirmada','cambio'].indexOf(c.cita.estado) > -1 ? (c.cita.v + '-' + c.cita.estado) : 'propuesta';
  }

  function novedadesDe(c){
    var guardado = CERCO_Avisos.visto('sols', c.id);
    if(!guardado) return 1;                                  // solicitud nueva
    var p = guardado.split('§'), nAntes = parseInt(p[0], 10) || 0;
    var msgs = Math.max(0, msgsDelCandidato(c) - nAntes);
    return msgs + (p.slice(1).join('§') !== firma(c) ? 1 : 0);
  }
  function novedadesCita(c){
    var guardado = CERCO_Avisos.visto('sols', 'ag_' + c.id);
    if(!guardado) return 0;                     // nunca visto: ya lo cuenta Candidatos
    return guardado !== firmaCita(c) ? 1 : 0;
  }
  function novedadesInv(i){
    var guardado = CERCO_Avisos.visto('invs', i.id);
    if(i.estado === 'pendiente') return 0;                   // la enviaste tú
    return guardado === i.estado ? 0 : 1;
  }

  function cuentas(){
    if(enDemo() || !uid() || !CERCO_Avisos.hayDatos()) return { portal:0, agenda:0, buscar:0 };
    var l = lista(), portal = 0, agenda = 0;
    l.forEach(function(c){ portal += novedadesDe(c); agenda += novedadesCita(c); });
    var invs = (window.CERCO_invitaciones ? CERCO_invitaciones() : []) || [], buscar = 0;
    invs.forEach(function(i){ buscar += novedadesInv(i); });
    return { portal:portal, agenda:agenda, buscar:buscar };
  }
  window.CERCO_novedadesCand = novedadesDe;
  /* Cuántos mensajes del profesional ya ha leído la clínica en esa solicitud.
     null si todavía no ha llegado lo guardado en la nube. Lo usa
     mensajesSinLeer (clinica/04-clinica-y-candidato.js). */
  window.CERCO_msgsVistosCl = function(id){
    if(enDemo() || !uid() || !CERCO_Avisos.hayDatos()) return null;
    var g = CERCO_Avisos.visto('sols', id);
    return g ? (parseInt(g.split('§')[0], 10) || 0) : 0;
  };

  /* ---------- pintar los números ---------- */
  function globo(n){ return n > 99 ? '99+' : String(n); }
  function ponerEn(sel, n){
    document.querySelectorAll(sel).forEach(function(nodo){
      var e = nodo.querySelector('.cerco-cnt');
      if(!n){ if(e) e.remove(); return; }
      if(!e){ e = document.createElement('span'); e.className = 'cerco-cnt'; nodo.appendChild(e); }
      e.textContent = globo(n);
    });
  }
  function pintar(){
    var c = cuentas();
    ponerEn('.shell-nav-item[data-screen="portal"]', c.portal);
    ponerEn('.shell-nav-item[data-screen="agenda"]', c.agenda);
    ponerEn('.shell-nav-item[data-screen="buscar"]', c.buscar);
    // los mensajes sin leer, también en su sección
    var nm = 0; try{ nm = CERCO_sinLeerTotalCl(); }catch(x){}
    ponerEn('.shell-nav-item[data-screen="mensajes"]', nm);
    ponerEn('#msheet-mensajes', nm);
    ponerEn('.mtab[data-tab="portal"]', c.portal);
    ponerEn('#msheet-agenda', c.agenda);
    ponerEn('#msheet-buscar', c.buscar);
    // en el móvil, Agenda, Mensajes y Buscar talento viven dentro de «Más»
    ponerEn('.mtab[data-tab="_more"]', c.agenda + c.buscar + nm);
    marcarTarjetas();
  }
  window.CERCO_pintarAvisos = pintar;

  /* Qué tarjeta tiene novedades, para verlo sin abrirlas todas */
  function marcarTarjetas(){
    if(enDemo() || !uid()) return;
    var porId = {}; lista().forEach(function(c){ porId[c.id] = novedadesDe(c); });
    document.querySelectorAll('[onclick^="abrirFichaCandidato"]').forEach(function(t){
      var id = t.dataset.id;
      if(!id){ var m = (t.getAttribute('onclick') || '').match(/abrirFichaCandidato\('([^']+)'/); id = m && m[1]; }
      var hay = id && porId[id] > 0, e = t.querySelector('.cerco-nuevo');
      if(!hay){ if(e) e.remove(); return; }
      if(!e){
        e = document.createElement('span'); e.className = 'cerco-nuevo'; e.textContent = 'Nuevo';
        var cab = t.querySelector('.cand-nom, .candidate-name, h3, b') || t;
        cab.appendChild(e);
      }
    });
  }

  // Candidatos: marcar las tarjetas cada vez que se pinta la pantalla, porque
  // al volver a dibujarla se llevaría por delante las etiquetas.
  // La usa renderPortalReal (clinica/01g-datos-de-la-clinica.js)
  window.CERCO_candidatosAvisos = function(){ try{ marcarTarjetas(); }catch(x){} };

  /* ---------- apuntar lo que ya se ha visto ---------- */
  function vistoCand(id){
    var c = lista().filter(function(x){ return x.id === id; })[0]; if(!c) return;
    CERCO_Avisos.marcar(db(), uid(), 'sols', c.id, marca(c));
    CERCO_Avisos.marcar(db(), uid(), 'sols', 'ag_' + c.id, firmaCita(c));
  }
  window.CERCO_vistoCandidato = vistoCand;
  window.CERCO_vistoAgenda = function(){
    lista().forEach(function(c){ CERCO_Avisos.marcar(db(), uid(), 'sols', 'ag_' + c.id, firmaCita(c)); });
  };
  window.CERCO_vistoInvitaciones = function(){
    var invs = (window.CERCO_invitaciones ? CERCO_invitaciones() : []) || [];
    invs.forEach(function(i){ if(i.estado !== 'pendiente') CERCO_Avisos.marcar(db(), uid(), 'invs', i.id, i.estado); });
  };

  /* ---------- estilos ---------- */
  var css = document.createElement('style');
  css.textContent = ''
    + '.cerco-cnt{background:#E02424;color:#fff;border-radius:99px;min-width:19px;height:19px;padding:0 6px;'
    + 'font-size:11px;font-weight:800;line-height:19px;text-align:center;margin-left:auto;flex-shrink:0;}'
    + '.mtab .cerco-cnt{position:absolute;top:4px;right:calc(50% - 20px);margin:0;}'
    + '.mtab{position:relative;}'
    + '.cerco-nuevo{background:#E02424;color:#fff;border-radius:99px;padding:2px 8px;font-size:10.5px;'
    + 'font-weight:800;letter-spacing:.3px;margin-left:8px;white-space:nowrap;vertical-align:middle;}';
  document.head.appendChild(css);

  // Arranca cuando hay sesión, y repinta cuando cambia lo visto
  window.CERCO_avisosArrancar = function(){
    if(!db() || !uid()) return;
    CERCO_Avisos.arrancar(db(), uid(), pintar);
    pintar();
  };
})();

/* ================================================================
   CERCO · AVISOS SIN LEER (lado profesional)
   Un número donde hay novedades, para no tener que entrar a mirar si
   la clínica ha contestado:
     - Mis solicitudes: te han visto, les interesas, te proponen
       entrevista, te descartan, mensaje nuevo, contrato.
     - Inicio: invitación nueva de una clínica.
     - Agenda: movimientos de tu entrevista (te la proponen, te la
       confirman o te cambian el día), igual que en la Agenda de la
       clínica.
   Lo ya visto se guarda en la nube (comun/avisos.js), así que vale
   igual en el móvil y en el ordenador.
   Sustituye a lo que antes se guardaba solo en este navegador.
   ================================================================ */
(function(){
  function db(){ try{ return Nube.db(); }catch(e){ return null; } }
  function uid(){ return (window.Nube && Nube.uid) || null; }
  function sols(){ return (window.S && S.sols) || []; }
  function invs(){ return (window.S && S.invs) || []; }

  /* Lo que ha hecho LA CLÍNICA, en una línea corta. Solo eso: si contáramos
     también lo nuestro, retirar una solicitud o confirmar la entrevista nos
     saldría como aviso de nosotros mismos. */
  function firma(s){
    var est = s.estado === 'retirada' ? '' : (s.estado || '');
    return [est, s.interesa ? 1 : 0, s.cita ? s.cita.v : 'sin', s.contrato ? 1 : 0].join('|');
  }
  function msgsClinica(s){ return (s.mensajes || []).filter(function(m){ return m.de === 'clinica'; }).length; }
  function marca(s){ return msgsClinica(s) + '§' + firma(s); }
  // Si nunca se ha mirado, se compara con una solicitud recién enviada: así
  // cuenta como nuevo todo lo que haya hecho la clínica desde entonces.
  var NUEVA = '0§enviada|0|sin|0';

  function novedadesSol(s){
    var g = CERCO_Avisos.visto('sols', s.id) || NUEVA;
    var p = g.split('§'), nAntes = parseInt(p[0], 10) || 0;
    return Math.max(0, msgsClinica(s) - nAntes) + (p.slice(1).join('§') !== firma(s) ? 1 : 0);
  }
  window.CERCO_novedadesSol = novedadesSol;
  /* Cuántos mensajes de la clínica ya ha leído en esta solicitud. null si
     todavía no ha llegado lo guardado en la nube. Lo usa sinLeerC, que pinta
     el «2 mensajes nuevos» de cada tarjeta. */
  window.CERCO_msgsVistosPro = function(id){
    if(!CERCO_Avisos.hayDatos()) return null;
    var g = CERCO_Avisos.visto('sols', id);
    return g ? (parseInt(g.split('§')[0], 10) || 0) : 0;
  };
  function novedadInv(i){
    if(i.estado !== 'pendiente') return 0;                 // ya la contestaste
    return CERCO_Avisos.visto('invs', i.id) === 'pendiente' ? 0 : 1;
  }
  /* Entrevista que la clínica ha movido y que todavía no has mirado en tu
     Agenda: te la propone, te la confirma o te cambia el día. Se mira por la
     versión de la cita (v), que solo cambia cuando la manda la clínica:
     confirmarla tú no cuenta como aviso tuyo. Si la solicitud se cierra, la
     entrevista deja de estar en pie. */
  function novedadCita(s){
    if(!(s.cita && s.cita.fecha)) return 0;
    if(['retirada','descartada','caducada'].indexOf(s.estado) > -1) return 0;
    return CERCO_Avisos.visto('sols', 'ag_' + s.id) === String(s.cita.v) ? 0 : 1;
  }

  window.CERCO_novedadAgendaPro = function(s){ try{ return novedadCita(s) > 0; }catch(e){ return false; } };

  function cuentas(){
    if(!uid() || !CERCO_Avisos.hayDatos()) return { solicitudes:0, inicio:0, agenda:0 };
    var n = 0, ini = 0, ag = 0;
    sols().forEach(function(s){ n += novedadesSol(s); ag += novedadCita(s); });
    invs().forEach(function(i){ ini += novedadInv(i); });
    return { solicitudes:n, inicio:ini, agenda:ag };
  }

  /* ---------- pintar ---------- */
  function ponerEn(sel, n){
    document.querySelectorAll(sel).forEach(function(nodo){
      var e = nodo.querySelector('.cerco-cnt');
      if(!n){ if(e) e.remove(); return; }
      if(!e){ e = document.createElement('span'); e.className = 'cerco-cnt'; nodo.appendChild(e); }
      e.textContent = n > 99 ? '99+' : String(n);
    });
  }
  function pintar(){
    var c = cuentas();
    // el número de «Mis solicitudes» ya tenía su sitio en las dos barras
    ['nav-cnt','tab-cnt'].forEach(function(id){
      var e = document.getElementById(id); if(!e) return;
      e.textContent = c.solicitudes; e.style.display = c.solicitudes ? '' : 'none';
    });
    ponerEn('.nav-item[data-v="inicio"]', c.inicio);
    ponerEn('.tab[data-v="inicio"]', c.inicio);
    ponerEn('.nav-item[data-v="agenda"]', c.agenda);
    ponerEn('.tab[data-v="agenda"]', c.agenda);
    // los mensajes sin leer, en su sección y en el botón de la barra de arriba
    var nm = 0; try{ nm = CERCO_sinLeerTotalPro(); }catch(e){}
    ponerEn('.nav-item[data-v="mensajes"]', nm);
    ponerEn('#mtop-msg', nm);
    marcarTarjetas();
  }
  window.CERCO_pintarAvisosPro = pintar;

  /* Qué solicitud tiene novedades, para verla sin abrirlas todas */
  function marcarTarjetas(){
    var porId = {}; sols().forEach(function(s){ porId[s.id] = novedadesSol(s); });
    document.querySelectorAll('[onclick^="ir(\'solicitud\'"]').forEach(function(t){
      // en la Agenda no: cada tarjeta ya lleva su propia etiqueta «Nuevo»
      if(t.closest && t.closest('.ag-card')) return;
      var m = (t.getAttribute('onclick') || '').match(/ir\('solicitud','([^']+)'/);
      var hay = m && porId[m[1]] > 0, e = t.querySelector('.cerco-nuevo');
      if(!hay){ if(e) e.remove(); return; }
      if(!e){
        e = document.createElement('span'); e.className = 'cerco-nuevo'; e.textContent = 'Nuevo';
        (t.querySelector('.sol-t, .sol-n, b, h3') || t).appendChild(e);
      }
    });
  }

  // La usa pintarSolicitudes, que al dibujar la lista se lleva las etiquetas
  window.CERCO_marcarTarjetasPro = function(){ try{ marcarTarjetas(); }catch(e){} };

  /* ---------- apuntar lo visto ---------- */
  window.CERCO_vistoSol = function(id){
    var s = sols().filter(function(x){ return x.id === id; })[0]; if(!s) return;
    CERCO_Avisos.marcar(db(), uid(), 'sols', s.id, marca(s));
    if(s.cita) CERCO_Avisos.marcar(db(), uid(), 'sols', 'ag_' + s.id, String(s.cita.v));
  };
  // Al entrar en Inicio se ven las invitaciones
  window.CERCO_vistoInicio = function(){
    invs().forEach(function(i){ if(i.estado === 'pendiente') CERCO_Avisos.marcar(db(), uid(), 'invs', i.id, 'pendiente'); });
  };
  // Y al entrar en la Agenda, los movimientos de las entrevistas
  window.CERCO_vistoAgendaPro = function(){
    sols().forEach(function(s){ if(s.cita && s.cita.fecha) CERCO_Avisos.marcar(db(), uid(), 'sols', 'ag_' + s.id, String(s.cita.v)); });
  };
  window.CERCO_avisosProArrancar = function(){
    if(!db() || !uid()) return;
    CERCO_Avisos.arrancar(db(), uid(), pintar);
    pintar();
  };

  var css = document.createElement('style');
  css.textContent = ''
    + '.cerco-cnt{background:#E02424;color:#fff;border-radius:99px;min-width:19px;height:19px;padding:0 6px;'
    + 'font-size:11px;font-weight:800;line-height:19px;text-align:center;margin-left:auto;flex-shrink:0;}'
    + '.tab{position:relative;}.tab .cerco-cnt{position:absolute;top:4px;right:calc(50% - 20px);margin:0;}'
    + '.cerco-nuevo{background:#E02424;color:#fff;border-radius:99px;padding:2px 8px;font-size:10.5px;'
    + 'font-weight:800;letter-spacing:.3px;margin-left:8px;white-space:nowrap;vertical-align:middle;}';
  document.head.appendChild(css);
})();

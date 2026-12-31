/* ================================================================
   CERCO · CUANDO TE CONTRATAN, SALES DEL MERCADO
   Si una clínica te contrata, dejas de salir en las búsquedas de las
   demás y no te llegan invitaciones nuevas: estás trabajando.
   No se borra nada tuyo. En cuanto dices «vuelvo a buscar trabajo»
   (o la clínica marca que ya no trabajas allí, o contestas que no a
   la pregunta de los 90 días) vuelves a salir exactamente como
   estabas, con el mismo modo que tenías elegido.
   Lo de retirar las otras solicitudes ya existía y se queda igual
   (profesional/08-tu-incorporacion.js).
   ================================================================ */
(function(){
  function p(){ return (window.S && S.perfil) || {}; }
  function sols(){ return (window.S && S.sols) || []; }

  /* El trabajo en el que estás ahora: una solicitud contratada que no se ha
     dado por terminada ni por ti ni por la clínica. */
  function contratoVivo(){
    var l = sols().filter(function(s){
      if(s.estado !== 'contratada') return false;
      if(s.yaNoTrabaja) return false;                               // lo marcó la clínica
      if(s.seguimientoC && s.seguimientoC.sigue === false) return false;  // lo dijiste tú a los 90 días
      if(s.vuelvoABuscar) return false;                             // le diste al botón
      return true;
    });
    if(!l.length) return null;
    l.sort(function(a, b){ return new Date(b.fecha || 0) - new Date(a.fecha || 0); });
    return l[0];
  }
  window.CERCO_contratoVivo = contratoVivo;
  window.CERCO_estaTrabajando = function(){ return !!(p().trabajandoEn && p().trabajandoEn.sid); };

  /* Se mira en cada refresco: si el estado real no cuadra con lo guardado en
     el perfil, se corrige. Así vale igual en el móvil y en el ordenador, y
     también cuando el cambio lo hace la clínica. */
  var guardando = false;
  function revisar(){
    if(!window.Nube || !Nube.uid || guardando) return;
    var s = contratoVivo(), g = p().trabajandoEn || null;
    var quiere = s ? { sid: s.id, clinica: String(s.clinicaNombre || 'la clínica').slice(0, 120), desde: (typeof fechaDe === 'function' && fechaDe(s, 'contratada')) || s.fecha || new Date().toISOString() } : null;
    var igual = (!quiere && !g) || (quiere && g && quiere.sid === g.sid);
    if(igual) return;
    guardando = true;
    var cambios = { trabajandoEn: quiere };
    Nube.guardarPerfil(Object.assign({}, S.perfil, cambios)).then(function(){
      S.perfil = Object.assign({}, S.perfil, cambios);
      guardando = false;
      try{ publicarTalento(S.perfil); }catch(e){}
      if(!quiere && g) toast('Ya vuelves a salir en las búsquedas de las clínicas.');
      try{ if(S.vista === 'perfil') pintarPerfil(); }catch(e){}
    }).catch(function(){ guardando = false; });
  }
  window.CERCO_revisarTrabajo = revisar;

  /* El botón: vuelvo a buscar. Marca esa solicitud como terminada, para que
     no vuelva a sacarte del mercado en el siguiente refresco. */
  window.CERCO_vuelvoABuscar = function(){
    var s = contratoVivo();
    if(!s){ revisar(); return; }
    if(!confirm('¿Vuelves a buscar trabajo?\n\nVolverás a salir en las búsquedas de las clínicas, con el mismo modo que tenías elegido.')) return;
    Nube.cambiar(s, { vuelvoABuscar: new Date().toISOString() })
      .then(function(){ revisar(); })
      .catch(function(){ toast('No se ha podido guardar. Revisa tu conexión.'); });
  };

  /* El aviso en «Mi perfil». Lo pone pintarPerfil (01d). */
  window.CERCO_bloqueTrabajando = function(){
    var t = p().trabajandoEn;
    if(!t || !t.sid) return '';
    return '<div class="trab">'
      + '<div class="trab-t">'+svg('briefcase','#0B5B43',16)+'<span>Ahora trabajas en <b>'+esc(t.clinica)+'</b></span></div>'
      + '<p class="trab-p">No apareces en las búsquedas de las clínicas y no te llegan invitaciones nuevas. Tu perfil se queda tal cual: nada se borra.</p>'
      + '<button class="btn btn-s" onclick="CERCO_vuelvoABuscar()">Vuelvo a buscar trabajo</button>'
      + '</div>';
  };

  var css = document.createElement('style');
  css.textContent = ''
    + '.trab{background:#E8F8F1;border:1px solid #CDEBE0;border-radius:14px;padding:14px 16px;margin:0 0 16px;}'
    + '.trab-t{display:flex;gap:8px;align-items:center;font-size:14.5px;color:#0B5B43;line-height:1.4;}'
    + '.trab-t .ico{flex-shrink:0;}'
    + '.trab-p{font-size:13px;color:#2F6B57;line-height:1.5;margin:7px 0 11px;}';
  document.head.appendChild(css);
})();

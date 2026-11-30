/* ================================================================
   CERCO · LO QUE YA HE VISTO
   Guarda en la nube, en «vistos/{mi uid}», por dónde iba cada persona
   en cada solicitud y en cada invitación. Sirve para enseñar un número
   de avisos solo de lo que todavía no ha leído, y para que ese número
   valga igual en el móvil y en el ordenador.
   No guarda datos de nadie: solo identificadores de cosas suyas y una
   marca corta de por dónde iba.
   Lo usan el panel de la clínica y el portal del profesional.
   ================================================================ */
(function(){
  var A = { datos:null, listo:false, sub:null, pend:null, cambio:null };

  /* Arranca: trae lo guardado y se queda escuchando, para que si lo lees en
     el móvil el número desaparezca también en el ordenador. */
  function arrancar(db, uid, alCambiar){
    if(!db || !uid) return;
    A.cambio = alCambiar || A.cambio;
    if(A.sub) return;
    try{
      A.sub = db.collection('vistos').doc(uid).onSnapshot(function(d){
        var v = (d.exists && d.data()) || {};
        A.datos = { sols: v.sols || {}, invs: v.invs || {} };
        A.listo = true;
        if(A.cambio) try{ A.cambio(); }catch(e){}
      }, function(){
        // sin conexión se empieza de cero: como mucho se ve un número de más
        A.datos = A.datos || { sols:{}, invs:{} }; A.listo = true;
        if(A.cambio) try{ A.cambio(); }catch(e){}
      });
    }catch(e){ A.datos = { sols:{}, invs:{} }; A.listo = true; }
  }
  function parar(){ if(A.sub){ try{ A.sub(); }catch(e){} A.sub = null; } A.datos = null; A.listo = false; }

  // Lo último que esta persona vio de algo. '' si no lo ha visto nunca.
  function visto(tipo, id){ return ((A.datos || {})[tipo] || {})[id] || ''; }
  function hayDatos(){ return A.listo; }

  /* Apunta que ya ha visto algo. Se juntan los cambios de un momento en una
     sola escritura: abrir una ficha toca varias cosas a la vez. */
  function marcar(db, uid, tipo, id, marca){
    if(!db || !uid || !id) return;
    A.datos = A.datos || { sols:{}, invs:{} };
    A.datos[tipo] = A.datos[tipo] || {};
    if(A.datos[tipo][id] === marca) return;          // ya estaba apuntado
    A.datos[tipo][id] = marca;
    A.pend = A.pend || {};
    (A.pend[tipo] = A.pend[tipo] || {})[id] = marca;
    if(A.cambio) try{ A.cambio(); }catch(e){}
    clearTimeout(A.reloj);
    A.reloj = setTimeout(function(){
      var envio = A.pend; A.pend = null; if(!envio) return;
      envio.actualizado = new Date().toISOString();
      try{ db.collection('vistos').doc(uid).set(envio, { merge:true }).catch(function(){}); }catch(e){}
    }, 400);
  }

  window.CERCO_Avisos = { arrancar:arrancar, parar:parar, visto:visto, marcar:marcar, hayDatos:hayDatos };
})();

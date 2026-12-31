/* ================================================================
   CERCO · AVISO DE CAMPO VACÍO (los dos lados)
   Si se pulsa «Enviar» (o la flecha de Seimian, o «Revisar») con el campo
   vacío, sale un aviso corto debajo y el cursor vuelve al campo. El aviso
   se quita en cuanto se empieza a escribir.
   ================================================================ */
window.CERCO_avisoVacio = function(input, texto){
  if(!input || !input.parentNode) return;
  var id = (input.id || 'campo') + '-vacio';
  var n = document.getElementById(id);
  if(!n){
    n = document.createElement('div');
    n.id = id; n.className = 'aviso-vacio'; n.setAttribute('role', 'alert');
    n.style.cssText = 'font-size:12.5px;color:#B45309;margin-top:6px;line-height:1.4;';
    // debajo del campo; si va en una fila con su botón (formulario), debajo de la fila
    var ancla = input.tagName === 'TEXTAREA' ? input : (input.closest('form') || input.parentNode);
    ancla.parentNode.insertBefore(n, ancla.nextSibling);
    var quitar = function(){ var x = document.getElementById(id); if(x) x.remove(); input.removeEventListener('input', quitar); };
    input.addEventListener('input', quitar);
  }
  n.textContent = texto || 'Escribe algo antes de enviar.';
  try{ input.focus({ preventScroll: true }); }catch(e){}
};

/* ================================================================
   CERCO · LLEVARTE AL PRIMER CAMPO QUE FALTA
   Al pulsar «Continuar» con algo sin rellenar, no basta con decir qué
   falta: la pantalla baja sola hasta ese campo y lo marca. La marca se
   quita en cuanto se toca. Vale para un campo de escribir, una lista
   desplegable o un grupo de botones (los «chips»).
   ================================================================ */
(function(){
  var css = document.createElement('style');
  css.textContent = ''
    + '.cerco-falta{border-radius:10px;outline:2px solid #DC2626;outline-offset:6px;}'
    + '.cerco-falta-msg{font-size:12.5px;color:#B42318;font-weight:700;margin-top:7px;line-height:1.45;}';
  document.head.appendChild(css);

  window.CERCO_irAlQueFalta = function(nodo, texto){
    if(!nodo) return;
    // se quitan las marcas de la vez anterior
    document.querySelectorAll('.cerco-falta').forEach(function(x){ x.classList.remove('cerco-falta'); });
    document.querySelectorAll('.cerco-falta-msg').forEach(function(x){ x.remove(); });

    // el recuadro del campo; si no tiene, la tarjeta donde vive
    var caja = (nodo.closest && (nodo.closest('.field') || nodo.closest('.card'))) || nodo;
    caja.classList.add('cerco-falta');
    var m = null;
    if(texto){
      m = document.createElement('div');
      m.className = 'cerco-falta-msg'; m.setAttribute('role', 'alert');
      m.textContent = texto;
      // dentro de un botón o de un campo de escribir no se puede meter nada
      if(/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(caja.tagName)) caja.parentNode.insertBefore(m, caja.nextSibling);
      else caja.appendChild(m);
    }
    var quitar = function(){
      caja.classList.remove('cerco-falta');
      if(m && m.parentNode) m.remove();
      caja.removeEventListener('input', quitar);
      caja.removeEventListener('change', quitar);
      caja.removeEventListener('click', quitar);
    };
    caja.addEventListener('input', quitar);
    caja.addEventListener('change', quitar);
    caja.addEventListener('click', quitar);

    try{ caja.scrollIntoView({ behavior:'smooth', block:'center' }); }catch(e){}
    var foco = (nodo.matches && nodo.matches('input,select,textarea')) ? nodo
             : (caja.querySelector('input,select,textarea') || caja.querySelector('.chip'));
    if(foco) try{ foco.focus({ preventScroll:true }); }catch(e){}
  };
})();

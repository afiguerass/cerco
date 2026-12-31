/* ================================================================
   CERCO · RELLENAR EL PERFIL CON LO QUE PONE EN EL CV
   Al subir el CV en PDF se lee su texto y se propone rellenar los
   huecos del perfil: teléfono, correo, titulación, años de
   experiencia, número de colegiado y dónde ha trabajado.

   Tres cosas importantes:
     · El CV NO sale de su móvil. El texto se lee en el propio
       navegador, con la misma librería que ya usamos para verlo.
     · No lo escribe ninguna máquina que piense. Son búsquedas de
       siempre: un correo tiene arroba, un teléfono tiene nueve
       cifras, una titulación es una de la lista.
     · No se guarda nada solo. Sale una pantalla con lo que se ha
       leído, cada cosa con su casilla, y él decide qué entra.
       Lo que ya tenía puesto nunca se pisa sin que lo marque.
   ================================================================ */
(function(){
  var MAX_PAGINAS = 8;         // con esto sobra para cualquier CV normal
  var LIMPIO = { cv: null };   // lo leído del último CV, para la pantalla

  var TITULACIONES = [
    'Técnico Superior en Higiene Bucodental',
    'Técnico en Cuidados Auxiliares de Enfermería',
    'Técnico Superior en Prótesis Dentales',
    'Grado en Odontología',
    'Licenciatura en Odontología',
    'Grado en Enfermería',
    'Técnico Superior en Documentación y Administración Sanitarias',
    'Máster en Ortodoncia',
    'Máster en Implantología',
    'Máster en Endodoncia',
    'Máster en Periodoncia'
  ];
  // Cómo suele venir escrita cada una en un CV de verdad
  var PISTAS = [
    [/higiene\s*bucodental|higienista\s*dental/i, 'Técnico Superior en Higiene Bucodental'],
    [/auxiliar(es)?\s*de\s*enfermer|cuidados\s*auxiliares/i, 'Técnico en Cuidados Auxiliares de Enfermería'],
    [/pr[oó]tesis\s*dental|prot[eé]sic/i, 'Técnico Superior en Prótesis Dentales'],
    [/grado\s*en\s*odontolog/i, 'Grado en Odontología'],
    [/licenciatur\w*\s*en\s*odontolog/i, 'Licenciatura en Odontología'],
    [/grado\s*en\s*enfermer/i, 'Grado en Enfermería'],
    [/documentaci[oó]n\s*y\s*administraci[oó]n\s*sanitaria/i, 'Técnico Superior en Documentación y Administración Sanitarias'],
    [/m[aá]ster\s*(universitario\s*)?(en|de)\s*ortodonc/i, 'Máster en Ortodoncia'],
    [/m[aá]ster\s*(universitario\s*)?(en|de)\s*implantolog/i, 'Máster en Implantología'],
    [/m[aá]ster\s*(universitario\s*)?(en|de)\s*endodonc/i, 'Máster en Endodoncia'],
    [/m[aá]ster\s*(universitario\s*)?(en|de)\s*periodonc/i, 'Máster en Periodoncia']
  ];

  function sinTildes(s){ return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /* ---------- leer el texto del PDF, aquí mismo ---------- */
  function textoDelPdf(url){
    if(typeof cargarPdfJs !== 'function') return Promise.reject('sin-libreria');
    return cargarPdfJs().then(function(lib){
      return lib.getDocument(url).promise;
    }).then(function(pdf){
      var n = Math.min(pdf.numPages, MAX_PAGINAS), lineas = [], i = 1;
      function pagina(){
        if(i > n) return Promise.resolve(lineas);
        return pdf.getPage(i++).then(function(pg){ return pg.getTextContent(); }).then(function(c){
          // Las palabras vienen sueltas con su posición. Se juntan por filas,
          // que es como las lee una persona.
          var filas = {};
          (c.items || []).forEach(function(it){
            if(!it.str) return;
            var y = Math.round((it.transform ? it.transform[5] : 0) / 3);
            (filas[y] = filas[y] || []).push(it.str);
          });
          Object.keys(filas).sort(function(a, b){ return b - a; }).forEach(function(y){
            var l = filas[y].join(' ').replace(/\s+/g, ' ').trim();
            if(l) lineas.push(l);
          });
          return pagina();
        });
      }
      return pagina();
    });
  }

  /* ---------- buscar cada dato ---------- */
  function buscarCorreo(t){
    var m = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    return m ? m[0].toLowerCase().replace(/[.,;]$/, '') : '';
  }
  function buscarTelefono(t){
    // Móvil o fijo español: nueve cifras que empiezan por 6, 7, 8 o 9
    var re = /(?:\+?34[\s.\-]?)?([6789]\d{2})[\s.\-]?(\d{2})[\s.\-]?(\d{2})[\s.\-]?(\d{2})\b/g, m;
    while((m = re.exec(t))){
      var n = m[1] + m[2] + m[3] + m[4];
      // un año suelto o un número de colegiado no valen
      var antes = t.slice(Math.max(0, m.index - 24), m.index);
      if(/colegiad|n[ºo°]\s*$|dni|nif/i.test(antes)) continue;
      return n;
    }
    return '';
  }
  function buscarTitulacion(t){
    for(var i = 0; i < PISTAS.length; i++) if(PISTAS[i][0].test(t)) return PISTAS[i][1];
    var s = sinTildes(t);
    for(var j = 0; j < TITULACIONES.length; j++) if(s.indexOf(sinTildes(TITULACIONES[j])) > -1) return TITULACIONES[j];
    return '';
  }
  function buscarColegiado(t){
    var m = t.match(/colegiad[oa][^0-9A-Za-z]{0,20}(?:n[ºo°.]?\s*)?([0-9]{3,8})/i)
         || t.match(/n[ºo°.]?\s*(?:de\s*)?colegiad[oa][^0-9]{0,10}([0-9]{3,8})/i);
    return m ? m[1] : '';
  }
  /* Años de experiencia: se suman los tramos con años («2018 - 2023»), sin
     contar dos veces los que se pisan. Es una cuenta, no una suposición. */
  function buscarAnos(lineas, hoy){
    var ahora = (hoy || new Date()).getFullYear(), tramos = [];
    lineas.join('\n').replace(/\b((?:19|20)\d{2})\s*(?:[-–—]|a|hasta|\/)\s*((?:19|20)\d{2}|actualidad|actual|presente|hoy)\b/gi,
      function(_, a, b){
        var ini = +a, fin = /^\d{4}$/.test(b) ? +b : ahora;
        if(fin >= ini && ini >= 1960 && fin <= ahora + 1) tramos.push([ini, Math.min(fin, ahora)]);
        return _;
      });
    if(!tramos.length) return '';
    tramos.sort(function(x, y){ return x[0] - y[0]; });
    var total = 0, a = tramos[0][0], b = tramos[0][1];
    for(var i = 1; i < tramos.length; i++){
      if(tramos[i][0] <= b){ b = Math.max(b, tramos[i][1]); }
      else { total += b - a; a = tramos[i][0]; b = tramos[i][1]; }
    }
    total += b - a;
    if(total < 1) return 'Menos de 1 año';
    if(total <= 3) return 'De 1 a 3 años';
    if(total <= 5) return 'De 3 a 5 años';
    if(total <= 10) return 'De 5 a 10 años';
    return 'Más de 10 años';
  }
  /* Dónde ha trabajado: líneas que nombran una clínica o un centro. Solo
     se cogen las que se parecen a un sitio de verdad, no párrafos enteros. */
  function buscarTrabajos(lineas){
    var out = [], visto = {};
    lineas.forEach(function(l){
      if(out.length >= 4 || l.length > 90) return;
      if(!/\bcl[ií]nica\b|\bcentro\s+(dental|m[eé]dico|de\s+salud)\b|\bodonto/i.test(l)) return;
      var anos = l.match(/\b((?:19|20)\d{2})\s*(?:[-–—]|a|hasta|\/)\s*((?:19|20)\d{2}|actualidad|actual|presente|hoy)\b/i);
      var nombre = l.replace(/\b((?:19|20)\d{2})\s*(?:[-–—]|a|hasta|\/)\s*((?:19|20)\d{2}|actualidad|actual|presente|hoy)\b/gi, '')
                    .replace(/^[\s·•\-–—:,|]+|[\s·•\-–—:,|]+$/g, '').replace(/\s{2,}/g, ' ').trim();
      if(nombre.length < 4) return;
      var k = sinTildes(nombre);
      if(visto[k]) return;
      visto[k] = 1;
      out.push({ puesto: '', centro: nombre.slice(0, 60), tiempo: anos ? anos[0].replace(/\s+/g, ' ') : '' });
    });
    return out;
  }

  function leerDatos(lineas, hoy){
    var t = lineas.join('\n');
    return {
      email: buscarCorreo(t),
      telefono: buscarTelefono(t),
      titulacion: buscarTitulacion(t),
      colegiado: buscarColegiado(t),
      experiencia: buscarAnos(lineas, hoy),
      trabajos: buscarTrabajos(lineas)
    };
  }
  window.CERCO_leerDatosCV = leerDatos;   // la usa la prueba 88

  /* ---------- la pantalla de revisar ---------- */
  var CAMPOS = [
    { k:'telefono',    t:'Teléfono' },
    { k:'email',       t:'Correo' },
    { k:'titulacion',  t:'Titulación' },
    { k:'experiencia', t:'Experiencia' },
    { k:'colegiado',   t:'Nº de colegiado' }
  ];

  window.CERCO_revisarCV = function(d){
    var p = S.perfil || {}, filas = [], hay = false;
    LIMPIO.cv = d;
    CAMPOS.forEach(function(c){
      var v = d[c.k]; if(!v) return;
      var ya = String(p[c.k] || '').trim();
      if(sinTildes(ya) === sinTildes(v)) return;        // ya lo tiene igual: no se le marea
      hay = true;
      filas.push('<label class="cvr-f"><input type="checkbox" class="cvr-c" data-k="'+esc(c.k)+'"'+(ya ? '' : ' checked')+'>'
        + '<span class="cvr-d"><b>'+esc(c.t)+'</b><span class="cvr-v">'+esc(v)+'</span>'
        + (ya ? '<span class="cvr-ya">Ahora tienes: '+esc(ya)+'</span>' : '')
        + '</span></label>');
    });
    var tr = (d.trabajos || []).filter(function(x){
      return !(p.trabajos || []).some(function(y){ return sinTildes(y.centro) === sinTildes(x.centro); });
    });
    if(tr.length){
      hay = true;
      filas.push('<label class="cvr-f"><input type="checkbox" class="cvr-c" data-k="trabajos" checked>'
        + '<span class="cvr-d"><b>Dónde has trabajado</b>'
        + tr.map(function(x){ return '<span class="cvr-v">'+esc(x.centro)+(x.tiempo ? ' · '+esc(x.tiempo) : '')+'</span>'; }).join('')
        + '<span class="cvr-ya">Se añaden a los que ya tienes. El puesto lo pones tú.</span></span></label>');
    }
    LIMPIO.cv.trabajos = tr;

    if(!hay){ toast('Tu CV está subido. No hemos encontrado nada nuevo que añadir al perfil.'); return; }

    cerrarModal();
    var m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'modal';
    m.onclick = function(e){ if(e.target === m) cerrarModal(); };
    m.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="cvr-t" style="max-width:540px;">'
      + '<h2 id="cvr-t">'+svg('file','#1A56DB',18)+' Esto es lo que pone en tu CV</h2>'
      + '<p>Tu CV ya está subido. Hemos leído estas cosas dentro de tu propio móvil: <b>el CV no se ha enviado a ningún sitio para esto</b>. Marca lo que quieras poner en tu perfil.</p>'
      + '<div class="cvr-l">'+filas.join('')+'</div>'
      + '<div class="acts"><button class="btn btn-s" onclick="cerrarModal()">Ahora no</button>'
      + '<button class="btn btn-p" id="cvr-ok" onclick="CERCO_aplicarCV()">Poner en mi perfil</button></div></div>';
    document.body.appendChild(m);
  };

  window.CERCO_aplicarCV = function(){
    var d = LIMPIO.cv || {}, cam = {}, n = 0;
    document.querySelectorAll('#modal .cvr-c').forEach(function(c){
      if(!c.checked) return;
      var k = c.dataset.k;
      if(k === 'trabajos') cam.trabajos = ((S.perfil || {}).trabajos || []).concat(d.trabajos || []).slice(0, 5);
      else cam[k] = d[k];
      n++;
    });
    cerrarModal();
    if(!n) return;
    guardarAjuste(cam, n === 1 ? 'Guardado en tu perfil' : n + ' datos guardados en tu perfil');
  };

  /* Se llama al acabar de subir el CV. Si algo falla, no pasa nada: el CV
     está subido igual, que es lo que importa. */
  window.CERCO_mirarCV = function(url){
    return textoDelPdf(url).then(function(lineas){
      var letras = lineas.join('').replace(/\s/g, '').length;
      if(letras < 40){
        toast('Tu CV está subido, pero es una imagen escaneada y no se puede leer su texto. Rellena el perfil a mano.');
        return null;
      }
      var d = leerDatos(lineas);
      CERCO_revisarCV(d);
      return d;
    }).catch(function(){ return null; });
  };

  var css = document.createElement('style');
  css.textContent = ''
    + '.cvr-l{display:flex;flex-direction:column;gap:8px;margin:4px 0 2px;}'
    + '.cvr-f{display:flex;gap:11px;align-items:flex-start;background:#F8FAFC;border:1px solid var(--line-2);border-radius:12px;padding:12px 14px;cursor:pointer;}'
    + '.cvr-f:hover{border-color:var(--blue);}'
    + '.cvr-c{margin-top:2px;width:18px;height:18px;flex-shrink:0;accent-color:#1A56DB;cursor:pointer;}'
    + '.cvr-d{display:flex;flex-direction:column;gap:2px;min-width:0;}'
    + '.cvr-d b{font-size:12px;font-weight:800;color:#6B7280;letter-spacing:.2px;}'
    + '.cvr-v{font-size:14.5px;color:var(--ink);font-weight:600;word-break:break-word;}'
    + '.cvr-ya{font-size:12.5px;color:#9CA3AF;line-height:1.45;margin-top:2px;}';
  document.head.appendChild(css);
})();

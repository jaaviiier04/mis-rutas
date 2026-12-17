/* ===== INTENTOS: HACER UNA RUTA GUARDADA Y CRONOMETRARLA ===== */
var btnHacerRuta = document.getElementById('btnHacerRuta');
var listaIntentos = document.getElementById('listaIntentos');
var btnGuardarIntento = document.getElementById('btnGuardarIntento');

var rutaObjetivo = null; // la ruta que estás haciendo: { id, nombre }

function mejorTiempo(r) {
  var mejor = null;
  (r.intentos || []).forEach(function (i) {
    if (i.duracion > 0 && (mejor === null || i.duracion < mejor)) mejor = i.duracion;
  });
  return mejor;
}

/* ----- Lista de intentos en el detalle de la ruta ----- */
function pintarIntentos(r) {
  listaIntentos.innerHTML = '';
  var intentos = r.intentos || [];

  var titulo = document.createElement('div');
  titulo.className = 'intentos-titulo';
  titulo.textContent = '🏁 Mis intentos (' + intentos.length + ')';
  listaIntentos.appendChild(titulo);

  if (!intentos.length) {
    var vacio = document.createElement('div');
    vacio.className = 'intentos-vacio';
    vacio.textContent = 'Aún no has hecho esta ruta. Pulsa "Hacer esta ruta" y graba tu intento.';
    listaIntentos.appendChild(vacio);
    return;
  }

  var mejor = mejorTiempo(r);
  var ordenados = intentos.slice().sort(function (a, b) { return b.fecha - a.fecha; });

  ordenados.forEach(function (it) {
    var fila = document.createElement('div');
    fila.className = 'intento-fila';

    var texto = document.createElement('span');
    texto.textContent = (it.duracion === mejor ? '🏆 ' : '') + fechaBonita(it.fecha) +
      ' · ' + formatoTiempo(it.duracion) + ' · ' + formatoDistancia(it.distancia);

    var borrar = document.createElement('button');
    borrar.type = 'button';
    borrar.textContent = '✕';
    borrar.addEventListener('click', function () {
      if (!confirm('¿Borrar este intento?')) return;
      var n = r.intentos.indexOf(it);
      if (n > -1) r.intentos.splice(n, 1);
      operacion('rutas', 'readwrite', function (s) { return s.put(r); })
        .then(function () { pintarIntentos(r); });
    });

    fila.appendChild(texto);
    fila.appendChild(borrar);
    listaIntentos.appendChild(fila);
  });
}

// Al abrir el detalle de una ruta, se pinta también su lista de intentos
var abrirDetalleOriginal = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleOriginal(r);
  pintarIntentos(r);
};

// En la lista de rutas, el resumen incluye los intentos
var resumenOriginal = resumenDeRuta;
resumenDeRuta = function (r) {
  var t = resumenOriginal(r);
  if (r.intentos && r.intentos.length) {
    t += ' · 🏁 ' + r.intentos.length + ' · mejor ' + formatoTiempo(mejorTiempo(r) || 0);
  }
  return t;
};

/* ----- Botón "Hacer esta ruta" ----- */
btnHacerRuta.addEventListener('click', function () {
  if (!rutaActual) return;
  var objetivo = { id: rutaActual.id, nombre: nombreDeRuta(rutaActual) };
  verEnMapa(); // dibuja la ruta en amarillo y cierra las pantallas
  if (lineaVista) {
    rutaObjetivo = objetivo;
    avisar('Lista para hacer «' + objetivo.nombre + '». Pulsa Iniciar cuando empieces a andar.');
  }
});

/* ----- Al terminar de grabar: mostrar o esconder "Guardar como intento" ----- */
btnTerminar.addEventListener('click', function () {
  if (rutaObjetivo) {
    btnGuardarIntento.textContent = '🏁 Guardar como intento de «' + rutaObjetivo.nombre + '»';
    btnGuardarIntento.classList.remove('oculto');
  } else {
    btnGuardarIntento.classList.add('oculto');
  }
});

function guardarIntento() {
  if (!rutaObjetivo) return;
  if (puntos.length < 2) {
    alert('La grabación es demasiado corta para guardarla como intento.');
    return;
  }

  var id = rutaObjetivo.id;
  var nombre = rutaObjetivo.nombre;
  var intento = { fecha: inicioRuta, duracion: acumulado, distancia: distancia };

  elFin.classList.add('oculto');
  estado = 'parado';
  actualizarBotones();
  actualizarPanel();

  operacion('rutas', 'readonly', function (s) { return s.get(id); })
    .then(function (r) {
      if (!r) throw new Error('la ruta ya no existe');
      r.intentos = r.intentos || [];
      r.intentos.push(intento);
      return operacion('rutas', 'readwrite', function (s) { return s.put(r); });
    })
    .then(borrarGrabacion)
    .then(function () {
      rutaObjetivo = null;
      avisar('Intento guardado: ' + formatoTiempo(intento.duracion) + ' en «' + nombre + '».');
    })
    .catch(function () {
      avisar('No he podido guardar el intento. Tus puntos siguen a salvo, no cierres la app.');
    });
}

btnGuardarIntento.addEventListener('click', guardarIntento);

/* ----- Cuándo se olvida la ruta que estabas haciendo ----- */
function olvidarObjetivoSiParado() {
  if (estado === 'parado') rutaObjetivo = null;
}
btnGuardar.addEventListener('click', olvidarObjetivoSiParado);
btnEliminar.addEventListener('click', olvidarObjetivoSiParado);
btnQuitarVista.addEventListener('click', function () { rutaObjetivo = null; });

/* ===== NOTAS DE LA RUTA ===== */
var etiquetaNotas = document.createElement('label');
etiquetaNotas.textContent = 'Notas';
var campoNotas = document.createElement('textarea');
campoNotas.placeholder = 'Escribe aquí lo que quieras recordar de esta ruta';
campoNotas.style.cssText = 'box-sizing:border-box;width:100%;min-height:120px;padding:14px;font-size:17px;font-family:inherit;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;';
listaIntentos.parentNode.insertBefore(etiquetaNotas, listaIntentos);
listaIntentos.parentNode.insertBefore(campoNotas, listaIntentos);

var abrirDetalleConIntentos = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConIntentos(r);
  campoNotas.value = r.notas || '';
};

campoNotas.addEventListener('change', function () {
  if (!rutaActual) return;
  rutaActual.notas = campoNotas.value;
  operacion('rutas', 'readwrite', function (s) { return s.put(rutaActual); })
    .then(function () { detalleMsg.textContent = 'Notas guardadas.'; })
    .catch(function () { detalleMsg.textContent = 'No he podido guardar las notas.'; });
});

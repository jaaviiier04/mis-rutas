/* ===== PANTALLA CON LA LISTA DE RUTAS ===== */
var pantallaRutas = document.getElementById('pantallaRutas');
var listaRutas = document.getElementById('listaRutas');
var btnRutas = document.getElementById('btnRutas');
var btnVolver = document.getElementById('btnVolver');

function fechaBonita(ms) {
  var f = new Date(ms);
  return f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) +
         ' · ' +
         f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

function mostrarTexto(texto) {
  listaRutas.innerHTML = '';
  var d = document.createElement('div');
  d.className = 'lista-vacia';
  d.textContent = texto;
  listaRutas.appendChild(d);
}

var todasLasRutas = [];
var filtroElegido = 'todas';

function aplicarFiltros() {
  if (!todasLasRutas.length) {
    mostrarTexto('Todavía no tienes rutas guardadas. Graba una y aparecerá aquí.');
    return;
  }

  var texto = buscador.value.trim().toLowerCase();
  var rutas = todasLasRutas.filter(function (r) {
    var estadoRuta = r.estado || 'pendiente';
    if (filtroElegido !== 'todas' && estadoRuta !== filtroElegido) return false;
    if (texto && nombreDeRuta(r).toLowerCase().indexOf(texto) === -1) return false;
    return true;
  });

  var orden = selectorOrden.value;
  rutas.sort(function (a, b) {
    if (orden === 'antiguas') return a.fecha - b.fecha;
    if (orden === 'largas') return b.distancia - a.distancia;
    if (orden === 'cortas') return a.distancia - b.distancia;
    if (orden === 'valoradas') return (b.estrellas || 0) - (a.estrellas || 0);
    return b.fecha - a.fecha;
  });

  if (!rutas.length) {
    mostrarTexto('Ninguna ruta coincide con lo que buscas.');
    return;
  }

  dibujarLista(rutas);
}

function dibujarLista(rutas) {
  listaRutas.innerHTML = '';
  rutas.forEach(function (r) {
    var tarjeta = document.createElement('div');
    tarjeta.className = 'ruta-tarjeta';

    var titulo = document.createElement('div');
    titulo.className = 'fecha';
    titulo.textContent = nombreDeRuta(r);
    tarjeta.appendChild(titulo);

    if (r.nombre) {
      var sub = document.createElement('div');
      sub.className = 'subfecha';
      sub.textContent = fechaBonita(r.fecha);
      tarjeta.appendChild(sub);
    }

    var datos = document.createElement('div');
    datos.className = 'datos';
    datos.textContent = formatoDistancia(r.distancia) + ' · ' + formatoTiempo(r.duracion);
    tarjeta.appendChild(datos);
    
    var texto = resumenDeRuta(r);
    if (texto) {
      var resumen = document.createElement('div');
      resumen.className = 'resumen';
      resumen.textContent = texto;
      tarjeta.appendChild(resumen);
    }

    tarjeta.addEventListener('click', function () { abrirDetalle(r); });
    listaRutas.appendChild(tarjeta);
  });
}

function abrirLista() {
  pantallaRutas.classList.remove('oculto');
  mostrarTexto('Cargando…');
  operacion('rutas', 'readonly', function (s) { return s.getAll(); })
    .then(function (rutas) {
      todasLasRutas = rutas;
      aplicarFiltros();
    })
    .catch(function () {
      mostrarTexto('No he podido leer tus rutas guardadas.');
    });
}

function cerrarLista() {
  pantallaRutas.classList.add('oculto');
}

btnRutas.addEventListener('click', abrirLista);
btnVolver.addEventListener('click', cerrarLista);

/* ===== PANTALLA DE DETALLE ===== */
var pantallaDetalle = document.getElementById('pantallaDetalle');
var tituloDetalle = document.getElementById('tituloDetalle');
var detalleDatos = document.getElementById('detalleDatos');
var inputNombre = document.getElementById('inputNombre');
var btnVerMapa = document.getElementById('btnVerMapa');
var btnBorrarRuta = document.getElementById('btnBorrarRuta');
var btnCerrarDetalle = document.getElementById('btnCerrarDetalle');
var detalleMsg = document.getElementById('detalleMsg');
var btnQuitarVista = document.getElementById('btnQuitarVista');

var rutaActual = null;   // la ruta que tienes abierta en el detalle
var lineaVista = null;   // la línea amarilla de la ruta que estás viendo

function nombreDeRuta(r) {
  return r.nombre ? r.nombre : fechaBonita(r.fecha);
}

function abrirDetalle(r) {
  rutaActual = r;
  tituloDetalle.textContent = 'Ruta';
  detalleDatos.textContent = formatoDistancia(r.distancia) + ' · ' + formatoTiempo(r.duracion);
  inputNombre.value = r.nombre || '';
  inputFecha.value = fechaParaInput(r.fecha);
  estadoElegido = r.estado || 'pendiente';
  estrellasElegidas = r.estrellas || 0;
  dificultadElegida = r.dificultad || '';
  pintarOpciones();
  detalleMsg.textContent = '';
  pantallaDetalle.classList.remove('oculto');
}

function cerrarDetalle() {
  pantallaDetalle.classList.add('oculto');
  rutaActual = null;
  abrirLista(); // refresca la lista por si cambió algo
}

function guardarRutaDetalle() {
  if (!rutaActual) return;
  rutaActual.nombre = inputNombre.value.trim();
  rutaActual.estado = estadoElegido;
  rutaActual.estrellas = estrellasElegidas;
  rutaActual.dificultad = dificultadElegida;
  if (inputFecha.value) {
    var partes = inputFecha.value.split('-');
    var f = new Date(rutaActual.fecha);
    f.setFullYear(+partes[0], +partes[1] - 1, +partes[2]);
    rutaActual.fecha = f.getTime();
  }
  operacion('rutas', 'readwrite', function (s) { return s.put(rutaActual); })
    .then(function () {
      detalleMsg.textContent = 'Guardado.';
    })
    .catch(function () {
      detalleMsg.textContent = 'No he podido guardar.';
    });
}

function quitarVista() {
  if (lineaVista) {
    mapa.removeLayer(lineaVista);
    lineaVista = null;
  }
  btnQuitarVista.classList.add('oculto');
}

function verEnMapa() {
  if (!rutaActual) return;
  if (estado !== 'parado') {
    detalleMsg.textContent = 'No puedes ver otra ruta mientras estás grabando. Termina o guarda la grabación primero.';
    return;
  }
  quitarVista();
  var coords = rutaActual.puntos.map(function (p) { return [p.lat, p.lng]; });
  lineaVista = L.polyline(coords, { color: '#ffd54f', weight: 6 }).addTo(mapa);
  mapa.fitBounds(lineaVista.getBounds(), { padding: [40, 40] });
  btnQuitarVista.classList.remove('oculto');
  avisar('Viendo: ' + nombreDeRuta(rutaActual));

  pantallaDetalle.classList.add('oculto');
  pantallaRutas.classList.add('oculto');
  rutaActual = null;
}

function borrarRuta() {
  if (!rutaActual) return;
  if (!confirm('¿Seguro que quieres eliminar esta ruta? No se podrá recuperar.')) return;
  var id = rutaActual.id;
  operacion('rutas', 'readwrite', function (s) { return s.delete(id); })
    .then(function () {
      quitarVista();
      cerrarDetalle();
    })
    .catch(function () {
      detalleMsg.textContent = 'No he podido eliminar la ruta.';
    });
}

btnCerrarDetalle.addEventListener('click', cerrarDetalle);
btnVerMapa.addEventListener('click', verEnMapa);
btnBorrarRuta.addEventListener('click', borrarRuta);
btnQuitarVista.addEventListener('click', function () {
  quitarVista();
  ocultarAviso();
});
// Al empezar a grabar, se quita la ruta que estuvieras viendo
btnIniciar.addEventListener('click', quitarVista);

/* ===== ESTADO, ESTRELLAS Y DIFICULTAD ===== */
var inputFecha = document.getElementById('inputFecha');
var opcionesEstado = document.getElementById('opcionesEstado');
var opcionesDificultad = document.getElementById('opcionesDificultad');
var contenedorEstrellas = document.getElementById('estrellas');
var btnGuardarRuta = document.getElementById('btnGuardarRuta');

var estadoElegido = 'pendiente';
var estrellasElegidas = 0;
var dificultadElegida = '';

var NOMBRES_DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

function fechaParaInput(ms) {
  var f = new Date(ms);
  return f.getFullYear() + '-' + dosDigitos(f.getMonth() + 1) + '-' + dosDigitos(f.getDate());
}

function resumenDeRuta(r) {
  var partes = [];
  partes.push(r.estado === 'hecha' ? '✅ Hecha' : '⏳ Pendiente');
  if (r.estrellas) {
    partes.push('★'.repeat(r.estrellas) + '☆'.repeat(5 - r.estrellas));
  }
  if (r.dificultad) partes.push(NOMBRES_DIFICULTAD[r.dificultad]);
  return partes.join(' · ');
}

function pintarOpciones() {
  Array.prototype.forEach.call(opcionesEstado.children, function (b) {
    b.classList.toggle('activa', b.getAttribute('data-valor') === estadoElegido);
  });
  Array.prototype.forEach.call(opcionesDificultad.children, function (b) {
    b.classList.toggle('activa', b.getAttribute('data-valor') === dificultadElegida);
  });
  Array.prototype.forEach.call(contenedorEstrellas.children, function (b) {
    var n = Number(b.getAttribute('data-valor'));
    b.textContent = n <= estrellasElegidas ? '★' : '☆';
    b.classList.toggle('llena', n <= estrellasElegidas);
  });
}

opcionesEstado.addEventListener('click', function (e) {
  var v = e.target.getAttribute('data-valor');
  if (!v) return;
  estadoElegido = v;
  pintarOpciones();
});

opcionesDificultad.addEventListener('click', function (e) {
  var v = e.target.getAttribute('data-valor');
  if (!v) return;
  dificultadElegida = (dificultadElegida === v) ? '' : v; // tocar otra vez la quita
  pintarOpciones();
});

contenedorEstrellas.addEventListener('click', function (e) {
  var v = Number(e.target.getAttribute('data-valor'));
  if (!v) return;
  estrellasElegidas = (estrellasElegidas === v) ? 0 : v; // tocar otra vez la quita
  pintarOpciones();
});

btnGuardarRuta.addEventListener('click', guardarRutaDetalle);

/* ===== BUSCAR, FILTRAR Y ORDENAR ===== */
var buscador = document.getElementById('buscador');
var filtroEstado = document.getElementById('filtroEstado');
var selectorOrden = document.getElementById('orden');

buscador.addEventListener('input', aplicarFiltros);
selectorOrden.addEventListener('change', aplicarFiltros);

filtroEstado.addEventListener('click', function (e) {
  var v = e.target.getAttribute('data-valor');
  if (!v) return;
  filtroElegido = v;
  Array.prototype.forEach.call(filtroEstado.children, function (b) {
    b.classList.toggle('activa', b.getAttribute('data-valor') === v);
  });
  aplicarFiltros();
});

/* ===== RUTAS DE PRUEBA (temporal) ===== */
var btnCrearPrueba = document.getElementById('btnCrearPrueba');
var btnBorrarPrueba = document.getElementById('btnBorrarPrueba');

function crearRutasPrueba() {
  var modelos = [
    { nombre: '[Prueba] Paseo por el parque', lat: 40.4153, lng: -3.6844, n: 40,
      estado: 'hecha', estrellas: 4, dificultad: 'facil', dias: 2 },
    { nombre: '[Prueba] Subida al mirador', lat: 40.4400, lng: -3.7100, n: 70,
      estado: 'pendiente', estrellas: 0, dificultad: 'media', dias: 10 },
    { nombre: '[Prueba] Ruta larga de montaña', lat: 40.7800, lng: -3.9500, n: 130,
      estado: 'hecha', estrellas: 5, dificultad: 'dificil', dias: 30 }
  ];

  var tareas = modelos.map(function (m) {
    var fecha = Date.now() - m.dias * 86400000;
    var pts = [];
    var dist = 0;
    for (var i = 0; i < m.n; i++) {
      pts.push({
        lat: m.lat + i * 0.00009,
        lng: m.lng + Math.sin(i / 6) * 0.0008 + i * 0.00004,
        alt: 600 + i, prec: 5, t: fecha + i * 10000
      });
      if (i > 0) dist += distanciaEntre(pts[i - 1], pts[i]);
    }
    return operacion('rutas', 'readwrite', function (s) {
      return s.add({
        nombre: m.nombre, fecha: fecha, distancia: dist, duracion: m.n * 10000,
        puntos: pts, estado: m.estado, estrellas: m.estrellas, dificultad: m.dificultad
      });
    });
  });

  Promise.all(tareas).then(abrirLista);
}

function borrarRutasPrueba() {
  operacion('rutas', 'readonly', function (s) { return s.getAll(); })
    .then(function (rutas) {
      var tareas = rutas
        .filter(function (r) { return r.nombre && r.nombre.indexOf('[Prueba]') === 0; })
        .map(function (r) {
          return operacion('rutas', 'readwrite', function (s) { return s.delete(r.id); });
        });
      return Promise.all(tareas);
    })
    .then(abrirLista);
}

btnCrearPrueba.addEventListener('click', crearRutasPrueba);
btnBorrarPrueba.addEventListener('click', borrarRutasPrueba);

/* ===== COPIA DE SEGURIDAD ===== */
var btnExportar = document.getElementById('btnExportar');
var btnImportar = document.getElementById('btnImportar');
var archivoCopia = document.getElementById('archivoCopia');
var msgCopia = document.getElementById('msgCopia');

function exportarCopia() {
  operacion('rutas', 'readonly', function (s) { return s.getAll(); })
    .then(function (rutas) {
      if (!rutas.length) {
        msgCopia.textContent = 'No hay rutas que guardar todavía.';
        return;
      }
      var copia = { app: 'mis-rutas', version: 1, creada: Date.now(), rutas: rutas };
      var blob = new Blob([JSON.stringify(copia)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'mis-rutas-copia-' + fechaParaInput(Date.now()) + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      msgCopia.textContent = 'Copia creada con ' + rutas.length + ' ruta(s). Búscala en la carpeta Descargas.';
    })
    .catch(function () {
      msgCopia.textContent = 'No he podido crear la copia.';
    });
}

function importarCopia() {
  var archivo = archivoCopia.files[0];
  if (!archivo) return;
  var lector = new FileReader();

  lector.onload = function () {
    var datos;
    try {
      datos = JSON.parse(lector.result);
    } catch (e) {
      msgCopia.textContent = 'Ese archivo no es una copia válida.';
      return;
    }
    if (!datos || datos.app !== 'mis-rutas' || !Array.isArray(datos.rutas)) {
      msgCopia.textContent = 'Ese archivo no es una copia de esta app.';
      return;
    }

    operacion('rutas', 'readonly', function (s) { return s.getAll(); })
      .then(function (existentes) {
        // Una ruta se considera repetida si tiene la misma fecha y el mismo número de puntos
        var claves = {};
        existentes.forEach(function (r) {
          claves[r.fecha + '|' + r.puntos.length] = true;
        });
        var nuevas = datos.rutas.filter(function (r) {
          return r && r.fecha && Array.isArray(r.puntos) && !claves[r.fecha + '|' + r.puntos.length];
        });
        var tareas = nuevas.map(function (r) {
          delete r.id;
          return operacion('rutas', 'readwrite', function (s) { return s.add(r); });
        });
        return Promise.all(tareas).then(function () {
          var repetidas = datos.rutas.length - nuevas.length;
          msgCopia.textContent = 'Cargadas ' + nuevas.length + ' ruta(s) nueva(s)' +
            (repetidas ? ' (' + repetidas + ' ya las tenías).' : '.');
          abrirLista();
        });
      })
      .catch(function () {
        msgCopia.textContent = 'No he podido cargar la copia.';
      });
  };

  lector.onerror = function () {
    msgCopia.textContent = 'No he podido leer el archivo.';
  };
  lector.readAsText(archivo);
  archivoCopia.value = ''; // permite elegir el mismo archivo otra vez
}

btnExportar.addEventListener('click', exportarCopia);
btnImportar.addEventListener('click', function () { archivoCopia.click(); });
archivoCopia.addEventListener('change', importarCopia);

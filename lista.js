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

function dibujarLista(rutas) {
  if (!rutas.length) {
    mostrarTexto('Todavía no tienes rutas guardadas. Graba una y aparecerá aquí.');
    return;
  }

  // La más reciente primero
  rutas.sort(function (a, b) { return b.fecha - a.fecha; });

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

    tarjeta.addEventListener('click', function () { abrirDetalle(r); });
    listaRutas.appendChild(tarjeta);
  });
}

function abrirLista() {
  pantallaRutas.classList.remove('oculto');
  mostrarTexto('Cargando…');
  operacion('rutas', 'readonly', function (s) { return s.getAll(); })
    .then(dibujarLista)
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
var btnGuardarNombre = document.getElementById('btnGuardarNombre');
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
  detalleDatos.textContent = fechaBonita(r.fecha) + ' · ' +
    formatoDistancia(r.distancia) + ' · ' + formatoTiempo(r.duracion);
  inputNombre.value = r.nombre || '';
  detalleMsg.textContent = '';
  pantallaDetalle.classList.remove('oculto');
}

function cerrarDetalle() {
  pantallaDetalle.classList.add('oculto');
  rutaActual = null;
  abrirLista(); // refresca la lista por si cambió algo
}

function guardarNombre() {
  if (!rutaActual) return;
  rutaActual.nombre = inputNombre.value.trim();
  operacion('rutas', 'readwrite', function (s) { return s.put(rutaActual); })
    .then(function () {
      detalleMsg.textContent = 'Nombre guardado.';
    })
    .catch(function () {
      detalleMsg.textContent = 'No he podido guardar el nombre.';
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
btnGuardarNombre.addEventListener('click', guardarNombre);
btnVerMapa.addEventListener('click', verEnMapa);
btnBorrarRuta.addEventListener('click', borrarRuta);
btnQuitarVista.addEventListener('click', function () {
  quitarVista();
  ocultarAviso();
});
// Al empezar a grabar, se quita la ruta que estuvieras viendo
btnIniciar.addEventListener('click', quitarVista);

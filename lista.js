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

    var fecha = document.createElement('div');
    fecha.className = 'fecha';
    fecha.textContent = fechaBonita(r.fecha);

    var datos = document.createElement('div');
    datos.className = 'datos';
    datos.textContent = formatoDistancia(r.distancia) + ' · ' + formatoTiempo(r.duracion);

    tarjeta.appendChild(fecha);
    tarjeta.appendChild(datos);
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

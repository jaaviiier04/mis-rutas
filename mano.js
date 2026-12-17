/* ===== DIBUJAR A MANO ===== */
var btnPlanMano = document.getElementById('btnPlanMano');
var btnPlanTrazo = document.getElementById('btnPlanTrazo');
var contenedorMapa = mapa.getContainer();

var modoMano = false;
var dibujandoAhora = false;
var numTrazo = 0;

// Sustituye a la función de plan.js: solo dibuja círculos en el inicio y fin de cada trazo
function planDibujarMarcadores() {
  planMarcadores.forEach(function (m) { mapa.removeLayer(m); });
  planMarcadores = [];

  var numero = 0;
  planPuntos.forEach(function (p, i) {
    if (p.libre) return;
    numero++;

    var m = L.marker([p.lat, p.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'plan-punto',
        html: '<span>' + numero + '</span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      })
    }).addTo(mapa);
    m._indice = i;

    m.on('drag', function (e) {
      var pos = e.target.getLatLng();
      planPuntos[m._indice].lat = pos.lat;
      planPuntos[m._indice].lng = pos.lng;
      planActualizar();
    });

    m.on('click', function () {
      if (confirm('¿Quitar este punto?')) {
        planPuntos.splice(m._indice, 1);
        planDibujarMarcadores();
        planActualizar();
      }
    });

    planMarcadores.push(m);
  });
}

function activarMano(si) {
  modoMano = si;
  if (si) {
    mapa.dragging.disable();
    contenedorMapa.classList.add('dibujando');
    btnPlanMano.textContent = '✍️ A mano: SÍ';
    btnPlanMano.className = 'boton rosa';
    avisar('Apoya el dedo y sigue el camino. Para mover el mapa, pon "A mano" en NO.');
  } else {
    mapa.dragging.enable();
    contenedorMapa.classList.remove('dibujando');
    btnPlanMano.textContent = '✍️ A mano: NO';
    btnPlanMano.className = 'boton gris';
    ocultarAviso();
  }
}

contenedorMapa.addEventListener('pointerdown', function (e) {
  if (!planificando || !modoMano || !e.isPrimary) return;
  if (e.target.closest && e.target.closest('.plan-punto')) return;

  dibujandoAhora = true;
  numTrazo++;
  try { contenedorMapa.setPointerCapture(e.pointerId); } catch (err) {}

  var ll = mapa.mouseEventToLatLng(e);
  planPuntos.push({ lat: ll.lat, lng: ll.lng, trazo: numTrazo, libre: false, inicio: true });
  planActualizar();
});

contenedorMapa.addEventListener('pointermove', function (e) {
  if (!dibujandoAhora) return;
  var ll = mapa.mouseEventToLatLng(e);
  var ultimo = planPuntos[planPuntos.length - 1];

  // Solo guardamos un punto nuevo cada 8 metros o más
  if (distanciaEntre(ultimo, { lat: ll.lat, lng: ll.lng }) < 8) return;

  if (!ultimo.inicio) ultimo.libre = true;
  planPuntos.push({ lat: ll.lat, lng: ll.lng, trazo: numTrazo, libre: false });
  planActualizar();
});

function terminarTrazo() {
  if (!dibujandoAhora) return;
  dibujandoAhora = false;
  planDibujarMarcadores();
  planActualizar();
}
contenedorMapa.addEventListener('pointerup', terminarTrazo);
contenedorMapa.addEventListener('pointercancel', terminarTrazo);

// Mientras dibujas a mano, los toques no añaden puntos sueltos
contenedorMapa.addEventListener('click', function (e) {
  if (planificando && modoMano) e.stopPropagation();
}, true);

btnPlanMano.addEventListener('click', function () {
  if (!planificando) return;
  activarMano(!modoMano);
});

btnPlanTrazo.addEventListener('click', function () {
  if (!planPuntos.length) return;
  var t = planPuntos[planPuntos.length - 1].trazo;
  if (t === undefined) {
    planPuntos.pop();
  } else {
    while (planPuntos.length && planPuntos[planPuntos.length - 1].trazo === t) {
      planPuntos.pop();
    }
  }
  planDibujarMarcadores();
  planActualizar();
});

// Al salir del planificador, se apaga el modo a mano
var salirPlanOriginal = salirPlan;
salirPlan = function () {
  if (modoMano) activarMano(false);
  salirPlanOriginal();
};

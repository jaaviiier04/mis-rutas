/* ===== TRAZADO AUTOMÁTICO POR CAMINOS A PIE ===== */
var btnPlanAuto = document.getElementById('btnPlanAuto');
var modoAuto = false;
var calculando = false;
var inicioToque = null;

function activarAuto(si) {
  modoAuto = si;
  if (si) {
    if (modoMano) activarMano(false);
    btnPlanAuto.textContent = '🧭 Automático: SÍ';
    btnPlanAuto.className = 'boton rosa';
    avisar('Toca el mapa para poner puntos de control. La app buscará el camino a pie entre ellos.');
  } else {
    btnPlanAuto.textContent = '🧭 Automático: NO';
    btnPlanAuto.className = 'boton gris';
    ocultarAviso();
  }
}

// Si activas "A mano", se apaga "Automático"
var activarManoOriginal = activarMano;
activarMano = function (si) {
  if (si && modoAuto) activarAuto(false);
  activarManoOriginal(si);
};

function pedirCamino(desde, hasta) {
  var url = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/' +
    desde.lng + ',' + desde.lat + ';' + hasta.lng + ',' + hasta.lat +
    '?overview=full&geometries=geojson';
  var control = new AbortController();
  var tope = setTimeout(function () { control.abort(); }, 12000);

  return fetch(url, { signal: control.signal })
    .then(function (r) {
      clearTimeout(tope);
      if (!r.ok) throw new Error('error del servicio');
      return r.json();
    })
    .then(function (datos) {
      if (!datos.routes || !datos.routes.length) throw new Error('sin camino');
      return datos.routes[0].geometry.coordinates;
    });
}

function anadirAuto(ll) {
  if (calculando) return;
  numTrazo++;
  var miTrazo = numTrazo;

  // El primer punto no necesita camino
  if (!planPuntos.length) {
    planPuntos.push({ lat: ll.lat, lng: ll.lng, trazo: miTrazo, libre: false });
    planDibujarMarcadores();
    planActualizar();
    return;
  }

  var anterior = planPuntos[planPuntos.length - 1];
  calculando = true;
  avisar('Buscando el camino a pie…');

  pedirCamino(anterior, ll)
    .then(function (coords) {
      if (!planificando) return;
      coords.forEach(function (c, i) {
        var esUltimo = (i === coords.length - 1);
        planPuntos.push({ lat: c[1], lng: c[0], trazo: miTrazo, libre: !esUltimo });
      });
      avisar('Camino añadido.');
    })
    .catch(function () {
      if (!planificando) return;
      planPuntos.push({ lat: ll.lat, lng: ll.lng, trazo: miTrazo, libre: false });
      avisar('No he podido calcular el camino. Lo he unido en línea recta.');
    })
    .then(function () {
      calculando = false;
      if (!planificando) return;
      planDibujarMarcadores();
      planActualizar();
    });
}

// Tocar el mapa en modo automático (ignora los arrastres para mover el mapa)
var contAuto = mapa.getContainer();

contAuto.addEventListener('pointerdown', function (e) {
  inicioToque = { x: e.clientX, y: e.clientY };
}, true);

contAuto.addEventListener('click', function (e) {
  if (!planificando || !modoAuto) return;
  if (e.target.closest && e.target.closest('.plan-punto')) return;
  e.stopPropagation();
  if (inicioToque && Math.hypot(e.clientX - inicioToque.x, e.clientY - inicioToque.y) > 8) return;
  anadirAuto(mapa.mouseEventToLatLng(e));
}, true);

btnPlanAuto.addEventListener('click', function () {
  if (!planificando) return;
  activarAuto(!modoAuto);
});

// Al salir del planificador, se apaga el modo automático
var salirPlanAuto = salirPlan;
salirPlan = function () {
  if (modoAuto) activarAuto(false);
  calculando = false;
  salirPlanAuto();
};

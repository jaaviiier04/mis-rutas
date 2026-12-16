/* ===== PLANIFICADOR DE RUTAS ===== */
var barraPlan = document.getElementById('barraPlan');
var planInfo = document.getElementById('planInfo');
var btnPlanificar = document.getElementById('btnPlanificar');
var btnPlanDeshacer = document.getElementById('btnPlanDeshacer');
var btnPlanVaciar = document.getElementById('btnPlanVaciar');
var btnPlanGuardar = document.getElementById('btnPlanGuardar');
var btnPlanCancelar = document.getElementById('btnPlanCancelar');
var elControles = document.getElementById('controles');
var elPanel = document.getElementById('panel');

var planificando = false;
var planPuntos = [];      // los puntos del recorrido
var planMarcadores = [];  // los círculos numerados del mapa
var planLinea = L.polyline([], { color: '#4dd0e1', weight: 5, dashArray: '10 8' }).addTo(mapa);

function planDistancia() {
  var d = 0;
  for (var i = 1; i < planPuntos.length; i++) {
    d += distanciaEntre(planPuntos[i - 1], planPuntos[i]);
  }
  return d;
}

function planActualizar() {
  planLinea.setLatLngs(planPuntos.map(function (p) { return [p.lat, p.lng]; }));
  planInfo.textContent = planPuntos.length + ' punto(s) · ' + formatoDistancia(planDistancia());
}

function planDibujarMarcadores() {
  planMarcadores.forEach(function (m) { mapa.removeLayer(m); });
  planMarcadores = [];

  planPuntos.forEach(function (p, i) {
    var m = L.marker([p.lat, p.lng], {
      draggable: true,
      icon: L.divIcon({
        className: 'plan-punto',
        html: '<span>' + (i + 1) + '</span>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      })
    }).addTo(mapa);

    // Arrastrar para mover el punto
    m.on('drag', function (e) {
      var pos = e.target.getLatLng();
      var n = planMarcadores.indexOf(m);
      planPuntos[n] = { lat: pos.lat, lng: pos.lng };
      planActualizar();
    });

    // Tocar para quitar el punto
    m.on('click', function () {
      var n = planMarcadores.indexOf(m);
      if (confirm('¿Quitar el punto ' + (n + 1) + '?')) {
        planPuntos.splice(n, 1);
        planDibujarMarcadores();
        planActualizar();
      }
    });

    planMarcadores.push(m);
  });
}

function empezarPlan() {
  if (estado !== 'parado') {
    alert('No puedes planificar mientras estás grabando. Termina o guarda la grabación primero.');
    return;
  }
  quitarVista();
  pantallaRutas.classList.add('oculto');
  elControles.classList.add('oculto');
  elPanel.classList.add('oculto');
  barraPlan.classList.remove('oculto');
  mapa.doubleClickZoom.disable();
  planificando = true;
  planPuntos = [];
  planDibujarMarcadores();
  planActualizar();
  avisar('Toca el mapa para añadir puntos. Arrastra un punto para moverlo.');
}

function salirPlan() {
  planificando = false;
  planPuntos = [];
  planDibujarMarcadores();
  planActualizar();
  barraPlan.classList.add('oculto');
  elControles.classList.remove('oculto');
  elPanel.classList.remove('oculto');
  mapa.doubleClickZoom.enable();
  ocultarAviso();
}

function guardarPlan() {
  if (planPuntos.length < 2) {
    alert('Añade al menos 2 puntos en el mapa.');
    return;
  }
  var nombre = prompt('Nombre de la ruta:', '');
  if (nombre === null) return; // pulsó Cancelar

  var ahora = Date.now();
  var ruta = {
    nombre: nombre.trim() || 'Ruta planificada',
    fecha: ahora,
    distancia: planDistancia(),
    duracion: 0,
    puntos: planPuntos.map(function (p) {
      return { lat: p.lat, lng: p.lng, alt: null, prec: 0, t: ahora };
    }),
    estado: 'pendiente',
    estrellas: 0,
    dificultad: '',
    planificada: true
  };

  operacion('rutas', 'readwrite', function (s) { return s.add(ruta); })
    .then(function () {
      salirPlan();
      abrirLista();
    })
    .catch(function () {
      alert('No he podido guardar la ruta.');
    });
}

function cancelarPlan() {
  if (planPuntos.length && !confirm('¿Descartar lo que has dibujado?')) return;
  salirPlan();
}

mapa.on('click', function (e) {
  if (!planificando) return;
  planPuntos.push({ lat: e.latlng.lat, lng: e.latlng.lng });
  planDibujarMarcadores();
  planActualizar();
});

btnPlanificar.addEventListener('click', empezarPlan);
btnPlanDeshacer.addEventListener('click', function () {
  planPuntos.pop();
  planDibujarMarcadores();
  planActualizar();
});
btnPlanVaciar.addEventListener('click', function () {
  if (planPuntos.length && !confirm('¿Quitar todos los puntos?')) return;
  planPuntos = [];
  planDibujarMarcadores();
  planActualizar();
});
btnPlanGuardar.addEventListener('click', guardarPlan);
btnPlanCancelar.addEventListener('click', cancelarPlan);

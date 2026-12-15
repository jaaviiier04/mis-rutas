/* ===== MAPA ===== */
var mapa = L.map('mapa', { zoomControl: false }).setView([40.4168, -3.7038], 6);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '© OpenStreetMap'
}).addTo(mapa);

var linea = L.polyline([], { color: '#ff6fb5', weight: 6 }).addTo(mapa);
var yo = null; // marcador de mi posición

/* ===== ESTADO DE LA GRABACIÓN ===== */
var estado = 'parado';   // 'parado', 'grabando' o 'pausado'
var puntos = [];
var distancia = 0;       // en metros
var acumulado = 0;       // milisegundos grabados en tramos anteriores
var inicioTramo = 0;
var inicioRuta = 0;
var watchId = null;
var wakeLock = null;
var temporizador = null;

/* ===== ELEMENTOS DE LA PÁGINA ===== */
var elDistancia = document.getElementById('distancia');
var elTiempo = document.getElementById('tiempo');
var elMensaje = document.getElementById('mensaje');
var btnIniciar = document.getElementById('btnIniciar');
var btnPausar = document.getElementById('btnPausar');
var btnTerminar = document.getElementById('btnTerminar');
var elRecuperar = document.getElementById('recuperar');
var btnRecuperar = document.getElementById('btnRecuperar');
var btnDescartar = document.getElementById('btnDescartar');
var elFin = document.getElementById('fin');
var btnGuardar = document.getElementById('btnGuardar');
var btnEliminar = document.getElementById('btnEliminar');
var btnSeguir = document.getElementById('btnSeguir');


function avisar(texto) {
  elMensaje.textContent = texto;
  elMensaje.classList.remove('oculto');
}
function ocultarAviso() {
  elMensaje.classList.add('oculto');
}

/* ===== BASE DE DATOS (IndexedDB, dentro de tu móvil) ===== */
var bd;

function abrirBD() {
  return new Promise(function (ok, fallo) {
    var pet = indexedDB.open('mis-rutas-db', 1);
    pet.onupgradeneeded = function () {
      var b = pet.result;
      b.createObjectStore('meta', { keyPath: 'clave' });
      b.createObjectStore('puntos', { autoIncrement: true });
      b.createObjectStore('rutas', { keyPath: 'id', autoIncrement: true });
    };
    pet.onsuccess = function () { bd = pet.result; ok(); };
    pet.onerror = function () { fallo(pet.error); };
  });
}

function operacion(almacen, modo, fn) {
  return new Promise(function (ok, fallo) {
    var tx = bd.transaction(almacen, modo);
    var res = fn(tx.objectStore(almacen));
    tx.oncomplete = function () { ok(res ? res.result : undefined); };
    tx.onerror = function () { fallo(tx.error); };
  });
}

function guardarMeta() {
  return operacion('meta', 'readwrite', function (s) {
    return s.put({
      clave: 'actual',
      estado: estado,
      acumulado: acumulado,
      inicioTramo: inicioTramo,
      inicioRuta: inicioRuta
    });
  });
}

function borrarGrabacion() {
  return operacion('puntos', 'readwrite', function (s) { return s.clear(); })
    .then(function () {
      return operacion('meta', 'readwrite', function (s) { return s.delete('actual'); });
    });
}

/* ===== CÁLCULOS ===== */
function distanciaEntre(a, b) {
  var R = 6371000;
  var rad = Math.PI / 180;
  var dLat = (b.lat - a.lat) * rad;
  var dLng = (b.lng - a.lng) * rad;
  var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(a.lat * rad) * Math.cos(b.lat * rad) *
          Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function tiempoTotal() {
  var extra = (estado === 'grabando') ? (Date.now() - inicioTramo) : 0;
  return acumulado + extra;
}

function dosDigitos(n) {
  return (n < 10 ? '0' : '') + n;
}

function formatoTiempo(ms) {
  var s = Math.floor(ms / 1000);
  var h = Math.floor(s / 3600);
  var m = Math.floor((s % 3600) / 60);
  return dosDigitos(h) + ':' + dosDigitos(m) + ':' + dosDigitos(s % 60);
}

function formatoDistancia(m) {
  if (m < 1000) return Math.round(m) + ' m';
  return (m / 1000).toFixed(2) + ' km';
}

function actualizarPanel() {
  elDistancia.textContent = formatoDistancia(distancia);
  elTiempo.textContent = formatoTiempo(tiempoTotal());
}

function actualizarBotones() {
  btnIniciar.classList.toggle('oculto', estado === 'grabando');
  btnPausar.classList.toggle('oculto', estado !== 'grabando');
  btnTerminar.classList.toggle('oculto', estado === 'parado');
  btnIniciar.textContent = (estado === 'pausado') ? '▶ Reanudar' : '▶ Iniciar';
}

/* ===== PANTALLA ENCENDIDA (Wake Lock) ===== */
async function pedirPantalla() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    } else {
      avisar('Tu navegador no puede mantener la pantalla encendida. Actívalo tú en los ajustes del móvil.');
    }
  } catch (e) {
    // Si falla, la grabación sigue igual
  }
}

function soltarPantalla() {
  if (wakeLock) {
    wakeLock.release().catch(function () {});
    wakeLock = null;
  }
}

// Si vuelves a la app, hay que pedir la pantalla de nuevo
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && estado === 'grabando') {
    pedirPantalla();
  }
});

/* ===== GPS ===== */
function empezarGPS() {
  watchId = navigator.geolocation.watchPosition(nuevoPunto, errorGPS, {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 20000
  });
}

function pararGPS() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
}

function errorGPS(err) {
  if (err.code === 1) {
    avisar('No tengo permiso para usar tu ubicación. Actívalo en los permisos del sitio en Chrome.');
  } else {
    avisar('No encuentro señal GPS. Sigo intentándolo…');
  }
}

function nuevoPunto(pos) {
  var c = pos.coords;

  // Filtro 1: lecturas imprecisas (peor de 30 metros)
  if (c.accuracy > 20) {
    avisar('Señal GPS débil (±' + Math.round(c.accuracy) + ' m). Esperando mejor señal…');
    return;
  }

  var p = { lat: c.latitude, lng: c.longitude, alt: c.altitude, prec: c.accuracy, t: pos.timestamp };
  var ll = [p.lat, p.lng];

  if (yo) {
    yo.setLatLng(ll);
  } else {
    yo = L.circleMarker(ll, {
      radius: 9, color: '#ffffff', weight: 3, fillColor: '#e91e8c', fillOpacity: 1
    }).addTo(mapa);
  }

  if (puntos.length) {
    var ultimo = puntos[puntos.length - 1];
    var d = distanciaEntre(ultimo, p);
    var segundos = (p.t - ultimo.t) / 1000;

    // Filtro 2: temblor del GPS cuando estás parado (menos de 4 m)
    if (d < Math.max(8, c.accuracy)) return;
    // Filtro 3: saltos imposibles (más de 12 m/s, unos 43 km/h)
    if (segundos > 0 && d / segundos > 12) return;

    distancia += d;
    mapa.panTo(ll);
  } else {
    mapa.setView(ll, 17);
  }

  ocultarAviso();
  puntos.push(p);
  linea.addLatLng(ll);
  operacion('puntos', 'readwrite', function (s) { return s.add(p); });
  actualizarPanel();
}

/* ===== BOTONES ===== */
function iniciar() {
  if (!navigator.geolocation) {
    avisar('Tu navegador no permite usar el GPS.');
    return;
  }
  if (estado === 'parado') {
    puntos = [];
    distancia = 0;
    acumulado = 0;
    inicioRuta = Date.now();
    linea.setLatLngs([]);
    operacion('puntos', 'readwrite', function (s) { return s.clear(); });
  }
  inicioTramo = Date.now();
  estado = 'grabando';
  guardarMeta();
  empezarGPS();
  pedirPantalla();
  temporizador = setInterval(actualizarPanel, 1000);
  actualizarBotones();
  actualizarPanel();
  avisar('Buscando señal GPS…');
}

function pausar() {
  acumulado += Date.now() - inicioTramo;
  estado = 'pausado';
  pararGPS();
  soltarPantalla();
  clearInterval(temporizador);
  guardarMeta();
  actualizarBotones();
  actualizarPanel();
  avisar('Grabación en pausa.');
}

function terminarAntiguo() {
  if (!confirm('¿Terminar y guardar la ruta?')) return;

  if (estado === 'grabando') acumulado += Date.now() - inicioTramo;
  estado = 'parado';
  pararGPS();
  soltarPantalla();
  clearInterval(temporizador);
  actualizarBotones();
  actualizarPanel();

  if (puntos.length < 2) {
    avisar('La ruta era demasiado corta y no se ha guardado.');
    borrarGrabacion();
    return;
  }

  var ruta = {
    fecha: inicioRuta,
    distancia: distancia,
    duracion: acumulado,
    puntos: puntos
  };
  operacion('rutas', 'readwrite', function (s) { return s.add(ruta); })
    .then(borrarGrabacion)
    .then(function () {
      avisar('Ruta guardada: ' + formatoDistancia(distancia) + ' en ' + formatoTiempo(acumulado) + '.');
    })
    .catch(function () {
      avisar('No he podido guardar la ruta. Tus puntos siguen a salvo, no cierres la app.');
    });
}

btnIniciar.addEventListener('click', iniciar);
btnPausar.addEventListener('click', pausar);
btnTerminar.addEventListener('click', terminar);

/* ===== RECUPERAR UNA RUTA INTERRUMPIDA ===== */
function recuperar(meta, pts) {
  puntos = pts;
  distancia = 0;
  for (var i = 1; i < pts.length; i++) {
    distancia += distanciaEntre(pts[i - 1], pts[i]);
  }
  acumulado = meta.acumulado;
  if (meta.estado === 'grabando') {
    acumulado += Math.max(0, pts[pts.length - 1].t - meta.inicioTramo);
  }
  inicioRuta = meta.inicioRuta;
  estado = 'pausado';
  linea.setLatLngs(pts.map(function (p) { return [p.lat, p.lng]; }));
  mapa.fitBounds(linea.getBounds());
  guardarMeta();
  actualizarBotones();
  actualizarPanel();
  avisar('Ruta recuperada. Pulsa Reanudar para seguir o Terminar para guardarla.');
}

abrirBD()
  .then(function () {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist(); // pide que Android no borre tus datos
    }
    return operacion('meta', 'readonly', function (s) { return s.get('actual'); });
  })
  .then(function (meta) {
    if (!meta) return;
    return operacion('puntos', 'readonly', function (s) { return s.getAll(); })
      .then(function (pts) {
        if (!pts.length) {
          return borrarGrabacion();
        }
        elRecuperar.classList.remove('oculto');
        btnRecuperar.onclick = function () {
          elRecuperar.classList.add('oculto');
          recuperar(meta, pts);
        };
        btnDescartar.onclick = function () {
          elRecuperar.classList.add('oculto');
          borrarGrabacion();
        };
      });
  })
  .catch(function () {
    avisar('No he podido abrir el almacenamiento del móvil. La ruta no se guardará.');
  });

actualizarBotones();
actualizarPanel();


/* ===== TERMINAR: GUARDAR, ELIMINAR O SEGUIR ===== */
function terminar() {
  if (estado === 'grabando') pausar();
  elFin.classList.remove('oculto');
}

function guardarRuta() {
  elFin.classList.add('oculto');
  estado = 'parado';
  actualizarBotones();
  actualizarPanel();

  if (puntos.length < 2) {
    avisar('La ruta era demasiado corta y no se ha guardado.');
    borrarGrabacion();
    return;
  }

  var ruta = {
    fecha: inicioRuta,
    distancia: distancia,
    duracion: acumulado,
    puntos: puntos
  };
  operacion('rutas', 'readwrite', function (s) { return s.add(ruta); })
    .then(borrarGrabacion)
    .then(function () {
      avisar('Ruta guardada: ' + formatoDistancia(distancia) + ' en ' + formatoTiempo(acumulado) + '.');
    })
    .catch(function () {
      avisar('No he podido guardar la ruta. Tus puntos siguen a salvo, no cierres la app.');
    });
}

function eliminarRuta() {
  if (!confirm('¿Seguro que quieres eliminar esta ruta? No se podrá recuperar.')) return;
  elFin.classList.add('oculto');
  estado = 'parado';
  puntos = [];
  distancia = 0;
  acumulado = 0;
  linea.setLatLngs([]);
  if (yo) { mapa.removeLayer(yo); yo = null; }
  borrarGrabacion();
  actualizarBotones();
  actualizarPanel();
  avisar('Ruta eliminada.');
}

btnGuardar.addEventListener('click', guardarRuta);
btnEliminar.addEventListener('click', eliminarRuta);
btnSeguir.addEventListener('click', function () {
  elFin.classList.add('oculto');
});

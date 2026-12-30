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

/* ===== FOTOS DE LA RUTA ===== */
var etiquetaFotos = document.createElement('label');
etiquetaFotos.textContent = 'Fotos';
var botonFoto = document.createElement('button');
botonFoto.type = 'button';
botonFoto.className = 'boton gris';
botonFoto.textContent = '📷 Añadir fotos';
var archivoFoto = document.createElement('input');
archivoFoto.type = 'file';
archivoFoto.accept = 'image/*';
archivoFoto.multiple = true;
archivoFoto.style.display = 'none';
var galeria = document.createElement('div');
galeria.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px;';

var padreDetalle = listaIntentos.parentNode;
padreDetalle.insertBefore(etiquetaFotos, listaIntentos);
padreDetalle.insertBefore(botonFoto, listaIntentos);
padreDetalle.insertBefore(archivoFoto, listaIntentos);
padreDetalle.insertBefore(galeria, listaIntentos);

var visor = document.createElement('div');
visor.style.cssText = 'position:fixed;inset:0;z-index:4000;background:#000;display:none;flex-direction:column;';
var visorImg = document.createElement('img');
visorImg.style.cssText = 'flex:1;min-height:0;width:100%;object-fit:contain;';
var visorBotones = document.createElement('div');
visorBotones.style.cssText = 'display:flex;gap:10px;padding:12px;';
var visorCerrar = document.createElement('button');
visorCerrar.className = 'boton gris';
visorCerrar.textContent = '← Volver';
var visorBorrar = document.createElement('button');
visorBorrar.className = 'boton rojo';
visorBorrar.textContent = '🗑 Borrar foto';
visorBotones.appendChild(visorCerrar);
visorBotones.appendChild(visorBorrar);
visor.appendChild(visorImg);
visor.appendChild(visorBotones);
document.body.appendChild(visor);

var fotoAbierta = -1;

function pintarFotos(r) {
  galeria.innerHTML = '';
  (r.fotos || []).forEach(function (f, i) {
    var mini = document.createElement('img');
    mini.src = f.img;
    mini.style.cssText = 'width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;';
    mini.addEventListener('click', function () {
      fotoAbierta = i;
      visorImg.src = f.img;
      visor.style.display = 'flex';
    });
    galeria.appendChild(mini);
  });
}

function reducirFoto(archivo) {
  return new Promise(function (ok, fallo) {
    var lector = new FileReader();
    lector.onerror = fallo;
    lector.onload = function () {
      var im = new Image();
      im.onerror = fallo;
      im.onload = function () {
        var escala = Math.min(1, 1280 / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.round(im.width * escala);
        c.height = Math.round(im.height * escala);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.7));
      };
      im.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}

botonFoto.addEventListener('click', function () { archivoFoto.click(); });

archivoFoto.addEventListener('change', function () {
  if (!rutaActual) return;
  var r = rutaActual;
  var archivos = Array.prototype.slice.call(archivoFoto.files);
  archivoFoto.value = '';
  detalleMsg.textContent = 'Guardando fotos…';
  Promise.all(archivos.map(reducirFoto))
    .then(function (imgs) {
      r.fotos = r.fotos || [];
      imgs.forEach(function (d) { r.fotos.push({ fecha: Date.now(), img: d }); });
      return operacion('rutas', 'readwrite', function (s) { return s.put(r); });
    })
    .then(function () {
      pintarFotos(r);
      detalleMsg.textContent = 'Fotos guardadas.';
    })
    .catch(function () { detalleMsg.textContent = 'No he podido guardar las fotos.'; });
});

visorCerrar.addEventListener('click', function () { visor.style.display = 'none'; });
visorBorrar.addEventListener('click', function () {
  if (!rutaActual || fotoAbierta < 0) return;
  if (!confirm('¿Borrar esta foto?')) return;
  rutaActual.fotos.splice(fotoAbierta, 1);
  operacion('rutas', 'readwrite', function (s) { return s.put(rutaActual); })
    .then(function () {
      visor.style.display = 'none';
      pintarFotos(rutaActual);
    });
});

var abrirDetalleConNotas = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConNotas(r);
  pintarFotos(r);
};

/* ===== PUNTOS DE INTERÉS ===== */
var TIPOS_POI = ['💧 Fuente', '⛰ Mirador', '⚠️ Peligro', '🅿️ Aparcamiento', '🍴 Comida', '📷 Foto', '⛺ Descanso', '📌 Otro'];
var poiCapa = L.layerGroup().addTo(mapa);
var rutaPoi = null;
var colocandoPoi = null;

var botonPoi = document.createElement('button');
botonPoi.type = 'button';
botonPoi.className = 'boton gris';
botonPoi.textContent = '📌 Añadir punto de interés';
var etiquetaPoi = document.createElement('label');
etiquetaPoi.textContent = 'Puntos de interés';
var poiLista = document.createElement('div');
poiLista.style.marginTop = '12px';
var padrePoi = listaIntentos.parentNode;
padrePoi.insertBefore(etiquetaPoi, listaIntentos);
padrePoi.insertBefore(botonPoi, listaIntentos);
padrePoi.insertBefore(poiLista, listaIntentos);

function dibujarPois(r) {
  poiCapa.clearLayers();
  (r.pois || []).forEach(function (p) {
    var marca = L.marker([p.lat, p.lng], {
      icon: L.divIcon({
        className: '',
        html: '<div style="font-size:28px;line-height:32px;text-align:center;text-shadow:0 0 4px #000">' + p.icono + '</div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })
    }).addTo(poiCapa);
    var cont = document.createElement('div');
    var t = document.createElement('strong');
    t.textContent = p.nombre;
    cont.appendChild(t);
    if (p.nota) {
      var n = document.createElement('div');
      n.textContent = p.nota;
      cont.appendChild(n);
    }
    marca.bindPopup(cont);
  });
}

function pintarPois(r) {
  poiLista.innerHTML = '';
  (r.pois || []).forEach(function (p) {
    var fila = document.createElement('div');
    fila.className = 'intento-fila';
    var texto = document.createElement('span');
    texto.textContent = p.icono + ' ' + p.nombre + (p.nota ? ' · ' + p.nota : '');
    var borrar = document.createElement('button');
    borrar.type = 'button';
    borrar.textContent = '✕';
    borrar.addEventListener('click', function () {
      if (!confirm('¿Borrar este punto?')) return;
      r.pois.splice(r.pois.indexOf(p), 1);
      operacion('rutas', 'readwrite', function (s) { return s.put(r); })
        .then(function () { pintarPois(r); });
    });
    fila.appendChild(texto);
    fila.appendChild(borrar);
    poiLista.appendChild(fila);
  });
}

var abrirDetalleConFotos = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConFotos(r);
  rutaPoi = r;
  pintarPois(r);
};

var quitarVistaOriginal = quitarVista;
quitarVista = function () {
  quitarVistaOriginal();
  poiCapa.clearLayers();
};

function mostrarPoisSiHayVista() {
  if (lineaVista && rutaPoi) dibujarPois(rutaPoi);
}
btnVerMapa.addEventListener('click', mostrarPoisSiHayVista);
btnHacerRuta.addEventListener('click', mostrarPoisSiHayVista);

botonPoi.addEventListener('click', function () {
  if (!rutaActual) return;
  var r = rutaActual;
  verEnMapa();
  if (!lineaVista) return;
  rutaPoi = r;
  dibujarPois(r);
  colocandoPoi = r.id;
  avisar('Toca en el mapa el sitio donde quieres el punto de interés.');
});

mapa.on('click', function (e) {
  if (colocandoPoi === null || planificando) return;
  var id = colocandoPoi;

  var lista = TIPOS_POI.map(function (t, i) { return (i + 1) + ' ' + t; }).join('\n');
  var num = prompt('Tipo de punto (escribe el número):\n' + lista, '1');
  if (num === null) { colocandoPoi = null; ocultarAviso(); return; }
  var tipo = TIPOS_POI[(parseInt(num, 10) || 8) - 1] || TIPOS_POI[7];
  var nombre = prompt('Nombre del punto:', tipo.split(' ').slice(1).join(' '));
  if (nombre === null) { colocandoPoi = null; ocultarAviso(); return; }
  var nota = prompt('Nota (opcional):', '');
  if (nota === null) nota = '';

  var punto = {
    lat: e.latlng.lat, lng: e.latlng.lng,
    icono: tipo.split(' ')[0], nombre: nombre.trim() || 'Punto', nota: nota.trim()
  };
  colocandoPoi = null;

  operacion('rutas', 'readonly', function (s) { return s.get(id); })
    .then(function (r) {
      r.pois = r.pois || [];
      r.pois.push(punto);
      rutaPoi = r;
      return operacion('rutas', 'readwrite', function (s) { return s.put(r); });
    })
    .then(function () {
      dibujarPois(rutaPoi);
      avisar('Punto guardado.');
    })
    .catch(function () { avisar('No he podido guardar el punto.'); });
});

/* ===== PUNTOS DE INTERÉS MIENTRAS GRABAS ===== */
var poiGrabando = [];
var poiGrabCapa = L.layerGroup().addTo(mapa);
var operacionOriginal = operacion;

var botonPoiGrab = document.createElement('button');
botonPoiGrab.textContent = '📌 Marcar punto aquí';
botonPoiGrab.style.cssText = 'position:absolute;z-index:1000;left:12px;right:12px;bottom:104px;padding:14px;font-size:17px;font-weight:bold;border:0;border-radius:14px;background:#4a4a55;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.5);display:none;';
document.body.appendChild(botonPoiGrab);

function dibujarPoisGrab() {
  poiGrabCapa.clearLayers();
  poiGrabando.forEach(function (p) {
    L.marker([p.lat, p.lng], {
      icon: L.divIcon({
        className: '',
        html: '<div style="font-size:28px;line-height:32px;text-align:center;text-shadow:0 0 4px #000">' + p.icono + '</div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      })
    }).addTo(poiGrabCapa);
  });
}

function guardarPoisGrab() {
  return operacionOriginal('meta', 'readwrite', function (s) {
    return s.put({ clave: 'pois', lista: poiGrabando });
  });
}

function vaciarPoisGrab() {
  poiGrabando = [];
  poiGrabCapa.clearLayers();
  operacionOriginal('meta', 'readwrite', function (s) { return s.delete('pois'); });
}

// Al guardar la ruta recién grabada, se le añaden los puntos marcados
operacion = function (almacen, modo, fn) {
  if (almacen === 'rutas' && modo === 'readwrite' && poiGrabando.length) {
    var usado = false;
    return operacionOriginal(almacen, modo, function (s) {
      return fn({
        add: function (o) {
          if (o && o.puntos && o.fecha === inicioRuta && !o.pois) {
            o.pois = poiGrabando.slice();
            usado = true;
          }
          return s.add(o);
        },
        put: function (o) { return s.put(o); },
        get: function (k) { return s.get(k); },
        getAll: function () { return s.getAll(); },
        delete: function (k) { return s.delete(k); }
      });
    }).then(function (res) {
      if (usado) vaciarPoisGrab();
      return res;
    });
  }
  return operacionOriginal(almacen, modo, fn);
};

var actualizarBotonesOriginal = actualizarBotones;
actualizarBotones = function () {
  actualizarBotonesOriginal();
  botonPoiGrab.style.display = (estado === 'parado') ? 'none' : 'block';
};
actualizarBotones();

botonPoiGrab.addEventListener('click', function () {
  if (!puntos.length) {
    alert('Todavía no tengo tu posición. Espera a que el GPS te encuentre.');
    return;
  }
  var aqui = puntos[puntos.length - 1];
  var lista = TIPOS_POI.map(function (t, i) { return (i + 1) + ' ' + t; }).join('\n');
  var num = prompt('Tipo de punto (escribe el número):\n' + lista, '1');
  if (num === null) return;
  var tipo = TIPOS_POI[(parseInt(num, 10) || 8) - 1] || TIPOS_POI[7];
  var nombre = prompt('Nombre del punto:', tipo.split(' ').slice(1).join(' '));
  if (nombre === null) return;
  var nota = prompt('Nota (opcional):', '');
  if (nota === null) nota = '';

  poiGrabando.push({
    lat: aqui.lat, lng: aqui.lng,
    icono: tipo.split(' ')[0], nombre: nombre.trim() || 'Punto', nota: nota.trim()
  });
  dibujarPoisGrab();
  guardarPoisGrab();
  avisar('Punto marcado.');
});

btnEliminar.addEventListener('click', function () {
  if (estado === 'parado') vaciarPoisGrab();
});
btnDescartar.addEventListener('click', vaciarPoisGrab);
btnIniciar.addEventListener('click', function () {
  if (puntos.length === 0) vaciarPoisGrab();
});

// Recuperar los puntos si la app se cerró a mitad de ruta
setTimeout(function () {
  operacionOriginal('meta', 'readonly', function (s) { return s.get('pois'); })
    .then(function (m) {
      if (m && m.lista && m.lista.length) {
        poiGrabando = m.lista;
        dibujarPoisGrab();
      }
    })
    .catch(function () {});
}, 1500);

/* ===== FUNCIONAR SIN CONEXIÓN ====== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}

// GUARDAR ZONA PARA USAR SIN CONEXIÓN 
var botonZona = document.createElement('button');
botonZona.textContent = '⬇️';
botonZona.style.cssText = 'position:absolute;z-index:1000;top:280px;right:12px;padding:12px 16px;font-size:22px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;box-shadow:0 2px 8px rgba(0,0,0,.5);';
document.body.appendChild(botonZona);

var descargandoZona = false;

function numeroTile(lat, lng, z) {
  var n = Math.pow(2, z);
  var x = Math.floor((lng + 180) / 360 * n);
  var r = lat * Math.PI / 180;
  var y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
  return { x: x, y: y };
}

function listaTiles() {
  var b = mapa.getBounds();
  var base = (mapaActual === 'senderos') ? 'https://tile.opentopomap.org/' : 'https://tile.openstreetmap.org/';
  var zMax = (mapaActual === 'senderos') ? 17 : 19;
  var z0 = Math.round(mapa.getZoom());
  var urls = [];
  for (var z = z0; z <= Math.min(z0 + 2, zMax); z++) {
    var a = numeroTile(b.getNorth(), b.getWest(), z);
    var c = numeroTile(b.getSouth(), b.getEast(), z);
    for (var x = a.x; x <= c.x; x++) {
      for (var y = a.y; y <= c.y; y++) {
        urls.push(base + z + '/' + x + '/' + y + '.png');
      }
    }
  }
  return urls;
}

botonZona.addEventListener('click', function () {
  if (descargandoZona) return;
  var urls = listaTiles();
  if (urls.length > 150) {
    avisar('La zona es demasiado grande (' + urls.length + ' cuadros). Acércate más y prueba otra vez. El máximo es 150.');
    return;
  }
  if (!confirm('Se guardarán ' + urls.length + ' cuadros del mapa ' + (mapaActual === 'senderos' ? 'de senderos' : 'de calles') + ' para usarlos sin conexión. ¿Seguir?')) return;

  descargandoZona = true;
  var hechos = 0;
  var fallos = 0;

  function siguiente() {
    if (hechos + fallos >= urls.length) {
      descargandoZona = false;
      avisar('Zona guardada: ' + hechos + ' cuadros' + (fallos ? ' (' + fallos + 'fallaron)' : '') + '.');
      return;
    }
    var url = urls[hechos + fallos];
    fetch(url)
      .then(function (r) { if (r.ok) hechos++; else fallos++; })
      .catch(function () { fallos++; })
      .then(function () {
        avisar('Guardando zona… ' + (hechos + fallos) + ' de ' + urls.length);
        setTimeout(siguiente, 400);
      });
  }
  siguiente();
});

/* ===== AVISO DE COPIA DE SEGURIDAD ===== */
var DIAS_AVISO = 14;

btnExportar.addEventListener('click', function () {
  setTimeout(function () {
    if (msgCopia.textContent.indexOf('Copia creada') === 0) {
      try { localStorage.setItem('ultimaCopia', String(Date.now())); } catch (e) {}
    }
  }, 1500);
});

setTimeout(function () {
  if (estado !== 'parado') return;
  var ultima = 0;
  try { ultima = Number(localStorage.getItem('ultimaCopia')) || 0; } catch (e) {}
  var dias = (Date.now() - ultima) / 86400000;
  if (ultima && dias < DIAS_AVISO) return;
  operacionOriginal('rutas', 'readonly', function (s) { return s.getAll(); })
    .then(function (rutas) {
      if (!rutas.length) return;
      avisar(ultima
        ? 'Hace ' + Math.floor(dias) + ' días que no haces copia de seguridad. Hazla en Rutas.'
        : 'Todavía no has hecho ninguna copia de seguridad. Hazla en Rutas.');
    })
    .catch(function () {});
}, 4000);

/* ===== GPX: EXPORTAR E IMPORTAR ===== */
function escaparXml(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function crearGpx(r) {
  var nombre = escaparXml(nombreDeRuta(r));
  var x = '<?xml version="1.0" encoding="UTF-8"?>\n';
  x += '<gpx version="1.1" creator="Mis rutas" xmlns="http://www.topografix.com/GPX/1/1">\n';
  (r.pois || []).forEach(function (p) {
    x += '<wpt lat="' + p.lat + '" lon="' + p.lng + '"><name>' + escaparXml(p.nombre) + '</name>';
    if (p.nota) x += '<desc>' + escaparXml(p.nota) + '</desc>';
    x += '</wpt>\n';
  });
  x += '<trk><name>' + nombre + '</name><trkseg>\n';
  r.puntos.forEach(function (p) {
    x += '<trkpt lat="' + p.lat + '" lon="' + p.lng + '">';
    if (typeof p.alt === 'number') x += '<ele>' + p.alt + '</ele>';
    if (typeof p.t === 'number' && r.duracion > 0) x += '<time>' + new Date(p.t).toISOString() + '</time>';
    x += '</trkpt>\n';
  });
  x += '</trkseg></trk>\n</gpx>\n';
  return x;
}

var botonGpxExp = document.createElement('button');
botonGpxExp.type = 'button';
botonGpxExp.className = 'boton gris';
botonGpxExp.textContent = '📤 Exportar GPX';
btnBorrarRuta.parentNode.insertBefore(botonGpxExp, btnBorrarRuta);

botonGpxExp.addEventListener('click', function () {
  if (!rutaActual) return;
  var blob = new Blob([crearGpx(rutaActual)], { type: 'application/gpx+xml' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = nombreDeRuta(rutaActual).replace(/[^a-zA-Z0-9áéíóúñÁÉÍÓÚÑ _-]/g, '').trim().replace(/ +/g, '-') + '.gpx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  detalleMsg.textContent = 'GPX creado. Búscalo en Descargas.';
});

var botonGpxImp = document.createElement('button');
botonGpxImp.type = 'button';
botonGpxImp.className = 'boton gris';
botonGpxImp.style.cssText = 'width:100%;margin-bottom:10px';
botonGpxImp.textContent = '📥 Importar GPX';
btnImportar.parentNode.insertBefore(botonGpxImp, btnImportar.nextSibling);

var archivoGpx = document.createElement('input');
archivoGpx.type = 'file';
archivoGpx.accept = '.gpx,application/gpx+xml,text/xml';
archivoGpx.style.display = 'none';
document.body.appendChild(archivoGpx);

botonGpxImp.addEventListener('click', function () { archivoGpx.click(); });

function leerPuntosGpx(nodos) {
  var pts = [];
  Array.prototype.forEach.call(nodos, function (n) {
    var lat = parseFloat(n.getAttribute('lat'));
    var lng = parseFloat(n.getAttribute('lon'));
    if (isNaN(lat) || isNaN(lng)) return;
    var ele = n.getElementsByTagName('ele')[0];
    var tim = n.getElementsByTagName('time')[0];
    var t = tim ? Date.parse(tim.textContent) : NaN;
    pts.push({
      lat: lat, lng: lng,
      alt: ele ? parseFloat(ele.textContent) : null,
      prec: 0,
      t: isNaN(t) ? null : t
    });
  });
  return pts;
}

archivoGpx.addEventListener('change', function () {
  var archivo = archivoGpx.files[0];
  archivoGpx.value = '';
  if (!archivo) return;
  var lector = new FileReader();
  lector.onerror = function () { msgCopia.textContent = 'No he podido leer el archivo.'; };
  lector.onload = function () {
    var doc = new DOMParser().parseFromString(lector.result, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) {
      msgCopia.textContent = 'Ese archivo no es un GPX válido.';
      return;
    }
    var pois = [];
    Array.prototype.forEach.call(doc.getElementsByTagName('wpt'), function (w) {
      var nom = w.getElementsByTagName('name')[0];
      var des = w.getElementsByTagName('desc')[0];
      var lat = parseFloat(w.getAttribute('lat'));
      var lng = parseFloat(w.getAttribute('lon'));
      if (isNaN(lat) || isNaN(lng)) return;
      pois.push({
        lat: lat, lng: lng, icono: '📌',
        nombre: nom ? nom.textContent : 'Punto',
        nota: des ? des.textContent : ''
      });
    });

    var rutas = [];
    Array.prototype.forEach.call(doc.getElementsByTagName('trk'), function (trk) {
      var nom = trk.getElementsByTagName('name')[0];
      var pts = leerPuntosGpx(trk.getElementsByTagName('trkpt'));
      if (pts.length >= 2) rutas.push({ nombre: nom ? nom.textContent : '', pts: pts });
    });
    if (!rutas.length) {
      var pr = leerPuntosGpx(doc.getElementsByTagName('rtept'));
      if (pr.length >= 2) rutas.push({ nombre: '', pts: pr });
    }
    if (!rutas.length) {
      msgCopia.textContent = 'No he encontrado ninguna ruta dentro del GPX.';
      return;
    }

    operacionOriginal('rutas', 'readonly', function (s) { return s.getAll(); })
      .then(function (existentes) {
        var claves = {};
        existentes.forEach(function (r) { claves[r.fecha + '|' + r.puntos.length] = true; });
        var nuevas = [];
        rutas.forEach(function (g, i) {
          var con = g.pts.filter(function (p) { return p.t !== null; });
          var fecha = con.length ? con[0].t : Date.now() - i;
          var duracion = con.length > 1 ? con[con.length - 1].t - con[0].t : 0;
          var dist = 0;
          for (var k = 1; k < g.pts.length; k++) dist += distanciaEntre(g.pts[k - 1], g.pts[k]);
          if (claves[fecha + '|' + g.pts.length]) return;
          g.pts.forEach(function (p) { if (p.t === null) p.t = fecha; });
          nuevas.push({
            nombre: g.nombre || 'Ruta importada', fecha: fecha, distancia: dist,
            duracion: duracion, puntos: g.pts, estado: 'pendiente', estrellas: 0,
            dificultad: '', pois: i === 0 ? pois : []
          });
        });
        return Promise.all(nuevas.map(function (r) {
          return operacionOriginal('rutas', 'readwrite', function (s) { return s.add(r); });
        })).then(function () {
          msgCopia.textContent = 'Importadas ' + nuevas.length + ' ruta(s) del GPX.';
          abrirLista();
        });
      })
      .catch(function () { msgCopia.textContent = 'No he podido importar el GPX.'; });
  };
  lector.readAsText(archivo);
});

/* ===== ESTADÍSTICAS: DESNIVEL Y VELOCIDAD ===== */
function desnivel(r) {
  var alts = (r.puntos || []).map(function (p) { return p.alt; })
    .filter(function (a) { return typeof a === 'number' && !isNaN(a); });
  if (alts.length < 5) return null;

  // Suavizar: media de 5 lecturas seguidas
  var s = alts.map(function (v, i) {
    var suma = 0, n = 0;
    for (var k = i - 2; k <= i + 2; k++) {
      if (k >= 0 && k < alts.length) { suma += alts[k]; n++; }
    }
    return suma / n;
  });

  // Solo cuenta cambios de 3 metros o más
  var ref = s[0], sube = 0, baja = 0;
  s.forEach(function (v) {
    if (v - ref >= 3) { sube += v - ref; ref = v; }
    else if (ref - v >= 3) { baja += ref - v; ref = v; }
  });
  return { sube: Math.round(sube), baja: Math.round(baja) };
}

function textoEstadisticas(r) {
  var partes = [];
  var d = desnivel(r);
  if (d) partes.push('↗ ' + d.sube + ' m · ↘ ' + d.baja + ' m');
  if (r.duracion > 0 && r.distancia > 0) {
    partes.push((r.distancia / 1000 / (r.duracion / 3600000)).toFixed(1) + ' km/h de media');
  }
  return partes.join(' · ');
}

var abrirDetalleConPois = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConPois(r);
  var t = textoEstadisticas(r);
  if (t) detalleDatos.textContent += ' · ' + t;
};

var resumenConIntentos = resumenDeRuta;
resumenDeRuta = function (r) {
  var t = resumenConIntentos(r);
  var d = desnivel(r);
  if (d) t += ' · ↗ ' + d.sube + ' m';
  return t;
};

/* ===== COPIA DE SEGURIDAD QUE FUSIONA ===== */
archivoCopia.removeEventListener('change', importarCopia);

function unirListas(local, copia, clave) {
  var res = (local || []).slice();
  var vistas = {};
  res.forEach(function (x) { vistas[clave(x)] = true; });
  (copia || []).forEach(function (x) {
    var k = clave(x);
    if (!vistas[k]) { vistas[k] = true; res.push(x); }
  });
  return res;
}

function fusionarRuta(local, copia) {
  var cambio = false;
  ['nombre', 'dificultad', 'notas'].forEach(function (c) {
    if (!local[c] && copia[c]) { local[c] = copia[c]; cambio = true; }
  });
  if (!local.estrellas && copia.estrellas) { local.estrellas = copia.estrellas; cambio = true; }
  if ((local.estado || 'pendiente') === 'pendiente' && copia.estado === 'hecha') {
    local.estado = 'hecha';
    cambio = true;
  }

  var listas = [
    ['intentos', function (x) { return x.fecha + '|' + x.duracion; }],
    ['pois', function (x) { return x.lat + '|' + x.lng + '|' + x.nombre; }],
    ['fotos', function (x) { return x.fecha + '|' + x.img.length; }]
  ];
  listas.forEach(function (par) {
    var antes = (local[par[0]] || []).length;
    var unida = unirListas(local[par[0]], copia[par[0]], par[1]);
    if (unida.length !== antes) { local[par[0]] = unida; cambio = true; }
  });
  return cambio;
}

archivoCopia.addEventListener('change', function () {
  var archivo = archivoCopia.files[0];
  archivoCopia.value = '';
  if (!archivo) return;
  var lector = new FileReader();
  lector.onerror = function () { msgCopia.textContent = 'No he podido leer el archivo.'; };
  lector.onload = function () {
    var datos;
    try { datos = JSON.parse(lector.result); } catch (e) {
      msgCopia.textContent = 'Ese archivo no es una copia válida.';
      return;
    }
    if (!datos || datos.app !== 'mis-rutas' || !Array.isArray(datos.rutas)) {
      msgCopia.textContent = 'Ese archivo no es una copia de esta app.';
      return;
    }

    operacionOriginal('rutas', 'readonly', function (s) { return s.getAll(); })
      .then(function (existentes) {
        var porClave = {};
        existentes.forEach(function (r) { porClave[r.fecha + '|' + r.puntos.length] = r; });
        var nuevas = 0, actualizadas = 0, tareas = [];

        datos.rutas.forEach(function (c) {
          if (!c || !c.fecha || !Array.isArray(c.puntos)) return;
          var local = porClave[c.fecha + '|' + c.puntos.length];
          if (local) {
            if (fusionarRuta(local, c)) {
              actualizadas++;
              tareas.push(operacionOriginal('rutas', 'readwrite', function (s) { return s.put(local); }));
            }
          } else {
            nuevas++;
            delete c.id;
            tareas.push(operacionOriginal('rutas', 'readwrite', function (s) { return s.add(c); }));
          }
        });

        return Promise.all(tareas).then(function () {
          msgCopia.textContent = 'Copia cargada: ' + nuevas + ' ruta(s) nueva(s) y ' + actualizadas + ' actualizada(s).';
          abrirLista();
        });
      })
      .catch(function () { msgCopia.textContent = 'No he podido cargar la copia.'; });
  };
  lector.readAsText(archivo);
});

/* ===== GUÍA POR VOZ ===== */
var guiaOn = true;
try { guiaOn = localStorage.getItem('guiaVoz') !== 'no'; } catch (e) {}

var botonVoz = document.createElement('button');
botonVoz.style.cssText = 'position:absolute;z-index:1000;top:340px;right:12px;padding:12px 16px;font-size:22px;border: 2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;box-shadow:0 2px 8px rgba(0,0,0,.5);';
document.body.appendChild(botonVoz);
function pintarBotonVoz() { botonVoz.textContent = guiaOn ? '🔊' : '🔇'; }
pintarBotonVoz();
botonVoz.addEventListener('click', function () {
  guiaOn = !guiaOn;
  try { localStorage.setItem('guiaVoz', guiaOn ? 'si' : 'no'); } catch (e) {}
  pintarBotonVoz();
  if (guiaOn) decir('Voz activada.');
  else if ('speechSynthesis' in window) speechSynthesis.cancel();
});

function decir(texto) {
  if (!guiaOn || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  var u = new SpeechSynthesisUtterance(texto);
  u.lang = 'es-ES';
  speechSynthesis.speak(u);
}

function radianes(x) { return x * Math.PI / 180; }

function rumboEntre(a, b) {
  var y = Math.sin(radianes(b.lng - a.lng)) * Math.cos(radianes(b.lat));
  var x = Math.cos(radianes(a.lat)) * Math.sin(radianes(b.lat)) -
          Math.sin(radianes(a.lat)) * Math.cos(radianes(b.lat)) * Math.cos(radianes(b.lng - a.lng));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function diferenciaAngulo(a, b) {
  return ((b - a + 540) % 360) - 180; // positivo = derecha
}

var guiaRuta = null;   // la línea amarilla para la que se calculó la guía
var guiaPts = [];
var guiaCum = [];
var guiaGiros = [];
var guiaSeg = 0;
var guiaPrimera = true;
var guiaAvisos = {};
var guiaFuera = 0;
var guiaUltimoFuera = 0;
var guiaLlegado = false;

function prepararGuia() {
  guiaRuta = lineaVista; 
  guiaPts = lineaVista.getLatLngs().map(function (p) { return { lat: p.lat, lng: p.lng }; });
  guiaCum = [0];
  for (var i = 1; i < guiaPts.length; i++) {
    guiaCum.push(guiaCum[i - 1] + distanciaEntre(guiaPts[i - 1], guiaPts[i]));
  }
  var ang = [];
  for (var k = 0; k < guiaPts.length; k++) {
    var a = k, b = k;
    while (a > 0 && guiaCum[k] - guiaCum[a] < 25) a--;
    while (b < guiaPts.length - 1 && guiaCum[b] - guiaCum[k] < 25) b++;
    if (guiaCum[k] - guiaCum[a] < 15 || guiaCum[b] - guiaCum[k] < 15) { ang.push(0); continue; }
    ang.push(diferenciaAngulo(rumboEntre(guiaPts[a], guiaPts[k]), rumboEntre(guiaPts[k], guiaPts[b])));
  }
  guiaGiros = [];
  for (var m = 0; m < ang.length; m++) {
    if (Math.abs(ang[m]) < 40) continue;
    var esPico = true;
    for (var j = 0; j < ang.length; j++) {
      if (j === m || Math.abs(guiaCum[j] - guiaCum[m]) > 30) continue;
      if (Math.abs(ang[j]) > Math.abs(ang[m]) || (Math.abs(ang[j]) === Math.abs(ang[m]) && j < m)) { esPico = false; break; }
    }
    if (esPico) guiaGiros.push({ cum: guiaCum[m], ang: ang[m] });
  }
  guiaSeg = 0;
  guiaPrimera = true;
  guiaAvisos = {};
  guiaFuera = 0;
  guiaLlegado = false;
}

function fraseGiro(g) {
  var lado = g.ang > 0 ? 'derecha' : 'izquierda';
  var a = Math.abs(g.ang);
  if (a >= 120) return 'haz un giro cerrado a la ' + lado;
  if (a < 70) return 'gira ligeramente a la ' + lado;
  return 'gira a la ' + lado;
}

function guiar(c) {
  if (estado !== 'grabando' || !lineaVista || c.accuracy > 30) return;
  if (guiaRuta !== lineaVista) prepararGuia();
  if (guiaPts.length < 2) return;

  var cosLat = Math.cos(radianes(c.latitude));
  var px = c.longitude * cosLat * 111320;
  var py = c.latitude * 110540;
  var desde = guiaPrimera ? 0 : Math.max(0, guiaSeg - 5);
  var hasta = guiaPrimera ? guiaPts.length - 2 : Math.min(guiaPts.length - 2, guiaSeg + 150);

  var mejorD = Infinity, mejorSeg = guiaSeg, mejorProg = 0;
  for (var i = desde; i <= hasta; i++) {
    var ax = guiaPts[i].lng * cosLat * 111320, ay = guiaPts[i].lat * 110540;
    var bx = guiaPts[i + 1].lng * cosLat * 111320, by = guiaPts[i + 1].lat * 110540;
    var dx = bx - ax, dy = by - ay;
    var l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    var d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (d < mejorD) {
      mejorD = d;
      mejorSeg = i;
      mejorProg = guiaCum[i] + t * (guiaCum[i + 1] - guiaCum[i]);
    }
  }
  guiaSeg = mejorSeg;
  guiaPrimera = false;

  // Fuera de la ruta
  if (mejorD > 40) {
    guiaFuera++;
    if (guiaFuera >= 3 && Date.now() - guiaUltimoFuera > 30000) {
      guiaUltimoFuera = Date.now();
      decir('Te has salido de la ruta');
      avisar('Te has salido de la ruta (a ' + Math.round(mejorD) + ' m).');
    }
    return;
  }
  if (guiaFuera >= 3) decir('Has vuelto a la ruta');
  guiaFuera = 0;

  // Llegada
  var queda = guiaCum[guiaCum.length - 1] - mejorProg;
  if (queda < 25 && !guiaLlegado && guiaCum[guiaCum.length - 1] > 60) {
    guiaLlegado = true;
    decir('Has llegado al final de la ruta');
    avisar('Has llegado al final de la ruta.');
    return;
  }

  // Siguiente giro 
  for (var g = 0; g < guiaGiros.length; g++) {
    var dist = guiaGiros[g].cum - mejorProg;
    if(dist < -10) { guiaAvisos[g + 'a'] = guiaAvisos[g + 'b'] = true; continue; }
    if (dist <= 300) avisar('Siguiente: ' + fraseGiro(guiaGiros[g]) + ' en ' + Math.max(0, Math.round(dist / 10) * 10) + ' m');
    if (dist <= 35 && !guiaAvisos[g + 'b']) {
      guiaAvisos[g + 'b'] = guiaAvisos[g + 'a'] = true;
      decir(fraseGiro(guiaGiros[g]) + ' ahora');
    } else if (dist <= 120 && !guiaAvisos[g + 'a']) {
      guiaAvisos[g + 'a'] = true;
      decir('En ' + Math.round(dist / 10) * 10 + ' metros, ' + fraseGiro(guiaGiros[g]));
    }
    break;
  }
}

var nuevoPuntoSinGuia = nuevoPunto;
nuevoPunto = function (pos) {
  nuevoPuntoSinGuia(pos);
  try { guiar(pos.coords); } catch (e) {}
};

// Al pulsar Iniciar con una ruta en el mapa, se activa la guía
btnIniciar.addEventListener('click', function () {
  if (lineaVista && guiaOn) {
    guiaRuta = null;
    decir('Guía activada. Sigue la línea amarilla.');
  }
});

/* ===== AUDIOS PROPIOS PARA LA GUÍA ===== */
var FRASES = [
  ['derecha', 'Gira a la derecha'], 
  ['izquierda', 'Gira a la izquierda'],
  ['ligeraDerecha', 'Gira ligeramente a la derecha'],
  ['ligeraIzquierda', 'Gira ligeramente a la izquierda'],
  ['cerradoDerecha', 'Giro cerrado a la derecha'],
  ['cerradoIzquierda', 'Giro cerrado a la izquierda'],
  ['fuera', 'Te has salido de la ruta'],
  ['llegada', 'Has llegado al final']
];
var audios = {};

FRASES.forEach(function (f) {
  operacionOriginal('meta', 'readonly', function (s) { return s.get('audio_' + f[0]); })
    .then(function (m) { if (m && m.blob) audios[f[0]] = m.blob; })
    .catch(function () {});
});

function claveAudio(t) {
  var lado = t.indexOf('derecha') > -1 ? 'Derecha' : (t.indexOf('izquierda') > -1 ? 'Izquierda' : '');
  if (t.indexOf('salido') > -1) return 'fuera';
  if (t.indexOf('llegado') > -1) return 'llegada';
  if (!lado) return null;
  if (t.indexOf('cerrado') > -1) return 'cerrado' + lado;
  if (t.indexOf('ligeramente') > -1) return 'ligera' + lado;
  return lado.toLowerCase();
}

function sonar(blob) {
  var url = URL.createObjectURL(blob);
  var a = new Audio(url);
  a.onended = function () { URL.revokeObjectURL(url); };
  return a.play();
}

var decirVoz = decir;
decir = function (texto) {
  var k = claveAudio(texto);
  if (guiaOn && k && audios[k]) {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    sonar(audios[k]).catch(function () {decirVoz(texto); });
    return;
  }
  decirVoz(texto);
};

var botonMic = document.createElement('button');
botonMic.textContent = '🎙';
botonMic.style.cssText = 'position:absolute;z-index:1000;top:400px;right:12px;padding:12px 16px;font-size:22px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;box-shadow:0 2px 8px rgba(0,0,0,.5);';
document.body.appendChild(botonMic);

var panelAudio = document.createElement('div');
panelAudio.style.cssText = 'position:fixed;inset:0;z-index:3500;background:#1a1a1f;color:#f2f2f5;overflow-y:auto;padding:14px;display:none;';
document.body.appendChild(panelAudio);

var grabadora = null;
var trozos = [];

function pintarPanelAudio() {
  panelAudio.innerHTML = '';
  var cab = document.createElement('div');
  cab.style.cssText = 'display:flex;gap:12px;align-items:center;margin-bottom:14px;';
  var volver = document.createElement('button');
  volver.className = 'boton gris';
  volver.style.flex = '0 0 auto';
  volver.textContent = '← Mapa';
  volver.onclick = function () { panelAudio.style.display = 'none'; };
  var h = document.createElement('div');
  h.textContent = 'Mis audios de la guía';
  h.style.cssText = 'font-size:20px;font-weight:bold;color:#ff6fb5;';
  cab.appendChild(volver);
  cab.appendChild(h);
  panelAudio.appendChild(cab);

  FRASES.forEach(function (f) {
    var caja = document.createElement('div');
    caja.className = 'intento-fila';
    caja.style.flexWrap = 'wrap';
    var t = document.createElement('span');
    t.textContent = (audios[f[0]] ? '✅ ' : '⬜ ') + f[1];
    t.style.flex = '1 0 100%';
    var g = document.createElement('button');
    g.textContent = '🎙 Grabar';
    g.onclick = function () { grabarAudio(f[0], g); };
    caja.appendChild(t);
    caja.appendChild(g);
    if (audios[f[0]]) {
      var e = document.createElement('button');
      e.textContent = '▶ Escuchar';
      e.onclick = function () {sonar(audios[f[0]]); };
      var b = document.createElement('button');
      b.textContent = '✕ Borrar';
      b.onclick = function () {
        delete audios[f[0]];
        operacionOriginal('meta', 'readwrite', function (s) { return s.delete('audio_' + f[0]); })
          .then(pintarPanelAudio);
      };
      caja.appendChild(e);
      caja.appendChild(b);
    }
    panelAudio.appendChild(caja);
  });
}

function grabarAudio(clave, boton) {
  if (grabadora) { grabadora.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    alert('Este navegador no puede grabar audio.');
    return;
  }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (flujo) {
    trozos = [];
    grabadora = new MediaRecorder(flujo);
    grabadora.ondataavailable = function (e) { if (e.data.size) trozos.push(e.data); };
    grabadora.onstop = function () {
      flujo.getTracks().forEach(function (p) { p.stop(); });
      grabadora = null;
      var blob = new Blob(trozos, { type: trozos.length ? trozos[0].type : 'audio/webm' });
      audios[clave] = blob;
      operacionOriginal('meta', 'readwrite', function (s) { return s.put({ clave: 'audio_' + clave, blob: blob }); })
        .then(pintarPanelAudio);
    };
    grabadora.start();
    boton.textContent = '⏹ Parar';
  }).catch(function () {
    alert('No tengo permiso para usar el micrófono. Actívalo en los permisos del sitio en Chrome.');
  });
}

botonMic.addEventListener('click', function () {
  pintarPanelAudio();
  panelAudio.style.display = 'block';
});

/* ===== PUNTOS DE INTERÉS AL GUARDAR UN INTENTO ===== */
var operacionConPois = operacion;
operacion = function (almacen, modo, fn) {
  if (almacen === 'rutas' && modo === 'readwrite' && rutaObjetivo && poiGrabando.length) {
    var anadidos = false;
    return operacionConPois(almacen, modo, function (s) {
      return fn({
        add: function (o) { return s.add(o); },
        get: function (k) { return s.get(k); },
        getAll: function () { return s.getAll(); },
        delete: function (k) { return s.delete(k); },
        put: function (o) {
          if (o && o.id === rutaObjetivo.id && o.intentos) {
            o.pois = o.pois || [];
            poiGrabando.forEach(function (p) {
              var repetido = o.pois.some(function (q) {
                return q.lat === p.lat && q.lng === p.lng && q.nombre === p.nombre;
              });
              if (!repetido) o.pois.push(p);
            });
            anadidos = true;
          }
          return s.put(o);
        }
      });
    }).then(function (res) {
      if (anadidos) vaciarPoisGrab();
      return res;
    });
  }
  return operacionConPois(almacen, modo, fn);
};

/* ===== BUSCADOR DE LUGARES ===== */
var botonBuscar = document.createElement('button');
botonBuscar.textContent = '🔍';
botonBuscar.style.cssText = 'position:absolute;z-index:1000;top:460px;right:12px;padding:12px 16px;font-size:22px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;box-shadow:0 2px 8px rgba(0,0,0,.5);';
document.body.appendChild(botonBuscar);

var marcaLugar = null;

botonBuscar.addEventListener('click', function () {
  var q = prompt('¿Qué lugar buscas? (pueblo, monte, calle...)', '');
  if (!q || !q.trim()) return;
  avisar('Buscando…');
  fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=es&q=' + encodeURIComponent(q.trim()))
    .then(function (r) {
      if (!r.ok) throw new Error('error');
      return r.json();
    })
    .then(function (res) {
      if (!res.length) { avisar('No he encontrado ese lugar.'); return; }
      var elegido = res[0];
      if (res.length > 1) {
        var lista = res.map(function (x, i) { return (i + 1) + ' ' + x.display_name; }).join('\n');
        var n = prompt('Escribe el número del lugar:\n' + lista, '1');
        if (n === null) { ocultarAviso(); return; }
        elegido = res[(parseInt(n, 10) || 1) - 1] || res[0];
      }
      var ll = [parseFloat(elegido.lat), parseFloat(elegido.lon)];
      if (marcaLugar) mapa.removeLayer(marcaLugar);
      marcaLugar = L.marker(ll).addTo(mapa).bindPopup(elegido.display_name);
      if (elegido.boundingbox) {
        var b = elegido.boundingbox.map(parseFloat);
        mapa.fitBounds([[b[0], b[2]], [b[1], b[3]]], { maxZoom: 16 });
      } else {
        mapa.setView(ll, 15);
      }
      avisar('Lugar encontrado.');
    })
    .catch(function () { avisar('No he podido buscar. Comprueba la conexión.'); });
});

btnIniciar.addEventListener('click', function () {
  if (marcaLugar) { mapa.removeLayer(marcaLugar); marcaLugar = null; }
});

/* ===== EDITAR EL RECORRIDO DE UNA RUTA GUARDADA ===== */
var botonEditar = document.createElement('button');
botonEditar.type = 'button';
botonEditar.className = 'boton gris';
botonEditar.textContent = '✏️ Editar recorrido';
btnBorrarRuta.parentNode.insertBefore(botonEditar, btnBorrarRuta);

var barraEd = document.createElement('div');
barraEd.style.cssText = 'position:absolute;z-index:1500;left:12px;right:12px;bottom:16px;padding:12px;border-radius:16px;background:#26262d;color:#f2f2f5;border:2px solid #e91e8c;box-shadow:0 4px 16px rgba(0,0,0,.7);display:none;';
var infoEd = document.createElement('div');
infoEd.style.cssText = 'margin-bottom:10px;font-size:18px;font-weight:bold;text-align:center;color:#ff6fb5;';
var filaEd = document.createElement('div');
filaEd.style.cssText = 'display:flex;gap:10px;';
var botonEdGuardar = document.createElement('button');
botonEdGuardar.className = 'boton rosa';
botonEdGuardar.textContent = '💾 Guardar';
var botonEdCancelar = document.createElement('button');
botonEdCancelar.className = 'boton rojo';
botonEdCancelar.textContent = '✕ Cancelar';
filaEd.appendChild(botonEdGuardar);
filaEd.appendChild(botonEdCancelar);
barraEd.appendChild(infoEd);
barraEd.appendChild(filaEd);
document.body.appendChild(barraEd);

var editando = false;
var edRuta = null;
var edPts = [];
var edMarcas = [];
var edLinea = L.polyline([], { color: '#4dd0e1', weight: 5}).addTo(mapa);

function edDist() {
  var d = 0;
  for (var i = 1; i < edPts.length; i++) d += distanciaEntre(edPts[i - 1], edPts[i]);
  return d;
}

function edActualizar() {
  edLinea.setLatLngs(edPts.map(function (p) { return [p.lat, p.lng]; }));
  infoEd.textContent = edPts.length + ' puntos · ' + formatoDistancia(edDist());
}

function edMarcadores() {
  edMarcas.forEach(function (m) { mapa.removeLayer(m); });
  edMarcas = [];
  edPts.forEach(function (p, i) {
    var m = L.marker([p.lat, p.lng], {
      draggable: true,
      icon: L.divIcon({
        className: '',
        html: '<div style="width:18px;height:18px;border-radius:50%;background:#e91e8c;border:3px solid #fff;box-sizing:border-box"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      })
    }).addTo(mapa);
    m._i = i;
    m.on('drag', function (e) {
      var pos = e.target.getLatLng();
      edPts[m._i].lat = pos.lat;
      edPts[m._i].lng = pos.lng;
      edActualizar();
    });
    m.on('click', function () {
      if (edPts.length <= 2) { alert('La ruta necesita al menos 2 puntos.'); return; }
      if (!confirm('¿Quitar este punto?')) return;
      edPts.splice(m._i, 1);
      edMarcadores();
      edActualizar();
    });
    edMarcas.push(m);
  });
}

function simplificarPts(pts) {
  if (pts.length <= 80) return pts.map(function (p) { return Object.assign({}, p); });
  var res = [];
  for (var k = 0; k < 80; k++) {
    res.push(Object.assign({}, pts[Math.round(k * (pts.length - 1) / 79)]));
  }
  return res;
}

function salirEdicion() {
  editando = false;
  edMarcas.forEach(function (m) { mapa.removeLayer(m); });
  edMarcas = [];
  edLinea.setLatLngs([]);
  barraEd.style.display = 'none';
  elControles.classList.remove('oculto');
  elPanel.classList.remove('oculto');
  ocultarAviso();
}

botonEditar.addEventListener('click', function () {
  if (!rutaActual) return;
  if (estado !== 'parado') { alert('No puedes editar mientras grabas.'); return; }
  if (planificando) return;
  if (rutaActual.puntos.length > 80 &&
      !confirm('Para editarla se simplificará el recorrido a 80 puntos. ¿Seguir?')) return;

  edRuta = rutaActual;
  edPts = simplificarPts(edRuta.puntos);
  pantallaDetalle.classList.add('oculto');
  pantallaRutas.classList.add('oculto');
  quitarVista();
  elControles.classList.add('oculto');
  elPanel.classList.add('oculto');
  barraEd.style.display = 'block';
  editando = true;
  edMarcadores();
  edActualizar();
  mapa.fitBounds(edLinea.getBounds(), { padding: [40, 40] });
  avisar('Arrastra un punto para moverlo. Toca un punto para quitarlo. Toca la línea para añadir uno.');
});

mapa.on('click', function (e) {
  if (!editando) return;
  var p = mapa.latLngToLayerPoint(e.latlng);
  var mejor = Infinity, pos = -1;
  for (var i = 0; i < edPts.length - 1; i++) {
    var d = L.LineUtil.pointToSegmentDistance(
      p, mapa.latLngToLayerPoint(edPts[i]), mapa.latLngToLayerPoint(edPts[i + 1]));
    if (d < mejor) { mejor = d; pos = i; }
  }

  var nuevo = { lat: e.latlng.lat, lng: e.latlng.lng, alt: null, prec: 0, t: edPts[edPts.length - 1].t };
  if (mejor < 25 && pos > -1) edPts.splice(pos + 1, 0, nuevo);
  else edPts.push(nuevo);
  edMarcadores();
  edActualizar();
});

botonEdGuardar.addEventListener('click', function () {
  edRuta.puntos = edPts;
  edRuta.distancia = edDist();
  var r = edRuta;
  operacion('rutas', 'readwrite', function (s) { return s.put(r); })
    .then(function () {
      salirEdicion();
      rutaActual = null;
      abrirLista();
    })
    .catch(function () { alert('No he podido guardar los cambios.'); });
});

botonEdCancelar.addEventListener('click', function () {
  if (!confirm('¿Descartar los cambios?')) return;
  salirEdicion();
  rutaActual = null;
  abrirLista();
});

/* ===== PERFIL DE ALTURA ===== */  
var perfil = document.createElement('canvas');
perfil.style.cssText = 'width:100%;height:150px;margin-top:16px;border-radius:14px;background:#26262d;border:2px solid #4a4a55;display:none;box-sizing:border-box;';
detalleDatos.parentNode.insertBefore(perfil, detalleDatos.nextSibling);

function dibujarPerfil(r) {
  var pts = r.puntos || [];
  var alts = [], dists = [], d = 0;
  pts.forEach(function (p, i) {
    if (i > 0) d += distanciaEntre(pts[i - 1], p);
    if (typeof p.alt === 'number' && !isNaN(p.alt)) { alts.push(p.alt); dists.push(d); }
  });
  if (alts.length < 5) { perfil.style.display = 'none'; return; }
  perfil.style.display = 'block';

  var suave = alts.map(function (v, i) {
    var suma = 0, n = 0;
    for (var k = i - 2; k <= i + 2; k++) {
      if (k >= 0 && k < alts.length) { suma += alts[k]; n++; }
    }
    return suma / n;
  });

  var dpr = window.devicePixelRatio || 1;
  var ancho = perfil.clientWidth, alto = perfil.clientHeight;
  perfil.width = ancho * dpr;
  perfil.height = alto * dpr;
  var ctx = perfil.getContext('2d');
  ctx.scale(dpr, dpr);

  var min = Math.min.apply(null, suave), max = Math.max.apply(null, suave);
  if (max - min < 10) { var medio = (max + min) / 2; min = medio - 5; max = medio + 5; }
  var izq = 46, der = 8, arr = 10, aba = 22;
  var total = dists[dists.length - 1] || 1;

  function px(m) { return izq + (m / total) * (ancho - izq - der); }
  function py(a) { return arr + (1 - (a - min) / (max - min)) * (alto - arr - aba); }

  ctx.beginPath();
  ctx.moveTo(px(dists[0]), alto - aba);
  suave.forEach(function (a, i) { ctx.lineTo(px(dists[i]), py(a)); });
  ctx.lineTo(px(dists[dists.length - 1]), alto - aba);
  ctx.fillStyle = 'rgba(233,30,140,0.25)';
  ctx.fill();

  ctx.beginPath();
  suave.forEach(function (a, i) {
    if (i === 0) ctx.moveTo(px(dists[i]), py(a));
    else ctx.lineTo(px(dists[i]), py(a));
  });
  ctx.strokeStyle = '#ff6fb5';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#a9a9b5';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(Math.round(max) + ' m', izq - 6, arr + 10);
  ctx.fillText(Math.round(min) + ' m', izq - 6, alto - aba);
  ctx.textAlign = 'left';
  ctx.fillText('0', izq, alto - 6);
  ctx.textAlign = 'right';
  ctx.fillText(formatoDistancia(total), ancho - der, alto - 6);
}

var abrirDetalleConPerfil = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConPerfil(r);
  dibujarPerfil(r);
};

/* ===== DISTANCIA RESTANTE EN LA RUTA QUE SIGUES ===== */
var cartelResta = document.createElement('div');
cartelResta.style.cssText = 'position:absolute;z-index:1000;top:160px;left:12px;padding:10px 14px;font-size:17px;font-weight:bold;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#ff6fb5;box-shadow:0 2px 8px rgba(0,0,0,.5);display:none;';
document.body.appendChild(cartelResta);

function ocultarResta() { cartelResta.style.display = 'none'; }

var nuevoPuntoConGuia = nuevoPunto;
nuevoPunto = function (pos) {
  nuevoPuntoConGuia(pos);
  try {
    if (estado !== 'grabando' || !lineaVista || guiaRuta !== lineaVista || guiaPts.length < 2) {
      ocultarResta();
      return;
    }
    var total = guiaCum[guiaCum.length - 1];
    var punto = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    var base = guiaPts[guiaSeg];
    var largo = guiaCum[guiaSeg + 1] - guiaCum[guiaSeg];
    var hecho = guiaCum[guiaSeg] + Math.min(distanciaEntre(base, punto), largo);
    var queda = Math.max(0, total - hecho);
    var porcentaje = Math.min(100, Math.round(hecho / total * 100));
    cartelResta.textContent = 'Quedan ' + formatoDistancia(queda) + ' · ' + porcentaje + '%';
    cartelResta.style.display = 'block';
  } catch (e) {}
};

btnPausar.addEventListener('click', ocultarResta);
btnTerminar.addEventListener('click', ocultarResta);
btnQuitarVista.addEventListener('click', ocultarResta);

/* ===== VIBRACIÓN EN LOS AVISOS ===== */
var decirSinVibrar = decir;
decir = function (texto) {
  try {
    if (navigator.vibrate) {
      if (texto.indexOf('derecha') > -1) navigator.vibrate([400]);
      else if (texto.indexOf('izquierda') > -1) navigator.vibrate([150, 120, 150]);
      else if (texto.indexOf('salido') > -1) navigator.vibrate([600, 150, 600]);
      else if (texto.indexOf('llegado') > -1) navigator.vibrate([100, 80, 100, 80, 300]);
    }
  } catch (e) {}
  decirSinVibrar(texto);
};

/* ===== PAUSA AUTOMÁTICA CUANDO TE PARAS ===== */
var SEGUNDOS_PARADO = 120;
var ultimoMovimiento = Date.now();

var nuevoPuntoSinPausa = nuevoPunto;
nuevoPunto = function (pos) {
  var antes = puntos.length;
  nuevoPuntoSinPausa(pos);
  // Con mala señal no se cuenta como estar parado
  if (puntos.length > antes || pos.coords.accuracy > 20) ultimoMovimiento = Date.now();
};

btnIniciar.addEventListener('click', function () { ultimoMovimiento = Date.now(); });

setInterval(function () {
  if (estado !== 'grabando') return;
  var parado = Date.now() - ultimoMovimiento;
  if (parado < SEGUNDOS_PARADO * 1000) return;
  pausar();
  // El rato parado no cuenta en el tiempo de la ruta
  acumulado = Math.max(0, acumulado - parado);
  actualizarPanel();
  guardarMeta();
  try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) {}
  decir('Grabación en pausa porque te has parado');
  avisar('Pausa automática: llevas parado ' + Math.round(parado / 60000) + ' min. Pulsa Reanudar para seguir.');
}, 5000);

/* ===== VELOCIDAD ACTUAL ===== */
var cartelVel = document.createElement('div');
cartelVel.style.cssText = 'position:absolute;z-index:1000;top:216px;left:12px;padding:10px 14px;font-size:17px;font-weight:bold;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#ff6fb5;box-shadow:0 2px 8px rgba(0,0,0,.5);display:none;';
document.body.appendChild(cartelVel);

var velSuave = null;
var velUltima = null;

function ocultarVel() {
  cartelVel.style.display = 'none';
  velSuave = null;
  velUltima = null;
}

var nuevoPuntoSinVel = nuevoPunto;
nuevoPunto = function (pos) {
  nuevoPuntoSinVel(pos);
  try {
    if (estado !== 'grabando') { ocultarVel(); return; }
    var c = pos.coords;
    var v = (typeof c.speed === 'number' && !isNaN(c.speed)) ? c.speed : null;
    if (v === null && velUltima) {
      var s = (pos.timestamp - velUltima.t) / 1000;
      if (s > 0) {
        v = distanciaEntre(velUltima, { lat: c.latitude, lng: c.longitude }) / s;
      }
    }
    velUltima = { lat: c.latitude, lng: c.longitude, t: pos.timestamp };
    if (v === null) return;
    velSuave = (velSuave === null) ? v : velSuave * 0.7 + v * 0.3;
    var kmh = velSuave * 3.6;
    var texto = kmh.toFixed(1) + ' km/h';
    if (kmh >= 1) {
      var ritmo = 60 / kmh;
      var min = Math.floor(ritmo);
      var seg = Math.round((ritmo - min) * 60);
      if (seg === 60) { min++; seg = 0; }
      texto += ' · ' + min + ':' + dosDigitos(seg) + ' min/km';
    }
    cartelVel.textContent = texto;
    cartelVel.style.display = 'block';
  } catch (e) {}
};

btnPausar.addEventListener('click', ocultarVel);
btnTerminar.addEventListener('click', ocultarVel);

/* ===== RESUMEN TOTAL EN LA LISTA ===== */
var cajaResumen = document.createElement('div');
cajaResumen.style.cssText = 'margin:12px 12px 0;padding:12px 14px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;font-size:16px;line-height:1.5;';
var barraFiltrosEl = document.getElementById('barraFiltros');
barraFiltrosEl.parentNode.insertBefore(cajaResumen, barraFiltrosEl);

function pintarResumen() {
  var hechas = 0, pendientes = 0, metros = 0, ms = 0, sube = 0, intentos = 0;
  todasLasRutas.forEach(function (r) {
    if (r.estado === 'hecha') {
      hechas++;
      metros += r.distancia || 0;
      ms += r.duracion || 0;
      if (typeof desnivel === 'function') {
        var d = desnivel(r);
        if (d) sube += d.sube;
      }
    } else {
      pendientes++;
    }
    (r.intentos || []).forEach(function (i) {
      intentos++;
      metros += i.distancia || 0;
      ms += i.duracion || 0;
    });
  });
  if (!todasLasRutas.length) { cajaResumen.style.display = 'none'; return; }
  cajaResumen.style.display = 'block';
  cajaResumen.textContent = '✅ ' + hechas + ' hechas · ⏳ ' + pendientes + ' pendientes' +
    (intentos ? ' · 🏁 ' + intentos + ' intentos' : '') + 
    '\n' + formatoDistancia(metros) + ' recorridos · ' + formatoTiempo(ms) +
    (sube ? ' · ↗ ' + sube + ' m' : '');
  cajaResumen.style.whiteSpace = 'pre-line';
}

var aplicarFiltrosOriginal = aplicarFiltros;
aplicarFiltros = function () {
  aplicarFiltrosOriginal();
  pintarResumen();
};

/* ===== ETIQUETAS ===== */ 
var etiquetaFiltro = '';

var etiquetaTitulo = document.createElement('label');
etiquetaTitulo.textContent = 'Etiquetas';
var cajaEtiquetas = document.createElement('div');
cajaEtiquetas.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;';
var filaNuevaEt = document.createElement('div');
filaNuevaEt.style.cssText = 'display:flex;gap:10px;';
var campoEt = document.createElement('input');
campoEt.type = 'text';
campoEt.maxLength = 20;
campoEt.placeholder = 'Ej: monte, playa, con niños';
campoEt.style.cssText = 'flex:1;min-width:0;box-sizing:border-box;padding:14px;font-size:17px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;';
var botonEt = document.createElement('button');
botonEt.type = 'button';
botonEt.className = 'boton gris';
botonEt.style.cssText = 'flex:0 0 auto;margin-top:0;width:auto;padding:14px 18px;';
botonEt.textContent = '+ Añadir';
filaNuevaEt.appendChild(campoEt);
filaNuevaEt.appendChild(botonEt);
listaIntentos.parentNode.insertBefore(etiquetaTitulo, listaIntentos);
listaIntentos.parentNode.insertBefore(cajaEtiquetas, listaIntentos);
listaIntentos.parentNode.insertBefore(filaNuevaEt, listaIntentos);

function guardarEtiquetas() {
  if (!rutaActual) return;
  var r = rutaActual;
  operacion('rutas', 'readwrite', function (s) { return s.put(r); })
    .catch(function () { detalleMsg.textContent = 'No he podido guardar las etiquetas.'; });
}

function pintarEtiquetas(r) {
  cajaEtiquetas.innerHTML = '';
  (r.etiquetas || []).forEach(function (e) {
    var chip = document.createElement('span');
    chip.style.cssText = 'display:inline-flex;align-items:center;gap:8px;padding:8px 12px;border-radius:20px;background:#e91e8c;color:#fff;font-size:16px;';
    chip.textContent = '#' + e;
    var x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.style.cssText = 'border:0;background:none;color:#fff;font-size:16px;padding:0;';
    x.addEventListener('click', function () {
      r.etiquetas.splice(r.etiquetas.indexOf(e), 1);
      pintarEtiquetas(r);
      guardarEtiquetas();
    });
    chip.appendChild(x);
    cajaEtiquetas.appendChild(chip);
  });
}

function anadirEtiqueta() {
  if (!rutaActual) return;
  var t = campoEt.value.trim().replace(/^#+/, '');
  if (!t) return;
  rutaActual.etiquetas = rutaActual.etiquetas || [];
  var repetida = rutaActual.etiquetas.some(function (e) { return e.toLowerCase() === t.toLowerCase(); });
  if (!repetida) rutaActual.etiquetas.push(t);
  campoEt.value = '';
  pintarEtiquetas(rutaActual);
  guardarEtiquetas();
}

botonEt.addEventListener('click', anadirEtiqueta);
campoEt.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') { e.preventDefault(); anadirEtiqueta(); }
});

var abrirDetalleConEtiquetas = abrirDetalle;
abrirDetalle = function (r) {
  abrirDetalleConEtiquetas(r);
  campoEt.value = '';
  pintarEtiquetas(r);
};

var resumenSinEtiquetas = resumenDeRuta;
resumenDeRuta = function (r) {
  var t = resumenSinEtiquetas(r);
  if (r.etiquetas && r.etiquetas.length) {
    t += ' · ' + r.etiquetas.map(function (e) { return '#' + e; }).join(' ');
  }
  return t;
};

/* Filtro por etiqueta en la lista */
var selEt = document.createElement('select');
selEt.style.cssText = 'box-sizing:border-box;width:100%;padding:14px;font-size:17px;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;margin-bottom:10px;';
selectorOrden.parentNode.insertBefore(selEt, selectorOrden.nextSibling);

function llenarEtiquetas() {
  var vistas = {};
  todasLasRutas.forEach(function (r) {
    (r.etiquetas || []).forEach(function (e) { vistas[e.toLowerCase()] = e; });
  });
  var claves = Object.keys(vistas).sort();
  if (etiquetaFiltro && !vistas[etiquetaFiltro]) etiquetaFiltro = '';
  selEt.innerHTML = '';
  var todas = document.createElement('option');
  todas.value = '';
  todas.textContent = 'Todas las etiquetas';
  selEt.appendChild(todas);
  claves.forEach(function (k) {
    var o = document.createElement('option');
    o.value = k;
    o.textContent = '#' + vistas[k];
    selEt.appendChild(o);
  });
  selEt.value = etiquetaFiltro;
  selEt.style.display = claves.length ? 'block' : 'none';
}

var dibujarListaSinEtiqueta = dibujarLista;
dibujarLista = function (rutas) {
  if (etiquetaFiltro) {
    rutas = rutas.filter(function (r) {
      return (r.etiquetas || []).some(function (e) { return e.toLowerCase() === etiquetaFiltro; });
    });
    if (!rutas.length) { mostrarTexto('Ninguna ruta tiene esa etiqueta.'); return; }
  }
  dibujarListaSinEtiqueta(rutas);
};

var aplicarFiltrosSinEtiqueta = aplicarFiltros;
aplicarFiltros = function () {
  llenarEtiquetas();
  aplicarFiltrosSinEtiqueta();
};

selEt.addEventListener('change', function () {
  etiquetaFiltro = selEt.value;
  aplicarFiltros();
});

/* Las etiquetas también se unen al cargar una copia de seguridad */
if (typeof fusionarRuta === 'function') {
  var fusionarSinEtiquetas = fusionarRuta;
  fusionarRuta = function (local, copia) {
    var cambio = fusionarSinEtiquetas(local, copia);
    var antes = (local.etiquetas || []).length;
    var unidas = unirListas(local.etiquetas, copia.etiquetas, function (x) { return x.toLowerCase(); });
    if (unidas.length !== antes) { local.etiquetas = unidas; cambio = true; }
    return cambio;
  };
}

/* ===== COMPARTIR UNA RUTA ===== */
var botonCompartir = document.createElement('button');
botonCompartir.type = 'button';
botonCompartir.className = 'boton gris';
botonCompartir.textContent = '📲 Compartir';
btnBorrarRuta.parentNode.insertBefore(botonCompartir, btnBorrarRuta);

botonCompartir.addEventListener('click', function () {
  if (!rutaActual) return;
  var r = rutaActual;
  var nombre = nombreDeRuta(r);
  var inicio = r.puntos[0];
  var texto = nombre + '\n' + formatoDistancia(r.distancia) +
    (r.duracion > 0 ? ' · ' + formatoTiempo(r.duracion) : '') +
    '\nhttps://www.openstreetmap.org/?mlat=' + inicio.lat + '&mlon=' + inicio.lng + '#map=16/' + inicio.lat + '/' + inicio.lng;

  if (!navigator.share) {
    detalleMsg.textContent = 'Este navegador no puede compartir. Usa Exportar GPX.';
    return;
  }

  var archivo = null;
  try {
    archivo = new File([crearGpx(r)], nombre.replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/ +/g, '-') + '.gpx', { type: 'application/gpx+xml' });
  } catch (e) {}

  var datos = { title: nombre, text: texto };
  if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    datos = { title: nombre, text: texto, files: [archivo] };
  }

  navigator.share(datos).catch(function (e) {
    if (e && e.name === 'AbortError') return;
    detalleMsg.textContent = 'No he podido compartir. Usa Exportar GPX.';
  });
});
    
/* ===== MENÚ DE HERRAMIENTAS DEL MAPA ===== */
function iconoSvg(trazos) {
  return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + trazos + '</svg>';
}

var ICONO_MENU = iconoSvg('<path d="M4 7h16M4 12h16M4 17h16"/>');
var ICONO_CERRAR = iconoSvg('<path d="M6 6l12 12M18 6L6 18"/>');
var ICONO_CAPAS = iconoSvg('<path d="M12 3L3 8l9 5 9-5-9-5z"/><path d="M3 13l9 5 9-5"/>');
var ICONO_UBIC = iconoSvg('<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>');
var ICONO_ZONA = iconoSvg('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>');
var ICONO_VOZ = iconoSvg('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>');
var ICONO_MIC = iconoSvg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
var ICONO_LUPA = iconoSvg('<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>');

[btnMapa, btnUbic, botonZona, botonVoz, botonMic, botonBuscar].forEach(function (b) {
  b.style.display = 'none';
});

var botonMenu = document.createElement('button');
botonMenu.type = 'button';
botonMenu.innerHTML = ICONO_MENU;
botonMenu.style.cssText = 'position:absolute;z-index:1200;top:160px;right:12px;width:48px;height:48px;display:flex;align-items:center;justify-content:center;border:2px solid #e91e8c;border-radius:14px;background:#26262d;color:#f2f2f5;box-shadow:0 2px 8px rgba(0,0,0,.5);padding:0;';
document.body.appendChild(botonMenu);

var panelHerr = document.createElement('div');
panelHerr.style.cssText = 'position:absolute;z-index:1200;top:216px;right:12px;min-width:250px;display:none;background:#26262d;border:2px solid #e91e8c;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.7);';
document.body.appendChild(panelHerr);

var FILAS_HERR = [
  { icono: ICONO_CAPAS, boton: btnMapa, texto: function () { return mapaActual === 'calles' ? 'Mapa de senderos' : 'Mapa de calles'; } },
  { icono: ICONO_UBIC, boton: btnUbic, texto: function () { return 'Mi ubicación'; } },
  { icono: ICONO_LUPA, boton: botonBuscar, texto: function () { return 'Buscar lugar'; } },
  { icono: ICONO_ZONA, boton: botonZona, texto: function () { return 'Guardar zona sin conexión'; } },
  { icono: ICONO_VOZ, boton: botonVoz, texto: function () { return guiaOn ? 'Silenciar guía de voz' : 'Activar guía de voz'; } },
  { icono: ICONO_MIC, boton: botonMic, texto: function () { return 'Mis audios de la guía'; } }
];

function pintarMenuHerr() {
  panelHerr.innerHTML = '';
  FILAS_HERR.forEach(function (f, i) {
    var fila = document.createElement('button');
    fila.type = 'button';
    fila.innerHTML = f.icono + '<span>' + f.texto() + '</span>';
    fila.style.cssText = 'display:flex;align-items:center;gap:14px;width:100%;padding:16px;font-size:16px;text-align:left;border:0;background:none;color:#f2f2f5;' + (i < FILAS_HERR.length - 1 ? 'border-bottom:1px solid #4a4a55;' : '');
    fila.addEventListener('click', function () {
      cerrarMenuHerr();
      f.boton.click();
    });
    panelHerr.appendChild(fila);
  });
}

function cerrarMenuHerr() {
  panelHerr.style.display = 'none';
  botonMenu.innerHTML = ICONO_MENU;
}

botonMenu.addEventListener('click', function () {
  if (panelHerr.style.display === 'block') { cerrarMenuHerr(); return; }
  pintarMenuHerr();
  panelHerr.style.display = 'block';
  botonMenu.innerHTML = ICONO_CERRAR;
});

document.addEventListener('click', function (e) {
  if (panelHerr.style.display !== 'block') return;
  if (panelHerr.contains(e.target) || botonMenu.contains(e.target)) return;
  cerrarMenuHerr();
});

/* ===== BOTONES SIN EMOJIS ===== */
var RE_EMOJI = /^[\p{Extended_Pictographic}\uFE0F\u200D\u2715]+\s*/u;

function limpiarBotones() {
  document.querySelectorAll('button').forEach(function (b) {
    if (b.closest('#estrellas')) return;
    var n = b.firstChild;
    if (!n || n.nodeType !== 3) return;
    var limpio = n.nodeValue.replace(RE_EMOJI, '');
    if (limpio && limpio !== n.nodeValue) n.nodeValue = limpio;
  });
}

btnRutas.querySelector('strong').innerHTML = ICONO_MENU;
limpiarBotones();
var temporizadorLimpieza = null;
new MutationObserver(function () {
  if (temporizadorLimpieza) return;
  temporizadorLimpieza = setTimeout(function () {
    temporizadorLimpieza = null;
    limpiarBotones();
  }, 500);
}).observe(document.body, { childList: true, subtree: true });

/* ===== TEXTOS SIN EMOJIS ===== */
function limpiarTexto(t) {
  return t
    .replace(/\u{1F3C6}\uFE0F?\s*/gu, 'Mejor · ')
    .replace(/\u{1F3C1}\uFE0F?\s*(\d+)\s*·\s*mejor/gu, '$1 intentos · mejor')
    .replace(/[\u2705\u23F3\u{1F3C1}]\uFE0F?\s*/gu, '');
}

function limpiarTextosEn(raiz) {
  var rec = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
  var nodo;
  while ((nodo = rec.nextNode())) {
    if (nodo.parentNode && nodo.parentNode.closest && nodo.parentNode.closest('button')) continue;
    var nuevo = limpiarTexto(nodo.nodeValue);
    if (nuevo !== nodo.nodeValue) nodo.nodeValue = nuevo;
  }
}

[pantallaRutas, pantallaDetalle].forEach(function (p) {
  limpiarTextosEn(p);
  new MutationObserver(function () { limpiarTextosEn(p); })
    .observe(p, { childList: true, subtree: true, characterData: true });
});

/* ===== LOTE: ESTILO COMPACTO, MENÚ CON RUTAS, ICONOS DE PUNTOS Y AUDIOS ===== */

/* --- Botones y recuadros más pequeños --- */
var estiloCompacto = document.createElement('style');
estiloCompacto.textContent = 
  'svg{flex-shrink:0;}' +
  '.boton{padding:12px 8px;font-size:16px;font-weight:600;border-radius:12px;}' +
  '#controles{gap:10px;bottom:16px;}' +
  '#panel{top:10px;right:70px;gap:10px;}' +
  '.dato{padding:6px 10px;border-width:1px;border-radius:12px;}' +
  '.dato span{font-size:11px;}' +
  '.dato strong{font-size:20px;}' +
  '#mensaje{top:68px;padding:10px;font-size:15px;}' +
  '#btnQuitarVista{bottom:76px !important;padding:10px !important;font-size:15px !important;}' +
  '#planBotones .boton{padding:10px 4px;font-size:14px;}' +
  '#contenidoDetalle .boton,#fin .boton,#recuperar .boton{margin-top:8px;}' +
  '.opcion{padding:10px 6px;font-size:15px;}';
document.head.appendChild(estiloCompacto);

botonPoiGrab.style.bottom = '126px';
botonPoiGrab.style.padding = '10px';
botonPoiGrab.style.fontSize = '15px';

/* --- Rutas dentro del menú único --- */
btnRutas.style.display = 'none';
var ICONO_LISTA = iconoSvg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>');
FILAS_HERR.unshift({ icono: ICONO_LISTA, boton: btnRutas, texto: function () { return 'Mis rutas'; } });

botonMenu.style.top = '10px';
botonMenu.style.width = '50px';
botonMenu.style.height = '50px';
panelHerr.style.top = '68px';

/* --- Iconos de línea en los puntos de interés --- */
var ICONOS_POI = {
  Fuente: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  Mirador: '<path d="M3 19l6-10 4 6 3-4 5 8H3z"/>',
  Peligro: '<path d="M12 3l10 18H2L12 3z"/><path d="M12 10v5M12 18v.5"/>',
  Aparcamiento: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/>',
  Comida: '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 3c-2 2-2.5 5-2.5 8H17v10"/>',
  Foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4V8z"/><circle cx="12" cy="13" r="3.5"/>',
  Descanso: '<path d="M3 20L12 4l9 16H3z"/><path d="M10 20l2-5 2 5"/>',
  Otro: '<path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'
};
var EMOJI_A_TIPO = { '💧': 'Fuente', '⛰': 'Mirador', '⚠': 'Peligro', '🅿': 'Aparcamiento', '🍴': 'Comida', '📷': 'Foto', '⛺': 'Descanso', '📌': 'Otro' };

TIPOS_POI = ['Fuente', 'Mirador', 'Peligro', 'Aparcamiento', 'Comida', 'Foto', 'Descanso', 'Otro'];

function tipoDePoi(p) {
  var i = String(p.icono || '').replace(/\uFE0F/g, '');
  if (ICONOS_POI[i]) return i;
  return EMOJI_A_TIPO[i] || 'Otro';
}

function nombrePoi(p) {
  return (p.nombre && p.nombre !== 'Punto') ? p.nombre : tipoDePoi(p);
}

function iconoPoi(clave, tam) {
  return '<svg width="' + tam + '" height="' + tam + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONOS_POI[clave] + '</svg>';
}

function marcaPoi(p) {
  return L.marker([p.lat, p.lng], {
    icon: L.divIcon({
      className: '',
      html: '<div style="width:32px;height:32px;border-radius:50%;background:#e91e8c;border:2px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.6)">' + iconoPoi(tipoDePoi(p), 18) + '</div>',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    })
  });
}

dibujarPois = function (r) {
  poiCapa.clearLayers();
  (r.pois || []).forEach(function (p) {
    var marca = marcaPoi(p).addTo(poiCapa);
    var cont = document.createElement('div');
    var t = document.createElement('strong');
    t.textContent = nombrePoi(p);
    cont.appendChild(t);
    if (p.nota) {
      var n = document.createElement('div');
      n.textContent = p.nota;
      cont.appendChild(n);
    }
    marca.bindPopup(cont);
  });
};

dibujarPoisGrab = function () {
  poiGrabCapa.clearLayers();
  poiGrabando.forEach(function (p) { marcaPoi(p).addTo(poiGrabCapa); });
};

pintarPois = function (r) {
  poiLista.innerHTML = '';
  (r.pois || []).forEach(function (p) {
    var fila = document.createElement('div');
    fila.className = 'intento-fila';
    var texto = document.createElement('span');
    texto.style.cssText = 'display:flex;align-items:center;gap:10px;min-width:0;';
    texto.innerHTML = iconoPoi(tipoDePoi(p), 20);
    var t = document.createElement('span');
    t.textContent = nombrePoi(p) + (p.nota ? ' · ' + p.nota : '');
    texto.appendChild(t);
    var borrar = document.createElement('button');
    borrar.type = 'button';
    borrar.textContent = '✕';
    borrar.addEventListener('click', function () {
      if (!confirm('¿Borrar este punto?')) return;
      r.pois.splice(r.pois.indexOf(p), 1);
      operacion('rutas', 'readwrite', function (s) { return s.put(r); })
        .then(function () { pintarPois(r); });
    });
    fila.appendChild(texto);
    fila.appendChild(borrar);
    poiLista.appendChild(fila);
  });
};

/* --- Pantalla de audios con el nuevo estilo --- */
var ICONO_ATRAS = iconoSvg('<path d="M15 5l-7 7 7 7"/>');
var ICONO_PLAY = iconoSvg('<path d="M7 4l13 8-13 8V4z"/>');
var ICONO_BORRAR = iconoSvg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>');

function botonLinea(icono, texto, peligro) {
  var b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = icono + '<span>' + texto + '</span>';
  b.style.cssText = 'display:inline-flex;align-items:center;gap:8px;padding:10px 14px;font-size:15px;border:1px solid ' +
    (peligro ? '#b3261e' : '#4a4a55') + ';border-radius:10px;background:none;color:' +
    (peligro ? '#ff8a80' : '#f2f2f5') + ';';
  return b;
}

panelAudio.style.padding = '0';

pintarPanelAudio = function () {
  panelAudio.innerHTML = '';

  var cab = document.createElement('div');
  cab.style.cssText = 'position:sticky;top:0;display:flex;align-items:center;gap:12px;padding:12px;background:#1a1a1f;border-bottom:1px solid #e91e8c;';
  var volver = botonLinea(ICONO_ATRAS, 'Mapa', false);
  volver.onclick = function () { panelAudio.style.display = 'none'; };
  var h = document.createElement('div');
  h.textContent = 'Audios de la guía';
  h.style.cssText = 'font-size:18px;font-weight:600;color:#ff6fb5;';
  cab.appendChild(volver);
  cab.appendChild(h);
  panelAudio.appendChild(cab);

  var intro = document.createElement('div');
  intro.textContent = 'Graba tu voz para cada aviso. Si no hay grabación, la guía usa la voz del móvil.';
  intro.style.cssText = 'padding:14px 14px 4px;font-size:14px;color:#a9a9b5;';
  panelAudio.appendChild(intro);

  var lista = document.createElement('div');
  lista.style.padding = '10px 12px';
  FRASES.forEach(function (f) {
    var tarjeta = document.createElement('div');
    tarjeta.style.cssText = 'background:#26262d;border:1px solid #4a4a55;border-radius:12px;padding:12px 14px;margin-bottom:10px;';

    var fila1 = document.createElement('div');
    fila1.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:10px;';
    var nombre = document.createElement('span');
    nombre.textContent = f[1];
    nombre.style.cssText = 'font-size:16px;';
    var etiqueta = document.createElement('span');
    etiqueta.textContent = audios[f[0]] ? 'Grabado' : 'Sin grabar';
    etiqueta.style.cssText = 'font-size:13px;color:' + (audios[f[0]] ? '#ff6fb5' : '#a9a9b5') + ';';
    fila1.appendChild(nombre);
    fila1.appendChild(etiqueta);

    var fila2 = document.createElement('div');
    fila2.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';
    var g = botonLinea(ICONO_MIC, audios[f[0]] ? 'Regrabar' : 'Grabar', false);
    g.onclick = function () { grabarAudio(f[0], g); };
    fila2.appendChild(g);
    if (audios[f[0]]) {
      var e = botonLinea(ICONO_PLAY, 'Escuchar', false);
      e.onclick = function () { sonar(audios[f[0]]); };
      var b = botonLinea(ICONO_BORRAR, 'Borrar', true);
      b.onclick = function () {
        delete audios[f[0]];
        operacionOriginal('meta', 'readwrite', function (s) { return s.delete('audio_' + f[0]); })
          .then(pintarPanelAudio);
      };
      fila2.appendChild(e);
      fila2.appendChild(b);
    }

    tarjeta.appendChild(fila1);
    tarjeta.appendChild(fila2);
    lista.appendChild(tarjeta);
  });
  panelAudio.appendChild(lista);
};

/* ===== LOTE: PANTALLAS DE RUTAS ORGANIZADAS ===== */
var ICONO_EDITAR = iconoSvg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>');
var ICONO_COMPARTIR = iconoSvg('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 11l7.6-4M8.2 13l7.6 4"/>');
var ICONO_MAPA = iconoSvg('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>');
var ICONO_META = iconoSvg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>');
var ICONO_SUBIR = iconoSvg('<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>');
var ICONO_FILTRO = iconoSvg('<path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/>');
var ICONO_HERR = iconoSvg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>');
var ICONO_MAS = iconoSvg('<path d="M12 5v14M5 12h14"/>');

function filaAccion(boton, icono, texto, peligro) {
  boton.className =  '';
  boton.type = 'button';
  boton.innerHTML = icono + '<span>' + texto + '</span>';
  boton.style.cssText = 'display:flex;align-items:center;gap:14px;width:100%;margin:0 0 8px;padding:14px;font-size:16px;text-align:left;border:1px solid ' +
    (peligro ? '#b3261e' : '#4a4a55') + ';border-radius:12px;background:#26262d;color:' +
    (peligro ? '#ff8a80' : '#f2f2f5') + ';';
}

/* ----- Detalle de la ruta con pestañas ----- */
var contDet = document.getElementById('contenidoDetalle');
var etiq = {};
Array.prototype.slice.call(contDet.querySelectorAll(':scope > label')).forEach(function (l) {
  etiq[l.textContent] = l;
});

var secciones = {};
var botonesPest = {};
var PESTANAS = [['resumen', 'Resumen'], ['datos', 'Datos'], ['notas', 'Notas y fotos'], ['puntos', 'Puntos'], ['intentos', 'Intentos'], ['mas', 'Más']];
var barraPest = document.createElement('div');
barraPest.style.cssText = 'display:flex;gap:8px;overflow-x:auto;margin-bottom:14px;padding-bottom:4px;';

function mostrarPestana(k) {
  Object.keys(secciones).forEach(function (n) {
    var on = n === k;
    secciones[n].style.display = on ? 'block' : 'none';
    botonesPest[n].style.background = on ? '#e91e8c' : 'none';
    botonesPest[n].style.color = on ? '#fff' : '#f2f2f5';
    botonesPest[n].style.borderColor = on ? '#e91e8c' : '#4a4a55';
  });
  pantallaDetalle.scrollTop = 0;
}

PESTANAS.forEach(function (p) {
  var s = document.createElement('div');
  s.style.display = 'none';
  secciones[p[0]] = s;
  var b = document.createElement('button');
  b.type = 'button';
  b.textContent = p[1];
  b.style.cssText = 'flex:0 0 auto;padding:10px 14px;font-size:15px;border:1px solid #4a4a55;border-radius:20px;background:none;color:#f2f2f5;white-space:nowrap;';
  b.addEventListener('click', function () { mostrarPestana(p[0]); });
  botonesPest[p[0]] = b;
  barraPest.appendChild(b);
});

function mover(sec, nodo) { if (nodo) secciones[sec].appendChild(nodo); }

var lineaResumen = document.createElement('div');
lineaResumen.style.cssText = 'margin-top:8px;font-size:15px;color:#ff6fb5;';

filaAccion(btnVerMapa, ICONO_MAPA, 'Ver en el mapa');
filaAccion(btnHacerRuta, ICONO_META, 'Hacer esta ruta');
btnVerMapa.style.marginTop = '16px';
filaAccion(botonFoto, iconoSvg(ICONOS_POI.Foto), 'Añadir fotos');
filaAccion(botonPoi, iconoSvg(ICONOS_POI.Otro), 'Añadir punto de interés');
filaAccion(botonEditar, ICONO_EDITAR, 'Editar recorrido');
filaAccion(botonCompartir, ICONO_COMPARTIR, 'Compartir');
if (typeof botonGpxExp !== 'undefined') filaAccion(botonGpxExp, ICONO_ZONA, 'Exportar GPX');
filaAccion(btnBorrarRuta, ICONO_BORRAR, 'Eliminar ruta', true);
btnBorrarRuta.style.marginTop = '16px';

mover('resumen', detalleDatos);
mover('resumen', lineaResumen);
mover('resumen', perfil);
mover('resumen', btnVerMapa);
mover('resumen', btnHacerRuta);

mover('datos', etiq['Nombre de la ruta']);
mover('datos', inputNombre);
mover('datos', etiq['Fecha']);
mover('datos', inputFecha);
mover('datos', etiq['Estado']);
mover('datos', opcionesEstado);
mover('datos', etiq['Valoración']);
mover('datos', contenedorEstrellas);
mover('datos', etiq['Dificultad']);
mover('datos', opcionesDificultad);
mover('datos', etiquetaTitulo);
mover('datos', cajaEtiquetas);
mover('datos', filaNuevaEt);
mover('datos', btnGuardarRuta);
btnGuardarRuta.style.marginTop = '18px';

mover('notas', etiquetaNotas);
mover('notas', campoNotas);
mover('notas', etiquetaFotos);
mover('notas', botonFoto);
mover('notas', archivoFoto);
mover('notas', galeria);

mover('puntos', etiquetaPoi);
mover('puntos', botonPoi);
mover('puntos', poiLista);

mover('intentos', listaIntentos);

mover('mas', botonEditar);
mover('mas', botonCompartir);
if (typeof botonGpxExp !== 'undefined') mover('mas', botonGpxExp);
mover('mas', btnBorrarRuta);

detalleMsg.style.margin = '0 0 10px';
contDet.insertBefore(barraPest, contDet.firstChild);
contDet.insertBefore(detalleMsg, barraPest.nextSibling);
PESTANAS.forEach(function (p) {contDet.appendChild(secciones[p[0]]); });
mostrarPestana('resumen');

var abrirDetalleSinPestanas = abrirDetalle;
abrirDetalle = function (r) {
  mostrarPestana('resumen');
  abrirDetalleSinPestanas(r);
  tituloDetalle.textContent = nombreDeRuta(r);
  lineaResumen.textContent = resumenDeRuta(r);
};

/* ----- Lista de rutas con secciones plegables ----- */
function acordeon(titulo, icono) {
  var cab = document.createElement('button');
  cab.type = 'button';
  cab.style.cssText = 'display:flex;align-items:center;gap:12px;width:100%;margin:0 0 8px;padding:14px;font-size:16px;text-align:left;border:1px solid #4a4a55;border-radius:12px;background:#26262d;color:#f2f2f5;';
  var cuerpo = document.createElement('div');
  cuerpo.style.cssText = 'display:none;margin-bottom:10px;';
  function pintar() {
    var abierto = cuerpo.style.display === 'block';
    cab.innerHTML = icono + '<span style="flex:1">' + titulo + '</span>' +
      iconoSvg(abierto ? '<path d="M6 15l6-6 6 6"/>' : '<path d="M6 9l6 6 6-6"/>');
  }
  cab.addEventListener('click', function () {
    cuerpo.style.display = cuerpo.style.display === 'block' ? 'none' : 'block';
    pintar();
  });
  pintar();
  return { cabecera: cab, cuerpo: cuerpo };
}

var cabRutas = document.getElementById('cabeceraRutas');
btnPlanificar.className = '';
btnPlanificar.innerHTML = ICONO_MAS + '<span>Planificar</span>';
btnPlanificar.style.cssText = 'margin-left:auto;display:inline-flex;align-items:center;gap:6px;padding:10px 12px;font-size:15px;font-weight:600;border:0;border-radius:10px;background:#e91e8c;color:#fff;';
cabRutas.appendChild(btnPlanificar);
cabRutas.querySelector('h1').style.fontSize = '18px';
[btnVolver, btnCerrarDetalle].forEach(function (b) {
  b.style.padding = '10px 12px';
  b.style.fontSize = '15px';
});

var acFiltros = acordeon('Filtros y orden', ICONO_FILTRO);
[filtroEstado, selectorOrden, selEt].forEach(function (x) {acFiltros.cuerpo.appendChild(x); });

var acHerr = acordeon('Copia de seguridad y herramientas', ICONO_HERR);
cajaResumen.style.margin = '0 0 10px';
acHerr.cuerpo.appendChild(cajaResumen);
filaAccion(btnExportar, ICONO_ZONA, 'Guardar copia de seguridad');
filaAccion(btnImportar, ICONO_SUBIR, 'Cargar copia de seguridad');
acHerr.cuerpo.appendChild(btnExportar);
acHerr.cuerpo.appendChild(btnImportar);
if(typeof botonGpxImp !== 'undefined') {
  filaAccion(botonGpxImp, ICONO_SUBIR, 'Importar GPX');
  acHerr.cuerpo.appendChild(botonGpxImp);
}
filaAccion(btnCrearPrueba, ICONO_MAS, 'Crear rutas de prueba');
filaAccion(btnBorrarPrueba, ICONO_BORRAR, 'Borrar rutas de prueba');
acHerr.cuerpo.appendChild(btnCrearPrueba);
acHerr.cuerpo.appendChild(btnBorrarPrueba);
msgCopia.style.cssText = 'font-size:15px;color:#ff6fb5;margin:4px 0 6px;';
acHerr.cuerpo.appendChild(msgCopia);

var barraF = document.getElementById('barraFiltros');
barraF.appendChild(acFiltros.cabecera);
barraF.appendChild(acFiltros.cuerpo);
barraF.appendChild(acHerr.cabecera);
barraF.appendChild(acHerr.cuerpo);

/* ===== PLANIFICADOR SIMPLIFICADO + MODO RÁPIDO ===== */
var ICONO_DESHACER = iconoSvg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>');
var ICONO_OK = iconoSvg('<path d="M5 12l5 5 9-10"/>');
var ICONO_RUTA = iconoSvg('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>');

document.getElementById('planBotones').style.display = 'none';
barraPlan.style.padding = '10px';
planInfo.style.cssText = 'margin:0;font-size:17px;font-weight:600;text-align:left;color:#ff6fb5;';
var planAyuda = document.createElement('div');
planAyuda.style.cssText = 'margin:2px 0 8px;font-size:13px;color:#a9a9b5;';
barraPlan.appendChild(planAyuda);

planActualizar = function () {
  planLinea.setLatLngs(planPuntos.map(function (p) { return [p.lat, p.lng]; }));
  planInfo.textContent = 'Distancia: ' + formatoDistancia(planDistancia());
};

var MODOS = [
  { clave: 'puntos', icono: iconoSvg(ICONOS_POI.Otro), texto: 'Puntos', ayuda: 'Toca el mapa para añadir puntos. Arrastra un punto para moverlo.' },
  { clave: 'mano', icono: ICONO_EDITAR, texto: 'A mano', ayuda: 'Apoya el dedo y sigue el camino. El mapa no se mueve.' },
  { clave: 'auto', icono: ICONO_RUTA, texto: 'Automático', ayuda: 'Toca puntos de control y calculo el camino a pie entre ellos.' }
];

var filaModos = document.createElement('div');
filaModos.style.cssText = 'display:flex;gap:8px;margin-bottom:8px;';
MODOS.forEach(function (m) {
  var b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = m.icono + '<span>' + m.texto + '</span>';
  b.style.cssText = 'flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;font-size:13px;border-radius:10px;';
  b.addEventListener('click', function () { elegirModo(m.clave); });
  m.boton = b;
  filaModos.appendChild(b);
});

function pintarModos() {
  var k = modoMano ? 'mano' : (modoAuto ? 'auto' : 'puntos');
  MODOS.forEach(function (m) {
    var on = m.clave === k;
    m.boton.style.border = '1px solid ' + (on ? '#e91e8c' : '#4a4a55');
    m.boton.style.background = on ? '#e91e8c' : 'none';
    m.boton.style.color = on ? '#fff' : '#f2f2f5';
    if (on) planAyuda.textContent = m.ayuda;
  });
}

function elegirModo(k) {
  if (k === 'puntos') {
    if (modoMano) activarMano(false);
    if (modoAuto) activarAuto(false);
  }
  if (k === 'mano' && !modoMano) activarMano(true);
  if (k === 'auto' && !modoAuto) activarAuto(true);
  pintarModos();
}

function botonBarra(icono, texto, clic, tipo) {
  var b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = icono + (texto ? '<span>' + texto + '</span>' : '');
  var color = tipo === 'primario' ? '#fff' : (tipo === 'peligro' ? '#ff8a80' : '#f2f2f5');
  var borde = tipo === 'primario' ? '#e91e8c' : (tipo === 'peligro' ? '#b3261e' : '#4a4a55');
  b.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;padding:12px 14px;font-size:15px;font-weight:600;border-radius:10px;border:1px solid ' + borde +
    ';background:' + (tipo === 'primario' ? '#e91e8c' : 'none') + ';color:' + color + ';' + (tipo === 'primario' ? 'flex:1;' : '');
  b.addEventListener('click', clic);
  return b;
}

var filaAcc = document.createElement('div');
filaAcc.style.cssText = 'display:flex;gap:8px;';
filaAcc.appendChild(botonBarra(ICONO_DESHACER, 'Deshacer', function () { btnPlanTrazo.click(); }));
filaAcc.appendChild(botonBarra(ICONO_BORRAR, '', function () { btnPlanVaciar.click(); }));
filaAcc.appendChild(botonBarra(ICONO_OK, 'Guardar', function () { btnPlanGuardar.click(); }, 'primario'));
filaAcc.appendChild(botonBarra(ICONO_CERRAR, '', function () { btnPlanCancelar.click(); }, 'peligro'));

barraPlan.appendChild(filaModos);
barraPlan.appendChild(filaAcc);
pintarModos();
btnPlanificar.addEventListener('click', function () { setTimeout(pintarModos, 50); });

/* --- Mapa sin efecto oscuro, para saber si el filtro es lo que va lento --- */
var rapido = false;
try { rapido = localStorage.getItem('rapido') === 'si'; } catch (e) {}
var estiloRapido = document.createElement('style');
document.head.appendChild(estiloRapido);
function aplicarRapido() {
  estiloRapido.textContent = rapido
    ? '.leaflet-tile-pane,#mapa.topo .leaflet-tile-pane{filter:none !important;}.leaflet-fade-anim .leaflet-tile{transition:none !important;}'
    : '';
}
aplicarRapido();
var botonRapido = document.createElement('button');
botonRapido.addEventListener('click', function () {
  rapido = !rapido;
  try { localStorage.setItem('rapido', rapido ? 'si' : 'no'); } catch (e) {}
  aplicarRapido();
});
FILAS_HERR.push({
  icono: iconoSvg('<path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z"/>'),
  boton: botonRapido,
  texto: function () { return rapido ? 'Volver al mapa oscuro' : 'Mapa sin efecto oscuro (más rápido)'; }
});

/* ===== AJUSTES: BARRA DEL PLANIFICADOR Y PANTALLAS DE RUTA COMPACTAS ===== */

/* --- Barra del planificador: que no se salga --- */
barraPlan.style.boxSizing = 'border-box';
filaAcc.style.gap = '6px';
Array.prototype.forEach.call(filaAcc.children, function (b, i) {
  b.style.boxSizing = 'border-box';
  b.style.minWidth = '0';
  b.style.padding = '11px 10px';
  b.style.fontSize = '14px';
  b.style.flex = (i === 2) ? '1 1 0' : '0 0 auto';
});

/* --- Pantallas de ruta: tamaño y estilo compacto --- */
var estiloDetalle = document.createElement('style');
estiloDetalle.textContent =
  '#contenidoDetalle{padding:12px !important;}' +
  '#detalleDatos{font-size:14px !important;margin-bottom:8px !important;}' +
  '#contenidoDetalle label{font-size:13px !important;color:#a9a9b5 !important;font-weight:500 !important;margin:14px 0 6px !important;}' +
  '#inputNombre,#inputFecha,#contenidoDetalle textarea,#contenidoDetalle input[type=text]{padding:11px 12px !important;font-size:15px !important;border:1px solid #4a4a55 !important;border-radius:10px !important;}' +
  '#contenidoDetalle textarea{min-height:90px !important;}' +
  '.opcion{padding:9px 6px !important;font-size:14px !important;font-weight:500 !important;border:1px solid #4a4a55 !important;border-radius:10px !important;}' +
  '.opcion.activa{border-color:#e91e8c !important;}' +
  '.estrellas button{font-size:28px !important;padding:2px 0 !important;}' +
  '.intento-fila{padding:10px 12px !important;font-size:14px !important;border:1px solid #4a4a55 !important;border-radius:10px !important;margin-bottom:8px !important;}' +
  '.intento-fila button{padding:6px 10px !important;font-size:14px !important;}' +
  '.intentos-titulo{font-size:15px !important;}' +
  '.intentos-vacio{font-size:14px !important;}' +
  '#contenidoDetalle span[style*="border-radius"]{padding:5px 10px !important;font-size:14px !important;}' +
  '#listaRutas{padding:10px !important;}' +
  '.ruta-tarjeta{padding:12px !important;border-width:1px !important;border-radius:12px !important;margin-bottom:10px !important;}' +
  '.ruta-tarjeta .fecha{font-size:16px !important;}' +
  '.ruta-tarjeta .datos,.ruta-tarjeta .subfecha{font-size:13px !important;}' +
  '.ruta-tarjeta .resumen{font-size:13px !important;}';
document.head.appendChild(estiloDetalle);

Object.keys(secciones).forEach(function (k) {
  Array.prototype.forEach.call(secciones[k].querySelectorAll('svg'), function (s) {
    s.setAttribute('width', '18');
    s.setAttribute('height', '18');
  });
  Array.prototype.forEach.call(secciones[k].querySelectorAll('button'), function (b) {
    if (b.closest('#estrellas') || b.closest('.fila-opciones') || b.closest('.intento-fila')) return;
    b.style.padding = '11px 12px';
    b.style.fontSize = '15px';
    b.style.borderRadius = '10px';
  });
});

/* ===== DIAGNÓSTICO DE RENDIMIENTO ===== */
function medirFps(cb) {
  var frames = 0, paso = 0, inicio = performance.now();
  function f() {
    frames++;
    mapa.panBy([(paso++ % 40 < 20) ? 20 : -20, 0], { animate: false });
    var t = performance.now() - inicio;
    if (t < 3000) requestAnimationFrame(f);
    else cb(Math.round(frames / (t / 1000)));
  }
  requestAnimationFrame(f);
}

var botonDiag = document.createElement('button');
botonDiag.addEventListener('click', function () {
  if (estado !== 'parado') { alert('Termina la grabación antes de medir.'); return; }
  var t0 = performance.now();
  operacionOriginal('rutas', 'readonly', function (s) { return s.getAll(); }).then(function (rutas) {
    var msLista = Math.round(performance.now() - t0);
    var fotos = 0, bytes = 0, pts = 0;
    rutas.forEach(function (r) {
      pts += (r.puntos || []).length;
      (r.fotos || []).forEach(function (f) { fotos++; bytes += f.img.length; });
    });
    var nav = performance.getEntriesByType('navigation')[0];
    var carga = nav ? Math.round(nav.loadEventEnd) : 0;
    var estabaRapido = rapido;

    alert('Midiendo el mapa durante 6 segundos. No toques la pantalla.');
    medirFps(function (fpsA) {
      rapido = !estabaRapido;
      aplicarRapido();
      setTimeout(function () {
        medirFps(function (fpsB) {
          rapido = estabaRapido;
          aplicarRapido();
          var conEfecto = estabaRapido ? fpsB : fpsA;
          var sinEfecto = estabaRapido ? fpsA : fpsB;
          alert(
            'Rutas: ' + rutas.length + '\n' +
            'Puntos GPS en total: ' + pts + '\n' +
            'Fotos: ' + fotos + ' (' + (bytes / 1048576).toFixed(1) + ' MB)\n' +
            'Leer todas las rutas: ' + msLista + ' ms\n' +
            'Carga de la app: ' + carga + ' ms\n' +
            'Fluidez del mapa con efecto oscuro: ' + conEfecto + ' fps\n' +
            'Fluidez del mapa sin efecto oscuro: ' + sinEfecto + ' fps'
          );
        });
      }, 500);
    });
  }).catch(function () { alert('No he podido medir.'); });
});

FILAS_HERR.push({
  icono: iconoSvg('<path d="M3 17l5-6 4 4 8-10"/><path d="M3 21h18"/>'),
  boton: botonDiag,
  texto: function () { return 'Medir rendimiento'; }
});

/* ===== TOQUES: LOS ICONOS NO CAPTAN EL TOQUE ===== */
var estiloToques = document.createElement('style');
estiloToques.textContent = 'button svg{pointer-events:none;}';
document.head.appendChild(estiloToques);

/* ===== LIMPIAR LA LÍNEA ROSA AL GUARDAR + DIAGNÓSTICO DE LA GUÍA ===== */
function limpiarTrasGuardar() {
  setTimeout(function () {
    if (estado !== 'parado') return;
    linea.setLatLngs([]);
    if (yo) { mapa.removeLayer(yo); yo = null; }
    ubicarme(true);
  }, 400);
}
btnGuardar.addEventListener('click', limpiarTrasGuardar);
btnGuardarIntento.addEventListener('click', limpiarTrasGuardar);

var cartelGuia = document.createElement('div');
cartelGuia.style.cssText = 'position:absolute;z-index:1000;top:272px;left:12px;padding:8px 12px;font-size:14px;border:1px solid #4a4a55;border-radius:10px;background:#26262d;color:#a9a9b5;display:none;';
document.body.appendChild(cartelGuia);

var nuevoPuntoConDiag = nuevoPunto;
nuevoPunto = function (pos) {
  nuevoPuntoConDiag(pos);
  try {
    if (estado !== 'grabando') { cartelGuia.style.display = 'none'; return; }
    var t;
    if (!lineaVista) t = 'Guía: no hay ruta amarilla en el mapa';
    else if (!guiaOn) t = 'Guía: voz silenciada';
    else if (pos.coords.accuracy > 30) t = 'Guía: señal débil (±' + Math.round(pos.coords.accuracy) + ' m)';
    else if (guiaRuta !== lineaVista) t = 'Guía: preparando';
    else t = 'Guía activa · ' + guiaGiros.length + ' giros en la ruta';
    cartelGuia.textContent = t;
    cartelGuia.style.display = 'block';
  } catch (e) {}
};
btnPausar.addEventListener('click', function () { cartelGuia.style.display = 'none'; });
btnTerminar.addEventListener('click', function () { cartelGuia.style.display = 'none'; });

/* ===== PROBAR LA GUÍA EN CASA ===== */
var simulando = false;
var simInterrumpida = false;
var botonSim = document.createElement('button');

btnIniciar.addEventListener('click', function () { simInterrumpida = true; });

botonSim.addEventListener('click', function () {
  if (simulando) { simulando = false; return; }
  if (!lineaVista) { avisar('Primero abre una ruta y pulsa Hacer esta ruta.'); return; }
  if (estado !== 'parado') { avisar('Termina la grabación antes de probar.'); return; }

  var pts = lineaVista.getLatLngs();
  var camino = [];
  for (var i = 1; i < pts.length; i++) {
    var d = distanciaEntre(pts[i - 1], pts[i]);
    var pasos = Math.max(1, Math.round(d / 10));
    for (var k = 0; k < pasos; k++) {
      camino.push({
        latitude: pts[i - 1].lat + (pts[i].lat - pts[i - 1].lat) * k / pasos,
        longitude: pts[i - 1].lng + (pts[i].lng - pts[i - 1].lng) * k / pasos,
        accuracy: 5
      });
    }
  }

  guiaRuta = null;
  simInterrumpida = false;
  simulando = true;
  estado = 'grabando';
  decir('Simulación de la guía');

  var n = 0;
  var reloj = setInterval(function () {
    ultimoMovimiento = Date.now();
    if (!simulando || n >= camino.length) {
      clearInterval(reloj);
      simulando = false;
      if (!simInterrumpida) estado = 'parado';
      avisar('Simulación terminada. Giros detectados: ' + guiaGiros.length);
      return;
    }
    try { guiar(camino[n++]); } catch (e) { avisar('Error en la guía: ' + e.message); }
  }, 500);
});

FILAS_HERR.push({
  icono: iconoSvg('<path d="M7 4l13 8-13 8V4z"/>'),
  boton: botonSim,
  texto: function () { return simulando ? 'Parar simulación' : 'Probar guía en casa'; }
});

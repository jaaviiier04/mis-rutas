/* ===== DÓNDE ESTOY (sin iniciar ninguna ruta) ===== */
var btnUbic = document.getElementById('btnUbic');
var marcaAqui = null;
var circuloAqui = null;

function quitarAqui() {
  if (marcaAqui) { mapa.removeLayer(marcaAqui); marcaAqui = null; }
  if (circuloAqui) { mapa.removeLayer(circuloAqui); circuloAqui = null; }
}

function mostrarAqui(pos, zoom) {
  var ll = [pos.coords.latitude, pos.coords.longitude];
  quitarAqui();
  circuloAqui = L.circle(ll, {
    radius: pos.coords.accuracy, color: '#4dd0e1', weight: 1, fillOpacity: 0.12
  }).addTo(mapa);
  marcaAqui = L.circleMarker(ll, {
    radius: 8, color: '#ffffff', weight: 3, fillColor: '#4dd0e1', fillOpacity: 1
  }).addTo(mapa);
  mapa.setView(ll, zoom);
}

function ubicarme(alAbrir) {
  if (!navigator.geolocation) {
    if (!alAbrir) avisar('Tu navegador no permite usar el GPS.');
    return;
  }
  if (!alAbrir) avisar('Buscando tu ubicación…');

  navigator.geolocation.getCurrentPosition(function (pos) {
    // Al abrir la app, no tocamos el mapa si ya estás grabando o viendo una ruta
    if (alAbrir && (estado !== 'parado' || lineaVista)) return;
    mostrarAqui(pos, Math.max(mapa.getZoom(), 16));
    if (!alAbrir) ocultarAviso();
  }, function (err) {
    if (alAbrir) return; // al abrir, fallar en silencio
    if (err.code === 1) {
      avisar('No tengo permiso para usar tu ubicación. Actívalo en los permisos del sitio en Chrome.');
    } else {
      avisar('No he podido saber dónde estás. Prueba en un sitio con mejor señal.');
    }
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}

btnUbic.addEventListener('click', function () { ubicarme(false); });
// Al empezar a grabar, el punto rosa de la grabación sustituye a este
btnIniciar.addEventListener('click', quitarAqui);

ubicarme(true);

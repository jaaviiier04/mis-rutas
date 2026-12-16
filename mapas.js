/* ===== CAMBIAR ENTRE MAPA DE CALLES Y DE SENDEROS ===== */
var btnMapa = document.getElementById('btnMapa');

// Mapa de senderos: caminos, curvas de nivel y relieve
var capaTopo = L.tileLayer('https://tile.opentopomap.org/{z}/{x}/{y}.png', {
  maxNativeZoom: 17,
  maxZoom: 19,
  attribution: '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)'
});

var mapaActual = 'calles';

function cambiarMapa() {
  if (mapaActual === 'calles') {
    mapa.removeLayer(capaOSM);
    capaTopo.addTo(mapa);
    mapaActual = 'senderos';
    btnMapa.textContent = '🏙 Calles';
  } else {
    mapa.removeLayer(capaTopo);
    capaOSM.addTo(mapa);
    mapaActual = 'calles';
    btnMapa.textContent = '⛰ Senderos';
  }
}

btnMapa.addEventListener('click', cambiarMapa);

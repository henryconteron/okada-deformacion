/* Proyección local (km) alrededor de un origen, con los radios de curvatura
   del elipsoide WGS84 en la latitud del origen. Error menor que 0.5 % hasta
   unos 300 km del origen en latitudes ecuatoriales. */
(function (root) {
  "use strict";
  var A = 6378.137, E2 = 0.00669437999014;   // km, WGS84
  function radios(lat0) {
    var s = Math.sin(lat0 * Math.PI / 180), w = 1 - E2 * s * s;
    return { M: A * (1 - E2) / Math.pow(w, 1.5), N: A / Math.sqrt(w) };
  }
  function Proyeccion(lon0, lat0) {
    var r = radios(lat0), c = Math.cos(lat0 * Math.PI / 180), k = Math.PI / 180;
    return {
      lon0: lon0, lat0: lat0,
      aKm: function (lon, lat) { return [(lon - lon0) * k * r.N * c, (lat - lat0) * k * r.M]; },
      aGeo: function (e, n) { return [lon0 + e / (k * r.N * c), lat0 + n / (k * r.M)]; }
    };
  }
  /* Azimut (°) y distancia (km) entre dos puntos, en la proyección de su punto medio. */
  function rumboDistancia(lon1, lat1, lon2, lat2) {
    var p = Proyeccion((lon1 + lon2) / 2, (lat1 + lat2) / 2);
    var a = p.aKm(lon1, lat1), b = p.aKm(lon2, lat2);
    var de = b[0] - a[0], dn = b[1] - a[1];
    return { az: ((Math.atan2(de, dn) * 180 / Math.PI) + 360) % 360, d: Math.hypot(de, dn) };
  }
  var api = { Proyeccion: Proyeccion, rumboDistancia: rumboDistancia };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GEO = api;
})(this);

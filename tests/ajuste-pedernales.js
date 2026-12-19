/* Validación con el sismo de Pedernales (16 abr 2016, Mw 7.8).
   Datos: 17 desplazamientos GNSS de la tabla 1 de Béjar-Pizarro et al. (2018).
   a) Modelo directo con la geometría publicada (sin ajuste).
   b) Ajuste con rumbo, largo y profundidades de Nocquet et al. (2017) fijos.
   c) Ajuste con los nueve parámetros libres.
   Uso: node tests/ajuste-pedernales.js */
"use strict";
var path = require("path");
var O = require(path.join(__dirname, "../js/okada.js"));
var G = require(path.join(__dirname, "../js/geo.js"));
var MO = require(path.join(__dirname, "../js/modelo.js"));
var D = require(path.join(__dirname, "../data/pedernales_gnss_bejar2018.json"));

var NU = 0.25, MU = 3e10;
var P = G.Proyeccion(-80.0, 0.0);
var obs = D.estaciones.map(function (s) {
  return { id: s[0], lon: s[1], lat: s[2], e: s[3] / 1000, n: s[4] / 1000, u: s[5] / 1000,
           se: Math.max(s[6], 5) / 1000, sn: Math.max(s[7], 5) / 1000, su: Math.max(s[8], 10) / 1000 };
});
var est = obs.map(function (o) { var xy = P.aKm(o.lon, o.lat); return { e: xy[0], n: xy[1], o: [o.e, o.n, o.u], s: [o.se, o.sn, o.su] }; });

// x: [lon0, lat0, ztop, rumbo, buz, L, W, rake, slip]
function fallaKm(x) { var en = P.aKm(x[0], x[1]); return { e0: en[0], n0: en[1], ztop: x[2], rumbo: x[3], buz: x[4], L: x[5], W: x[6], rake: x[7], slip: x[8], apertura: 0 }; }
var LIM = [[-81.5, -79.5], [-1.5, 1.5], [0, 40], [0, 60], [5, 40], [20, 250], [10, 150], [60, 180], [0.1, 15]];
function chi2(x) {
  for (var i = 0; i < x.length; i++) if (x[i] < LIM[i][0] || x[i] > LIM[i][1]) return 1e30;
  var f = fallaKm(x), c = 0;
  est.forEach(function (s) {
    var u = O.desplazamiento(s.e, s.n, f, NU);
    for (var j = 0; j < 3; j++) { var r = (u[j] - s.o[j]) / s.s[j]; c += r * r; }
  });
  return c;
}
function nelderMead(fn, x0, paso, it) {
  var n = x0.length, s = [x0.slice()], i, j;
  for (i = 0; i < n; i++) { var y = x0.slice(); y[i] += paso[i]; s.push(y); }
  var v = s.map(fn);
  for (var t = 0; t < it; t++) {
    var o = v.map(function (_, k) { return k; }).sort(function (a, b) { return v[a] - v[b]; });
    s = o.map(function (k) { return s[k]; }); v = o.map(function (k) { return v[k]; });
    var c = new Array(n).fill(0);
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) c[j] += s[i][j] / n;
    var xr = c.map(function (cj, k) { return 2 * cj - s[n][k]; }), fr = fn(xr);
    if (fr < v[0]) {
      var xe = c.map(function (cj, k) { return 3 * cj - 2 * s[n][k]; }), fe = fn(xe);
      if (fe < fr) { s[n] = xe; v[n] = fe; } else { s[n] = xr; v[n] = fr; }
    } else if (fr < v[n - 1]) { s[n] = xr; v[n] = fr; }
    else {
      var xc = c.map(function (cj, k) { return (cj + s[n][k]) / 2; }), fc = fn(xc);
      if (fc < v[n]) { s[n] = xc; v[n] = fc; }
      else for (i = 1; i <= n; i++) { s[i] = s[i].map(function (sk, k) { return (s[0][k] + sk) / 2; }); v[i] = fn(s[i]); }
    }
  }
  var b = v.indexOf(Math.min.apply(null, v));
  return { x: s[b], f: v[b] };
}
function optimizar(fn, inicios, paso) {
  var mejor = null;
  inicios.forEach(function (x0) {
    var r = { x: x0 };
    for (var k = 0; k < 6; k++) r = nelderMead(fn, r.x, paso, 3000);
    if (!mejor || r.f < mejor.f) mejor = r;
  });
  return mejor;
}
function resumen(x) {
  var f = fallaKm(x), m0 = O.momento(f, MU), sr = [0, 0, 0], sres = 0, sobs = 0;
  est.forEach(function (s) {
    var u = O.desplazamiento(s.e, s.n, f, NU);
    for (var k = 0; k < 3; k++) { sr[k] += Math.pow(u[k] - s.o[k], 2); sres += Math.pow(u[k] - s.o[k], 2); sobs += s.o[k] * s.o[k]; }
  });
  var peec = O.desplazamiento(est[10].e, est[10].n, f, NU);
  return { lon0: x[0], lat0: x[1], ztop: x[2], rumbo: x[3], buz: x[4], L: x[5], W: x[6], rake: x[7], slip: x[8],
           M0: m0, Mw: O.mwDeM0(m0), rms_mm: sr.map(function (v) { return Math.sqrt(v / est.length) * 1000; }),
           vr: 1 - sres / sobs, PEEC_mm: peec.map(function (v) { return v * 1000; }) };
}

// a) Geometría publicada, sin ajuste. Techo de la placa en Slab2 (Hayes et al., 2018): entre las
//    curvas de 20 y 40 km, rumbo 20.5° y buzamiento 23.4° (ajuste de recta a la curva de 20 km entre
//    0.6° S y 0.4° N); la curva de 20 km pasa por (−80.471, −0.1). Deslizamiento entre 15 y 30 km y
//    a lo largo de 100 km (Nocquet et al., 2017), centrado en 0.1° S; rake 122°; M0 = 5.4e20 N·m, μ = 30 GPa.
var A = { rumbo: 20.5, buz: 23.4, ztop: 15, L: 100, rake: 122 };
A.W = (30 - A.ztop) / Math.sin(A.buz * Math.PI / 180);
(function () {
  var Q = G.Proyeccion(-80.471, -0.1), sube = (20 - A.ztop) / Math.tan(A.buz * Math.PI / 180), az = (A.rumbo - 90) * Math.PI / 180;
  var g = Q.aGeo(sube * Math.sin(az), sube * Math.cos(az));
  A.lon0 = g[0]; A.lat0 = g[1];
})();
A.slip = 5.4e20 / (MU * A.L * 1e3 * A.W * 1e3);
var a = resumen([A.lon0, A.lat0, A.ztop, A.rumbo, A.buz, A.L, A.W, A.rake, A.slip]);

// b) Rumbo 26°, largo 100 km y profundidades 15–30 km fijos (Nocquet et al., 2017).
function xb(y) { var W = 15 / Math.sin(y[2] * Math.PI / 180); return [y[0], y[1], 15, 26, y[2], 100, W, y[3], y[4]]; }
var rb = optimizar(function (y) { return (y[2] < 5 || y[2] > 40) ? 1e30 : chi2(xb(y)); },
  [[-80.2, 0, 20, 122, 4], [-80.0, -0.3, 15, 110, 3], [-80.4, 0.3, 25, 130, 5]], [0.1, 0.1, 3, 10, 1]);
var b = resumen(xb(rb.x));

// c) Nueve parámetros libres.
var rc = optimizar(chi2, [[-80.3, 0.0, 15, 26, 20, 100, 40, 122, 4], [-80.2, 0.3, 10, 20, 15, 150, 60, 110, 3],
  [-80.4, -0.3, 20, 35, 25, 80, 30, 130, 6]], [0.1, 0.1, 3, 5, 3, 20, 10, 10, 1]);
var c = resumen(rc.x);

var salida = { directo: a, geometria_publicada: b, libre: c };
if (require.main === module) {
  function linea(t, r) {
    console.log(t + ": Mw " + r.Mw.toFixed(2) + ", M0 " + r.M0.toExponential(2) + " N·m, rake " + r.rake.toFixed(0) + "°, buz " + r.buz.toFixed(1) +
      "°, L " + r.L.toFixed(0) + " km, W " + r.W.toFixed(0) + " km, techo " + r.ztop.toFixed(1) + " km; RMS E/N/U " +
      r.rms_mm.map(function (v) { return v.toFixed(1); }).join("/") + " mm; reducción de varianza " + (100 * r.vr).toFixed(0) +
      " %; PEEC " + r.PEEC_mm.map(function (v) { return v.toFixed(0); }).join("/") + " mm (obs. −693/−84/−175)");
  }
  linea("a) directo, geometría publicada", a);
  linea("b) ajuste con geometría publicada", b);
  linea("c) ajuste libre", c);
}
module.exports = salida;

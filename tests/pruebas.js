/* Pruebas del modelador de deformación. Uso: node tests/pruebas.js */
"use strict";
var path = require("path");
var O = require(path.join(__dirname, "../js/okada.js"));
var G = require(path.join(__dirname, "../js/geo.js"));
var MO = require(path.join(__dirname, "../js/modelo.js"));
var REF = require(path.join(__dirname, "referencias.json"));

var total = 0, fallas = 0;
function ok(cond, msg) { total++; if (!cond) { fallas++; console.log("FALLA: " + msg); } }
function cerca(a, b, tol, msg) { ok(Math.abs(a - b) <= tol, msg + " (" + a + " vs " + b + ")"); }
function cuatroCifras(v, ref, msg) {
  if (ref === 0) { ok(Math.abs(v) < 5e-7, msg + " (" + v + " vs 0)"); return; }
  var r = +v.toPrecision(4);
  ok(Math.abs(r - ref) <= Math.abs(ref) * 1e-9, msg + " (" + v.toPrecision(4) + " vs " + ref + ")");
}

// ---------------------------------------------------------------- 1. Tabla 2 de Okada (1985)
// Columnas: ux, uy, uz, dux/dx, dux/dy, duy/dx, duy/dy, duz/dx, duz/dy. L = 3, W = 2, μ = λ.
var TABLA2 = [
  { caso: "2 rumbo", x: 2, y: 3, d: 4, dip: 70, U: [1, 0, 0], v: [-8.689E-3, -4.298E-3, -2.747E-3, -1.220E-3, +2.470E-4, -8.191E-3, -5.814E-4, -5.175E-3, +2.945E-4] },
  { caso: "2 buzamiento", x: 2, y: 3, d: 4, dip: 70, U: [0, 1, 0], v: [-4.682E-3, -3.527E-2, -3.564E-2, -8.867E-3, -1.519E-4, +4.057E-3, -1.035E-2, +4.088E-3, +2.626E-3] },
  { caso: "2 apertura", x: 2, y: 3, d: 4, dip: 70, U: [0, 0, 1], v: [-2.660E-4, +1.056E-2, +3.214E-3, -5.655E-4, +1.993E-3, -1.066E-3, +1.230E-2, -3.730E-4, +1.040E-2] },
  { caso: "3 rumbo", x: 0, y: 0, d: 4, dip: 90, U: [1, 0, 0], v: [0, +5.253E-3, 0, 0, -1.864E-2, -2.325E-3, 0, 0, +2.289E-2] },
  { caso: "3 buzamiento", x: 0, y: 0, d: 4, dip: 90, U: [0, 1, 0], v: [0, 0, 0, 0, +2.748E-2, 0, 0, 0, -7.166E-2] },
  { caso: "3 apertura", x: 0, y: 0, d: 4, dip: 90, U: [0, 0, 1], v: [+1.223E-2, 0, -1.606E-2, -4.182E-3, 0, 0, -2.325E-3, -9.146E-3, 0] }
];
TABLA2.forEach(function (t) {
  function u(x, y) { return O.okada85(x, y, t.d, t.dip, 3, 2, t.U[0], t.U[1], t.U[2], 0.25); }
  var c = u(t.x, t.y);
  ["ux", "uy", "uz"].forEach(function (n, k) { cuatroCifras(c[k], t.v[k], "Tabla 2, caso " + t.caso + ", " + n); });
  var h = 1e-5, dx1 = u(t.x + h, t.y), dx0 = u(t.x - h, t.y), dy1 = u(t.x, t.y + h), dy0 = u(t.x, t.y - h);
  var der = [(dx1[0] - dx0[0]) / (2 * h), (dy1[0] - dy0[0]) / (2 * h), (dx1[1] - dx0[1]) / (2 * h), (dy1[1] - dy0[1]) / (2 * h),
             (dx1[2] - dx0[2]) / (2 * h), (dy1[2] - dy0[2]) / (2 * h)];
  ["dux/dx", "dux/dy", "duy/dx", "duy/dy", "duz/dx", "duz/dy"].forEach(function (n, k) {
    var ref = t.v[3 + k];
    if (ref === 0) ok(Math.abs(der[k]) < 1e-6, "Tabla 2, caso " + t.caso + ", " + n + " (" + der[k] + " vs 0)");
    else ok(Math.abs(der[k] - ref) <= 0.5e-3 * Math.abs(ref) + 1e-8, "Tabla 2, caso " + t.caso + ", " + n + " (" + der[k].toPrecision(4) + " vs " + ref + ")");
  });
});

// ---------------------------------------------------------------- 2. DC3D (Okada 1992) y dislocaciones triangulares
var maxDC = 0, maxTDE = 0, maxDCv = 0;
REF.casos.forEach(function (c, i) {
  var umax = 0;
  c.dc3d.forEach(function (u) { u.forEach(function (v) { umax = Math.max(umax, Math.abs(v)); }); });
  c.puntos.forEach(function (p, j) {
    var u = O.desplazamiento(p[0], p[1], c.falla, c.nu);
    for (var k = 0; k < 3; k++) {
      var dDC = Math.abs(u[k] - c.dc3d[j][k]) / umax, dT = Math.abs(u[k] - c.tde[j][k]) / umax;
      if (c.falla.buz < 90) maxDC = Math.max(maxDC, dDC); else maxDCv = Math.max(maxDCv, dDC);
      maxTDE = Math.max(maxTDE, dT);
    }
  });
});
ok(maxDC < 1e-6, "DC3D (pyrocko), buzamiento < 90°: diferencia relativa máxima " + maxDC.toExponential(2));
ok(maxTDE < 2e-6, "Dislocaciones triangulares (cutde): diferencia relativa máxima " + maxTDE.toExponential(2));
ok(maxDCv < 1e-3, "DC3D (pyrocko), buzamiento = 90°: diferencia relativa máxima " + maxDCv.toExponential(2));

// ---------------------------------------------------------------- 3. Propiedades físicas
// Falla vertical de rumbo: vertical antisimétrico respecto de la traza y del punto medio.
var fv = { e0: 0, n0: 0, ztop: 1, rumbo: 0, buz: 90, L: 20, W: 10, rake: 0, slip: 1, apertura: 0 };
var a1 = O.desplazamiento(3, 4, fv, 0.25), a2 = O.desplazamiento(-3, 4, fv, 0.25), a3 = O.desplazamiento(3, -4, fv, 0.25);
cerca(a1[2], -a2[2], 1e-12, "Rumbo vertical: uz antisimétrico a través de la falla");
cerca(a1[2], -a3[2], 1e-12, "Rumbo vertical: uz antisimétrico respecto del punto medio");
cerca(a1[1], a2[1] * -1, 1e-12, "Rumbo vertical: uN cambia de signo a través de la falla");
// Sinestral (rake 0), rumbo N: el bloque del este (colgante) va al norte y el del oeste al sur,
// así que, mirando a través de la falla, el bloque de enfrente se mueve hacia la izquierda.
var fs0 = Object.assign({}, fv, { ztop: 0 });
ok(O.desplazamiento(1, 0, fs0, 0.25)[1] > 0 && O.desplazamiento(-1, 0, fs0, 0.25)[1] < 0, "Sinestral: el bloque del este va al norte y el del oeste al sur");
var fs1 = Object.assign({}, fv, { ztop: 0, rake: 180 });
ok(O.desplazamiento(1, 0, fs1, 0.25)[1] < 0 && O.desplazamiento(-1, 0, fs1, 0.25)[1] > 0, "Dextral: el bloque del este va al sur y el del oeste al norte");
// Inversa: levanta el bloque colgante (lado derecho del rumbo).
var fi = { e0: 0, n0: 0, ztop: 0.5, rumbo: 0, buz: 45, L: 20, W: 10, rake: 90, slip: 1, apertura: 0 };
ok(O.desplazamiento(3, 0, fi, 0.25)[2] > 0, "Inversa: se levanta el bloque colgante");
ok(O.desplazamiento(3, 0, Object.assign({}, fi, { rake: -90 }), 0.25)[2] < 0, "Normal: se hunde el bloque colgante");
// Linealidad y superposición.
var u1 = O.desplazamiento(5, 7, fi, 0.25), u2 = O.desplazamiento(5, 7, Object.assign({}, fi, { slip: 2.5 }), 0.25);
cerca(u2[2], 2.5 * u1[2], 1e-14, "El desplazamiento es lineal en el deslizamiento");
var dos = [Object.assign({}, fi, { L: 10, e0: 0, n0: -5 }), Object.assign({}, fi, { L: 10, e0: 0, n0: 5 })];
var us = O.desplazamientoVarias(4, 2, dos, 0.25), uu = O.desplazamiento(4, 2, fi, 0.25);
cerca(us[0], uu[0], 1e-12, "Dos mitades suman la falla completa (E)");
cerca(us[2], uu[2], 1e-12, "Dos mitades suman la falla completa (U)");
// Lejos de la falla el desplazamiento decae como 1/r² (fuente puntual).
var r1 = Math.hypot.apply(null, O.desplazamiento(300, 300, fi, 0.25)), r2 = Math.hypot.apply(null, O.desplazamiento(600, 600, fi, 0.25));
cerca(r1 / r2, 4, 0.05, "Campo lejano: decae como 1/r²");
// Continuidad cerca de 90°.
var g1 = O.okada85(2, 3, 4, 89.999, 3, 2, 0, 0, 1, 0.25), g2 = O.okada85(2, 3, 4, 90, 3, 2, 0, 0, 1, 0.25);
cerca(g1[1], g2[1], 1e-6, "Continuidad del desplazamiento entre 89.999° y 90°");
// Sobre la traza de una falla que llega a la superficie no hay valor único: NaN.
var fsup = { e0: 0, n0: 0, ztop: 0, rumbo: 0, buz: 60, L: 10, W: 5, rake: 90, slip: 1, apertura: 0 };
ok(isNaN(O.desplazamiento(0, 3, fsup, 0.25)[2]) && isNaN(O.desplazamiento(0, 5, fsup, 0.25)[0]), "Traza superficial: NaN sobre la traza y en sus extremos");
ok(isFinite(O.desplazamiento(1e-6, 3, fsup, 0.25)[2]) && isFinite(O.desplazamiento(0, 5.001, fsup, 0.25)[2]), "Traza superficial: valores finitos junto a la traza");
var salto = O.desplazamiento(1e-6, 3, fsup, 0.25)[2] - O.desplazamiento(-1e-6, 3, fsup, 0.25)[2];
cerca(salto, Math.sin(Math.PI / 3), 1e-4, "Traza superficial: el salto vertical a través de la traza es D·sen δ");
// Rumbo: girar la falla gira el campo.
var fr = Object.assign({}, fi, { rumbo: 90 }), ur = O.desplazamiento(0, -3, fr, 0.25), u0 = O.desplazamiento(3, 0, fi, 0.25);
cerca(ur[2], u0[2], 1e-12, "Rotar el rumbo 90° rota el campo (vertical)");
cerca(ur[1], -u0[0], 1e-12, "Rotar el rumbo 90° rota el campo (horizontal)");

// ---------------------------------------------------------------- 4. Magnitud, LOS y proyección
cerca(O.mwDeM0(O.m0DeMw(7.3)), 7.3, 1e-12, "Mw → M0 → Mw");
cerca(O.mwDeM0(5.4e20), 7.755, 0.001, "M0 = 5.4e20 N·m → Mw 7.75");
cerca(O.momento({ L: 100, W: 40, slip: 4.5 }, 3e10), 5.4e20, 1e6, "M0 = μ L W D");
var vd = O.vectorLOS(-168.0, 37.5);
cerca(Math.hypot(vd[0], vd[1], vd[2]), 1, 1e-12, "LOS: vector unitario");
ok(vd[0] > 0.55 && vd[2] > 0.7, "LOS descendente: el satélite está al este y arriba");
var va = O.vectorLOS(-12.0, 37.5);
ok(va[0] < -0.55, "LOS ascendente: el satélite está al oeste");
cerca(O.los([0, 0, 1], va), Math.cos(37.5 * Math.PI / 180), 1e-12, "LOS de un levantamiento puro = cos θ");
var P = G.Proyeccion(-78.5, -0.2), xy = P.aKm(-78.0, 0.3), gg = P.aGeo(xy[0], xy[1]);
cerca(gg[0], -78.0, 1e-12, "Proyección ida y vuelta (lon)");
cerca(gg[1], 0.3, 1e-12, "Proyección ida y vuelta (lat)");
cerca(Math.hypot(xy[0], xy[1]), 78.6, 0.4, "Distancia Quito–(−78.0, 0.3) ≈ 78.6 km (geodésica WGS84)");
var rd = G.rumboDistancia(-78, 0, -78, 1);
cerca(rd.az, 0, 1e-9, "Rumbo hacia el norte = 0°");
cerca(rd.d, 110.57, 0.05, "Un grado de latitud en el ecuador ≈ 110.57 km");

// ---------------------------------------------------------------- 5. Malla, perfil, GNSS e inversión
var FF = [{ lon: -78.5, lat: -0.2, ztop: 1, rumbo: 20, buz: 45, L: 20, W: 12, rake: 90, slip: 1.2 }];
var lim = MO.extension(FF, 1.5), M = MO.malla(FF, lim, 30, 30, 0.25);
ok(M.e.length === 900 && M.lat[0] > M.lat[29], "Malla: 30 × 30 con la fila 0 al norte");
var pm = MO.enPuntos(FF, [[M.lon[7], M.lat[11]]], 0.25)[0];
cerca(M.u[11 * 30 + 7], pm[2], 1e-12, "Malla y cálculo por puntos coinciden");
var fase = MO.componente(M, "fase", O.vectorLOS(-12.5, 39), 0.05546);
ok(Array.prototype.every.call(fase, function (v) { return v >= 0 && v < 1; }), "Fase envuelta en [0, 1)");
var pr = MO.perfil(FF, [-78.8, -0.3], [-78.2, -0.1], 50, 0.25);
cerca(pr.par[10], pr.e[10] * Math.sin(pr.az * Math.PI / 180) + pr.n[10] * Math.cos(pr.az * Math.PI / 180), 1e-3 * Math.abs(pr.par[10]) + 1e-9, "Perfil: componente paralela");
// Inversión con datos sintéticos
var sint = [];
for (var i = 0; i < 25; i++) sint.push([-78.9 + 0.8 * (i % 5) / 4, -0.6 + 0.8 * Math.floor(i / 5) / 4]);
var FS = [Object.assign({}, FF[0], { rake: 70, slip: 2.0 })];
var dsint = MO.enPuntos(FS, sint, 0.25);
var obsS = sint.map(function (p, k) { return { id: "S" + k, lon: p[0], lat: p[1], e: dsint[k][0], n: dsint[k][1], u: dsint[k][2], se: 0.005, sn: 0.005, su: 0.01 }; });
var inv = MO.invertir(FF, obsS, 0.25, true);
cerca(inv.fallas[0].slip, 2.0, 1e-9, "Inversión: recupera el deslizamiento sintético");
cerca(inv.fallas[0].rake, 70, 1e-7, "Inversión: recupera el rake sintético");
var cmp = MO.comparar(FS, obsS, 0.25);
cerca(cmp.vr, 1, 1e-12, "Comparación: reducción de varianza 100 % con el modelo verdadero");
var lec = MO.leerGNSS("id lon lat e n u\nABC, -78.1, -0.2, 10, -5, 2, 1, 1, 2\n# comentario\nDEF -78 0 3.5 4 x\nmala\n", "mm");
ok(lec.obs.length === 2 && lec.errores.length === 1, "Lectura GNSS: 2 estaciones, encabezado y comentario ignorados, 1 línea mala");
cerca(lec.obs[0].e, 0.010, 1e-15, "Lectura GNSS: mm a m");
ok(isNaN(lec.obs[1].u), "Lectura GNSS: vertical faltante queda vacío");

// ---------------------------------------------------------------- 6. Pedernales 2016
var PED = require(path.join(__dirname, "ajuste-pedernales.js"));
ok(PED.directo.vr > 0.8 && PED.directo.vr < 0.88, "Pedernales directo: reducción de varianza " + PED.directo.vr.toFixed(3));
ok(PED.directo.PEEC_mm[0] < -600 && PED.directo.PEEC_mm[0] > -900, "Pedernales directo: PEEC hacia el oeste " + PED.directo.PEEC_mm[0].toFixed(0) + " mm (obs. −693)");
ok(PED.directo.PEEC_mm[2] < 0, "Pedernales directo: hundimiento en PEEC");
var gp = PED.geometria_publicada;
ok(gp.M0 > 4.5e20 && gp.M0 < 6.0e20, "Pedernales con geometría publicada: M0 " + gp.M0.toExponential(2) + " (publicado 4.94–5.98e20)");
ok(gp.rake > 115 && gp.rake < 128, "Pedernales con geometría publicada: rake " + gp.rake.toFixed(1) + "° (publicado 120–123°)");
ok(PED.libre.rms_mm[0] < 5 && PED.libre.rms_mm[1] < 5, "Pedernales libre: RMS horizontal < 5 mm");

// ---------------------------------------------------------------- 7. L'Aquila 2009
// Falla publicada con deslizamiento uniforme (Serpelloni et al., 2012), sin ajustar nada, contra 28 estaciones de otro grupo (Biagi et al., 2011).
(function () {
  var A = require(path.join(__dirname, "laquila_2009.json")), q = A.falla, P = G.Proyeccion(q.lon_superficie, q.lat_superficie), xy = P.aKm(q.lon_superficie, q.lat_superficie);
  // El punto publicado está en superficie: se baja por el plano hasta el borde superior de la ruptura.
  var h = q.ztop / Math.tan(q.buz * Math.PI / 180), az = (q.rumbo + 90) * Math.PI / 180, c = P.aGeo(xy[0] + h * Math.sin(az), xy[1] + h * Math.cos(az));
  var F = [{ lon: c[0], lat: c[1], ztop: q.ztop, rumbo: q.rumbo, buz: q.buz, L: q.L, W: q.W, rake: q.rake, slip: q.slip, apertura: 0 }];
  var ob = A.estaciones.map(function (s) { return { id: s[0], lon: s[1], lat: s[2], e: s[3] / 1000, n: s[4] / 1000, u: s[5] === null ? NaN : s[5] / 1000, se: 0.005, sn: 0.005, su: 0.01 }; });
  var r = MO.comparar(F, ob, 0.25), i = MO.invertir(F, ob, 0.25, true).fallas[0];
  ok(ob.length === 28 && r.vr > 0.94, "L'Aquila: la falla publicada explica " + (100 * r.vr).toFixed(1) + " % de la varianza");
  ok(r.rms[0] < 0.0035 && r.rms[1] < 0.0035 && r.rms[2] < 0.02, "L'Aquila: RMS " + r.rms.map(function (v) { return (1000 * v).toFixed(1); }).join(", ") + " mm");
  cerca(i.slip, 0.602, 0.05, "L'Aquila: deslizamiento ajustado contra el publicado");
  cerca(i.rake, -105, 1, "L'Aquila: rake ajustado contra el publicado");
  cerca(O.mwDeM0(O.momento(F[0], 2.6e10)), 6.3, 0.02, "L'Aquila: Mw con 26 GPa");
})();

console.log((total - fallas) + " de " + total + " pruebas correctas.");
process.exit(fallas ? 1 : 0);

/* Preguntas, dibujos e informe de la deformación por una falla. Las piezas comunes (vistas, controles, informe) están en js/marco.js. */
/* global Marco, Deforma, OKADA, MODELO, COLORES, METODO */
(function () {
  "use strict";
  var B = Deforma, M = Marco, D = M.D, O = OKADA, sig = M.sig, esc = M.esc;
  var COLOR = { falla: "#e2b8f2", movimiento: "#ffa98f", terreno: "#ffd166", corte: "#8be0b4", gps: "#8fd4f5" };
  var ROJO = "#e0452f", AZUL = "#2b6fd6";
  function S() { return B.estado(); }
  function x() { return B.falla(); }
  function puesto(l) { var p = S().puesto; return l.some(function (k) { return p[k]; }); }
  function m0() { return B.fallas().reduce(function (s, z) { return s + O.momento(z, S().mu * 1e9); }, 0); }
  function mw() { var m = m0(); return m > 0 ? O.mwDeM0(m) : NaN; }
  function slip() { return B.fallas()[S().sel].slip; }
  function ej() { return S().ej ? S().ej === "pedernales" ? "Caso publicado" : true : hay() ? false : "Falla de partida"; }
  function hay() { return Object.keys(S().puesto).length > 0 || S().gnss.trim() !== ""; }
  function rumbo(a) { return ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"][Math.round(((a % 360) + 360) % 360 / 45) % 8]; }
  function rake() { var r = ((x().rake + 180) % 360 + 360) % 360 - 180; return r; }
  function tipo() { var r = rake(); return r > 45 && r < 135 ? "inversa" : r < -45 && r > -135 ? "normal" : Math.abs(r) <= 45 ? "sinestral" : "dextral"; }
  var medidas = null;
  // Extremos sobre la malla, los mismos que muestra la sección completa.
  function extremos() { var g = B.malla(); if (medidas && medidas.g === g) return medidas; var a = -Infinity, b = Infinity, h = 0; for (var k = 0; k < g.u.length; k++) { if (!isFinite(g.u[k])) continue; a = Math.max(a, g.u[k]); b = Math.min(b, g.u[k]); h = Math.max(h, Math.hypot(g.e[k], g.n[k])); } return (medidas = { g: g, sube: Math.max(0, a), baja: Math.min(0, b), hor: h }); }
  function L(v) { var a = Math.abs(v), t = a >= 1 ? [a.toFixed(2), "m"] : a >= 0.0095 ? [(a * 100).toFixed(a >= 0.1 ? 0 : 1), "cm"] : [(a * 1000).toFixed(1), "mm"]; return t; }
  function LT(v) { return L(v).join(" "); }

  // ---------------------------------------------------------------- dibujos
  /* Bloque en perspectiva con el plano de la falla. El rumbo va de izquierda a derecha y la falla baja hacia el frente.
     q: { L, W, buz, ztop, rake, flecha, cotas } */
  function bloque(o, q) {
    var u = o.letra, sd = Math.sin(q.buz * Math.PI / 180), cd = Math.cos(q.buz * Math.PI / 180), zb = q.ztop + q.W * sd, h = q.W * cd, T = Math.max(q.L, q.W, zb, 1), s = q.L / 2 + T * 0.18, t1 = h + T * 0.2, t2 = T * 0.42, Z = zb + T * 0.12;
    var ax = [0.86, 0.17], ay = [0.42, -0.36], w0 = 2 * s * ax[0] + (t1 + t2) * ay[0], h0 = 2 * s * ax[1] + (t1 + t2) * -ay[1] + Z, k = Math.min((o.w - u * (o.sinTexto ? 2 : 5)) / w0, (o.h - u * (o.sinTexto ? 1.6 : 3.4)) / h0), X0 = (o.w - w0 * k) / 2, Y0 = (o.h - h0 * k) / 2 + (t1 + t2) * -ay[1] * k;
    var P = function (a, b, z) { return [X0 + ((a + s) * ax[0] + (b + t1) * ay[0]) * k, Y0 + ((a + s) * ax[1] + (b + t1) * ay[1] + z) * k]; };
    var g = D.rect(0, 0, o.w, o.h, "#dff1fb"), c = function (a, b, z) { return P(a, b, z); };
    var capas = [[0, 0.16, "#e9b872"], [0.16, 0.45, "#d39a66"], [0.45, 1, "#b57c57"]];
    capas.forEach(function (z) { g += D.forma([c(-s, -t1, Z * z[0]), c(s, -t1, Z * z[0]), c(s, -t1, Z * z[1]), c(-s, -t1, Z * z[1])], z[2]) + D.forma([c(s, -t1, Z * z[0]), c(s, t2, Z * z[0]), c(s, t2, Z * z[1]), c(s, -t1, Z * z[1])], z[2]) + D.forma([c(s, -t1, Z * z[0]), c(s, t2, Z * z[0]), c(s, t2, Z * z[1]), c(s, -t1, Z * z[1])], "#1c1a3a", "opacity='.14'"); });
    g += D.forma([c(-s, -t1, 0), c(s, -t1, 0), c(s, t2, 0), c(-s, t2, 0)], "#9fcf7f") + D.forma([c(-s, -t1, 0), c(s, -t1, 0), c(s, -t1, Z), c(-s, -t1, Z)], "none", D.borde(u * 0.18)) + D.forma([c(s, -t1, 0), c(s, t2, 0), c(s, t2, Z), c(s, -t1, Z)], "none", D.borde(u * 0.18)) + D.forma([c(-s, -t1, 0), c(s, -t1, 0), c(s, t2, 0), c(-s, t2, 0)], "none", D.borde(u * 0.18));
    var A = c(-q.L / 2, 0, q.ztop), C = c(q.L / 2, 0, q.ztop), E = c(q.L / 2, -h, zb), F = c(-q.L / 2, -h, zb);
    if (q.ztop > 0.02) { var d = "stroke-dasharray='" + D.n(u * 0.4) + " " + D.n(u * 0.35) + "'"; g += D.trazo([c(-q.L / 2, 0, 0), c(q.L / 2, 0, 0)], D.tinta, u * 0.14, d) + D.trazo([c(-q.L / 2, 0, 0), A], D.tinta, u * 0.12, d) + D.trazo([c(q.L / 2, 0, 0), C], D.tinta, u * 0.12, d); }
    g += D.forma([A, C, E, F], ROJO, "opacity='.62'") + D.forma([A, C, E, F], "none", D.borde(u * 0.24)) + D.trazo([A, C], ROJO, u * 0.4);
    if (q.flecha) { // El bloque de arriba se mueve en la dirección del rake: a lo largo del rumbo y buzamiento arriba.
      var r = q.rake * Math.PI / 180, cx = -0, cw = q.W / 2, ll = Math.min(q.L, q.W * 1.6, q.L * 0.6) * 0.34, dir = [Math.cos(r) * ll, Math.sin(r) * ll], pt = function (a, w) { return c(a, -w * cd, q.ztop + w * sd); }, p0 = pt(cx - dir[0], cw + dir[1]), p1 = pt(cx + dir[0], cw - dir[1]); g += flecha(p0, p1, u * 1.15);
    }
    if (q.cotas && !o.sinTexto) { var mid = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, m1 = mid(F, E), m2 = mid(A, F); g += D.placa(m1[0], m1[1] + u * 0.3, u * 0.9, sig(q.L) + " km", o) + D.placa(m2[0], m2[1] + u * 0.3, u * 0.9, sig(q.W) + " km", o); }
    return D.svg(o, g, "Bloque de terreno con el plano de la falla");
  }
  function flecha(p, q, u) { var a = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, X = (q[0] - p[0]) / a, Y = (q[1] - p[1]) / a, t = Math.min(a * 0.5, u * 0.95), e = [q[0] - X * t, q[1] - Y * t], P = [q, [e[0] - Y * t * 0.62, e[1] + X * t * 0.62], [e[0] + Y * t * 0.62, e[1] - X * t * 0.62]]; return D.trazo([p, e], "#fff", u * 0.75) + D.forma(P, "#fff", "stroke='#fff' stroke-width='" + D.n(u * 0.4) + "' stroke-linejoin='round'") + D.trazo([p, e], D.tinta, u * 0.36) + D.forma(P, D.tinta); }
  function deFalla(o, fl) { var f = x(); return bloque(o, { L: f.L, W: f.W, buz: f.buz, ztop: f.ztop, rake: f.rake, flecha: fl, cotas: !fl }); }

  // Mapa de la deformación, dibujado aquí y sin fondo externo.
  var COMP = { u: ["Sube y baja", "vertical"], h: ["Se corre", "horizontal"], los: ["Radar", "en la línea de vista del satélite"], fase: ["Franjas", "del interferograma"], e: ["Este", "hacia el este"], n: ["Norte", "hacia el norte"] };
  var memo = {};
  function mapa(o, q) { // q: { fallas, comp, gnss }
    var u = o.letra, F = q.fallas, ext = MODELO.extension(F, 0.55), P = MODELO.origen(F), a = P.aKm(ext.oeste, ext.sur), b = P.aKm(ext.este, ext.norte), an = b[0] - a[0], al = b[1] - a[1], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    (q.gnss || []).forEach(function (s) { var p = P.aKm(s.lon, s.lat); if (Math.abs(p[0] - cx) < an * 1.4 && Math.abs(p[1] - cy) < al * 1.4) { an = Math.max(an, 2.15 * Math.abs(p[0] - cx)); al = Math.max(al, 2.15 * Math.abs(p[1] - cy)); } });
    var k = Math.min(o.w / an, o.h / al), W = o.w / k, H = o.h / k, X = function (e) { return (e - cx) * k + o.w / 2; }, Y = function (n) { return o.h / 2 - (n - cy) * k; }, nx = Math.round(110 * Math.sqrt(o.w / o.h)), ny = Math.round(nx * o.h / o.w), clave = JSON.stringify([F, q.comp, nx, ny, W.toFixed(3), S().nu, S().sat]), im = memo[clave];
    if (!im) {
      var g1 = P.aGeo(cx - W / 2, cy - H / 2), g2 = P.aGeo(cx + W / 2, cy + H / 2), G = MODELO.malla(F, { oeste: g1[0], sur: g1[1], este: g2[0], norte: g2[1] }, nx, ny, S().nu), V = MODELO.componente(G, q.comp, B.los(), S().sat.lambda / 100), lo = Infinity, hi = -Infinity; for (var i = 0; i < V.length; i++) { if (V[i] < lo) lo = V[i]; if (V[i] > hi) hi = V[i]; }
      if (!isFinite(lo)) lo = hi = 0; var t = q.comp === "h" ? "sec" : q.comp === "fase" ? "cic" : "div", E = COLORES.escala(t, t === "sec" ? 0 : lo, hi), cv = document.createElement("canvas"); cv.width = nx; cv.height = ny; var c = cv.getContext("2d"), d = c.createImageData(nx, ny); for (i = 0; i < V.length; i++) { var z = isFinite(V[i]) ? E.f(V[i]) : [255, 255, 255]; d.data[4 * i] = z[0]; d.data[4 * i + 1] = z[1]; d.data[4 * i + 2] = z[2]; d.data[4 * i + 3] = 255; } c.putImageData(d, 0, 0); if (Object.keys(memo).length > 12) memo = {}; im = memo[clave] = cv.toDataURL();
    }
    var h = "<image href='" + im + "' x='0' y='0' width='" + D.n(o.w) + "' height='" + D.n(o.h) + "' preserveAspectRatio='none'/>";
    MODELO.fallasKm(F, P).forEach(function (f) { var c4 = O.esquinas(f).map(function (p) { return [X(p.e), Y(p.n)]; }); h += D.forma(c4, "none", "stroke='#1c1a3a' stroke-width='" + D.n(u * 0.12) + "' stroke-dasharray='" + D.n(u * 0.4) + " " + D.n(u * 0.35) + "'") + D.trazo([c4[0], c4[1]], "#1c1a3a", u * 0.36); });
    if (q.flechas) { var n = 7, pts = [], hm = 0, i2, j2; for (j2 = 0; j2 < 5; j2++) for (i2 = 0; i2 < n; i2++) pts.push([cx + ((i2 + 0.5) / n - 0.5) * W, cy + ((j2 + 0.5) / 5 - 0.5) * H]); var U = MODELO.enPuntos(F, pts.map(function (p) { return P.aGeo(p[0], p[1]); }), S().nu); U.forEach(function (v) { var m = Math.hypot(v[0], v[1]); if (isFinite(m)) hm = Math.max(hm, m); }); pts.forEach(function (p, z) { var v = U[z], m = Math.hypot(v[0], v[1]); if (!(m > hm * 0.08)) return; var e = o.w / n * 0.85 / hm; h += vector(X(p[0]), Y(p[1]), v[0] * e, -v[1] * e, u * 0.8, "#1c1a3a"); }); }
    if (q.pares) { var mx = 0; q.pares.forEach(function (r) { [r.obs, r.mod].forEach(function (v) { var m = Math.hypot(v[0], v[1]); if (isFinite(m)) mx = Math.max(mx, m); }); }); var es = Math.min(o.w, o.h) * 0.42 / (mx || 1); q.pares.forEach(function (r) { var p = P.aKm(r.lon, r.lat), X1 = X(p[0]), Y1 = Y(p[1]); if (X1 < -9 || Y1 < -9 || X1 > o.w + 9 || Y1 > o.h + 9) return; h += vector(X1, Y1, r.obs[0] * es, -r.obs[1] * es, u, "#1c1a3a") + vector(X1, Y1, r.mod[0] * es, -r.mod[1] * es, u, ROJO) + D.circ(X1, Y1, u * 0.32, "#fff", D.borde(u * 0.13)); }); }
    if (!o.sinTexto) { var paso = [1, 2, 5, 10, 20, 50, 100, 200, 500].filter(function (v) { return v * k < o.w * 0.3; }).pop() || 1, y = o.h - u * 0.7; h += D.trazo([[o.w - u - paso * k, y], [o.w - u, y]], "#fff", u * 0.55) + D.trazo([[o.w - u - paso * k, y], [o.w - u, y]], D.tinta, u * 0.24) + D.letra(o.w - u - paso * k / 2, y - u * 0.45, u * 0.85, paso + " km"); h += D.letra(o.w - u * 1.1, u * 1.9, u * 0.95, "N") + D.trazo([[o.w - u * 1.1, u * 1], [o.w - u * 1.1, u * 0.4]], D.tinta, u * 0.2); }
    return D.svg(o, h, "Mapa del desplazamiento del terreno");
  }
  function vector(a, b, dx, dy, u, c) { var l = Math.hypot(dx, dy); if (!(l > u * 0.35)) return D.circ(a, b, u * 0.13, c); var X = dx / l, Y = dy / l, t = Math.min(l * 0.6, u * 0.6), e = [a + dx - X * t, b + dy - Y * t]; return D.trazo([[a, b], e], c, u * 0.2) + D.forma([[a + dx, b + dy], [e[0] - Y * t * 0.5, e[1] + X * t * 0.5], [e[0] + Y * t * 0.5, e[1] - X * t * 0.5]], c); }

  // Corte perpendicular: el suelo deformado, muy exagerado, y la falla abajo.
  function corte(o, F, ab) {
    var u = o.letra, P = MODELO.perfil(F, ab.A, ab.B, 160, S().nu), mx = 0, i; P.u.forEach(function (v) { if (isFinite(v)) mx = Math.max(mx, Math.abs(v)); });
    var zmax = 0; P.fallas.forEach(function (c) { c.forEach(function (p) { zmax = Math.max(zmax, p.z); }); }); zmax = Math.max(zmax * 1.15, 1); var g = o.h * 0.36, k = o.w / P.largo, X = function (d) { return d * k; }, Y = function (z) { return g + Math.min(z * k, z / zmax * (o.h - g)); }, A = o.h * 0.23, sy = function (v) { return g - v / (mx || 1) * A; }, h = D.rect(0, 0, o.w, o.h, "#dff1fb"), s = [], suelo = "", tr = [], q = 0;
    // El suelo se interrumpe donde la ruptura llega a la superficie.
    for (i = 0; i < P.d.length; i++) { if (isFinite(P.u[i])) s.push([X(P.d[i]), sy(P.u[i])]); if (P.cortes.length && i + 1 < P.d.length && P.d[i] < P.cortes[q] && P.d[i + 1] >= P.cortes[q]) { tr.push(s); s = []; q++; } } tr.push(s);
    var todo = [].concat.apply([], tr); suelo = D.forma(todo.concat([[o.w, o.h], [0, o.h]]), "#d39a66"); h += suelo; [["#e9b872", 0, 0.14], ["#b57c57", 0.45, 1]].forEach(function (c) { h += D.forma(todo.map(function (p) { return [p[0], p[1] + (o.h - g) * c[1]]; }).concat(todo.slice().reverse().map(function (p) { return [p[0], c[2] === 1 ? o.h : p[1] + (o.h - g) * c[2]]; })), c[0]); });
    h += D.trazo([[0, g], [o.w, g]], D.tinta, u * 0.12, "stroke-dasharray='" + D.n(u * 0.5) + " " + D.n(u * 0.4) + "' opacity='.7'"); tr.forEach(function (t) { if (t.length > 1) h += D.trazo(t, "#4d9a3a", u * 0.42); });
    P.fallas.forEach(function (c, j) { var a = c[0], b = c[3], m = c[1], n = c[2]; h += D.forma([[X(a.d), Y(a.z)], [X(m.d), Y(m.z)], [X(n.d), Y(n.z)], [X(b.d), Y(b.z)]], ROJO, "opacity='.35'") + D.trazo([[X((a.d + m.d) / 2), Y(a.z)], [X((b.d + n.d) / 2), Y(b.z)]], ROJO, u * 0.42); if (j === (o.sel || 0)) o.f0 = [X((a.d + m.d) / 2), Y(a.z), X((b.d + n.d) / 2), Y(b.z)]; });
    var iM = 0, im = 0; P.u.forEach(function (v, j) { if (v > P.u[iM] || !isFinite(P.u[iM])) iM = j; if (v < P.u[im] || !isFinite(P.u[im])) im = j; });
    if (!o.sinTexto && mx > 0) { if (P.u[iM] > mx * 0.05) h += D.placa(X(P.d[iM]), sy(P.u[iM]) - u * 0.75, u * 0.9, "sube " + LT(P.u[iM]), o); if (P.u[im] < -mx * 0.05) h += D.placa(X(P.d[im]), sy(P.u[im]) + u * 1.7, u * 0.9, "baja " + LT(P.u[im]), o); h += D.letra(u * 0.7, o.h - u * 0.6, u * 0.85, "", { a: "start" }); }
    o.dato = { iM: iM, im: im, P: P }; return D.svg(o, h, "Corte del terreno: la línea verde es el suelo después del sismo, exagerado");
  }
  function perfil() { var o = { w: 600, h: 330, letra: 17 }; corte(o, B.fallas(), B.perfilAB()); return o.dato; }
  function gps() { return B.comparado(); }
  function segs() { var s = S(); return s.fallas.length > 1 ? M.pestanas("seg", s.fallas.map(function (f, i) { return f.nombre || "Segmento " + (i + 1); }), s.sel) : ""; }
  function avisoB() { return B.avisos()[0] || ""; }
  var MUESTRA = [{ lon: -78.5, lat: -1, ztop: 2, rumbo: 0, buz: 40, L: 22, W: 14, rake: 90, slip: 1, apertura: 0 }];
  var acc = { seg: function (v) { B.elegir(+v); } };

  var F = {
    falla: {
      nombre: "La falla", da: "Su tamaño, su inclinación y su hondura", panel: "falla", banda: "Posición y geometría de cada segmento, con el mapa y las fallas de GEM.",
      pregunta: function () { return "¿Cómo es la falla?"; },
      estado: function () { return { hay: puesto(["L", "W", "buz", "ztop", "rumbo", "lon", "lat"]), texto: sig(x().L) + " por " + sig(x().W) + " km, a " + sig(x().buz, 2) + "°", falta: "De partida" }; },
      datos: function () { return segs() + M.control("L") + M.control("W") + M.control("buz") + M.control("ztop") + M.control("rumbo") + "<div>" + M.et("Dónde está") + M.dos(M.campo("lat", "Latitud", x().lat, "°"), M.campo("lon", "Longitud", x().lon, "°")) + "</div>" + M.pista("En Más detalle puedes dibujarla en el mapa o tomar una falla de GEM."); },
      escena: function (o) { return deFalla(o, false); }, ejemplo: ej,
      resultado: function () { var f = x(), zb = f.ztop + f.W * O.inclinacion(f.buz).sd; return { tit: "La falla baja hasta", valor: sig(zb), u: "km", nota: "Buza hacia el " + rumbo(f.rumbo + 90) + ". " + (f.ztop > 0.02 ? "Su borde de arriba está a " + sig(f.ztop) + " km de hondura: no rompe el suelo." : "Llega hasta el suelo y lo rompe."), aviso: hay() ? "" : "Son valores de partida. Cámbialos por los de tu falla." }; },
      acciones: Object.assign({ lat: function (t) { return pon("lat", t, -85, 85); }, lon: function (t) { return pon("lon", t, -180, 180); } }, acc),
      arte: function (o) { return bloque(o, { L: 24, W: 15, buz: 42, ztop: 2, rake: 90 }); }
    },
    movimiento: {
      nombre: "El movimiento", da: "Hacia dónde y cuánto se deslizó", panel: "movimiento", banda: "Rake, deslizamiento o magnitud, apertura y medio elástico.",
      pregunta: function () { return "¿Cuánto se movió?"; },
      estado: function () { return { hay: puesto(["rake", "slip", "mw", "apertura"]), texto: M.D && isFinite(mw()) ? "Mw " + mw().toFixed(1) + ", " + tipo() : tipo(), falta: "De partida" }; },
      datos: function () { var m = x().modo === "mw", r = rake(), ex = { 90: "90", "-90": "-90", 180: "180", "-180": "180", 0: "0" }[r]; return segs() + M.chips("tipo", [["90", "Inversa"], ["-90", "Normal"], ["180", "Dextral"], ["0", "Sinestral"]], ex, "Cómo se movió") + M.control("rake") + M.chips("modo", [["slip", "El deslizamiento"], ["mw", "La magnitud"]], m ? "mw" : "slip", "Qué conoces") + M.control(m ? "mw" : "slip") + M.pista(m ? "La magnitud se reparte en toda el área de la falla y de ahí sale el deslizamiento." : "Es el deslizamiento promedio en todo el plano."); },
      escena: function (o) { return deFalla(o, true); }, ejemplo: ej,
      resultado: function () { var m = x().modo === "mw", s = slip(); return { tit: m ? "Se deslizó, en promedio" : "La magnitud sería", valor: m ? sig(s) : isFinite(mw()) ? mw().toFixed(1) : "—", u: m ? "m" : "Mw", nota: "Falla " + tipo() + (S().fallas.length > 1 ? "; la magnitud suma los " + S().fallas.length + " segmentos" : "") + ". La flecha dice hacia dónde fue el bloque de arriba.", aviso: hay() ? avisoB() : "Son valores de partida. Cámbialos por los tuyos." }; },
      acciones: Object.assign({ tipo: function (v) { B.poner("rake", +v); }, modo: function (v) { B.modo(v); } }, acc),
      arte: function (o) { return bloque(o, { L: 24, W: 15, buz: 42, ztop: 2, rake: 90, flecha: true }); }
    },
    terreno: {
      nombre: "El terreno", da: "Dónde sube, baja o se corre", panel: "terreno", banda: "Mapa de deformación, satélite y resultados.",
      pregunta: function () { return "¿Qué le pasa al terreno?"; },
      estado: function () { var e = extremos(); return { hay: hay(), texto: "Sube " + LT(e.sube) + ", baja " + LT(e.baja) }; },
      datos: function () { var e = extremos(), c = S().comp; return M.chips("comp", [["u", "Sube y baja"], ["h", "Se corre"], ["fase", "Franjas de radar"]].concat(["e", "n", "los"].indexOf(c) >= 0 ? [[c, COMP[c][0]]] : []), c, "Ver") + "<div class='f-lista'>" + [[LT(e.sube), "sube como máximo"], [LT(e.baja), "baja como máximo"], [LT(e.hor), "se corre de lado"], [isFinite(mw()) ? mw().toFixed(2) : "—", "Mw del modelo"]].map(function (z) { return "<div class='f-dato'><b>" + z[0] + "</b><span>" + z[1] + "</span></div>"; }).join("") + "</div>" + M.pista(c === "fase" ? "Cada franja completa de colores es " + sig(S().sat.lambda / 2) + " cm de acercamiento o alejamiento del satélite." : c === "h" ? "Más oscuro, más se corre. Las flechas dicen hacia dónde." : "Rojo sube, azul baja. La línea gruesa es el borde de arriba de la falla."); },
      escena: function (o) { return mapa(o, { fallas: B.fallas(), comp: S().comp, flechas: S().comp === "h" }); }, ejemplo: ej,
      resultado: function () { var e = extremos(), c = S().comp, m = c === "h" || e.sube >= -e.baja, v = L(c === "h" ? e.hor : m ? e.sube : e.baja); return { tit: c === "h" ? "El suelo se corre hasta" : m ? "El suelo sube hasta" : "El suelo baja hasta", valor: v[0], u: v[1], nota: c === "h" ? "Hacia los lados, en el punto que más se mueve." : m ? "Y baja hasta " + LT(e.baja) + " en otra parte." : "Y sube hasta " + LT(e.sube) + " en otra parte.", aviso: hay() ? avisoB() : "Es el resultado de la falla de partida." }; },
      acciones: { comp: function (v) { B.componente(v); } },
      arte: function (o) { return mapa(o, { fallas: MUESTRA, comp: "u" }); }
    },
    corte: {
      nombre: "El corte", da: "El suelo visto de lado", panel: "perfil", banda: "Perfil de desplazamiento y corte con la falla.",
      pregunta: function () { return "¿Cómo se ve de lado?"; },
      estado: function () { return { hay: hay(), texto: "Desnivel de " + (function () { var d = perfil(); return LT(d.P.u[d.iM] - d.P.u[d.im]); })() }; },
      datos: function () { var d = perfil(), P = d.P; return M.et(S().perfil ? "Es el perfil que trazaste." : "Es un corte perpendicular a la falla, por su centro.") + "<div class='f-lista'>" + [[LT(Math.max(0, P.u[d.iM])), "sube, en este corte"], [LT(Math.min(0, P.u[d.im])), "baja, en este corte"], [sig(Math.abs(P.d[d.iM] - P.d[d.im])) + " km", "entre los dos puntos"], [sig(P.largo) + " km", "largo del corte"]].map(function (z) { return "<div class='f-dato'><b>" + z[0] + "</b><span>" + z[1] + "</span></div>"; }).join("") + "</div>" + M.pista("La línea verde es el suelo después del sismo; la punteada, antes. El movimiento está muy exagerado."); },
      escena: function (o) { o.sel = S().sel; return corte(o, B.fallas(), B.perfilAB()); }, ejemplo: ej,
      resultado: function () { var d = perfil(), v = L(d.P.u[d.iM] - d.P.u[d.im]); return { tit: "Entre lo que sube y lo que baja hay", valor: v[0], u: v[1], nota: "Repartido en " + sig(Math.abs(d.P.d[d.iM] - d.P.d[d.im])) + " km de distancia.", aviso: d.P.cortes.length ? "La ruptura corta el suelo: ahí hay un escalón." : "" }; },
      arte: function (o) { var P = { lon: -78.5, lat: -1 }, z = 0.3; return corte(o, MUESTRA, { A: [P.lon - z, P.lat], B: [P.lon + z, P.lat] }); }
    },
    gps: {
      nombre: "El GPS", da: "Si el modelo calza con lo medido", panel: "gnss", banda: "Estaciones GNSS, ajuste del deslizamiento y residuos.",
      pregunta: function () { return "¿Calza con lo medido?"; },
      estado: function () { var g = gps(); return { hay: !!g.r, texto: g.r ? M.plural(g.r.filas.length, "estación", "estaciones") + ", explica " + Math.round(100 * g.r.vr) + " %" : "", falta: "Pegar datos" }; },
      datos: function () { var g = gps(); return M.et("Pega una estación por fila: nombre, longitud, latitud, este, norte y vertical.") + M.pega("texto", S().gnss, "EST1 -79.72 0.94 -23.5 -13.1 -9.7\nEST2 -79.05 -0.27 -15.1 4.2 -2.0", 5, "Estaciones GPS") + M.chips("un", [["mm", "milímetros"], ["m", "metros"]], S().gnssUnidad, "Unidad") + (g.r ? M.accion("ajustar", "Buscar el deslizamiento que mejor calza") : "") + M.pista("El ajuste cambia el deslizamiento y su dirección; la forma de la falla queda igual."); },
      escena: function (o) { var g = gps(); return mapa(o, { fallas: B.fallas(), comp: "u", gnss: g.r ? g.r.filas : [], pares: g.r ? g.r.filas : null }); }, ejemplo: ej,
      resultado: function () { var g = gps(); if (!g.r) return { tit: "El GPS", vacio: S().gnss.trim() ? "No entiendo los datos" : "Sin estaciones", nota: "Es opcional. Sirve para comprobar el modelo." }; var v = Math.round(100 * g.r.vr); return { tit: "El modelo explica", valor: v, u: "%", nota: "De lo que se movieron " + (g.r.filas.length === 1 ? "la estación" : "las " + g.r.filas.length + " estaciones") + ". Flecha negra: medido. Roja: modelo.", aviso: g.errores.length ? "No se leyó la fila " + M.unir(g.errores) + "." : v < 50 ? "Explica poco: revisa la falla o las unidades." : "" }; },
      acciones: { texto: function (t) { if (t !== S().gnss) B.gnss(t); }, un: function (v) { B.unidad(v); }, ajustar: function () { return B.ajustar() || "Listo: se cambió el deslizamiento."; } },
      arte: function (o) { var r = MODELO.enPuntos(MUESTRA, [[-78.62, -0.93], [-78.4, -0.94], [-78.36, -1.08], [-78.6, -1.08]], 0.25), q = [[-78.62, -0.93], [-78.4, -0.94], [-78.36, -1.08], [-78.6, -1.08]].map(function (p, i) { return { lon: p[0], lat: p[1], mod: r[i], obs: [r[i][0] * 1.15, r[i][1] + r[i][0] * 0.25, 0] }; }); return mapa(o, { fallas: MUESTRA, comp: "u", pares: q }); }
    }
  };
  function pon(k, t, a, b) { var v = M.leer(t); if (!(v >= a && v <= b)) return "Escribe un número entre " + a + " y " + b + "."; B.poner(k, v); }

  // ---------------------------------------------------------------- informe
  var NOM = { L: "el largo", W: "el ancho", buz: "el buzamiento", ztop: "la hondura del borde de arriba", rumbo: "el rumbo", rake: "la dirección del deslizamiento", lon: "la posición", lat: "la posición" };
  function informe(ancho) {
    var s = S(), Fs = B.fallas(), e = extremos(), g = gps(), cif = [], sec = [], sup = [], fal = [], rev = B.avisos().slice(), bien = [], refs = ["Okada, Y. (1985)"], t, d = perfil(), pu = s.puesto;
    cif.push(["movimiento", "Magnitud", isFinite(mw()) ? mw().toFixed(2) : "—", "Mw"], ["terreno", "Sube hasta", LT(e.sube), ""], ["terreno", "Baja hasta", LT(e.baja), ""], ["terreno", "Se corre hasta", LT(e.hor), ""]); if (g.r) cif.push(["gps", "Explica del GPS", String(Math.round(100 * g.r.vr)), "%"]);
    t = M.tabla([["Segmento"], ["Largo (km)", 1], ["Ancho (km)", 1], ["Buzamiento", 1], ["Rumbo", 1], ["Borde de arriba (km)", 1], ["Centro (lat, lon)"]], Fs.map(function (f, i) { return [f.nombre || i + 1, sig(f.L), sig(f.W), sig(f.buz) + "°", sig(f.rumbo) + "°", sig(f.ztop), f.lat.toFixed(3) + ", " + f.lon.toFixed(3)]; }));
    sec.push({ t: "La falla", html: M.figura(deFalla(M.caja(ancho, 400), true), "El plano rojo es la falla" + (Fs.length > 1 ? " (se dibuja el segmento elegido)" : "") + ". La flecha, hacia dónde fue el bloque de arriba.") + t.html, txt: t.txt });
    t = M.tabla([["Segmento"], ["Deslizamiento (m)", 1], ["Rake", 1], ["Mw", 1]], Fs.map(function (f, i) { var m = O.momento(f, s.mu * 1e9); return [f.nombre || i + 1, sig(f.slip), sig(f.rake) + "°", m > 0 ? O.mwDeM0(m).toFixed(2) : "—"]; }));
    sec.push({ t: "El movimiento", html: t.html + "<p class='nota'>Momento sísmico total de " + sig(m0(), 3) + " N·m, con un módulo de corte de " + sig(s.mu) + " GPa.</p>", txt: t.txt });
    var c = s.comp; sec.push({ t: "El terreno", html: M.figura(mapa(M.caja(ancho, 460), { fallas: Fs, comp: "u" }), "Desplazamiento vertical. Rojo sube, azul baja.") + (c !== "u" ? M.figura(mapa(M.caja(ancho, 460), { fallas: Fs, comp: c, flechas: c === "h" }), "Desplazamiento " + COMP[c][1] + (c === "fase" ? ". Cada franja es " + sig(s.sat.lambda / 2) + " cm" : "") + ".") : ""), txt: ["Sube hasta " + LT(e.sube) + ", baja hasta " + LT(e.baja) + " y se corre hasta " + LT(e.hor) + "."] });
    sec.push({ t: "El corte", html: M.figura(corte(M.caja(ancho, 400), Fs, B.perfilAB()), "Línea verde: el suelo después del sismo, muy exagerado. Punteada: antes. En rojo, la falla.") + "<p>En este corte el desnivel es de " + LT(d.P.u[d.iM] - d.P.u[d.im]) + ", repartido en " + sig(Math.abs(d.P.d[d.iM] - d.P.d[d.im])) + " km.</p>", txt: ["Desnivel de " + LT(d.P.u[d.iM] - d.P.u[d.im]) + " en " + sig(Math.abs(d.P.d[d.iM] - d.P.d[d.im])) + " km."] });
    if (g.r) {
      var f = function (v) { return isFinite(v) ? (v * 1000).toFixed(1) : "—"; }; t = M.tabla([["Estación"], ["Este medido", 1], ["Este modelo", 1], ["Norte medido", 1], ["Norte modelo", 1], ["Vertical medido", 1], ["Vertical modelo", 1]], g.r.filas.map(function (r) { return [r.id, f(r.obs[0]), f(r.mod[0]), f(r.obs[1]), f(r.mod[1]), f(r.obs[2]), f(r.mod[2])]; }));
      sec.push({ t: "El GPS", html: M.figura(mapa(M.caja(ancho, 460), { fallas: Fs, comp: "u", gnss: g.r.filas, pares: g.r.filas }), "Flechas negras: medido. Rojas: modelo.") + t.html + "<p class='nota'>En milímetros. Error típico: " + sig(g.r.rms[0] * 1000) + " al este, " + sig(g.r.rms[1] * 1000) + " al norte y " + sig(g.r.rms[2] * 1000) + " en vertical." + (s.gnssFuente ? " " + esc(s.gnssFuente) : "") + "</p>", txt: t.txt });
      if (g.r.vr >= 0.8) bien.push("El modelo explica " + Math.round(100 * g.r.vr) + " % de lo que midió el GPS."); else rev.push("El modelo explica solo " + Math.round(100 * g.r.vr) + " % de lo que midió el GPS."); if (g.errores.length) rev.push("No se leyó la fila " + M.unir(g.errores) + " de estaciones."); if (s.ajustado) sup.push("El deslizamiento y su dirección salieron de ajustar el modelo a estas mismas estaciones.");
    } else fal.push("Medidas de GPS o de radar, para comprobar el modelo.");
    var no = []; ["L", "W", "buz", "ztop", "rumbo", "rake", "lon"].forEach(function (k) { if (!pu[k] && !(k === "lon" && pu.lat)) no.push(NOM[k]); }); if (!pu.slip && !pu.mw) no.push("el deslizamiento"); if (no.length) sup.push("No pusiste " + M.unir(no).replace(/ y (?=[^y]*$)/, " ni ") + ": " + (no.length === 1 ? "quedó" : "quedaron") + " con el valor de partida.");
    sup.push("La corteza es elástica, pareja y de superficie plana (Okada, 1985), con ν = " + s.nu + ".", "El deslizamiento es igual en todo el plano. En la realidad varía mucho."); refs.push("Aki", "Bormann"); if (s.ej === "pedernales") refs.push("Nocquet", "Béjar", "Hayes"); if (Fs.some(function (z) { return /GEM/.test(z.origen || ""); })) refs.push("Styron");
    fal.push("El movimiento de los días y meses siguientes, que este cálculo no incluye.");
    return { nombre: s.ej === "pedernales" ? "Pedernales 2016" : s.fallas[0].nombre && s.fallas[0].nombre !== "Tu falla" ? s.fallas[0].nombre : "Deformación por una falla", tipo: "Informe de deformación por sismo", ejemplo: s.ej ? s.ej === "pedernales" ? "Es un caso publicado, puesto para probar la página: geometría aproximada de Slab2 y Nocquet et al. (2017), sin ajuste." : "Es una falla inventada, puesta para probar la página." : "", cifras: cif, secciones: sec, bien: bien, revisar: rev, supuesto: sup, falta: fal, refs: M.referencias(METODO.HTML, refs), pie: "Hecho con Deformación por falla. Es un modelo de primer orden, no una medida del terreno." };
  }

  function ct(k, op) { op.leer = function () { return x()[k]; }; op.poner = function (v) { B.poner(k, v); }; return op; }
  M.iniciar({
    clave: "okada-deformacion-v1", color: COLOR, orden: ["falla", "movimiento", "terreno", "corte", "gps"], datos: ["falla", "movimiento", "gps"], fichas: F, paneles: ["falla", "movimiento", "terreno", "perfil", "gnss", "metodologia"], metodo: "metodologia", abrirPanel: B.abrirPanel, antes: { modelo: "terreno" },
    tuEstudio: "Tu falla", ejNombre: "Por ejemplo, Falla del río", ejSitio: "Por ejemplo, Napo", pregunta: "¿Cuánto movería el suelo tu falla?", sub: "Dile el tamaño y cuánto se desliza, y verás qué sube, qué baja y qué se corre.", conQue: "Cambia un valor de la falla o del movimiento.",
    controles: {
      L: ct("L", { et: "Largo", ayuda: "a lo largo del rumbo", u: "km", min: 1, max: 500, base: 25, log: true, tope: [0.01, 3000] }), W: ct("W", { et: "Ancho", ayuda: "bajando por el plano", u: "km", min: 1, max: 200, base: 15, log: true, tope: [0.01, 1000] }),
      buz: ct("buz", { et: "Cuánto buza", u: "°", min: 5, max: 90, base: 45, paso: 1, tope: [0.5, 90] }), ztop: ct("ztop", { et: "Hondura del borde de arriba", ayuda: "0 si rompe el suelo", u: "km", min: 0, max: 50, base: 2, paso: 0.5, tope: [0, 700] }), rumbo: ct("rumbo", { et: "Rumbo", ayuda: "con la falla bajando a la derecha", u: "°", min: 0, max: 360, base: 0, paso: 1, tope: [-360, 720] }),
      rake: ct("rake", { et: "Rake", ayuda: "dirección exacta en el plano", u: "°", min: -180, max: 180, base: 90, paso: 1, tope: [-360, 360] }), slip: ct("slip", { et: "Deslizamiento", u: "m", min: 0.05, max: 30, base: 1, log: true, tope: [0, 200] }), mw: ct("mw", { et: "Magnitud", u: "Mw", min: 5, max: 9.2, base: 6.5, paso: 0.05, tope: [1, 9.8] })
    },
    hayDatos: hay, ejemplo: { es: function () { return !!S().ej; }, abrir: B.ejemplo, texto: "Es un caso puesto para probar la página: el sismo de Pedernales de 2016 o una falla inventada." }, informe: informe
  });
})();

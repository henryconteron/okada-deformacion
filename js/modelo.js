/* Cálculos del modelador: malla de desplazamientos, perfiles, comparación con
   GNSS e inversión lineal del deslizamiento. Usa okada.js y geo.js. */
(function (root) {
  "use strict";
  var O = root.OKADA || (typeof require !== "undefined" ? require("./okada.js") : null);
  var G = root.GEO || (typeof require !== "undefined" ? require("./geo.js") : null);

  /* Fallas del estado (lon, lat del punto medio del borde superior) a km en
     la proyección P. */
  function fallasKm(fallas, P) {
    return fallas.map(function (f) {
      var en = P.aKm(f.lon, f.lat);
      return { e0: en[0], n0: en[1], ztop: f.ztop, rumbo: f.rumbo, buz: f.buz, L: f.L, W: f.W,
               rake: f.rake, slip: f.slip, apertura: f.apertura || 0 };
    });
  }
  function origen(fallas) {
    var lo = 0, la = 0;
    fallas.forEach(function (f) { lo += f.lon; la += f.lat; });
    return G.Proyeccion(lo / fallas.length, la / fallas.length);
  }

  /* Desplazamiento (m) en una lista de puntos geográficos [[lon, lat], ...]. */
  function enPuntos(fallas, pts, nu) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    return pts.map(function (p) {
      var xy = P.aKm(p[0], p[1]);
      return O.desplazamientoVarias(xy[0], xy[1], F, nu);
    });
  }

  /* Malla regular en coordenadas Mercator (para que coincida exactamente con
     una imagen de Leaflet). lim: {oeste, este, sur, norte}. Devuelve
     {nx, ny, e, n, u: Float64Array por componente, lon[], lat[]} con la fila 0 al norte. */
  function mercY(lat) { var r = lat * Math.PI / 180; return Math.log(Math.tan(Math.PI / 4 + r / 2)); }
  function mercLat(y) { return (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180 / Math.PI; }
  function malla(fallas, lim, nx, ny, nu) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    var e = new Float64Array(nx * ny), n = new Float64Array(nx * ny), u = new Float64Array(nx * ny);
    var lons = [], lats = [];
    var y0 = mercY(lim.norte), y1 = mercY(lim.sur);
    for (var i = 0; i < nx; i++) lons.push(lim.oeste + (i + 0.5) / nx * (lim.este - lim.oeste));
    for (var j = 0; j < ny; j++) lats.push(mercLat(y0 + (j + 0.5) / ny * (y1 - y0)));
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var xy = P.aKm(lons[i], lats[j]);
      var d = O.desplazamientoVarias(xy[0], xy[1], F, nu);
      var k = j * nx + i;
      e[k] = d[0]; n[k] = d[1]; u[k] = d[2];
    }
    return { nx: nx, ny: ny, e: e, n: n, u: u, lon: lons, lat: lats, lim: lim };
  }

  /* Componente pedida de la malla. */
  function componente(M, cual, losv, lambda) {
    var N = M.nx * M.ny, out = new Float64Array(N);
    for (var k = 0; k < N; k++) {
      var v;
      if (cual === "u") v = M.u[k];
      else if (cual === "e") v = M.e[k];
      else if (cual === "n") v = M.n[k];
      else if (cual === "h") v = Math.hypot(M.e[k], M.n[k]);
      else {
        v = M.e[k] * losv[0] + M.n[k] * losv[1] + M.u[k] * losv[2];
        if (cual === "fase") {
          // Fase de ida y vuelta: 4π·LOS/λ, envuelta a [0, 1) ciclos.
          var c = 2 * v / lambda;
          v = c - Math.floor(c);
        }
      }
      out[k] = v;
    }
    return out;
  }

  /* Extensión del mapa que abarca las fallas con un margen proporcional a su tamaño. */
  function extension(fallas, factor) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    var xs = [], ys = [], tam = 0;
    F.forEach(function (f) {
      O.esquinas(f).forEach(function (c) { xs.push(c.e); ys.push(c.n); });
      tam = Math.max(tam, f.L, f.W, f.ztop + f.W * Math.sin(f.buz * Math.PI / 180));
    });
    var m = tam * (factor || 1.5);
    var a = P.aGeo(Math.min.apply(null, xs) - m, Math.min.apply(null, ys) - m);
    var b = P.aGeo(Math.max.apply(null, xs) + m, Math.max.apply(null, ys) + m);
    return { oeste: a[0], sur: a[1], este: b[0], norte: b[1] };
  }

  /* Perfil entre A y B (lon, lat). Devuelve distancias (km) y las componentes
     vertical, paralela al perfil (de A hacia B) y perpendicular (90° a la
     derecha de A→B), y las esquinas de las fallas proyectadas en el perfil. */
  function perfil(fallas, A, B, n, nu) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    var a = P.aKm(A[0], A[1]), b = P.aKm(B[0], B[1]);
    var de = b[0] - a[0], dn = b[1] - a[1], Ltot = Math.hypot(de, dn);
    var ue = de / Ltot, un = dn / Ltot;
    var out = { d: [], u: [], par: [], perp: [], e: [], n: [], lon: [], lat: [], largo: Ltot, az: (Math.atan2(de, dn) * 180 / Math.PI + 360) % 360 };
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1), x = a[0] + t * de, y = a[1] + t * dn;
      var d = O.desplazamientoVarias(x, y, F, nu);
      var g = P.aGeo(x, y);
      out.d.push(t * Ltot); out.u.push(d[2]); out.e.push(d[0]); out.n.push(d[1]);
      out.par.push(d[0] * ue + d[1] * un);
      out.perp.push(d[0] * un - d[1] * ue);
      out.lon.push(g[0]); out.lat.push(g[1]);
    }
    out.fallas = F.map(function (f) {
      return O.esquinas(f).map(function (c) {
        var rx = c.e - a[0], ry = c.n - a[1];
        return { d: rx * ue + ry * un, fuera: rx * un - ry * ue, z: c.z };
      });
    });
    return out;
  }

  /* Comparación con observaciones GNSS: obs = [{id, lon, lat, e, n, u (m), se, sn, su (m)}]. */
  function comparar(fallas, obs, nu) {
    var m = enPuntos(fallas, obs.map(function (o) { return [o.lon, o.lat]; }), nu);
    var filas = obs.map(function (o, i) {
      return { id: o.id, lon: o.lon, lat: o.lat, obs: [o.e, o.n, o.u], mod: m[i],
               res: [o.e - m[i][0], o.n - m[i][1], isFinite(o.u) ? o.u - m[i][2] : NaN] };
    });
    function rms(k) {
      var s = 0, c = 0;
      filas.forEach(function (f) { if (isFinite(f.res[k])) { s += f.res[k] * f.res[k]; c++; } });
      return c ? Math.sqrt(s / c) : NaN;
    }
    // Reducción de varianza: 1 − Σres² / Σobs²
    var sr = 0, so = 0;
    filas.forEach(function (f) { for (var k = 0; k < 3; k++) if (isFinite(f.res[k])) { sr += f.res[k] * f.res[k]; so += f.obs[k] * f.obs[k]; } });
    return { filas: filas, rms: [rms(0), rms(1), rms(2)], vr: so > 0 ? 1 - sr / so : NaN };
  }

  /* Inversión lineal por mínimos cuadrados ponderados de las componentes de
     deslizamiento (rumbo y buzamiento) de cada falla, con la geometría fija.
     Devuelve las fallas con rake y deslizamiento ajustados. */
  function invertir(fallas, obs, nu, usarVertical) {
    var nf = fallas.length, cols = 2 * nf;
    var P = origen(fallas);
    var filasG = [], d = [];
    var base = fallasKm(fallas, P);
    var verdes = [];   // verdes[j][i] = [ue, un, uz] por unidad de U1 (j par) o U2 (j impar)
    for (var j = 0; j < nf; j++) {
      for (var t = 0; t < 2; t++) {
        var f = Object.assign({}, base[j], { rake: t === 0 ? 0 : 90, slip: 1, apertura: 0 });
        verdes.push(obs.map(function (o) { var xy = P.aKm(o.lon, o.lat); return O.desplazamiento(xy[0], xy[1], f, nu); }));
      }
    }
    obs.forEach(function (o, i) {
      var comps = usarVertical && isFinite(o.u) ? 3 : 2;
      for (var k = 0; k < comps; k++) {
        // σ mínima: 5 mm en horizontal y 10 mm en vertical (el error del modelo domina).
        var piso = k < 2 ? 0.005 : 0.01, s = [o.se, o.sn, o.su][k];
        s = s > piso ? s : piso;
        var fila = [];
        for (var c = 0; c < cols; c++) fila.push(verdes[c][i][k] / s);
        filasG.push(fila); d.push([o.e, o.n, o.u][k] / s);
      }
    });
    if (filasG.length < cols) return { error: "Hacen falta más observaciones que incógnitas." };
    // Ecuaciones normales GᵀG m = Gᵀd
    var A = [], b = [];
    for (var p = 0; p < cols; p++) {
      A.push(new Array(cols).fill(0)); b.push(0);
      for (var r = 0; r < filasG.length; r++) b[p] += filasG[r][p] * d[r];
      for (var q = 0; q < cols; q++) for (r = 0; r < filasG.length; r++) A[p][q] += filasG[r][p] * filasG[r][q];
    }
    var inv = invertirMatriz(A);
    if (!inv) return { error: "El sistema es singular: las estaciones no resuelven el deslizamiento de estas fallas." };
    var m = inv.map(function (fila) { return fila.reduce(function (s, v, k) { return s + v * b[k]; }, 0); });
    var chi2 = 0;
    filasG.forEach(function (fila, r) { var pr = fila.reduce(function (s, v, k) { return s + v * m[k]; }, 0); chi2 += Math.pow(pr - d[r], 2); });
    var res = fallas.map(function (f, j) {
      var u1 = m[2 * j], u2 = m[2 * j + 1];
      return Object.assign({}, f, { slip: Math.hypot(u1, u2), rake: Math.atan2(u2, u1) * 180 / Math.PI,
        sigma: [Math.sqrt(inv[2 * j][2 * j]), Math.sqrt(inv[2 * j + 1][2 * j + 1])] });
    });
    return { fallas: res, chi2: chi2, n: filasG.length, k: cols };
  }
  function invertirMatriz(A) {
    var n = A.length, M = A.map(function (f, i) { return f.concat(new Array(n).fill(0).map(function (_, j) { return i === j ? 1 : 0; })); });
    for (var c = 0; c < n; c++) {
      var piv = c;
      for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (Math.abs(M[piv][c]) < 1e-14 * (Math.abs(M[c][c]) + 1e-300) || M[piv][c] === 0) return null;
      var t = M[c]; M[c] = M[piv]; M[piv] = t;
      var v = M[c][c];
      for (var k = 0; k < 2 * n; k++) M[c][k] /= v;
      for (r = 0; r < n; r++) if (r !== c) {
        var fct = M[r][c];
        if (fct) for (k = 0; k < 2 * n; k++) M[r][k] -= fct * M[c][k];
      }
    }
    return M.map(function (f) { return f.slice(n); });
  }

  /* Lee observaciones GNSS de texto CSV o separado por espacios:
     id, lon, lat, E, N, U [, σE, σN, σU], en mm (por defecto) o m. */
  function leerGNSS(texto, unidad) {
    var k = unidad === "m" ? 1 : 0.001, obs = [], errores = [];
    texto.split(/\r?\n/).forEach(function (lin, i) {
      var l = lin.trim();
      if (!l || l[0] === "#") return;
      var c = l.split(/[,;\t ]+/);
      if (c.length < 5) { errores.push(i + 1); return; }
      var v = c.slice(1).map(function (x) { return parseFloat(x); });
      if (!isFinite(v[0]) || !isFinite(v[1]) || !isFinite(v[2]) || !isFinite(v[3])) {
        if (i === 0) return;           // encabezado
        errores.push(i + 1); return;
      }
      obs.push({ id: c[0], lon: v[0], lat: v[1], e: v[2] * k, n: v[3] * k, u: isFinite(v[4]) ? v[4] * k : NaN,
                 se: isFinite(v[5]) ? v[5] * k : NaN, sn: isFinite(v[6]) ? v[6] * k : NaN, su: isFinite(v[7]) ? v[7] * k : NaN });
    });
    return { obs: obs, errores: errores };
  }

  var api = { fallasKm: fallasKm, origen: origen, enPuntos: enPuntos, malla: malla, componente: componente,
    extension: extension, perfil: perfil, comparar: comparar, invertir: invertir, leerGNSS: leerGNSS, mercY: mercY, mercLat: mercLat };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MODELO = api;
})(this);

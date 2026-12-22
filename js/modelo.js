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
    var base = fallas[0].lon;
    fallas.forEach(function (f) { lo += base + G.deltaLon(f.lon, base); la += f.lat; });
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

  // Diferencias antes de envolver. Cada arista se cuenta una sola vez.
  function muestreoFase(los, nx, lambda) {
    var mascara = new Uint8Array(los.length), pares = 0;
    function comprobar(i, j) {
      if (Math.abs(los[i] - los[j]) > lambda / 4) {
        mascara[i] = mascara[j] = 1;
        pares++;
      }
    }
    for (var i = 0; i < los.length; i++) {
      if (i % nx) comprobar(i, i - 1);
      if (i >= nx) comprobar(i, i - nx);
    }
    return { mascara: mascara, pares: pares };
  }

  /* Extensión del mapa que abarca las fallas con un margen proporcional a su tamaño. */
  function extension(fallas, factor) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    var xs = [], ys = [], tam = 0;
    F.forEach(function (f) {
      O.esquinas(f).forEach(function (c) { xs.push(c.e); ys.push(c.n); });
      tam = Math.max(tam, f.L, f.W, f.ztop + f.W * O.inclinacion(f.buz).sd);
    });
    var m = tam * (factor || 1.5);
    var a = P.aGeo(Math.min.apply(null, xs) - m, Math.min.apply(null, ys) - m);
    var b = P.aGeo(Math.max.apply(null, xs) + m, Math.max.apply(null, ys) + m);
    var maxLat = Math.atan(Math.sinh(Math.PI)) * 180 / Math.PI;
    var sur = Math.max(-maxLat, a[1]), norte = Math.min(maxLat, b[1]);
    return { oeste: a[0], sur: sur, este: b[0], norte: norte, recortada: sur !== a[1] || norte !== b[1] };
  }

  /* Perfil entre A y B (lon, lat). Devuelve distancias (km) y las componentes
     vertical, paralela al perfil (de A hacia B) y perpendicular (90° a la
     derecha de A→B), y las esquinas de las fallas proyectadas en el perfil. */
  function perfil(fallas, A, B, n, nu) {
    var P = origen(fallas), F = fallasKm(fallas, P);
    var a = P.aKm(A[0], A[1]), b = P.aKm(B[0], B[1]);
    // El arco corto de AB puede cruzar el meridiano opuesto al origen.
    var de = P.aKm(P.lon0 + G.deltaLon(B[0], A[0]), P.lat0)[0], dn = b[1] - a[1], Ltot = Math.hypot(de, dn);
    if (!(Ltot > 0) || !Number.isInteger(n) || n < 2) throw new RangeError("El perfil requiere dos puntos distintos y dos muestras como mínimo.");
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
    // Intersección de AB con el borde superior de cada ruptura superficial.
    out.cortes = [];
    out.fallas.forEach(function (c) {
      var a = c[0], b = c[1];
      if (a.z !== 0 || a.fuera === b.fuera) return;
      var t = a.fuera / (a.fuera - b.fuera);
      var cruce = a.d + t * (b.d - a.d);
      if (t >= 0 && t <= 1 && cruce > 0 && cruce < Ltot) out.cortes.push(cruce);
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
    var cuentas = [];
    function rms(k) {
      var s = 0, c = 0;
      filas.forEach(function (f) { if (isFinite(f.res[k])) { s += f.res[k] * f.res[k]; c++; } });
      cuentas[k] = c;
      return c ? Math.sqrt(s / c) : NaN;
    }
    // Reducción de varianza: 1 − Σres² / Σobs²
    var sr = 0, so = 0;
    filas.forEach(function (f) { for (var k = 0; k < 3; k++) if (isFinite(f.res[k])) { sr += f.res[k] * f.res[k]; so += f.obs[k] * f.obs[k]; } });
    return { filas: filas, rms: [rms(0), rms(1), rms(2)], cuentas: cuentas, vr: so > 0 ? 1 - sr / so : NaN };
  }

  /* Inversión lineal por mínimos cuadrados ponderados de las componentes de
     deslizamiento (rumbo y buzamiento) de cada falla, con la geometría fija.
     Devuelve las fallas con rake y deslizamiento ajustados. */
  function invertir(fallas, obs, nu, usarVertical) {
    var nf = fallas.length, cols = 2 * nf;
    var P = origen(fallas);
    var filasG = [], d = [];
    var base = fallasKm(fallas, P);
    // La apertura permanece fija. Su señal es el término independiente.
    var fija = enPuntos(fallas.map(function (f) {
      return Object.assign({}, f, { slip: 0 });
    }), obs.map(function (o) { return [o.lon, o.lat]; }), nu);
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
        filasG.push(fila); d.push(([o.e, o.n, o.u][k] - fija[i][k]) / s);
      }
    });
    if (filasG.length < cols) return { error: "Hacen falta más observaciones que incógnitas." };
    if (!d.every(Number.isFinite) || filasG.some(function (r) { return !r.every(Number.isFinite); })) {
      return { error: "Hay datos o predicciones indefinidos. Revisa las estaciones sobre la traza." };
    }
    var ajuste = resolverQR(filasG, d);
    if (!ajuste) return { error: "Las estaciones no distinguen las componentes de las fallas con suficiente estabilidad. Revisa segmentos coincidentes y cobertura." };
    var m = ajuste.m;
    var chi2 = 0;
    filasG.forEach(function (fila, r) { var pr = fila.reduce(function (s, v, k) { return s + v * m[k]; }, 0); chi2 += Math.pow(pr - d[r], 2); });
    var res = fallas.map(function (f, j) {
      var u1 = m[2 * j], u2 = m[2 * j + 1];
      return Object.assign({}, f, { slip: Math.hypot(u1, u2), rake: Math.atan2(u2, u1) * 180 / Math.PI,
        sigma: ajuste.sigma.slice(2 * j, 2 * j + 2) });
    });
    if (!Number.isFinite(chi2) || !m.concat(ajuste.sigma).every(Number.isFinite)) {
      return { error: "El ajuste no produjo una solución finita." };
    }
    return { fallas: res, chi2: chi2, n: filasG.length, k: cols, razonPivotes: ajuste.razon };
  }

  // QR de Householder con pivoteo de columnas. La razón de diagonales
  // es un filtro de sensibilidad, no el número de condición espectral.
  function resolverQR(G, d) {
    var A = G.map(function (fila) { return fila.slice(); }), b = d.slice();
    var n = A.length, p = A[0].length, orden = [], i, j, k;
    for (j = 0; j < p; j++) orden.push(j);
    for (k = 0; k < p; k++) {
      var max = 0, piv = k;
      for (j = k; j < p; j++) {
        var norma = 0;
        for (i = k; i < n; i++) norma = Math.hypot(norma, A[i][j]);
        if (norma > max) { max = norma; piv = j; }
      }
      if (!Number.isFinite(max) || !max || (k && max <= 1e-4 * Math.abs(A[0][0]))) return null;
      for (i = 0; i < n; i++) {
        var tmp = A[i][piv]; A[i][piv] = A[i][k]; A[i][k] = tmp;
      }
      tmp = orden[piv]; orden[piv] = orden[k]; orden[k] = tmp;
      var v = [], signo = A[k][k] < 0 ? -1 : 1;
      for (i = k; i < n; i++) v[i] = A[i][k] / max;
      v[k] += signo;
      var beta = signo / v[k];
      for (j = k + 1; j <= p; j++) {
        var prod = 0;
        for (i = k; i < n; i++) prod += v[i] * (j === p ? b[i] : A[i][j]);
        for (i = k; i < n; i++) {
          if (j === p) b[i] -= beta * prod * v[i];
          else A[i][j] -= beta * prod * v[i];
        }
      }
      A[k][k] = -signo * max;
    }
    function resolver(y) {
      var x = [];
      for (var r = p - 1; r >= 0; r--) {
        var z = y[r];
        for (var c = r + 1; c < p; c++) z -= A[r][c] * x[orden[c]];
        x[orden[r]] = z / A[r][r];
      }
      return x;
    }
    // Desviaciones formales por normas de filas de R⁻¹, en orden original.
    var sigma = new Array(p).fill(0);
    for (j = 0; j < p; j++) {
      var e = new Array(p).fill(0); e[j] = 1;
      var col = resolver(e);
      for (i = 0; i < p; i++) sigma[i] = Math.hypot(sigma[i], col[i]);
    }
    return { m: resolver(b), sigma: sigma, razon: Math.abs(A[p - 1][p - 1] / A[0][0]) };
  }

  /* Lee observaciones GNSS de texto CSV o separado por espacios:
     id, lon, lat, E, N, U [, σE, σN, σU], en mm (por defecto) o m. */
  function leerGNSS(texto, unidad) {
    var k = unidad === "m" ? 1 : 0.001, obs = [], errores = [];
    texto.split(/\r?\n/).forEach(function (lin, i) {
      var l = lin.trim();
      if (!l || l[0] === "#") return;
      // Con «;», tabulador o espacios la coma es decimal; solo separa columnas si no hay otro separador.
      var porEspacios = l.split(/\s+/), decimal = /^[+-]?\d+,\d+$/;
      var sep = l.includes(";") ? ";" : l.includes("\t") ? "\t" : !l.includes(",") ||
        (porEspacios.length >= 5 && porEspacios.slice(1).some(function (x) { return decimal.test(x); })) ? /\s+/ : ",";
      var c = l.split(sep).map(function (x) { x = x.trim(); return sep !== "," && decimal.test(x) ? x.replace(",", ".") : x; });
      if (!obs.length && /^(lon|longitud|longitude)$/i.test(c[1]) && /^(lat|latitud|latitude)$/i.test(c[2])) return;
      function valor(x) {
        return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x) ? Number(x) : NaN;
      }
      var v = c.slice(1).map(valor);
      if (!c[0] || c.length < 5 || c.length > 9 || !v.slice(0, 4).every(Number.isFinite) ||
          Math.abs(v[0]) > 180 || Math.abs(v[1]) > 90 ||
          c.slice(5).some(function (x, j) {
            if (/^(?:x|na|nan)?$/i.test(x)) return false;
            return !Number.isFinite(v[j + 4]) || (j > 0 && v[j + 4] <= 0);
          })) {
        errores.push(i + 1); return;
      }
      obs.push({ id: c[0], lon: v[0], lat: v[1], e: v[2] * k, n: v[3] * k,
                 u: v[4] * k, se: v[5] * k, sn: v[6] * k, su: v[7] * k });
    });
    return { obs: obs, errores: errores };
  }

  function propuestaGem(ft, actual) {
    var p = ft.properties, cs = ft.geometry.coordinates;
    var a = cs[0], b = cs[cs.length - 1], rd = G.rumboDistancia(a[0], a[1], b[0], b[1]);
    var rosa = "N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split(" ");
    var dir = rosa.indexOf(String(p.dip_dir).toUpperCase());
    var invertir = dir >= 0 && (dir * 22.5 - rd.az + 360) % 360 > 180;
    function preferido(valor) {
      var t = String(valor).replace(/^\s*\(/, "").split(",")[0].replace(/\)$/, "").trim();
      return t ? Number(t) : NaN;
    }
    var buz = preferido(p.average_dip), z0 = preferido(p.upper_seis_depth), z1 = preferido(p.lower_seis_depth);
    var x = Object.assign({}, actual, {
      lon: G.deltaLon(a[0] + G.deltaLon(b[0], a[0]) / 2, 0), lat: (a[1] + b[1]) / 2,
      rumbo: (rd.az + (invertir ? 180 : 0)) % 360, L: rd.d,
      nombre: p._nombre || p.name || p.catalog_id || "Traza GEM"
    });
    var fuentes = { buz: "heredado", ztop: "heredado", W: "heredado" };
    if (buz > 0 && buz <= 90) { x.buz = buz; fuentes.buz = "GEM"; }
    if (Number.isFinite(z0) && z0 >= 0) {
      x.ztop = z0; fuentes.ztop = "GEM";
      if (Number.isFinite(z1) && z1 > z0) {
        x.W = (z1 - z0) / O.inclinacion(x.buz).sd;
        fuentes.W = "derivado";
      }
    }
    return { falla: x, fuentes: fuentes, invertida: invertir, direccion: dir >= 0 ? rosa[dir] : null };
  }

  // Solo parámetros físicos. Los archivos exportados no contienen observaciones.
  function metadatos(fallas, nu, mu, sat, malla, perfil) {
    var P = origen(fallas);
    return {
      esquema: "okada-deformacion/1", modelo: "Okada 1985, superficie", nu: nu, mu_GPa: mu,
      proyeccion: { metodo: "WGS84 local, radios M y N en el origen", lon0: P.lon0, lat0: P.lat0 },
      unidades: "lon, lat, rumbo, buz y rake en grados. L, W y ztop en km. slip, apertura y ENU en m.",
      referencia: "Centro del borde superior. Profundidad positiva hacia abajo. Buzamiento a la derecha.",
      radar: { rumbo_deg: sat.rumbo, incidencia_deg: sat.inc, lambda_m: sat.lambda / 100,
        mirada: "derecha", signo_LOS: "positivo hacia el sensor", fase: "2 LOS / lambda, módulo 1 ciclo" },
      mascara: "1 si un vecino ortogonal difiere más de lambda/4 en LOS. Perfil con vecinos a lo largo de AB. Vacío en traza.",
      malla: malla, perfil: perfil,
      fallas: fallas.map(function (x) {
        return { lon: x.lon, lat: x.lat, ztop: x.ztop, rumbo: x.rumbo, buz: x.buz, L: x.L, W: x.W,
          rake: x.rake, slip: x.slip, apertura: x.apertura || 0, origen: x.origen || "manual" };
      })
    };
  }

  function geojson(fallas, meta) {
    var P = origen(fallas);
    return { type: "FeatureCollection", metadatos: meta, features: fallasKm(fallas, P).map(function (k, i) {
      var esquinas = O.esquinas(k), vertical = O.inclinacion(k.buz).cd === 0;
      var c = esquinas.map(function (q) {
        var g = P.aGeo(q.e, q.n);
        return [g[0], g[1], -q.z * 1000];
      });
      var x = fallas[i];
      if (c.some(function (q) { return Math.abs(q[0]) > 180 || Math.abs(q[1]) > 90; })) {
        throw new RangeError("La huella sale del dominio geográfico. Divide los segmentos en el antimeridiano antes de exportar.");
      }
      return { type: "Feature",
        geometry: vertical ? { type: "LineString", coordinates: c.slice(0, 2) } :
          { type: "Polygon", coordinates: [[c[0], c[3], c[2], c[1], c[0]]] },
        properties: { nombre: x.nombre || "Segmento " + (i + 1), rumbo: k.rumbo, buzamiento: k.buz,
          rake: k.rake, largo_km: k.L, ancho_km: k.W, prof_techo_km: k.ztop, prof_base_km: esquinas[2].z,
          deslizamiento_m: k.slip, apertura_m: k.apertura, origen: x.origen || "manual",
          nota: "Z en metros respecto a la superficie plana del modelo. En vertical la línea representa el borde superior." } };
    }) };
  }

  var api = { propuestaGem: propuestaGem, metadatos: metadatos, geojson: geojson, fallasKm: fallasKm, origen: origen, enPuntos: enPuntos, malla: malla, componente: componente,
    muestreoFase: muestreoFase, extension: extension, perfil: perfil, comparar: comparar, invertir: invertir, leerGNSS: leerGNSS, mercY: mercY, mercLat: mercLat };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MODELO = api;
})(this);

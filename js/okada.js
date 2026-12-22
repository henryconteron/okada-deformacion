/* Okada (1985): desplazamiento en la superficie de un semiespacio elástico,
   homogéneo e isótropo, por una dislocación uniforme en una falla rectangular.

   Okada, Y. (1985). Surface deformation due to shear and tensile faults in a
   half-space. Bulletin of the Seismological Society of America, 75(4), 1135–1154.
   https://doi.org/10.1785/BSSA0750041135

   Ecuaciones (24)–(30) del artículo, con el tratamiento de singularidades de
   Okada (1992, sección "singularities"): si q = 0 el término atan se anula; si
   R + η = 0 se usa ln(R+η) → −ln(R−η) y 1/(R+η) → 0; si R + ξ = 0, 1/(R+ξ) → 0.

   Sistema de Okada: x a lo largo del rumbo, y perpendicular (a la izquierda del
   rumbo), z hacia arriba. La falla va de x = 0 a x = L y, a lo largo del
   buzamiento, desde el borde inferior (profundidad d, en y = 0) hacia arriba un
   ancho W. Buza hacia −y (a la derecha del rumbo, convención de Aki y Richards).
   U1: rumbo (positivo = sinestral), U2: buzamiento (positivo = inversa),
   U3: apertura. Desplazamiento del bloque colgante respecto del yacente. */
(function (root) {
  "use strict";
  var PI2 = 2 * Math.PI;
  var EPS_COS = 1e-4;  // |cos δ| menor: falla vertical (buzamiento > 89.994°)

  // El núcleo y la geometría deben usar el mismo límite vertical.
  function inclinacion(buz) {
    var rad = buz * Math.PI / 180, cd = Math.cos(rad), sd = Math.sin(rad);
    return Math.abs(cd) <= EPS_COS ? { cd: 0, sd: Math.sign(sd) } : { cd: cd, sd: sd };
  }

  // Términos de una esquina (ξ, η) para las tres componentes de U1, U2 y U3.
  function esquina(xi, eta, q, sd, cd, a, out) {
    // a = μ/(λ+μ) = 1 − 2ν
    var R2 = xi * xi + eta * eta + q * q;
    var R = Math.sqrt(R2);
    var yb = eta * cd + q * sd;          // ỹ
    var db = eta * sd - q * cd;          // d̃
    var X = Math.sqrt(xi * xi + q * q);

    // Singularidades (Okada 1992)
    var ReInv, lnRe;                      // 1/(R+η), ln(R+η)
    if (R + eta < 1e-12 * (R + 1)) { ReInv = 0; lnRe = -Math.log(R - eta); }
    else { ReInv = 1 / (R + eta); lnRe = Math.log(R + eta); }
    var RxInv = (R + xi < 1e-12 * (R + 1)) ? 0 : 1 / (R + xi);
    var th = (Math.abs(q) < 1e-14 * (R + 1)) ? 0 : Math.atan(xi * eta / (q * R));

    var I1, I2, I3, I4, I5;
    if (cd > EPS_COS) {
      var Rd = R + db;
      I5 = (Math.abs(xi) < 1e-14 * (R + 1)) ? 0 :
        a * 2 / cd * Math.atan((eta * (X + q * cd) + X * (R + X) * sd) / (xi * (R + X) * cd));
      I4 = a / cd * (Math.log(Rd) - sd * lnRe);
      I3 = a * (yb / (cd * Rd) - lnRe) + sd / cd * I4;
      I2 = a * (-lnRe) - I3;
      I1 = a * (-xi / (cd * Rd)) - sd / cd * I5;
    } else {
      // cos δ = 0 (ec. 29). Vale para sen δ = ±1.
      var Rd0 = R + db;
      I5 = -a * xi * sd / Rd0;
      I4 = -a * q / Rd0;
      I3 = a / 2 * (eta / Rd0 + yb * q / (Rd0 * Rd0) - lnRe);
      I2 = a * (-lnRe) - I3;
      I1 = -a / 2 * xi * q / (Rd0 * Rd0);
    }

    // Rumbo (ec. 25), sin el factor −U1/2π
    out[0] = xi * q / R * ReInv + th + I1 * sd;
    out[1] = yb * q / R * ReInv + q * cd * ReInv + I2 * sd;
    out[2] = db * q / R * ReInv + q * sd * ReInv + I4 * sd;
    // Buzamiento (ec. 26), sin el factor −U2/2π
    out[3] = q / R - I3 * sd * cd;
    out[4] = yb * q / R * RxInv + cd * th - I1 * sd * cd;
    out[5] = db * q / R * RxInv + sd * th - I5 * sd * cd;
    // Apertura (ec. 27), sin el factor U3/2π
    out[6] = q * q / R * ReInv - I3 * sd * sd;
    out[7] = -db * q / R * RxInv - sd * (xi * q / R * ReInv - th) - I1 * sd * sd;
    out[8] = yb * q / R * RxInv + cd * (xi * q / R * ReInv - th) - I5 * sd * sd;
  }

  /* Desplazamiento en el punto (x, y) de la superficie, en el sistema de Okada.
     d: profundidad del borde inferior (> 0). dip en grados. nu: Poisson.
     Devuelve [ux, uy, uz] en las unidades de U. */
  function okada85(x, y, d, dip, L, W, U1, U2, U3, nu) {
    if (nu === undefined) nu = 0.25;
    var ang = inclinacion(dip), sd = ang.sd, cd = ang.cd;
    var a = 1 - 2 * nu;
    var p = y * cd + d * sd;
    var q = y * sd - d * cd;
    var s = [0, 0, 0, 0, 0, 0, 0, 0, 0], t = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    // Notación de Chinnery (ec. 24): f(x,p) − f(x,p−W) − f(x−L,p) + f(x−L,p−W)
    var signos = [1, -1, -1, 1];
    var xs = [x, x, x - L, x - L], ps = [p, p - W, p, p - W];
    for (var k = 0; k < 4; k++) {
      esquina(xs[k], ps[k], q, sd, cd, a, t);
      for (var j = 0; j < 9; j++) s[j] += signos[k] * t[j];
    }
    var ux = -U1 / PI2 * s[0] - U2 / PI2 * s[3] + U3 / PI2 * s[6];
    var uy = -U1 / PI2 * s[1] - U2 / PI2 * s[4] + U3 / PI2 * s[7];
    var uz = -U1 / PI2 * s[2] - U2 / PI2 * s[5] + U3 / PI2 * s[8];
    // Sobre la traza de una falla que llega a la superficie el desplazamiento
    // es discontinuo y no tiene un valor único: se devuelve NaN.
    var tam = L + W, tol = 1e-9 * tam;
    if (d - W * sd <= tol && Math.abs(y - W * cd) <= tol && x >= -tol && x <= L + tol) return [NaN, NaN, NaN];
    if (!isFinite(ux) || !isFinite(uy) || !isFinite(uz)) return [NaN, NaN, NaN];
    return [ux, uy, uz];
  }

  /* Falla en coordenadas geográficas locales (km, Este-Norte con origen
     arbitrario). La falla se define por el punto medio de su borde superior
     (e0, n0), la profundidad de ese borde ztop (km, > 0 hacia abajo), rumbo
     (°, buza a la derecha), buzamiento, largo L y ancho W (km), rake (°),
     deslizamiento y apertura (m). Devuelve [uE, uN, uZ] en metros. */
  function desplazamiento(e, n, f, nu) {
    var s = f.rumbo * Math.PI / 180, ang = inclinacion(f.buz);
    var cs = Math.cos(s), ss = Math.sin(s);
    var cd = ang.cd, sd = ang.sd;
    // Esquina de Okada: borde inferior, extremo x = 0.
    // Borde superior medio → borde inferior medio: bajar W a lo largo del
    // buzamiento, que en planta es la dirección rumbo + 90°.
    var de = e - f.e0, dn = n - f.n0;
    var xa = dn * cs + de * ss;          // a lo largo del rumbo
    var ya = dn * ss - de * cs;          // perpendicular, a la izquierda
    var x = xa + f.L / 2;
    var y = ya + W_h(f, cd);             // el borde inferior está a W·cosδ a la derecha
    var d = f.ztop + f.W * sd;
    var rk = f.rake * Math.PI / 180;
    var U1 = f.slip * Math.cos(rk), U2 = f.slip * Math.sin(rk), U3 = f.apertura || 0;
    var u = okada85(x, y, d, f.buz, f.L, f.W, U1, U2, U3, nu);
    // Del sistema de Okada a Este-Norte
    return [ss * u[0] - cs * u[1], cs * u[0] + ss * u[1], u[2]];
  }
  function W_h(f, cd) { return f.W * cd; }

  /* Suma de varias fallas. */
  function desplazamientoVarias(e, n, fallas, nu) {
    var r = [0, 0, 0];
    for (var i = 0; i < fallas.length; i++) {
      var u = desplazamiento(e, n, fallas[i], nu);
      r[0] += u[0]; r[1] += u[1]; r[2] += u[2];
    }
    return r;
  }

  /* Línea de vista InSAR. rumboVuelo: azimut de la trayectoria del satélite
     (° desde el norte), inc: ángulo de incidencia (°), radar mirando a la
     derecha. Positivo = acercamiento al satélite. */
  function vectorLOS(rumboVuelo, inc) {
    var a = rumboVuelo * Math.PI / 180, t = inc * Math.PI / 180;
    return [-Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)];
  }
  function los(u, v) { return u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; }

  /* Momento sísmico (N·m) y Mw de Hanks y Kanamori (1979), con la constante
     9.1 de la IASPEI (2013). mu en Pa, L y W en km, slip en m. */
  function momento(f, mu) { return mu * f.L * 1e3 * f.W * 1e3 * Math.abs(f.slip); }
  function mwDeM0(m0) { return (2 / 3) * (Math.log10(m0) - 9.1); }
  function m0DeMw(mw) { return Math.pow(10, 1.5 * mw + 9.1); }

  /* Esquinas de la falla en planta (E, N en km) y sus profundidades. */
  function esquinas(f) {
    var s = f.rumbo * Math.PI / 180, ang = inclinacion(f.buz);
    var ue = [Math.sin(s), Math.cos(s)];                 // rumbo
    var ub = [Math.cos(s), -Math.sin(s)];                // dirección de buzamiento en planta
    var h = f.W * ang.cd, z1 = f.ztop + f.W * ang.sd;
    var a = [f.e0 - ue[0] * f.L / 2, f.n0 - ue[1] * f.L / 2];
    var b = [f.e0 + ue[0] * f.L / 2, f.n0 + ue[1] * f.L / 2];
    return [
      { e: a[0], n: a[1], z: f.ztop },
      { e: b[0], n: b[1], z: f.ztop },
      { e: b[0] + ub[0] * h, n: b[1] + ub[1] * h, z: z1 },
      { e: a[0] + ub[0] * h, n: a[1] + ub[1] * h, z: z1 }
    ];
  }

  var api = {
    inclinacion: inclinacion, okada85: okada85, desplazamiento: desplazamiento, desplazamientoVarias: desplazamientoVarias,
    vectorLOS: vectorLOS, los: los, momento: momento, mwDeM0: mwDeM0, m0DeMw: m0DeMw, esquinas: esquinas
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OKADA = api;
})(this);

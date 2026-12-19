/* Escalas de color del mapa. Divergente (azul–blanco–rojo) para componentes
   con signo, secuencial para magnitudes y cíclica para franjas de
   interferograma. */
(function (root) {
  "use strict";
  var DIV = [[33, 76, 140], [52, 120, 182], [110, 166, 207], [176, 208, 228], [246, 246, 246],
             [245, 196, 168], [226, 135, 102], [189, 70, 55], [128, 22, 32]];
  var SEC = [[255, 255, 229], [254, 236, 168], [254, 196, 79], [251, 140, 40], [227, 82, 23], [176, 41, 12], [110, 20, 8]];
  function interp(stops, t) {
    t = Math.max(0, Math.min(1, t));
    var x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
    var a = stops[i], b = stops[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function hsv(h) {
    // h en [0,1): tono con saturación y valor altos, como en los interferogramas usuales.
    var s = 0.85, v = 0.95, i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    var r, g, b;
    switch (((i % 6) + 6) % 6) { case 0: r = v; g = t; b = p; break; case 1: r = q; g = v; b = p; break; case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break; case 4: r = t; g = p; b = v; break; default: r = v; g = p; b = q; }
    return [r * 255, g * 255, b * 255];
  }
  /* Devuelve f(v) → [r, g, b] y el gradiente CSS de la barra. */
  function escala(tipo, vmin, vmax) {
    var f, css;
    if (tipo === "div") {
      var m = Math.max(Math.abs(vmin), Math.abs(vmax)) || 1;
      f = function (v) { return interp(DIV, 0.5 + v / (2 * m)); };
      css = DIV; vmin = -m; vmax = m;
    } else if (tipo === "sec") {
      f = function (v) { return interp(SEC, (v - vmin) / ((vmax - vmin) || 1)); };
      css = SEC;
    } else {
      f = function (v) { return hsv(v); };
      css = []; for (var k = 0; k <= 12; k++) css.push(hsv(k / 12));
      vmin = 0; vmax = 1;
    }
    var grad = "linear-gradient(90deg," + css.map(function (c, i) {
      return "rgb(" + c.map(Math.round).join(",") + ") " + (100 * i / (css.length - 1)).toFixed(1) + "%";
    }).join(",") + ")";
    return { f: f, css: grad, vmin: vmin, vmax: vmax };
  }
  var api = { escala: escala };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.COLORES = api;
})(this);

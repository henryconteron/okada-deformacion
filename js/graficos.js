/* Gráficos SVG sin dependencias (mismo estilo que las otras herramientas).
   Los colores vienen de clases CSS, así que respetan el modo claro y oscuro. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var ANCHO = 680;
  var M = { izq: 64, der: 18, arr: 16, aba: 46 };

  function el(tag, attrs, padre, texto) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (texto !== undefined) e.textContent = texto;
    if (padre) padre.appendChild(e);
    return e;
  }
  function lienzo(cont, titulo, alto) {
    cont.innerHTML = "";
    var svg = el("svg", { viewBox: "0 0 " + ANCHO + " " + alto, role: "img", class: "grafico", preserveAspectRatio: "xMidYMid meet" }, cont);
    if (titulo) el("title", {}, svg, titulo);
    return { svg: svg, x0: M.izq, x1: ANCHO - M.der, y0: alto - M.aba, y1: M.arr, alto: alto };
  }
  function lineal(d0, d1, r0, r1) { return function (v) { return r0 + (v - d0) / (d1 - d0) * (r1 - r0); }; }
  function pasoBonito(rango, n) {
    var bruto = rango / n, mag = Math.pow(10, Math.floor(Math.log10(bruto))), r = bruto / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }
  function marcas(d0, d1, n) {
    var p = pasoBonito(d1 - d0, n || 6), out = [];
    for (var v = Math.ceil(d0 / p) * p; v <= d1 + p * 1e-9; v += p) out.push(Math.abs(v) < p * 1e-9 ? 0 : v);
    return out;
  }
  function fmt(v) {
    var a = Math.abs(v);
    if (a === 0) return "0";
    if (a >= 1e4 || a < 1e-3) return v.toExponential(0).replace("e+", "e");
    if (a >= 1) return String(+v.toFixed(2));
    return String(+v.toPrecision(2));
  }
  function extremos(vals, margen) {
    var v = vals.filter(isFinite);
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v);
    if (hi === lo) { lo -= 0.5; hi += 0.5; }
    var m = (hi - lo) * (margen === undefined ? 0.08 : margen);
    return [lo - m, hi + m];
  }
  function ejes(L, sx, sy, ex, ey, etqX, etqY) {
    var g = el("g", {}, L.svg);
    marcas(ex[0], ex[1], 8).forEach(function (v) {
      var x = sx(v);
      el("line", { x1: x, x2: x, y1: L.y0, y2: L.y1, class: "rejilla" }, g);
      el("text", { x: x, y: L.y0 + 16, "text-anchor": "middle", class: "etiqueta" }, g, fmt(v));
    });
    marcas(ey[0], ey[1], 6).forEach(function (v) {
      var y = sy(v);
      el("line", { x1: L.x0, x2: L.x1, y1: y, y2: y, class: "rejilla" }, g);
      el("text", { x: L.x0 - 6, y: y + 4, "text-anchor": "end", class: "etiqueta" }, g, fmt(v));
    });
    el("rect", { x: L.x0, y: L.y1, width: L.x1 - L.x0, height: L.y0 - L.y1, class: "marco", fill: "none" }, g);
    if (etqX) el("text", { x: (L.x0 + L.x1) / 2, y: L.alto - 8, "text-anchor": "middle", class: "etiqueta" }, g, etqX);
    if (etqY) el("text", { x: 14, y: (L.y0 + L.y1) / 2, transform: "rotate(-90 14 " + (L.y0 + L.y1) / 2 + ")", "text-anchor": "middle", class: "etiqueta" }, g, etqY);
  }
  function linea(L, xs, ys, sx, sy, clase, cortes) {
    var d = "", continuar = false;
    for (var i = 0; i < xs.length; i++) {
      if (!isFinite(ys[i])) { continuar = false; continue; }
      if (continuar && cortes.some(function (x) { return xs[i - 1] < x && x <= xs[i]; })) continuar = false;
      d += (continuar ? "L" : "M") + sx(xs[i]).toFixed(1) + "," + sy(ys[i]).toFixed(1);
      continuar = true;
    }
    return el("path", { d: d, class: "linea " + clase, fill: "none" }, L.svg);
  }
  function leyenda(L, items) {
    var g = el("g", {}, L.svg), x = L.x0 + 10, y = L.y1 + 8, alto = items.length * 18 + 8;
    el("rect", { x: x - 4, y: y - 2, width: 215, height: alto, rx: 6, class: "fondo-leyenda" }, g);
    items.forEach(function (it, i) {
      var yy = y + 12 + i * 18;
      el("line", { x1: x + 2, x2: x + 26, y1: yy - 4, y2: yy - 4, class: "linea " + it.clase }, g);
      el("text", { x: x + 32, y: yy, class: "etiqueta" }, g, it.texto);
    });
  }

  /* Perfil de desplazamiento: P de MODELO.perfil, en m (se muestra en cm si es pequeño). */
  function perfil(cont, P, losP) {
    var L = lienzo(cont, "Perfil de desplazamiento", 330);
    var todos = P.u.concat(P.par, P.perp, losP || []);
    var max = Math.max.apply(null, todos.filter(isFinite).map(Math.abs).concat([0]));
    var k = max < 0.5 ? 100 : 1, unidad = k === 100 ? "cm" : "m";
    function esc(a) { return a.map(function (v) { return v * k; }); }
    var ex = [0, P.largo], ey = extremos(todos.map(function (v) { return v * k; }).concat([0]));
    var sx = lineal(ex[0], ex[1], L.x0, L.x1), sy = lineal(ey[0], ey[1], L.y0, L.y1);
    ejes(L, sx, sy, ex, ey, "Distancia desde A (km)", "Desplazamiento (" + unidad + ")");
    el("line", { x1: L.x0, x2: L.x1, y1: sy(0), y2: sy(0), class: "guia" }, L.svg);
    linea(L, P.d, esc(P.u), sx, sy, "s-u", P.cortes);
    linea(L, P.d, esc(P.par), sx, sy, "s-par", P.cortes);
    linea(L, P.d, esc(P.perp), sx, sy, "s-perp", P.cortes);
    var it = [{ clase: "s-u", texto: "Vertical" }, { clase: "s-par", texto: "Horizontal paralela (A→B)" }, { clase: "s-perp", texto: "Horizontal perp. (+ a la derecha)" }];
    if (losP) { linea(L, P.d, esc(losP), sx, sy, "s-los discontinua", P.cortes); it.push({ clase: "s-los discontinua", texto: "Línea de vista InSAR" }); }
    leyenda(L, it);
    return { k: k, unidad: unidad };
  }

  /* Corte vertical: fallas proyectadas en el plano del perfil. */
  function corte(cont, P) {
    var zmax = 0;
    P.fallas.forEach(function (c) { c.forEach(function (p) { zmax = Math.max(zmax, p.z); }); });
    zmax = Math.max(5, zmax * 1.15);
    var anchoUtil = ANCHO - M.izq - M.der;
    var alto = Math.max(140, Math.min(420, anchoUtil * zmax / P.largo + M.arr + M.aba));
    var L = lienzo(cont, "Corte vertical", alto);
    var ex = [0, P.largo], ez = [0, zmax];
    var sx = lineal(ex[0], ex[1], L.x0, L.x1), sz = lineal(0, zmax, L.y1, L.y0);
    var g = el("g", {}, L.svg);
    marcas(0, P.largo, 8).forEach(function (v) {
      el("line", { x1: sx(v), x2: sx(v), y1: L.y0, y2: L.y1, class: "rejilla" }, g);
      el("text", { x: sx(v), y: L.y0 + 16, "text-anchor": "middle", class: "etiqueta" }, g, fmt(v));
    });
    marcas(0, zmax, 5).forEach(function (v) {
      el("line", { x1: L.x0, x2: L.x1, y1: sz(v), y2: sz(v), class: "rejilla" }, g);
      el("text", { x: L.x0 - 6, y: sz(v) + 4, "text-anchor": "end", class: "etiqueta" }, g, fmt(v));
    });
    el("rect", { x: L.x0, y: L.y1, width: L.x1 - L.x0, height: L.y0 - L.y1, class: "marco", fill: "none" }, g);
    el("text", { x: (L.x0 + L.x1) / 2, y: L.alto - 8, "text-anchor": "middle", class: "etiqueta" }, g, "Distancia desde A (km)");
    el("text", { x: 14, y: (L.y0 + L.y1) / 2, transform: "rotate(-90 14 " + (L.y0 + L.y1) / 2 + ")", "text-anchor": "middle", class: "etiqueta" }, g, "Profundidad (km)");
    el("line", { x1: L.x0, x2: L.x1, y1: sz(0), y2: sz(0), class: "superficie" }, L.svg);
    var clip = "corte-" + Math.random().toString(36).slice(2);
    var defs = el("defs", {}, L.svg), cp = el("clipPath", { id: clip }, defs);
    el("rect", { x: L.x0, y: L.y1, width: L.x1 - L.x0, height: L.y0 - L.y1 }, cp);
    P.fallas.forEach(function (c) {
      var d = c.map(function (p, i) { return (i ? "L" : "M") + sx(p.d).toFixed(1) + "," + sz(p.z).toFixed(1); }).join("") + "Z";
      el("path", { d: d, class: "falla-perfil", "clip-path": "url(#" + clip + ")" }, L.svg);
    });
    return (L.y0 - L.y1) / zmax * P.largo / anchoUtil;
  }

  /* Dispersión observado contra modelado, por componente (mm). */
  function dispersion(cont, filas) {
    var L = lienzo(cont, "Observado contra modelado", 360);
    var pts = [];
    filas.forEach(function (f) { for (var k = 0; k < 3; k++) if (isFinite(f.obs[k]) && isFinite(f.mod[k])) pts.push({ o: f.obs[k] * 1000, m: f.mod[k] * 1000, k: k, id: f.id }); });
    if (!pts.length) return;
    var lim = Math.max.apply(null, pts.map(function (p) { return Math.max(Math.abs(p.o), Math.abs(p.m)); })) * 1.08 || 1;
    var ex = [-lim, lim];
    var sx = lineal(ex[0], ex[1], L.x0, L.x1), sy = lineal(ex[0], ex[1], L.y0, L.y1);
    ejes(L, sx, sy, ex, ex, "Observado (mm)", "Modelado (mm)");
    el("line", { x1: sx(-lim), y1: sy(-lim), x2: sx(lim), y2: sy(lim), class: "uno-a-uno" }, L.svg);
    var clases = ["s-par", "s-perp", "s-u"], forma = ["circle", "rect", "path"];
    pts.forEach(function (p) {
      var x = sx(p.o), y = sy(p.m), c;
      if (p.k === 0) c = el("circle", { cx: x, cy: y, r: 4, class: "punto " + clases[0] }, L.svg);
      else if (p.k === 1) c = el("rect", { x: x - 3.5, y: y - 3.5, width: 7, height: 7, class: "punto " + clases[1] }, L.svg);
      else c = el("path", { d: "M" + x + "," + (y - 5) + "L" + (x + 4.5) + "," + (y + 3.5) + "L" + (x - 4.5) + "," + (y + 3.5) + "Z", class: "punto " + clases[2] }, L.svg);
      el("title", {}, c, p.id + " " + ["Este", "Norte", "Vertical"][p.k] + ": observado " + p.o.toFixed(1) + " mm, modelo " + p.m.toFixed(1) + " mm");
    });
    leyenda(L, [{ clase: "s-par", texto: "Este" }, { clase: "s-perp", texto: "Norte" }, { clase: "s-u", texto: "Vertical" }]);
  }

  root.Graficos = { perfil: perfil, corte: corte, dispersion: dispersion };
})(this);

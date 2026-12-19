/* Interfaz del modelador de deformación cosísmica. Cálculos en okada.js y modelo.js. */
(function () {
  "use strict";
  var O = window.OKADA, G = window.GEO, MO = window.MODELO, C = window.COLORES, GR = window.Graficos;
  var CLAVE = "okada-deformacion-v1";

  // ---------------------------------------------------------------- utilidades
  function $(id) { return document.getElementById(id); }
  function num(id) { var v = parseFloat(String($(id).value).replace(",", ".")); return isFinite(v) ? v : NaN; }
  function f(x, d) { return (x === null || x === undefined || !isFinite(x)) ? "—" : x.toFixed(d); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nota(txt) {
    var n = $("i-nota");
    n.textContent = txt; n.classList.toggle("oculta", !txt);
    if (txt) setTimeout(function () { if (n.textContent === txt) { n.textContent = ""; n.classList.add("oculta"); } }, 4500);
  }
  /* Longitud en m con unidad legible. */
  function longitud(m) {
    if (!isFinite(m)) return "—";
    var a = Math.abs(m);
    if (a >= 1) return m.toFixed(2) + " m";
    if (a >= 0.01) return (m * 100).toFixed(1) + " cm";
    return (m * 1000).toFixed(1) + " mm";
  }
  function descargar(nombre, texto, tipo) {
    var b = new Blob([texto], { type: tipo || "text/plain" }), a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------------------------------------------------------------- pestañas
  function abrir(panel) {
    document.querySelectorAll(".pestanas button").forEach(function (x) {
      var activo = x.dataset.panel === panel;
      x.classList.toggle("activa", activo); x.setAttribute("aria-selected", activo ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (x) { x.classList.toggle("activo", x.id === panel); });
    if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + "#" + panel);
    if (panel === "modelo" && mapa) setTimeout(function () { mapa.invalidateSize(); }, 50);
    if (panel === "perfil") dibujarPerfil();
    if (panel === "gnss") compararGNSS(true);
    if (panel === "metodologia" && window.METODO && !$("metodo").dataset.listo) {
      window.METODO.render($("metodo")); $("metodo").dataset.listo = "1";
    }
  }
  document.querySelectorAll(".pestanas button").forEach(function (b) { b.addEventListener("click", function () { abrir(b.dataset.panel); }); });

  // ---------------------------------------------------------------- ejemplos
  // Pedernales: geometría publicada, sin ajuste (ver Metodología, sección 6).
  var EJEMPLOS = {
    pedernales: {
      fallas: [{ nombre: "Pedernales 2016", lon: -80.5682, lat: -0.0634, ztop: 15, rumbo: 20.5, buz: 23.4, L: 100, W: 37.77,
                 rake: 122, modo: "slip", mw: 7.75, slip: 4.766, apertura: 0 }],
      comp: "u", gnss: true, mu: 30
    },
    inversa: {
      fallas: [{ nombre: "Inversa hipotética", lon: -77.82, lat: -0.95, ztop: 2, rumbo: 190, buz: 35, L: 25, W: 15,
                 rake: 90, modo: "mw", mw: 6.5, slip: 1, apertura: 0 }], comp: "u", mu: 30
    },
    rumbo: {
      fallas: [{ nombre: "Rumbo hipotética", lon: -78.9, lat: -1.9, ztop: 0, rumbo: 35, buz: 90, L: 50, W: 15,
                 rake: 180, modo: "mw", mw: 7.0, slip: 1, apertura: 0 }], comp: "h", mu: 30
    },
    normal: {
      fallas: [{ nombre: "Normal hipotética", lon: -78.5, lat: -0.2, ztop: 1, rumbo: 20, buz: 60, L: 22, W: 14,
                 rake: -90, modo: "mw", mw: 6.5, slip: 1, apertura: 0 }], comp: "u", mu: 30
    }
  };
  // Rumbo de vuelo sobre el ecuador, calculado con la inclinación y la altura de la órbita
  // (Sentinel-1: 98.18°, 693 km; ALOS-2: 97.9°, 628 km) y la rotación de la Tierra.
  // Incidencia en el centro del barrido usual y λ = c/f (5.405 GHz y 1257.5 MHz).
  var SATS = {
    s1a: { rumbo: -12.0, inc: 37.5, lambda: 5.547 },
    s1d: { rumbo: -168.0, inc: 37.5, lambda: 5.547 },
    a2a: { rumbo: -11.7, inc: 36, lambda: 23.84 },
    a2d: { rumbo: -168.3, inc: 36, lambda: 23.84 }
  };
  function inicial() {
    var e = JSON.parse(JSON.stringify(EJEMPLOS.pedernales));
    return { fallas: e.fallas, sel: 0, nu: 0.25, mu: 30, comp: "u", res: 140, margen: 1.6, flechas: true,
             sat: { preset: "s1d", rumbo: SATS.s1d.rumbo, inc: SATS.s1d.inc, lambda: SATS.s1d.lambda },
             perfil: null, gnss: "", gnssUnidad: "mm", gnssFuente: "" };
  }

  // ---------------------------------------------------------------- estado
  var S = inicial();
  function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } }
  function valido(s) { return s && Array.isArray(s.fallas) && s.fallas.length > 0 && s.fallas.every(function (x) { return isFinite(x.lon) && isFinite(x.lat); }); }
  function cargar() {
    var m = location.hash.match(/[#&]d=([^&]+)/);
    if (m) {
      try {
        var s = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
        if (valido(s)) { S = Object.assign(inicial(), s); return; }
      } catch (e) { nota("No se pudo leer el modelo del enlace."); }
    }
    try {
      var g = JSON.parse(localStorage.getItem(CLAVE) || "null");
      if (valido(g)) S = Object.assign(inicial(), g);
    } catch (e) { /* nada */ }
  }
  function slipEfectivo(x) {
    if (x.modo === "mw") return O.m0DeMw(x.mw) / (S.mu * 1e9 * x.L * 1e3 * x.W * 1e3);
    return x.slip;
  }
  function fallasModelo() {
    return S.fallas.map(function (x) {
      return { lon: x.lon, lat: x.lat, ztop: x.ztop, rumbo: x.rumbo, buz: x.buz, L: x.L, W: x.W, rake: x.rake, slip: slipEfectivo(x), apertura: x.apertura || 0 };
    });
  }

  // ---------------------------------------------------------------- formulario
  var CAMPOS = [["f-lon", "lon"], ["f-lat", "lat"], ["f-ztop", "ztop"], ["f-rumbo", "rumbo"], ["f-buz", "buz"], ["f-L", "L"], ["f-W", "W"],
                ["f-rake", "rake"], ["f-slip", "slip"], ["f-mw", "mw"], ["f-ap", "apertura"]];
  var LIMITES = { lon: [-180, 180], lat: [-85, 85], ztop: [0, 700], rumbo: [-360, 720], buz: [0.5, 90], L: [0.01, 3000], W: [0.01, 1000],
                  rake: [-360, 360], slip: [-200, 200], mw: [1, 9.8], apertura: [-200, 200] };
  function llenar() {
    var x = S.fallas[S.sel];
    CAMPOS.forEach(function (c) {
      var v = x[c[1]];
      $(c[0]).value = (v === undefined || v === null || !isFinite(v)) ? "" : (+v.toFixed(c[1] === "lon" || c[1] === "lat" ? 4 : 3));
      $(c[0]).classList.remove("invalido");
    });
    $("f-modo").value = x.modo || "slip";
    $("c-slip").classList.toggle("oculto", x.modo === "mw");
    $("c-mw").classList.toggle("oculto", x.modo !== "mw");
    $("m-nu").value = S.nu; $("m-mu").value = S.mu;
    $("v-comp").value = S.comp; $("v-res").value = String(S.res); $("v-margen").value = String(S.margen);
    $("v-flechas").checked = !!S.flechas;
    $("s-preset").value = S.sat.preset; $("s-rumbo").value = S.sat.rumbo; $("s-inc").value = S.sat.inc; $("s-lambda").value = S.sat.lambda;
    $("b-insar").classList.toggle("oculto", S.comp !== "los" && S.comp !== "fase");
    $("g-texto").value = S.gnss || ""; $("g-unidad").value = S.gnssUnidad || "mm";
    $("g-fuente").innerHTML = S.gnssFuente || "";
    segmentos();
  }
  function segmentos() {
    var cont = $("f-segmentos");
    cont.innerHTML = "";
    S.fallas.forEach(function (x, i) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = x.nombre || ("Segmento " + (i + 1));
      b.className = i === S.sel ? "activa" : ""; b.setAttribute("role", "tab");
      b.addEventListener("click", function () { S.sel = i; llenar(); pintarFallas(); });
      cont.appendChild(b);
    });
    $("f-quitar").disabled = S.fallas.length < 2;
  }
  function leerFormulario() {
    var x = S.fallas[S.sel], ok = true;
    CAMPOS.forEach(function (c) {
      var el = $(c[0]);
      if (el.closest(".oculto")) return;
      var v = num(c[0]), lim = LIMITES[c[1]];
      var malo = !isFinite(v) || v < lim[0] || v > lim[1];
      el.classList.toggle("invalido", malo);
      if (malo) ok = false; else x[c[1]] = v;
    });
    x.modo = $("f-modo").value;
    var nu = num("m-nu"), mu = num("m-mu");
    if (isFinite(nu) && nu >= 0 && nu < 0.5) S.nu = nu;
    if (isFinite(mu) && mu > 0) S.mu = mu;
    return ok;
  }
  CAMPOS.forEach(function (c) { $(c[0]).addEventListener("input", function () { if (leerFormulario()) recalcular(); }); });
  $("f-modo").addEventListener("change", function () {
    var x = S.fallas[S.sel];
    // Al cambiar de modo se conserva el momento: se calcula el valor equivalente.
    if ($("f-modo").value === "mw" && x.modo !== "mw") {
      var m0 = S.mu * 1e9 * x.L * 1e3 * x.W * 1e3 * Math.abs(x.slip);
      x.mw = m0 > 0 ? +O.mwDeM0(m0).toFixed(2) : 6;
    } else if ($("f-modo").value === "slip" && x.modo === "mw") {
      x.slip = +slipEfectivo(x).toFixed(3);
    }
    x.modo = $("f-modo").value; llenar(); recalcular();
  });
  ["m-nu", "m-mu"].forEach(function (id) { $(id).addEventListener("input", function () { leerFormulario(); recalcular(); }); });
  $("v-comp").addEventListener("change", function () { S.comp = $("v-comp").value; $("b-insar").classList.toggle("oculto", S.comp !== "los" && S.comp !== "fase"); pintarCapa(); guardar(); });
  $("v-res").addEventListener("change", function () { S.res = +$("v-res").value; recalcular(); });
  $("v-margen").addEventListener("change", function () { S.margen = +$("v-margen").value; recalcular(true); });
  $("v-flechas").addEventListener("change", function () { S.flechas = $("v-flechas").checked; pintarFlechas(); guardar(); });
  $("s-preset").addEventListener("change", function () {
    S.sat.preset = $("s-preset").value;
    var p = SATS[S.sat.preset];
    if (p) { S.sat.rumbo = p.rumbo; S.sat.inc = p.inc; S.sat.lambda = p.lambda; }
    llenar(); pintarCapa(); guardar();
  });
  ["s-rumbo", "s-inc", "s-lambda"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      var r = num("s-rumbo"), i = num("s-inc"), l = num("s-lambda");
      if (isFinite(r)) S.sat.rumbo = r;
      if (isFinite(i) && i > 0 && i < 90) S.sat.inc = i;
      if (isFinite(l) && l > 0) S.sat.lambda = l;
      S.sat.preset = "otro"; $("s-preset").value = "otro";
      pintarCapa(); guardar();
    });
  });
  $("x-ejemplo").addEventListener("change", function () {
    var e = EJEMPLOS[$("x-ejemplo").value];
    if (!e) return;
    var c = JSON.parse(JSON.stringify(e));
    S.fallas = c.fallas; S.sel = 0; S.comp = c.comp; S.mu = c.mu || 30; S.perfil = null;
    if (c.gnss) cargarPedernalesGNSS(); else { S.gnss = ""; S.gnssFuente = ""; }
    $("x-ejemplo").value = "";
    llenar(); recalcular(true);
  });
  $("f-agregar").addEventListener("click", function () {
    var x = JSON.parse(JSON.stringify(S.fallas[S.sel]));
    // Nuevo segmento a continuación del actual, a lo largo del rumbo.
    var r = x.rumbo * Math.PI / 180, P = G.Proyeccion(x.lon, x.lat);
    var g = P.aGeo(Math.sin(r) * x.L, Math.cos(r) * x.L);
    x.lon = g[0]; x.lat = g[1]; x.nombre = "Segmento " + (S.fallas.length + 1);
    S.fallas.push(x); S.sel = S.fallas.length - 1; llenar(); recalcular(true);
  });
  $("f-quitar").addEventListener("click", function () {
    if (S.fallas.length < 2) return;
    S.fallas.splice(S.sel, 1); S.sel = Math.max(0, S.sel - 1); llenar(); recalcular(true);
  });

  // ---------------------------------------------------------------- mapa
  var mapa, capaImagen = null, capaFallas, capaGem, capaFlechas, capaGNSS, capaPerfil, leyenda;
  var MALLA = null, VALORES = null;
  var modo = null, clicks = [];
  function iniciarMapa() {
    mapa = L.map("mapa", { zoomControl: true, preferCanvas: false }).setView([S.fallas[0].lat, S.fallas[0].lon], 8);
    var bases = {
      "Topográfico (OpenTopoMap)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "Mapa &copy; OpenTopoMap (CC-BY-SA), datos &copy; OpenStreetMap" }),
      "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; colaboradores de OpenStreetMap" }),
      "Satélite (Esri)": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" })
    };
    bases["Topográfico (OpenTopoMap)"].addTo(mapa);
    mapa.createPane("deformacion"); mapa.getPane("deformacion").style.zIndex = 350; mapa.getPane("deformacion").style.pointerEvents = "none";
    capaGem = L.geoJSON(null, {
      style: function () { return { color: "#5b4636", weight: 1.4, opacity: 0.6 }; },
      onEachFeature: function (ft, capa) {
        capa.bindTooltip(esc(ft.properties._nombre || "Falla GEM"), { sticky: true });
        capa.on("click", function (e) { L.DomEvent.stopPropagation(e); usarGem(ft, e.latlng); });
      }
    });
    capaFallas = L.layerGroup().addTo(mapa);
    capaFlechas = L.layerGroup().addTo(mapa);
    capaGNSS = L.layerGroup().addTo(mapa);
    capaPerfil = L.layerGroup().addTo(mapa);
    L.control.layers(bases, { "Fallas GEM": capaGem, "Flechas": capaFlechas, "GNSS": capaGNSS, "Perfil": capaPerfil }, { collapsed: true }).addTo(mapa);
    L.control.scale({ imperial: false }).addTo(mapa);
    leyenda = L.control({ position: "bottomright" });
    leyenda.onAdd = function () { var d = L.DomUtil.create("div", "leyenda-mapa"); d.id = "leyenda"; return d; };
    leyenda.addTo(mapa);
    mapa.on("click", clicMapa);
    fetch("data/fallas_gem_ecuador.geojson").then(function (r) { return r.json(); }).then(function (d) {
      d.features.forEach(function (ft) {
        var p = ft.properties;
        var n = p.name ? p.name.replace(/_/g, " ").replace(/\bFAULT\b/ig, "").trim() : "Sin nombre";
        p._nombre = n.charAt(0) + n.slice(1).toLowerCase();
      });
      capaGem.addData(d); capaGem.addTo(mapa); capaGem.bringToBack();
    }).catch(function () { /* el mapa funciona sin la capa GEM */ });
  }

  function clicMapa(e) {
    var ll = [e.latlng.lng, e.latlng.lat];
    if (modo === "dibujar" || modo === "perfil") {
      clicks.push(ll);
      capaPerfil.addLayer(L.circleMarker(e.latlng, { radius: 5, color: "#9a4a17", fillOpacity: 1 }));
      if (clicks.length === 2) {
        if (modo === "dibujar") aplicarTraza(clicks[0], clicks[1]);
        else { S.perfil = { A: clicks[0], B: clicks[1] }; guardar(); pintarPerfilMapa(); abrir("perfil"); }
        terminarModo();
      }
      return;
    }
    consultar(ll);
  }
  function terminarModo() {
    modo = null; clicks = [];
    $("f-dibujar").classList.remove("modo-activo"); $("p-trazar").classList.remove("modo-activo");
    $("mapa").style.cursor = "";
    pintarPerfilMapa();
  }
  $("f-dibujar").addEventListener("click", function () {
    if (modo === "dibujar") { terminarModo(); return; }
    modo = "dibujar"; clicks = []; $("f-dibujar").classList.add("modo-activo"); $("mapa").style.cursor = "crosshair";
    nota("Toca el primer y el último punto del borde superior.");
  });
  $("p-trazar").addEventListener("click", function () {
    abrir("modelo");
    modo = "perfil"; clicks = []; $("p-trazar").classList.add("modo-activo"); $("mapa").style.cursor = "crosshair";
    nota("Toca los puntos A y B del perfil en el mapa.");
  });
  $("p-auto").addEventListener("click", function () { S.perfil = null; guardar(); pintarPerfilMapa(); dibujarPerfil(); });

  /* Borde superior desde dos puntos: centro, rumbo y largo. */
  function aplicarTraza(a, b) {
    var rd = G.rumboDistancia(a[0], a[1], b[0], b[1]);
    if (rd.d < 0.05) { nota("Los dos puntos están demasiado cerca."); return; }
    var x = S.fallas[S.sel];
    x.lon = (a[0] + b[0]) / 2; x.lat = (a[1] + b[1]) / 2; x.rumbo = +rd.az.toFixed(1); x.L = +rd.d.toFixed(2);
    llenar(); recalcular(true);
  }
  /* Traza GEM: extremos de la traza y, si existen, buzamiento, dirección de buzamiento y espesor. */
  var BRUJULA = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315, NNE: 22.5, ENE: 67.5, ESE: 112.5, SSE: 157.5, SSW: 202.5, WSW: 247.5, WNW: 292.5, NNW: 337.5 };
  // La base GEM da los valores como "(preferido, mínimo, máximo)": se usa el preferido.
  function numeroGem(v) {
    if (v === undefined || v === null) return NaN;
    var m = String(v).replace(/^\s*\(/, "").split(",")[0].match(/^\s*-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  }
  function usarGem(ft, latlng) {
    if (modo) { clicMapa({ latlng: latlng }); return; }
    var g = ft.geometry, cs = g.type === "MultiLineString" ? [].concat.apply([], g.coordinates) : g.coordinates;
    var a = cs[0], b = cs[cs.length - 1], p = ft.properties;
    var cont = document.createElement("div");
    cont.innerHTML = "<b>" + esc(p._nombre) + "</b><br>" + esc(p.slip_type || "") + "<br>";
    var bt = document.createElement("button"); bt.className = "boton mini"; bt.type = "button";
    bt.textContent = "Usar su traza para el segmento";
    bt.addEventListener("click", function () {
      var rd = G.rumboDistancia(a[0], a[1], b[0], b[1]);
      var dd = p.dip_dir && BRUJULA[p.dip_dir] !== undefined ? BRUJULA[p.dip_dir] : null;
      // La falla debe buzar a la derecha del rumbo: si la dirección de buzamiento queda a la izquierda, se invierte el rumbo.
      if (dd !== null) {
        var dif = ((dd - rd.az) % 360 + 360) % 360;
        if (dif > 180) { var t = a; a = b; b = t; }
      }
      aplicarTraza(a, b);
      var x = S.fallas[S.sel];
      var buz = numeroGem(p.average_dip), z0 = numeroGem(p.upper_seis_depth), z1 = numeroGem(p.lower_seis_depth);
      if (isFinite(buz) && buz > 0 && buz <= 90) x.buz = buz;
      if (isFinite(z0) && z0 >= 0) x.ztop = z0;
      if (isFinite(z0) && isFinite(z1) && z1 > z0) x.W = +((z1 - z0) / Math.sin(x.buz * Math.PI / 180)).toFixed(1);
      x.nombre = p._nombre;
      mapa.closePopup(); llenar(); recalcular(true);
      var vertical = String(p.dip_dir || "").toUpperCase() === "VERTICAL" || x.buz >= 89.9;
      nota("Traza de " + p._nombre + " aplicada" + (dd === null && !vertical ? ". La base GEM no da la dirección de buzamiento: revisa que buce hacia la derecha del rumbo." : "."));
    });
    cont.appendChild(bt);
    L.popup().setLatLng(latlng).setContent(cont).openOn(mapa);
  }

  function lims() { return MO.extension(fallasModelo(), S.margen); }
  function recalcular(encuadrar) {
    var F = fallasModelo();
    MALLA = MO.malla(F, lims(), S.res, S.res, S.nu);
    if (encuadrar) mapa.fitBounds([[MALLA.lim.sur, MALLA.lim.oeste], [MALLA.lim.norte, MALLA.lim.este]]);
    pintarFallas(); pintarFlechas(); pintarPerfilMapa(); resumen(); avisos(); segmentos();
    if ($("perfil").classList.contains("activo")) dibujarPerfil();
    if ($("gnss").classList.contains("activo")) compararGNSS(true); else pintarGNSS();
    guardar();
  }

  function losVector() { return O.vectorLOS(S.sat.rumbo, S.sat.inc); }
  var NOMBRES = { u: "Vertical", e: "Este", n: "Norte", h: "Horizontal total", los: "Línea de vista InSAR", fase: "Interferograma envuelto" };
  function pintarCapa() {
    if (!MALLA) return;
    VALORES = MO.componente(MALLA, S.comp, losVector(), S.sat.lambda / 100);
    var tipo = S.comp === "h" ? "sec" : S.comp === "fase" ? "cic" : "div";
    var vmin = Infinity, vmax = -Infinity;
    for (var k = 0; k < VALORES.length; k++) { if (VALORES[k] < vmin) vmin = VALORES[k]; if (VALORES[k] > vmax) vmax = VALORES[k]; }
    if (!isFinite(vmin)) { vmin = 0; vmax = 0; }
    if (tipo === "sec") vmin = 0;
    var es = C.escala(tipo, vmin, vmax);
    var cv = document.createElement("canvas"); cv.width = MALLA.nx; cv.height = MALLA.ny;
    var ctx = cv.getContext("2d"), img = ctx.createImageData(MALLA.nx, MALLA.ny);
    for (k = 0; k < VALORES.length; k++) {
      if (!isFinite(VALORES[k])) { img.data[4 * k + 3] = 0; continue; }   // sobre la traza: sin valor
      var c = es.f(VALORES[k]);
      img.data[4 * k] = c[0]; img.data[4 * k + 1] = c[1]; img.data[4 * k + 2] = c[2]; img.data[4 * k + 3] = 200;
    }
    ctx.putImageData(img, 0, 0);
    var b = [[MALLA.lim.sur, MALLA.lim.oeste], [MALLA.lim.norte, MALLA.lim.este]];
    if (capaImagen) mapa.removeLayer(capaImagen);
    capaImagen = L.imageOverlay(cv.toDataURL(), b, { pane: "deformacion", opacity: 0.8, interactive: false, className: "img-deformacion" }).addTo(mapa);
    // Leyenda
    var h = "<b>" + NOMBRES[S.comp] + "</b>";
    h += "<div class='barra-color' style='background:" + es.css + "'></div>";
    if (tipo === "cic") {
      h += "<div class='barra-color-etq'><span>0</span><span>1 franja = " + f(S.sat.lambda / 2, 2) + " cm de LOS</span><span>2π</span></div>";
    } else {
      h += "<div class='barra-color-etq'><span>" + longitud(es.vmin) + "</span><span>" + (tipo === "div" ? "0" : "") + "</span><span>" + longitud(es.vmax) + "</span></div>";
      if (S.comp === "los") h += "<div class='barra-color-etq'><span>alejamiento</span><span>acercamiento</span></div>";
    }
    if (ESCALA_GNSS && mapa.hasLayer(capaGNSS)) {
      h += "<div class='flecha-leyenda'><svg width='" + ESCALA_GNSS.px + "' height='10'><line x1='0' y1='5' x2='" + (ESCALA_GNSS.px - 1) + "' y2='5' stroke='#111' stroke-width='2.2'/></svg><span>GNSS " + longitud(ESCALA_GNSS.m) + " (negra observada, roja modelo)</span></div>";
    }
    if (S.flechas && ESCALA_FLECHA) {
      h += "<div class='flecha-leyenda'><svg width='" + ESCALA_FLECHA.px + "' height='10'><line x1='0' y1='5' x2='" + (ESCALA_FLECHA.px - 1) + "' y2='5' stroke='currentColor' stroke-width='2'/></svg><span>Flechas del modelo: " + longitud(ESCALA_FLECHA.m) + "</span></div>";
    }
    $("leyenda").innerHTML = h;
  }

  function pintarFallas() {
    capaFallas.clearLayers();
    var F = fallasModelo(), P = MO.origen(F), K = MO.fallasKm(F, P);
    K.forEach(function (k, i) {
      var c = O.esquinas(k).map(function (q) { var g = P.aGeo(q.e, q.n); return [g[1], g[0]]; });
      var sel = i === S.sel;
      capaFallas.addLayer(L.polygon(c, { color: "#3b2a1e", weight: sel ? 2 : 1, dashArray: "4 3", fillColor: "#9a4a17", fillOpacity: sel ? 0.12 : 0.06, interactive: false }));
      capaFallas.addLayer(L.polyline([c[0], c[1]], { color: sel ? "#9a4a17" : "#3b2a1e", weight: sel ? 4 : 3, interactive: false }));
      // marca de buzamiento en el centro del borde superior
      var m = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2], md = [(c[2][0] + c[3][0]) / 2, (c[2][1] + c[3][1]) / 2];
      var t = Math.min(0.25, 0.25 * 10 / (1e-9 + Math.hypot(md[0] - m[0], md[1] - m[1]) * 111));
      capaFallas.addLayer(L.polyline([m, [m[0] + (md[0] - m[0]) * t, m[1] + (md[1] - m[1]) * t]], { color: sel ? "#9a4a17" : "#3b2a1e", weight: 3, interactive: false }));
    });
  }

  var ESCALA_FLECHA = null;
  function pintarFlechas() {
    capaFlechas.clearLayers(); ESCALA_FLECHA = null;
    if (!S.flechas || !MALLA) { pintarCapa(); return; }
    var n = 15, F = fallasModelo(), lim = MALLA.lim, pts = [];
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++)
      pts.push([lim.oeste + (i + 0.5) / n * (lim.este - lim.oeste), lim.sur + (j + 0.5) / n * (lim.norte - lim.sur)]);
    var u = MO.enPuntos(F, pts, S.nu);
    var hmax = Math.max.apply(null, u.map(function (d) { var h = Math.hypot(d[0], d[1]); return isFinite(h) ? h : 0; }));
    if (!(hmax > 0)) { pintarCapa(); return; }
    var celda = (lim.este - lim.oeste) / n;              // grados
    var k = 0.9 * celda / hmax;                           // grados por metro
    var Pr = G.Proyeccion((lim.oeste + lim.este) / 2, (lim.sur + lim.norte) / 2);
    pts.forEach(function (p, q) {
      var d = u[q], m = Math.hypot(d[0], d[1]);
      if (!isFinite(m) || m < hmax * 0.02) return;
      flecha(capaFlechas, p, d, k, "#1f2328");
    });
    // escala de la leyenda: un valor redondo cercano a la mitad del máximo
    var objetivo = hmax / 2, mag = Math.pow(10, Math.floor(Math.log10(objetivo)));
    var redondo = [1, 2, 5, 10].map(function (x) { return x * mag; }).filter(function (x) { return x <= objetivo * 1.5; }).pop() || mag;
    var cl0 = Math.cos(Pr.lat0 * Math.PI / 180);
    var a = mapa.latLngToContainerPoint([Pr.lat0, Pr.lon0]), b = mapa.latLngToContainerPoint([Pr.lat0, Pr.lon0 + redondo * k / cl0]);
    ESCALA_FLECHA = { m: redondo, px: Math.max(8, Math.round(Math.abs(b.x - a.x))) };
    pintarCapa();
  }
  /* Flecha desde p (lon, lat) en la dirección del desplazamiento d (m), escala k (° por m). */
  function flecha(capa, p, d, k, color, peso) {
    var cl = Math.cos(p[1] * Math.PI / 180);
    var q = [p[0] + d[0] * k / cl, p[1] + d[1] * k];
    var ang = Math.atan2(d[1], d[0] / 1), largo = Math.hypot(d[0], d[1]) * k, pun = largo * 0.3;
    var a1 = [q[0] - pun * Math.cos(ang - 0.45) / cl, q[1] - pun * Math.sin(ang - 0.45)];
    var a2 = [q[0] - pun * Math.cos(ang + 0.45) / cl, q[1] - pun * Math.sin(ang + 0.45)];
    capa.addLayer(L.polyline([[p[1], p[0]], [q[1], q[0]]], { color: color, weight: peso || 1.6, interactive: false }));
    capa.addLayer(L.polyline([[a1[1], a1[0]], [q[1], q[0]], [a2[1], a2[0]]], { color: color, weight: peso || 1.6, interactive: false }));
  }
  mapaListo(function () {
    mapa.on("zoomend", function () { if (S.flechas) pintarFlechas(); pintarGNSS(); });
    mapa.on("overlayadd overlayremove", function () { pintarCapa(); });
  });
  function mapaListo(fn) { if (mapa) fn(); else setTimeout(function () { mapaListo(fn); }, 50); }

  function resumen() {
    var F = fallasModelo(), m0 = 0;
    F.forEach(function (x) { m0 += O.momento(x, S.mu * 1e9); });
    var umax = -Infinity, umin = Infinity, hmax = 0;
    for (var k = 0; k < MALLA.u.length; k++) {
      if (!isFinite(MALLA.u[k])) continue;
      umax = Math.max(umax, MALLA.u[k]); umin = Math.min(umin, MALLA.u[k]); hmax = Math.max(hmax, Math.hypot(MALLA.e[k], MALLA.n[k]));
    }
    var x = S.fallas[S.sel], fx = F[S.sel], zb = x.ztop + x.W * Math.sin(x.buz * Math.PI / 180);
    $("f-cifras").innerHTML =
      "<div class='cifra'><span>Base de la falla</span><b>" + f(zb, 1) + " <small>km</small></b></div>" +
      "<div class='cifra'><span>" + (x.modo === "mw" ? "Deslizamiento" : "Magnitud") + "</span><b>" + (x.modo === "mw" ? f(fx.slip, 2) + " <small>m</small>" : f(O.mwDeM0(O.momento(fx, S.mu * 1e9)), 2) + " <small>Mw</small>") + "</b></div>" +
      "<div class='cifra'><span>Ancho en planta</span><b>" + f(x.W * Math.cos(x.buz * Math.PI / 180), 1) + " <small>km</small></b></div>";
    $("f-geo-nota").textContent = "El borde superior va de una esquina a otra en la dirección del rumbo; la falla baja hacia " + direccion((x.rumbo + 90) % 360) + ".";
    $("r-cifras").innerHTML =
      "<div class='cifra destacada'><span>Magnitud total</span><b>" + (m0 > 0 ? f(O.mwDeM0(m0), 2) : "—") + " <small>Mw</small></b></div>" +
      "<div class='cifra'><span>Momento sísmico</span><b>" + (m0 > 0 ? m0.toExponential(2).replace("e+", " × 10^") : "—") + " <small>N·m</small></b></div>" +
      "<div class='cifra'><span>Levantamiento máximo</span><b>" + longitud(Math.max(0, umax)) + "</b></div>" +
      "<div class='cifra'><span>Hundimiento máximo</span><b>" + longitud(Math.min(0, umin)) + "</b></div>" +
      "<div class='cifra'><span>Horizontal máximo</span><b>" + longitud(hmax) + "</b></div>";
    $("m-nota").textContent = "Malla de " + S.res + " × " + S.res + " puntos. Los máximos se toman en la malla, así que una malla más fina puede dar valores algo mayores cerca de una falla que llega a la superficie. Toca el mapa para ver el desplazamiento en un punto.";
  }
  var DIR = ["el norte", "el noreste", "el este", "el sureste", "el sur", "el suroeste", "el oeste", "el noroeste"];
  function direccion(az) { return DIR[Math.round(((az % 360) + 360) % 360 / 45) % 8]; }

  function avisos() {
    var h = [];
    S.fallas.forEach(function (x, i) {
      var nom = S.fallas.length > 1 ? (x.nombre || "Segmento " + (i + 1)) + ": " : "";
      if (x.ztop < 1e-6) h.push(nom + "La falla llega a la superficie. El desplazamiento salta en la traza y no se puede evaluar justo encima de ella.");
      if (x.L > 600 || x.W > 300) h.push(nom + "Falla muy grande: el semiespacio plano ignora la curvatura de la Tierra, que pesa a más de unos pocos cientos de kilómetros.");
      var zb = x.ztop + x.W * Math.sin(x.buz * Math.PI / 180);
      if (zb > 80) h.push(nom + "La base de la falla está a " + f(zb, 0) + " km. A esas profundidades la Tierra no se comporta como un semiespacio elástico homogéneo a escala del sismo.");
      var sl = slipEfectivo(x);
      if (Math.abs(sl) / (Math.min(x.L, x.W) * 1000) > 1e-3) h.push(nom + "El deslizamiento (" + f(sl, 1) + " m) es grande para el tamaño de la falla (deformación de más de 10⁻³). Revisa el largo, el ancho o la magnitud.");
    });
    $("f-avisos").innerHTML = h.map(function (t) { return "<p class='aviso'>" + esc(t) + "</p>"; }).join("");
  }

  function consultar(ll) {
    var u = MO.enPuntos(fallasModelo(), [ll], S.nu)[0];
    if (!isFinite(u[0])) {
      $("r-punto").innerHTML = "<p class='nota'>El punto está sobre la traza de la falla: ahí el desplazamiento salta y no tiene un valor único.</p>";
      return;
    }
    var l = O.los(u, losVector());
    $("r-punto").innerHTML = "<h3>En " + f(ll[1], 4) + "°, " + f(ll[0], 4) + "°</h3><div class='tabla'><table class='consulta'><tbody>" +
      "<tr><th>Este</th><td class='num'>" + longitud(u[0]) + "</td><th>Norte</th><td class='num'>" + longitud(u[1]) + "</td></tr>" +
      "<tr><th>Vertical</th><td class='num'>" + longitud(u[2]) + "</td><th>Horizontal</th><td class='num'>" + longitud(Math.hypot(u[0], u[1])) + "</td></tr>" +
      "<tr><th>Línea de vista</th><td class='num'>" + longitud(l) + "</td><th>Dirección horizontal</th><td class='num'>" + f((Math.atan2(u[0], u[1]) * 180 / Math.PI + 360) % 360, 0) + "°</td></tr>" +
      "</tbody></table></div>";
    L.popup().setLatLng([ll[1], ll[0]]).setContent("Vertical " + longitud(u[2]) + "<br>Horizontal " + longitud(Math.hypot(u[0], u[1]))).openOn(mapa);
  }

  // ---------------------------------------------------------------- perfil
  function perfilAB() {
    if (S.perfil) return S.perfil;
    var x = S.fallas[S.sel], F = fallasModelo()[S.sel];
    var P = G.Proyeccion(x.lon, x.lat);
    var h = x.W * Math.cos(x.buz * Math.PI / 180), dz = Math.max(x.L, x.W, x.ztop + x.W * Math.sin(x.buz * Math.PI / 180));
    var az = (x.rumbo + 90) * Math.PI / 180, cx = Math.sin(az) * h / 2, cy = Math.cos(az) * h / 2, m = h / 2 + 1.2 * dz;
    var a = P.aGeo(cx - Math.sin(az) * m, cy - Math.cos(az) * m), b = P.aGeo(cx + Math.sin(az) * m, cy + Math.cos(az) * m);
    return { A: a, B: b, auto: true };
  }
  function pintarPerfilMapa() {
    if (modo) return;
    capaPerfil.clearLayers();
    var p = perfilAB();
    capaPerfil.addLayer(L.polyline([[p.A[1], p.A[0]], [p.B[1], p.B[0]]], { color: "#9a4a17", weight: 2, dashArray: "6 4", interactive: false }));
    [["A", p.A], ["B", p.B]].forEach(function (q) {
      capaPerfil.addLayer(L.marker([q[1][1], q[1][0]], { icon: L.divIcon({ className: "etq-falla", html: "<span style='background:var(--panel);border:1px solid var(--borde);border-radius:4px;padding:0 4px'>" + q[0] + "</span>", iconSize: [16, 16] }), interactive: false }));
    });
  }
  var ULTIMO_PERFIL = null;
  function dibujarPerfil() {
    var p = perfilAB(), F = fallasModelo();
    var P = MO.perfil(F, p.A, p.B, 300, S.nu);
    var v = losVector(), lp = P.e.map(function (e, i) { return e * v[0] + P.n[i] * v[1] + P.u[i] * v[2]; });
    var mostrarLos = S.comp === "los" || S.comp === "fase";
    GR.perfil($("g-perfil"), P, mostrarLos ? lp : null);
    GR.corte($("g-corte"), P);
    $("p-nota").textContent = (p.auto ? "Perfil perpendicular al segmento seleccionado, " : "Perfil trazado, ") + "de A (" + f(p.A[1], 3) + "°, " + f(p.A[0], 3) + "°) a B (" + f(p.B[1], 3) + "°, " + f(p.B[0], 3) + "°): " + f(P.largo, 1) + " km con azimut " + f(P.az, 0) + "°.";
    ULTIMO_PERFIL = { P: P, los: lp };
  }
  $("p-csv").addEventListener("click", function () {
    if (!ULTIMO_PERFIL) dibujarPerfil();
    var P = ULTIMO_PERFIL.P, t = "distancia_km,lon,lat,este_m,norte_m,vertical_m,paralela_m,perpendicular_m,los_m\n";
    for (var i = 0; i < P.d.length; i++) t += [P.d[i].toFixed(3), P.lon[i].toFixed(5), P.lat[i].toFixed(5), P.e[i].toExponential(5), P.n[i].toExponential(5), P.u[i].toExponential(5), P.par[i].toExponential(5), P.perp[i].toExponential(5), ULTIMO_PERFIL.los[i].toExponential(5)].join(",") + "\n";
    descargar("perfil-okada.csv", t, "text/csv");
  });

  // ---------------------------------------------------------------- GNSS
  var GNSS_PED = null;
  function cargarPedernalesGNSS(despues) {
    function aplicar(d) {
      S.gnss = d.estaciones.map(function (s) { return s.join(" "); }).join("\n");
      S.gnssUnidad = "mm";
      S.gnssFuente = "Datos de la tabla 1 de " + esc(d.fuente) + " <a href='https://doi.org/" + d.doi + "'>doi:" + d.doi + "</a> (" + d.licencia + ").";
      llenar(); if (despues) despues(); else compararGNSS(true);
    }
    if (GNSS_PED) { aplicar(GNSS_PED); return; }
    fetch("data/pedernales_gnss_bejar2018.json").then(function (r) { return r.json(); }).then(function (d) { GNSS_PED = d; aplicar(d); })
      .catch(function () { nota("No se pudieron cargar los datos GNSS de ejemplo."); });
  }
  $("g-ejemplo").addEventListener("click", function () { cargarPedernalesGNSS(); });
  $("g-texto").addEventListener("change", function () { S.gnss = $("g-texto").value; S.gnssFuente = ""; $("g-fuente").innerHTML = ""; guardar(); });
  $("g-unidad").addEventListener("change", function () { S.gnssUnidad = $("g-unidad").value; guardar(); compararGNSS(true); });
  $("g-comparar").addEventListener("click", function () { S.gnss = $("g-texto").value; guardar(); compararGNSS(false); });
  function observaciones() { return MO.leerGNSS(S.gnss || "", S.gnssUnidad); }
  function compararGNSS(silencio) {
    var L0 = observaciones();
    if (!L0.obs.length) {
      $("g-cifras").innerHTML = ""; $("g-tabla").innerHTML = ""; $("g-dispersion").innerHTML = "";
      if (!silencio) nota("No hay estaciones válidas en el texto.");
      pintarGNSS(); return;
    }
    if (L0.errores.length && !silencio) nota("Se ignoraron las líneas " + L0.errores.join(", ") + ".");
    var R = MO.comparar(fallasModelo(), L0.obs, S.nu);
    $("g-cifras").innerHTML =
      "<div class='cifra destacada'><span>Reducción de varianza</span><b>" + f(100 * R.vr, 0) + " <small>%</small></b></div>" +
      "<div class='cifra'><span>RMS Este</span><b>" + f(R.rms[0] * 1000, 1) + " <small>mm</small></b></div>" +
      "<div class='cifra'><span>RMS Norte</span><b>" + f(R.rms[1] * 1000, 1) + " <small>mm</small></b></div>" +
      "<div class='cifra'><span>RMS Vertical</span><b>" + f(R.rms[2] * 1000, 1) + " <small>mm</small></b></div>";
    GR.dispersion($("g-dispersion"), R.filas);
    var h = "<table><thead><tr><th>Estación</th><th class='num'>E obs</th><th class='num'>E mod</th><th class='num'>N obs</th><th class='num'>N mod</th><th class='num'>U obs</th><th class='num'>U mod</th></tr></thead><tbody>";
    R.filas.forEach(function (r) {
      h += "<tr><td>" + esc(r.id) + "</td>" + [0, 1, 2].map(function (k) {
        return "<td class='num'>" + f(r.obs[k] * 1000, 1) + "</td><td class='num'>" + f(r.mod[k] * 1000, 1) + "</td>";
      }).join("") + "</tr>";
    });
    h += "</tbody></table><p class='nota'>Valores en mm. La reducción de varianza es 1 − Σ(obs − mod)² / Σobs², sobre las tres componentes.</p>";
    $("g-tabla").innerHTML = h;
    pintarGNSS(R);
  }
  var ESCALA_GNSS = null;
  function pintarGNSS(R) {
    capaGNSS.clearLayers(); ESCALA_GNSS = null;
    if (!R) {
      var L0 = observaciones();
      if (!L0.obs.length) { pintarCapa(); return; }
      R = MO.comparar(fallasModelo(), L0.obs, S.nu);
    }
    var hmax = Math.max.apply(null, R.filas.map(function (r) { var v = Math.max(Math.hypot(r.obs[0], r.obs[1]), Math.hypot(r.mod[0], r.mod[1])); return isFinite(v) ? v : 0; }));
    if (!(hmax > 0)) { pintarCapa(); return; }
    var lim = MALLA ? MALLA.lim : null, ancho = lim ? lim.este - lim.oeste : 2;
    var k = 0.18 * ancho / hmax;
    var latm = lim ? (lim.sur + lim.norte) / 2 : 0, lonm = lim ? (lim.oeste + lim.este) / 2 : 0, clm = Math.cos(latm * Math.PI / 180);
    var objetivo = hmax / 3, mag = Math.pow(10, Math.floor(Math.log10(objetivo)));
    var redondo = [1, 2, 5, 10].map(function (x) { return x * mag; }).filter(function (x) { return x <= objetivo * 1.5; }).pop() || mag;
    var pa = mapa.latLngToContainerPoint([latm, lonm]), pb = mapa.latLngToContainerPoint([latm, lonm + redondo * k / clm]);
    ESCALA_GNSS = { m: redondo, px: Math.max(8, Math.round(Math.abs(pb.x - pa.x))) };
    R.filas.forEach(function (r) {
      if (!isFinite(r.mod[0])) return;
      flecha(capaGNSS, [r.lon, r.lat], r.obs, k, "#111", 2.2);
      flecha(capaGNSS, [r.lon, r.lat], r.mod, k, "#c0392b", 2.2);
      capaGNSS.addLayer(L.circleMarker([r.lat, r.lon], { radius: 3, color: "#111", fillOpacity: 1, weight: 1 })
        .bindTooltip(esc(r.id) + ": obs " + longitud(Math.hypot(r.obs[0], r.obs[1])) + " horiz., " + longitud(r.obs[2]) + " vert.; modelo " + longitud(Math.hypot(r.mod[0], r.mod[1])) + ", " + longitud(r.mod[2])));
    });
    pintarCapa();
  }
  $("g-invertir").addEventListener("click", function () {
    var L0 = observaciones();
    if (!L0.obs.length) { nota("Primero pega o carga observaciones."); return; }
    var r = MO.invertir(fallasModelo(), L0.obs, S.nu, $("g-vertical").checked);
    if (r.error) { $("g-inv").innerHTML = "<p class='aviso'>" + esc(r.error) + "</p>"; return; }
    var h = "<div class='tabla'><table><thead><tr><th>Segmento</th><th class='num'>Desliz. (m)</th><th class='num'>Rake (°)</th><th class='num'>Mw</th></tr></thead><tbody>";
    r.fallas.forEach(function (x, i) {
      var s = S.fallas[i];
      s.modo = "slip"; s.slip = +x.slip.toFixed(3); s.rake = +x.rake.toFixed(1);
      h += "<tr><td>" + esc(s.nombre || "Segmento " + (i + 1)) + "</td><td class='num'>" + f(x.slip, 2) + "</td><td class='num'>" + f(x.rake, 0) + "</td><td class='num'>" + f(O.mwDeM0(O.momento(x, S.mu * 1e9)), 2) + "</td></tr>";
    });
    h += "</tbody></table></div><p class='nota'>χ² = " + f(r.chi2, 1) + " con " + r.n + " datos y " + r.k + " incógnitas. El ajuste ya se aplicó al modelo. El χ² alto refleja el error del modelo (Tierra homogénea, deslizamiento uniforme), no el de las mediciones.</p>";
    $("g-inv").innerHTML = h;
    llenar(); recalcular();
  });

  // ---------------------------------------------------------------- compartir y datos
  $("i-enlace").addEventListener("click", function () {
    var t = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
    var url = location.origin + location.pathname + "#d=" + encodeURIComponent(t);
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { nota("Enlace copiado."); }, function () { prompt("Copia el enlace:", url); });
    else prompt("Copia el enlace:", url);
  });
  $("i-csv").addEventListener("click", function () {
    if (!MALLA) return;
    var v = losVector(), t = "lon,lat,este_m,norte_m,vertical_m,los_m\n";
    for (var j = 0; j < MALLA.ny; j++) for (var i = 0; i < MALLA.nx; i++) {
      var k = j * MALLA.nx + i;
      t += [MALLA.lon[i].toFixed(5), MALLA.lat[j].toFixed(5), MALLA.e[k].toExponential(5), MALLA.n[k].toExponential(5), MALLA.u[k].toExponential(5),
            (MALLA.e[k] * v[0] + MALLA.n[k] * v[1] + MALLA.u[k] * v[2]).toExponential(5)].join(",") + "\n";
    }
    descargar("malla-okada.csv", t, "text/csv");
  });
  $("i-geojson").addEventListener("click", function () {
    var F = fallasModelo(), P = MO.origen(F), K = MO.fallasKm(F, P);
    var fc = { type: "FeatureCollection", features: K.map(function (k, i) {
      var c = O.esquinas(k).map(function (q) { var g = P.aGeo(q.e, q.n); return [+g[0].toFixed(6), +g[1].toFixed(6), -q.z * 1000]; });
      var x = S.fallas[i];
      return { type: "Feature", geometry: { type: "Polygon", coordinates: [c.concat([c[0]])] },
        properties: { nombre: x.nombre || "", rumbo: x.rumbo, buzamiento: x.buz, rake: x.rake, largo_km: x.L, ancho_km: x.W,
          prof_techo_km: x.ztop, deslizamiento_m: +F[i].slip.toFixed(4), apertura_m: x.apertura || 0, nota: "Esquinas del plano de falla; la tercera coordenada es la altura en m (negativa = profundidad)." } };
    }) };
    descargar("fallas-okada.geojson", JSON.stringify(fc, null, 1), "application/geo+json");
  });
  $("i-borrar").addEventListener("click", function () {
    S = inicial(); if (history.replaceState) history.replaceState(null, "", location.pathname);
    cargarPedernalesGNSS(function () { llenar(); recalcular(true); });
  });

  // ---------------------------------------------------------------- arranque
  cargar();
  iniciarMapa();
  llenar();
  recalcular(true);
  if (!S.gnss) cargarPedernalesGNSS(function () { pintarGNSS(); });
  var h = location.hash.replace("#", "");
  if (["modelo", "perfil", "gnss", "metodologia"].indexOf(h) >= 0) abrir(h);
})();

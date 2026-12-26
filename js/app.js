/* Interfaz del modelador de deformación cosísmica. Cálculos en okada.js y modelo.js. */
(function () {
  "use strict";
  var O = window.OKADA, G = window.GEO, MO = window.MODELO, C = window.COLORES, GR = window.Graficos;
  var CLAVE = "okada-deformacion-v1";

  // ---------------------------------------------------------------- utilidades
  function $(id) { return document.getElementById(id); }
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
  var conMapa = false;
  function abrir(panel, sinPaso) {
    document.querySelectorAll(".pestanas button").forEach(function (x) {
      var activo = x.dataset.panel === panel;
      x.tabIndex = activo ? 0 : -1; x.classList.toggle("activa", activo); x.setAttribute("aria-selected", activo ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (x) { x.classList.toggle("activo", x.id === panel); });
    Marco.detalle(panel, sinPaso);
    if (panel === "falla" || panel === "terreno") {
      // Un solo mapa para las dos secciones. Se crea al abrirlo: hasta entonces no se pide nada a otros sitios.
      $("r-" + panel).appendChild($("t-mapa")); if (!conMapa) { conMapa = true; iniciarMapa(); recalcular(true); pintarGNSS(); }
      if (mapa) setTimeout(function () { mapa.invalidateSize(); mapa.fitBounds([[MALLA.lim.sur, MALLA.lim.oeste], [MALLA.lim.norte, MALLA.lim.este]]); }, 50);
    }
    if (panel === "falla" || panel === "movimiento") $("c-" + panel).appendChild($("f-comun"));
    if (panel === "perfil") dibujarPerfil();
    if (panel === "gnss") compararGNSS(true);
    if (panel === "metodologia" && window.METODO && !$("metodo").dataset.listo) {
      window.METODO.render($("metodo")); $("metodo").dataset.listo = "1";
    }
  }
  document.querySelectorAll(".pestanas button").forEach(function (b) { b.addEventListener("click", function () { abrir(b.dataset.panel); }); });

  document.querySelector(".pestanas").addEventListener("keydown", function (e) {
    var tabs = Array.from(this.querySelectorAll("[role=tab]")), i = tabs.indexOf(e.target);
    if (i < 0) return;
    var destino = { Home: 0, End: tabs.length - 1, ArrowLeft: (i + tabs.length - 1) % tabs.length, ArrowRight: (i + 1) % tabs.length }[e.key];
    if (!Number.isInteger(destino)) return;
    e.preventDefault();
    abrir(tabs[destino].dataset.panel);
    tabs[destino].focus();
  });

  // ---------------------------------------------------------------- ejemplos
  // Pedernales: geometría publicada, sin ajuste (ver Metodología, sección 6).
  var EJEMPLOS = {
    pedernales: {
      fallas: [{ nombre: "Pedernales 2016", origen: "Ejemplo Pedernales · aproximación Slab2 y Nocquet et al. (2017)", lon: -80.5682, lat: -0.0634, ztop: 15, rumbo: 20.5, buz: 23.4, L: 100, W: 37.77,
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
  // Falla de partida: valores redondos para que siempre haya algo que calcular. Lo que la persona no cambió se dice en el informe.
  var PARTIDA = { nombre: "Tu falla", origen: "", lon: -78.5, lat: -1, ztop: 2, rumbo: 190, buz: 45, L: 25, W: 15, rake: 90, modo: "slip", mw: 6.5, slip: 1, apertura: 0 };
  function inicial() {
    return { v: 2, ej: "", puesto: {}, fallas: [JSON.parse(JSON.stringify(PARTIDA))], sel: 0, nu: 0.25, mu: 30, comp: "u", res: 140, margen: 1.6, flechas: true,
             sat: { preset: "s1d", rumbo: SATS.s1d.rumbo, inc: SATS.s1d.inc, lambda: SATS.s1d.lambda },
             perfil: null, gnss: "", gnssUnidad: "mm", gnssFuente: "" };
  }

  // ---------------------------------------------------------------- estado
  var S = inicial();
  var sesionCompartida = false;
  function guardar() {
    // Abrir un enlace no debe reemplazar el trabajo local del destinatario.
    if (sesionCompartida) { try { sessionStorage.setItem(CLAVE + "-sesion", JSON.stringify(modeloPublico(S))); } catch (e) { /* solo en memoria */ } return; }
    try { localStorage.setItem(CLAVE, JSON.stringify(S)); }
    catch (e) { nota("No se pudo guardar el estado en este navegador."); }
  }
  function camposDe(obj, claves) {
    var copia = {};
    claves.forEach(function (k) { copia[k] = obj[k]; });
    return copia;
  }
  function modeloPublico(s) {
    var m = camposDe(s, ["sel", "nu", "mu", "comp", "res", "margen", "flechas"]);
    m.v = 2; m.ej = typeof s.ej === "string" && EJEMPLOS[s.ej] ? s.ej : ""; m.puesto = {}; Object.keys(LIMITES).forEach(function (k) { if (s.puesto && s.puesto[k]) m.puesto[k] = 1; }); m.ajustado = !!s.ajustado;
    m.fallas = s.fallas.map(function (x) { return camposDe(x, ["nombre", "modo", "origen"].concat(Object.keys(LIMITES))); });
    m.sat = camposDe(s.sat, ["preset", "rumbo", "inc", "lambda"]);
    m.perfil = s.perfil ? { A: s.perfil.A.slice(), B: s.perfil.B.slice() } : null;
    return m;
  }
  function fragmentoModelo() {
    var texto = JSON.stringify(modeloPublico(S));
    return "#d=" + encodeURIComponent(btoa(unescape(encodeURIComponent(texto))));
  }
  function dentro(v, lim) { return Number.isFinite(v) && v >= lim[0] && v <= lim[1]; }
  function puntoValido(p) {
    return Array.isArray(p) && p.length === 2 && dentro(p[0], LIMITES.lon) && dentro(p[1], LIMITES.lat);
  }
  function valido(s) {
    return s && Array.isArray(s.fallas) && s.fallas.length > 0 &&
      Number.isInteger(s.sel) && s.sel >= 0 && s.sel < s.fallas.length &&
      s.fallas.every(function (x) {
        return x && typeof x.nombre === "string" && (x.origen === undefined || typeof x.origen === "string") && ["slip", "mw"].includes(x.modo) &&
          Object.keys(LIMITES).every(function (k) { return dentro(x[k], LIMITES[k]); });
      }) && dentro(s.nu, MEDIO.nu) && dentro(s.mu, MEDIO.mu) &&
      ["e", "n", "u", "h", "fase", "los"].includes(s.comp) && typeof s.flechas === "boolean" &&
      [80, 140, 220].includes(s.res) && [1, 1.6, 2.5].includes(s.margen) &&
      s.sat && Object.keys(SATS).concat("otro").includes(s.sat.preset) &&
      Object.keys(RADAR).every(function (k) { return dentro(s.sat[k], RADAR[k]); }) &&
      (s.perfil === null || (s.perfil && puntoValido(s.perfil.A) && puntoValido(s.perfil.B) &&
       (G.deltaLon(s.perfil.A[0], s.perfil.B[0]) !== 0 || s.perfil.A[1] !== s.perfil.B[1])));
  }
  function cargar() {
    var m = location.hash.match(/[#&]d=([^&]+)/);
    if (m) {
      try {
        var s = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
        if (!valido(s)) throw new Error();
        S = Object.assign(inicial(), modeloPublico(s));
        if (s.v !== 2) todoPuesto(S);
        sesionCompartida = true;
        if (history.replaceState) history.replaceState(null, "", location.pathname + location.search + "#falla"); guardar();
        $("i-almacen").textContent = "Modelo compartido sin observaciones. Los cambios de esta sesión no sustituyen tu modelo local. Copia otro enlace para conservarlos.";
        return;
      } catch (e) {
        if (history.replaceState) history.replaceState(null, "", location.pathname + location.search);
        nota("Enlace no válido. Se conserva el modelo local.");
      }
    }
    // Un modelo que llegó por enlace sigue ahí al recargar, sin tocar el guardado.
    try { var t = JSON.parse(sessionStorage.getItem(CLAVE + "-sesion") || "null"); if (t && valido(t)) { S = Object.assign(inicial(), modeloPublico(t)); sesionCompartida = true; $("i-almacen").textContent = "Modelo compartido sin observaciones. No sustituye tu modelo local."; return; } } catch (e) { /* sin sesión */ }
    try {
      var g = JSON.parse(localStorage.getItem(CLAVE) || "null");
      // La versión anterior guardaba sola el caso de Pedernales: si sigue intacto, no es de la persona.
      if (g && g.v !== 2 && valido(g) && g.fallas.length === 1 && ["lon", "lat", "ztop", "rumbo", "buz", "L", "W", "rake", "slip"].every(function (k) { return g.fallas[0][k] === EJEMPLOS.pedernales.fallas[0][k]; })) return;
      if (g && valido(g)) {
        S = Object.assign(inicial(), modeloPublico(g));
        S.gnss = typeof g.gnss === "string" ? g.gnss : "";
        S.gnssUnidad = g.gnssUnidad === "m" ? "m" : "mm";
        S.gnssFuente = typeof g.gnssFuente === "string" ? g.gnssFuente : "";
        if (S.gnssFuente.includes("10.3390/rs10060899") && S.gnssFuente.includes("CC BY 3.0")) {
          S.gnssFuente = "Tabla 1 de Béjar-Pizarro et al. (2018), transcrita a JSON. https://doi.org/10.3390/rs10060899 · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/";
        }
        if (g.v !== 2) todoPuesto(S);
      } else if (g !== null) {
        protegerEstadoLocal();
      }
    } catch (e) { protegerEstadoLocal(); }
  }
  function todoPuesto(s) { s.puesto = {}; Object.keys(LIMITES).forEach(function (k) { s.puesto[k] = 1; }); }
  function protegerEstadoLocal() {
    sesionCompartida = true;
    $("i-almacen").textContent = "No se pudo restaurar el estado local. Se conserva sin modificar hasta que borres los datos.";
    nota("No se pudo restaurar el modelo local. Esta sesión es temporal.");
  }
  function slipEfectivo(x) {
    if (x.modo === "mw") return O.m0DeMw(x.mw) / (S.mu * 1e9 * x.L * 1e3 * x.W * 1e3);
    return x.slip;
  }
  function fallasModelo() {
    return S.fallas.map(function (x) {
      return { nombre: x.nombre, origen: x.origen, lon: x.lon, lat: x.lat, ztop: x.ztop, rumbo: x.rumbo, buz: x.buz, L: x.L, W: x.W, rake: x.rake, slip: slipEfectivo(x), apertura: x.apertura || 0 };
    });
  }

  // ---------------------------------------------------------------- formulario
  var CAMPOS = [["f-lon", "lon"], ["f-lat", "lat"], ["f-ztop", "ztop"], ["f-rumbo", "rumbo"], ["f-buz", "buz"], ["f-L", "L"], ["f-W", "W"],
                ["f-rake", "rake"], ["f-slip", "slip"], ["f-mw", "mw"], ["f-ap", "apertura"]];
  var LIMITES = { lon: [-180, 180], lat: [-85, 85], ztop: [0, 700], rumbo: [-360, 720], buz: [0.5, 90], L: [0.01, 3000], W: [0.01, 1000],
                  rake: [-360, 360], slip: [0, 200], mw: [1, 9.8], apertura: [-200, 200] };
  var MEDIO = { nu: [0, 0.49], mu: [1, 100] };
  var RADAR = { rumbo: [-360, 360], inc: [5, 70], lambda: [1, 30] };
  var ENTRADAS = CAMPOS.map(function (c) { return [c[0], c[1], LIMITES]; });
  Object.keys(MEDIO).forEach(function (k) { ENTRADAS.push(["m-" + k, k, MEDIO]); });
  Object.keys(RADAR).forEach(function (k) { ENTRADAS.push(["s-" + k, k, RADAR]); });
  ENTRADAS.forEach(function (c) {
    var el = $(c[0]), lim = c[2][c[1]];
    el.min = lim[0]; el.max = lim[1]; el.step = "any";
  });
  function mostrarGNSS() {
    $("g-texto").value = S.gnss;
    $("g-unidad").value = S.gnssUnidad;
    $("g-fuente").textContent = S.gnssFuente;
    $("g-privacidad").textContent = sesionCompartida ?
      "En esta sesión temporal las observaciones no se guardan. El enlace solo incluye el modelo." :
      "Las observaciones se conservan en este navegador y quedan fuera del enlace compartido.";
  }
  function llenar() {
    var x = S.fallas[S.sel];
    CAMPOS.forEach(function (c) {
      var v = x[c[1]];
      $(c[0]).value = (v === undefined || v === null || !isFinite(v)) ? "" : v;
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
    mostrarGNSS();
    validarEntradas();
    segmentos();
  }
  function segmentos() {
    var cont = $("f-segmentos");
    cont.innerHTML = "";
    S.fallas.forEach(function (x, i) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = x.nombre || ("Segmento " + (i + 1));
      b.className = i === S.sel ? "activa" : ""; b.setAttribute("aria-pressed", String(i === S.sel));
      b.addEventListener("click", function () { S.sel = i; llenar(); pintarFallas(); pintarPerfilMapa(); resumen(); guardar(); cont.children[i].focus(); });
      cont.appendChild(b);
    });
    $("f-quitar").disabled = S.fallas.length < 2;
  }
  function validarEntradas() {
    var errores = [];
    ENTRADAS.forEach(function (c) {
      var el = $(c[0]), lim = c[2][c[1]];
      var malo = !el.closest(".oculto") && !dentro(el.valueAsNumber, lim);
      el.classList.toggle("invalido", malo);
      el.setAttribute("aria-invalid", String(malo));
      if (malo) errores.push(el.closest("label").firstChild.textContent.trim() + " (" + lim.join(" a ") + ")");
    });
    var bloqueo = errores.length > 0;
    $("f-error").textContent = bloqueo ? "Se conserva el último cálculo válido. Revisa " + errores.join(", ") + "." : "";
    ["i-csv", "i-geojson", "i-enlace", "g-invertir", "p-csv", "g-comparar", "f-modo"].forEach(function (id) {
      $(id).disabled = bloqueo;
    });
    return !bloqueo;
  }
  function leerFormulario() {
    if (!validarEntradas()) return false;
    ENTRADAS.forEach(function (c) {
      var el = $(c[0]);
      if (el.closest(".oculto")) return;
      var destino = c[2] === MEDIO ? S : c[2] === RADAR ? S.sat : S.fallas[S.sel];
      destino[c[1]] = el.valueAsNumber;
    });
    S.sat.preset = $("s-preset").value;
    return true;
  }
  ENTRADAS.forEach(function (c) {
    $(c[0]).addEventListener("input", function () {
      if (c[2] === RADAR) {
        $("s-preset").value = "otro";
      }
      if (!leerFormulario()) return;
      if (c[2] === LIMITES) { S.puesto[c[1]] = 1; S.ej = ""; }
      recalcular();
    });
  });
  $("f-modo").addEventListener("change", function () {
    var x = S.fallas[S.sel], modo = $("f-modo").value;
    var v = modo === "mw" ? O.mwDeM0(O.momento(x, S.mu * 1e9)) : slipEfectivo(x);
    if (!dentro(v, LIMITES[modo])) {
      $("f-modo").value = x.modo;
      nota("No hay un valor equivalente dentro del intervalo permitido. Se conserva el modelo.");
      return;
    }
    x[modo] = v;
    x.modo = modo; llenar(); recalcular();
  });
  $("v-comp").addEventListener("change", function () { if (!validarEntradas()) { $("v-comp").value = S.comp; return; } S.comp = $("v-comp").value; $("b-insar").classList.toggle("oculto", S.comp !== "los" && S.comp !== "fase"); pintarCapa(); guardar(); });
  $("v-res").addEventListener("change", function () { S.res = +$("v-res").value; recalcular(); });
  $("v-margen").addEventListener("change", function () { S.margen = +$("v-margen").value; recalcular(true); });
  $("v-flechas").addEventListener("change", function () { S.flechas = $("v-flechas").checked; pintarFlechas(); guardar(); });
  $("s-preset").addEventListener("change", function () {
    S.sat.preset = $("s-preset").value;
    var p = SATS[S.sat.preset];
    if (p) { S.sat.rumbo = p.rumbo; S.sat.inc = p.inc; S.sat.lambda = p.lambda; }
    ULTIMO_PERFIL = null; $("r-punto").textContent = "";
    llenar(); pintarCapa(); guardar();
  });
  $("x-ejemplo").addEventListener("change", function () {
    var e = EJEMPLOS[$("x-ejemplo").value];
    if (!e) return;
    var c = JSON.parse(JSON.stringify(e));
    S.fallas = c.fallas; S.sel = 0; S.comp = c.comp; S.mu = c.mu || 30; S.perfil = null;
    revisionGNSS++; S.ej = $("x-ejemplo").value; todoPuesto(S);
    S.gnss = ""; S.gnssFuente = "";
    if (c.gnss) cargarPedernalesGNSS();
    $("x-ejemplo").value = "";
    llenar(); recalcular(true);
  });
  $("f-agregar").addEventListener("click", function () {
    var x = JSON.parse(JSON.stringify(S.fallas[S.sel]));
    // Nuevo segmento a continuación del actual, a lo largo del rumbo.
    var r = x.rumbo * Math.PI / 180, P = G.Proyeccion(x.lon, x.lat);
    var g = P.aGeo(Math.sin(r) * x.L, Math.cos(r) * x.L);
    if (!puntoValido(g)) { nota("El segmento saldría de la zona admitida."); return; }
    x.origen = "Segmento añadido al modelo"; x.lon = g[0]; x.lat = g[1]; x.nombre = "Segmento " + (S.fallas.length + 1);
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
  function avisoMapa(id, texto) {
    var mensaje = $(id);
    if (mensaje.textContent !== texto) mensaje.textContent = texto;
    mensaje.hidden = !texto;
  }
  function iniciarMapa() {
    if (!window.L || typeof window.L.map !== "function") {
      avisoMapa("m-estado", "No se pudo cargar Leaflet. Siguen disponibles el cálculo, las descargas, el perfil por coordenadas y GNSS.");
      $("mapa").parentElement.hidden = true;
      ["f-dibujar", "p-trazar", "v-flechas"].forEach(function (id) { $(id).disabled = true; });
      $("f-dibujar-nota").hidden = true;
      return;
    }
    mapa = L.map("mapa", { zoomControl: true, preferCanvas: false }).setView([S.fallas[0].lat, S.fallas[0].lon], 8);
    var bases = {
      "Topográfico (OpenTopoMap)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: "Mapa &copy; OpenTopoMap (CC-BY-SA), datos &copy; OpenStreetMap" }),
      "OpenStreetMap": L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; colaboradores de OpenStreetMap" }),
      "Satélite (Esri)": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imágenes &copy; Esri, Maxar, Earthstar Geographics" })
    };
    Object.keys(bases).forEach(function (nombre) {
      var base = bases[nombre], fallos = false;
      base.on("loading", function () { fallos = false; });
      base.on("tileerror", function () {
        fallos = true;
        if (mapa.hasLayer(base)) avisoMapa("m-estado", "Faltan teselas de " + nombre + ". La deformación sigue calculada. Puedes cambiar el fondo en el control de capas.");
      });
      base.on("load", function () {
        if (!fallos && mapa.hasLayer(base)) avisoMapa("m-estado", "");
      });
    });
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
    mapa.on("zoomend", function () {
      if (!MALLA) return;
      if (S.flechas) pintarFlechas();
      pintarGNSS();
    });
    mapa.on("overlayadd overlayremove", pintarLeyenda);
    fetch("data/fallas_gem_ecuador.geojson").then(function (r) { return r.json(); }).then(function (d) {
      d.features.forEach(function (ft) {
        var p = ft.properties;
        var n = p.name ? p.name.replace(/_/g, " ").replace(/\bFAULT\b/ig, "").trim() : "Sin nombre";
        p._nombre = n.charAt(0) + n.slice(1).toLowerCase();
      });
      capaGem.addData(d); capaGem.addTo(mapa); capaGem.bringToBack();
    }).catch(function () { avisoMapa("m-gem", "No se pudieron cargar las trazas GEM. Puedes introducir la geometría manualmente."); });
  }

  function clicMapa(e) {
    var ll = [G.deltaLon(e.latlng.lng, 0), e.latlng.lat];
    if (modo === "dibujar" || modo === "perfil") {
      clicks.push(ll);
      capaPerfil.addLayer(L.circleMarker(e.latlng, { radius: 5, color: "#9a4a17", fillOpacity: 1 }));
      if (clicks.length === 2) {
        if (modo === "dibujar") aplicarTraza(clicks[0], clicks[1]);
        else if (!clicks.every(puntoValido) || (G.deltaLon(clicks[0][0], clicks[1][0]) === 0 && clicks[0][1] === clicks[1][1])) {
          nota("Elige dos puntos válidos y distintos para el perfil.");
        } else { S.perfil = { A: clicks[0], B: clicks[1] }; guardar(); pintarPerfilMapa(); abrir("perfil"); }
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
    abrir("terreno");
    modo = "perfil"; clicks = []; $("p-trazar").classList.add("modo-activo"); $("mapa").style.cursor = "crosshair";
    nota("Toca los puntos A y B del perfil en el mapa.");
  });
  $("p-auto").addEventListener("click", function () { S.perfil = null; guardar(); pintarPerfilMapa(); dibujarPerfil(); });

  /* Borde superior desde dos puntos: centro, rumbo y largo. */
  function aplicarTraza(a, b) {
    var rd = G.rumboDistancia(a[0], a[1], b[0], b[1]);
    if (!puntoValido(a) || !puntoValido(b) || !dentro(rd.d, [0, LIMITES.L[1]])) {
      nota("La traza sale del intervalo de coordenadas o longitudes permitido."); return false;
    }
    if (rd.d < 0.05) { nota("Los dos puntos están demasiado cerca."); return; }
    var x = S.fallas[S.sel];
    x.origen = "Borde superior trazado en el mapa";
    S.ej = ""; ["lon", "lat", "rumbo", "L"].forEach(function (k) { S.puesto[k] = 1; });
    x.lon = G.deltaLon(a[0] + G.deltaLon(b[0], a[0]) / 2, 0); x.lat = (a[1] + b[1]) / 2; x.rumbo = +rd.az.toFixed(1); x.L = +rd.d.toFixed(2);
    llenar(); recalcular(true); return true;
  }
  /* Traza GEM: extremos de la traza y, si existen, buzamiento, dirección de buzamiento y espesor. */
  function usarGem(ft, latlng) {
    if (modo) { clicMapa({ latlng: latlng }); return; }
    var p = ft.properties, indice = S.sel, actual = S.fallas[indice];
    var propuesta = MO.propuestaGem(ft, actual), x = propuesta.falla, fuentes = propuesta.fuentes;
    var id = p.catalog_id || "Sin código", vert = x.buz === 90;
    var cont = document.createElement("div");
    cont.innerHTML = "<b>" + esc(id + " · " + x.nombre) + "</b><br>" + esc(p.slip_type || "") + "<br>";
    var descripcion = [
      "Centro derivado de extremos (" + f(x.lon, 4) + "°, " + f(x.lat, 4) + "°)",
      "Largo derivado " + f(x.L, 2) + " km · rumbo " + f(x.rumbo, 1) + "°" + (propuesta.invertida ? " (invertido)" : ""),
      "Dirección GEM " + (propuesta.direccion || (vert ? "sin dato, plano vertical" : "sin dato, revisa el lado")),
      "Buzamiento " + f(x.buz, 2) + "° · " + fuentes.buz,
      "Techo " + f(x.ztop, 2) + " km · " + fuentes.ztop,
      "Ancho " + f(x.W, 2) + " km · " + fuentes.W,
      "Se conservan rake, apertura y " + (x.modo === "mw" ? "Mw. Se recalcula el deslizamiento." : "deslizamiento."),
      "GEM · CC BY-SA 4.0"
    ];
    descripcion.forEach(function (texto) {
      var linea = document.createElement("div"); linea.textContent = texto; cont.appendChild(linea);
    });
    var bt = document.createElement("button"); bt.className = "boton mini"; bt.type = "button";
    bt.textContent = "Aplicar esta geometría";
    var antes = JSON.stringify(actual);
    bt.addEventListener("click", function () {
      if (indice !== S.sel || JSON.stringify(S.fallas[S.sel]) !== antes || !validarEntradas()) {
        mapa.closePopup(); nota("El modelo cambió. Vuelve a seleccionar la traza."); return;
      }
      if (!Object.keys(LIMITES).every(function (k) { return dentro(x[k], LIMITES[k]); })) {
        nota("La geometría de esta traza queda fuera de los límites del formulario."); return;
      }
      x.origen = "GEM " + id + " · CC BY-SA 4.0 · " + descripcion.slice(0, 6).join(" · ");
      S.fallas[indice] = x; S.ej = ""; ["lon", "lat", "rumbo", "L", "buz", "ztop", "W"].forEach(function (k) { S.puesto[k] = 1; });
      mapa.closePopup(); llenar(); recalcular(true);
    });
    cont.appendChild(bt);
    L.popup().setLatLng(latlng).setContent(cont).openOn(mapa);
  }

  function lims() { return MO.extension(fallasModelo(), S.margen); }
  function recalcular(encuadrar) {
    $("g-inv").textContent = "";
    ULTIMO_PERFIL = null;
    $("r-punto").textContent = "";
    var F = fallasModelo();
    MALLA = MO.malla(F, lims(), S.res, S.res, S.nu);
    if (encuadrar && mapa) mapa.fitBounds([[MALLA.lim.sur, MALLA.lim.oeste], [MALLA.lim.norte, MALLA.lim.este]]);
    pintarFallas(); pintarFlechas(); pintarPerfilMapa(); resumen(); avisos(); segmentos();
    pintarCapa();
    if ($("perfil").classList.contains("activo")) dibujarPerfil();
    if ($("gnss").classList.contains("activo")) compararGNSS(true); else pintarGNSS();
    guardar(); Marco.refrescar();
  }

  function losVector() { return O.vectorLOS(S.sat.rumbo, S.sat.inc); }
  var NOMBRES = { u: "Vertical", e: "Este", n: "Norte", h: "Horizontal total", los: "Línea de vista InSAR", fase: "Interferograma envuelto" };
  function pintarCapa() {
    if (!MALLA) return;
    VALORES = MO.componente(MALLA, S.comp, losVector(), S.sat.lambda / 100);
    var riesgo = S.comp === "fase" ? MO.muestreoFase(
      MO.componente(MALLA, "los", losVector()), MALLA.nx, S.sat.lambda / 100) : null;
    $("m-fase").hidden = !riesgo || !riesgo.pares;
    $("m-fase").textContent = riesgo && riesgo.pares ?
      "Muestreo insuficiente en " + riesgo.pares + " pares vecinos. La diferencia en línea de vista supera λ/4 (" +
      f(S.sat.lambda / 4, 3) + " cm). No cuentes franjas en las zonas grises. Reduce el margen o aumenta la resolución." : "";
    if (!mapa) return;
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
      var c = riesgo && riesgo.mascara[k] ? [85, 85, 85] : es.f(VALORES[k]);
      img.data[4 * k] = c[0]; img.data[4 * k + 1] = c[1]; img.data[4 * k + 2] = c[2]; img.data[4 * k + 3] = 200;
    }
    ctx.putImageData(img, 0, 0);
    var b = [[MALLA.lim.sur, MALLA.lim.oeste], [MALLA.lim.norte, MALLA.lim.este]];
    if (capaImagen) mapa.removeLayer(capaImagen);
    capaImagen = L.imageOverlay(cv.toDataURL(), b, { pane: "deformacion", opacity: 0.8, interactive: false, className: "img-deformacion" }).addTo(mapa);
    escalaActual = es;
    pintarLeyenda();
  }

  var escalaActual = null;
  function pintarLeyenda() {
    if (!mapa || !escalaActual) return;
    var es = escalaActual;
    var h = "<b>" + NOMBRES[S.comp] + "</b>";
    h += "<div class='barra-color' style='background:" + es.css + "'></div>";
    if (S.comp === "fase") {
      h += "<div class='barra-color-etq'><span>0</span><span>1 franja = " + f(S.sat.lambda / 2, 2) + " cm de LOS</span><span>2π</span></div>";
    } else {
      h += "<div class='barra-color-etq'><span>" + longitud(es.vmin) + "</span><span>" + (S.comp !== "h" ? "0" : "") + "</span><span>" + longitud(es.vmax) + "</span></div>";
      if (S.comp === "los") h += "<div class='barra-color-etq'><span>alejamiento</span><span>acercamiento</span></div>";
    }
    if (ESCALA_GNSS && mapa.hasLayer(capaGNSS)) {
      h += "<div class='flecha-leyenda'><svg width='" + ESCALA_GNSS.px + "' height='10'><line x1='0' y1='5' x2='" + (ESCALA_GNSS.px - 1) + "' y2='5' stroke='#111' stroke-width='2.2'/></svg><span>GNSS " + longitud(ESCALA_GNSS.m) + " (negra observada, roja modelo)</span></div>";
    }
    if (S.flechas && ESCALA_FLECHA && mapa.hasLayer(capaFlechas)) {
      h += "<div class='flecha-leyenda'><svg width='" + ESCALA_FLECHA.px + "' height='10'><line x1='0' y1='5' x2='" + (ESCALA_FLECHA.px - 1) + "' y2='5' stroke='currentColor' stroke-width='2'/></svg><span>Flechas del modelo: " + longitud(ESCALA_FLECHA.m) + "</span></div>";
    }
    $("leyenda").innerHTML = h;
  }

  function pintarFallas() {
    if (!mapa) return;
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
    if (!mapa) return;
    capaFlechas.clearLayers(); ESCALA_FLECHA = null;
    if (!S.flechas || !MALLA) { pintarLeyenda(); return; }
    var n = 15, F = fallasModelo(), lim = MALLA.lim, pts = [];
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++)
      pts.push([lim.oeste + (i + 0.5) / n * (lim.este - lim.oeste), lim.sur + (j + 0.5) / n * (lim.norte - lim.sur)]);
    var u = MO.enPuntos(F, pts, S.nu);
    var hmax = Math.max.apply(null, u.map(function (d) { var h = Math.hypot(d[0], d[1]); return isFinite(h) ? h : 0; }));
    if (!(hmax > 0)) { pintarLeyenda(); return; }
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
    pintarLeyenda();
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

  function resumen() {
    var F = fallasModelo(), m0 = 0;
    F.forEach(function (x) { m0 += O.momento(x, S.mu * 1e9); });
    var umax = -Infinity, umin = Infinity, hmax = 0;
    for (var k = 0; k < MALLA.u.length; k++) {
      if (!isFinite(MALLA.u[k])) continue;
      umax = Math.max(umax, MALLA.u[k]); umin = Math.min(umin, MALLA.u[k]); hmax = Math.max(hmax, Math.hypot(MALLA.e[k], MALLA.n[k]));
    }
    var x = S.fallas[S.sel], fx = F[S.sel], zb = x.ztop + x.W * O.inclinacion(x.buz).sd;
    $("f-cifras").innerHTML =
      "<div class='cifra'><span>Base de la falla</span><b>" + f(zb, 1) + " <small>km</small></b></div>" +
      "<div class='cifra'><span>" + (x.modo === "mw" ? "Deslizamiento" : "Magnitud") + "</span><b>" + (x.modo === "mw" ? f(fx.slip, 2) + " <small>m</small>" : f(O.mwDeM0(O.momento(fx, S.mu * 1e9)), 2) + " <small>Mw</small>") + "</b></div>" +
      "<div class='cifra'><span>Ancho en planta</span><b>" + f(x.W * O.inclinacion(x.buz).cd, 1) + " <small>km</small></b></div>";
    $("f-origen").textContent = x.origen ? "Geometría de partida · " + x.origen + ". Los valores actuales pueden incluir ediciones posteriores." : "";
    $("f-geo-nota").textContent = "El borde superior va de una esquina a otra en la dirección del rumbo; la falla baja hacia " + direccion((x.rumbo + 90) % 360) + ".";
    $("r-cifras").innerHTML =
      "<div class='cifra destacada'><span>Magnitud total</span><b>" + (m0 > 0 ? f(O.mwDeM0(m0), 2) : "—") + " <small>Mw</small></b></div>" +
      "<div class='cifra'><span>Momento sísmico</span><b>" + (m0 > 0 ? m0.toExponential(2).replace("e+", " × 10^") : "—") + " <small>N·m</small></b></div>" +
      "<div class='cifra'><span>Levantamiento máximo</span><b>" + longitud(Math.max(0, umax)) + "</b></div>" +
      "<div class='cifra'><span>Hundimiento máximo</span><b>" + longitud(Math.min(0, umin)) + "</b></div>" +
      "<div class='cifra'><span>Horizontal máximo</span><b>" + longitud(hmax) + "</b></div>";
    $("m-nota").textContent = "Malla de " + S.res + " × " + S.res + " puntos. Los máximos se toman en la malla y dependen de la resolución." + (mapa ? " Toca el mapa para ver el desplazamiento en un punto." : "");
  }
  var DIR = ["el norte", "el noreste", "el este", "el sureste", "el sur", "el suroeste", "el oeste", "el noroeste"];
  function direccion(az) { return DIR[Math.round(((az % 360) + 360) % 360 / 45) % 8]; }

  function avisos() {
    var h = [], centro = MO.origen(fallasModelo());
    if (MALLA.lim.recortada) h.push("El mapa se recortó al límite de Web Mercator (±85,0511°). Los máximos corresponden solo a la malla visible.");
    if (Math.abs(centro.lat0) > 45 || S.fallas.some(function (x) {
      var xy = centro.aKm(x.lon, x.lat);
      return Math.hypot(xy[0], xy[1]) > 300;
    })) h.push("Proyección local. En latitudes altas o con segmentos distantes, verifica distancias y rumbos con una geodésica WGS84.");
    S.fallas.forEach(function (x, i) {
      var nom = S.fallas.length > 1 ? (x.nombre || "Segmento " + (i + 1)) + ": " : "";
      if (x.ztop < 1e-6) h.push(nom + "La falla llega a la superficie. El desplazamiento salta en la traza y no se puede evaluar justo encima de ella.");
      if (x.L > 600 || x.W > 300) h.push(nom + "Falla muy grande: el semiespacio plano ignora la curvatura de la Tierra, que pesa a más de unos pocos cientos de kilómetros.");
      var zb = x.ztop + x.W * O.inclinacion(x.buz).sd;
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
    var h = x.W * O.inclinacion(x.buz).cd, dz = Math.max(x.L, x.W, x.ztop + x.W * O.inclinacion(x.buz).sd);
    var az = (x.rumbo + 90) * Math.PI / 180, cx = Math.sin(az) * h / 2, cy = Math.cos(az) * h / 2, m = h / 2 + 1.2 * dz;
    var a = P.aGeo(cx - Math.sin(az) * m, cy - Math.cos(az) * m), b = P.aGeo(cx + Math.sin(az) * m, cy + Math.cos(az) * m);
    return { A: a, B: b, auto: true };
  }
  function pintarPerfilMapa() {
    if (!mapa) return;
    if (modo) return;
    capaPerfil.clearLayers();
    var p = perfilAB(), centro = MO.origen(fallasModelo()).lon0;
    var inicio = centro + G.deltaLon(p.A[0], centro);
    function enMapa(q) { return [q[1], inicio + G.deltaLon(q[0], p.A[0])]; }
    capaPerfil.addLayer(L.polyline([enMapa(p.A), enMapa(p.B)], { color: "#9a4a17", weight: 2, dashArray: "6 4", interactive: false }));
    [["A", p.A], ["B", p.B]].forEach(function (q) {
      capaPerfil.addLayer(L.marker(enMapa(q[1]), { icon: L.divIcon({ className: "etq-falla", html: "<span style='background:var(--panel);border:1px solid var(--borde);border-radius:4px;padding:0 4px'>" + q[0] + "</span>", iconSize: [16, 16] }), interactive: false }));
    });
  }
  $("p-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var a = [$("p-lonA").valueAsNumber, $("p-latA").valueAsNumber];
    var b = [$("p-lonB").valueAsNumber, $("p-latB").valueAsNumber];
    if (!puntoValido(a) || !puntoValido(b) || G.rumboDistancia(a[0], a[1], b[0], b[1]).d < 1e-6) {
      $("p-error").textContent = "Elige puntos distintos separados al menos 1 mm."; return;
    }
    S.perfil = { A: a, B: b };
    guardar(); pintarPerfilMapa(); dibujarPerfil();
  });
  var ULTIMO_PERFIL = null;
  function dibujarPerfil() {
    var p = perfilAB(), F = fallasModelo();
    var P = MO.perfil(F, p.A, p.B, 300, S.nu);
    var v = losVector(), lp = P.e.map(function (e, i) { return e * v[0] + P.n[i] * v[1] + P.u[i] * v[2]; });
    var mostrarLos = S.comp === "los" || S.comp === "fase";
    GR.perfil($("g-perfil"), P, mostrarLos ? lp : null);
    var factor = GR.corte($("g-corte"), P);
    $("p-escala").dataset.factor = factor;
    $("p-escala").textContent = "Escala vertical respecto a la horizontal ×" + Number(factor.toPrecision(4)) +
      (P.cortes.length ? " · El perfil se interrumpe al cruzar una ruptura superficial." : "");
    $("p-error").textContent = "";
    ["A", "B"].forEach(function (id) {
      $("p-lon" + id).value = G.deltaLon(p[id][0], 0); $("p-lat" + id).value = p[id][1];
    });
    $("p-nota").textContent = (p.auto ? "Perfil perpendicular al segmento seleccionado, " : "Perfil trazado, ") + "de A (" + f(p.A[1], 3) + "°, " + f(p.A[0], 3) + "°) a B (" + f(p.B[1], 3) + "°, " + f(p.B[0], 3) + "°): " + f(P.largo, 1) + " km con azimut " + f(P.az, 0) + "°.";
    ULTIMO_PERFIL = { P: P, los: lp };
  }
  function metadatos(perfil) {
    var m = { nx: MALLA.nx, ny: MALLA.ny, limites: MALLA.lim, orden: "Centros Mercator de norte a sur y oeste a este" };
    return MO.metadatos(fallasModelo(), S.nu, S.mu, S.sat, m, perfil);
  }
  function filaCSV(valores, mascara, i, meta) {
    var valida = valores.every(Number.isFinite);
    var datos = valores.map(function (v) { return Number.isFinite(v) ? String(v) : ""; });
    datos.push(valida ? "1" : "0", valida ? String(mascara[i]) : "");
    datos.push(i === 0 ? '"' + JSON.stringify(meta).replace(/"/g, '""') + '"' : "");
    return datos.join(",") + "\n";
  }
  $("p-csv").addEventListener("click", function () {
    if (!ULTIMO_PERFIL) dibujarPerfil();
    var P = ULTIMO_PERFIL.P, los = ULTIMO_PERFIL.los;
    var meta = metadatos({ extremos: perfilAB(), n: P.d.length, cortes_km: P.cortes });
    var mascara = MO.muestreoFase(los, P.d.length, S.sat.lambda / 100).mascara;
    var t = "distancia_km,lon,lat,este_m,norte_m,vertical_m,paralela_m,perpendicular_m,los_m,valido,riesgo_fase,metadatos_json\n";
    for (var i = 0; i < P.d.length; i++) {
      t += filaCSV([P.d[i], P.lon[i], P.lat[i], P.e[i], P.n[i], P.u[i], P.par[i], P.perp[i], los[i]], mascara, i, meta);
    }
    descargar("perfil-okada.csv", t, "text/csv");
  });

  // ---------------------------------------------------------------- GNSS
  var GNSS_PED = null, revisionGNSS = 0;
  function cargarPedernalesGNSS() {
    var revision = ++revisionGNSS;
    function aplicar(d) {
      if (revision !== revisionGNSS) return;
      $("g-inv").textContent = "";
      S.gnss = d.estaciones.map(function (s) { return s.join(" "); }).join("\n");
      S.gnssUnidad = "mm";
      S.gnssFuente = "Datos de la tabla 1 de " + d.fuente + " https://doi.org/" + d.doi + " (" + d.licencia + "). " + d.adaptacion + " " + d.urlLicencia;
      guardar();
      mostrarGNSS(); compararGNSS(true); Marco.refrescar();
    }
    if (GNSS_PED) { aplicar(GNSS_PED); return; }
    fetch("data/pedernales_gnss_bejar2018.json").then(function (r) { return r.json(); }).then(function (d) { GNSS_PED = d; aplicar(d); })
      .catch(function () { nota("No se pudieron cargar los datos GNSS de ejemplo."); });
  }
  $("g-ejemplo").addEventListener("click", function () { cargarPedernalesGNSS(); });
  function editarGNSS() {
    revisionGNSS++;
    S.gnss = $("g-texto").value; S.gnssFuente = "";
    $("g-fuente").textContent = ""; $("g-inv").textContent = "";
    $("g-cifras").textContent = ""; $("g-tabla").textContent = ""; $("g-dispersion").textContent = "";
    $("g-errores").hidden = true;
    guardar(); Marco.refrescar();
  }
  $("g-texto").addEventListener("input", editarGNSS);
  $("g-texto").addEventListener("change", function () {
    if (S.gnss !== $("g-texto").value) editarGNSS();
    compararGNSS(true);
  });
  $("g-borrar").addEventListener("click", function () {
    $("g-texto").value = ""; editarGNSS(); compararGNSS(true);
  });
  $("g-vertical").addEventListener("change", function () { $("g-inv").textContent = ""; });
  $("g-unidad").addEventListener("change", function () {
    revisionGNSS++; $("g-inv").textContent = "";
    S.gnssUnidad = $("g-unidad").value; guardar(); compararGNSS(true);
  });
  $("g-comparar").addEventListener("click", function () { S.gnss = $("g-texto").value; guardar(); compararGNSS(false); });
  function observaciones() {
    var lectura = MO.leerGNSS(S.gnss, S.gnssUnidad);
    $("g-errores").hidden = !lectura.errores.length;
    $("g-errores").textContent = lectura.errores.length ?
      "Se excluyeron las líneas " + lectura.errores.join(", ") + ". Corrígelas antes de ajustar." : "";
    return lectura;
  }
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
    var h = "<p class='nota'>Comparación sin ponderar. Pares válidos en Este, Norte y vertical · " +
      R.cuentas.join(" / ") + ". RMS y reducción de varianza incluyen todas las componentes disponibles, aunque ajustes solo las horizontales.</p>";
    h += "<table><caption>Observado, modelo y residuo (observado − modelo) en mm</caption><thead><tr><th scope='col'>Estación</th>";
    ["E", "N", "U"].forEach(function (k) {
      ["obs", "mod", "res"].forEach(function (t) { h += "<th scope='col' class='num'>" + k + " " + t + " (mm)</th>"; });
    });
    h += "</tr></thead><tbody>";
    R.filas.forEach(function (r) {
      h += "<tr><th scope='row'>" + esc(r.id) + "</th>";
      [0, 1, 2].forEach(function (k) {
        [r.obs, r.mod, r.res].forEach(function (v) { h += "<td class='num'>" + f(v[k] * 1000, 2) + "</td>"; });
      });
      h += "</tr>";
    });
    h += "</tbody></table>";
    $("g-tabla").innerHTML = h;
    pintarGNSS(R);
  }
  var ESCALA_GNSS = null;
  function pintarGNSS(R) {
    if (!mapa) return;
    capaGNSS.clearLayers(); ESCALA_GNSS = null;
    if (!R) {
      var L0 = observaciones();
      if (!L0.obs.length) { pintarLeyenda(); return; }
      R = MO.comparar(fallasModelo(), L0.obs, S.nu);
    }
    var hmax = Math.max.apply(null, R.filas.map(function (r) { var v = Math.max(Math.hypot(r.obs[0], r.obs[1]), Math.hypot(r.mod[0], r.mod[1])); return isFinite(v) ? v : 0; }));
    if (!(hmax > 0)) { pintarLeyenda(); return; }
    var lim = MALLA ? MALLA.lim : null, ancho = lim ? lim.este - lim.oeste : 2;
    var k = 0.18 * ancho / hmax;
    var latm = lim ? (lim.sur + lim.norte) / 2 : 0, lonm = lim ? (lim.oeste + lim.este) / 2 : 0, clm = Math.cos(latm * Math.PI / 180);
    var objetivo = hmax / 3, mag = Math.pow(10, Math.floor(Math.log10(objetivo)));
    var redondo = [1, 2, 5, 10].map(function (x) { return x * mag; }).filter(function (x) { return x <= objetivo * 1.5; }).pop() || mag;
    var pa = mapa.latLngToContainerPoint([latm, lonm]), pb = mapa.latLngToContainerPoint([latm, lonm + redondo * k / clm]);
    ESCALA_GNSS = { m: redondo, px: Math.max(8, Math.round(Math.abs(pb.x - pa.x))) };
    R.filas.forEach(function (r) {
      if (!isFinite(r.mod[0])) return;
      var lon = lonm + G.deltaLon(r.lon, lonm);
      flecha(capaGNSS, [lon, r.lat], r.obs, k, "#111", 2.2);
      flecha(capaGNSS, [lon, r.lat], r.mod, k, "#c0392b", 2.2);
      capaGNSS.addLayer(L.circleMarker([r.lat, lon], { radius: 3, color: "#111", fillOpacity: 1, weight: 1 })
        .bindTooltip(esc(r.id) + ": obs " + longitud(Math.hypot(r.obs[0], r.obs[1])) + " horiz., " + longitud(r.obs[2]) + " vert.; modelo " + longitud(Math.hypot(r.mod[0], r.mod[1])) + ", " + longitud(r.mod[2])));
    });
    pintarLeyenda();
  }
  $("g-invertir").addEventListener("click", function () {
    var L0 = observaciones();
    if (!L0.obs.length) { nota("Primero pega o carga observaciones."); return; }
    if (L0.errores.length) {
      $("g-inv").textContent = "Corrige las líneas " + L0.errores.join(", ") + " antes de ajustar.";
      return;
    }
    var r = MO.invertir(fallasModelo(), L0.obs, S.nu, $("g-vertical").checked);
    if (!r.error && r.fallas.some(function (x) { return !dentro(x.slip, LIMITES.slip); })) {
      r.error = "El ajuste supera el límite de deslizamiento. Revisa las unidades y la geometría.";
    }
    if (!r.error && r.razonPivotes < 1e-3) {
      r.error = "Ajuste muy sensible a cambios de los datos. No se aplicó. Revisa la cobertura de las estaciones y la proximidad entre segmentos.";
    }
    if (r.error) { $("g-inv").innerHTML = "<p class='aviso'>" + esc(r.error) + "</p>"; return; }
    var h = "<div class='tabla'><table><thead><tr><th>Segmento</th><th class='num'>Desliz. (m)</th><th class='num'>Rake (°)</th><th class='num'>Mw</th></tr></thead><tbody>";
    r.fallas.forEach(function (x, i) {
      var s = S.fallas[i];
      s.modo = "slip"; s.slip = x.slip; s.rake = x.rake; S.puesto.slip = S.puesto.rake = 1; S.ajustado = true;
      h += "<tr><td>" + esc(s.nombre || "Segmento " + (i + 1)) + "</td><td class='num'>" + f(x.slip, 2) + "</td><td class='num'>" + f(x.rake, 0) + "</td><td class='num'>" + f(O.mwDeM0(O.momento(x, S.mu * 1e9)), 2) + "</td></tr>";
    });
    h += "</tbody></table></div><p class='nota'>Ajuste ponderado " + ($("g-vertical").checked ? "E, N y U disponible" : "E y N") + " · χ² = " + f(r.chi2, 1) + " con " + r.n + " datos y " + r.k + " incógnitas. El ajuste ya se aplicó al modelo. Si χ² es alto, revisa la geometría, las observaciones y sus incertidumbres.</p>";
    llenar(); recalcular();
    $("g-inv").innerHTML = h;
  });

  // ---------------------------------------------------------------- compartir y datos
  $("i-enlace").addEventListener("click", function () {
    var url = location.origin + location.pathname + fragmentoModelo();
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { nota("Enlace copiado."); }, function () { prompt("Copia el enlace:", url); });
    else prompt("Copia el enlace:", url);
  });
  $("i-csv").addEventListener("click", function () {
    if (!MALLA) return;
    var los = MO.componente(MALLA, "los", losVector()), meta = metadatos(null);
    var mascara = MO.muestreoFase(los, MALLA.nx, S.sat.lambda / 100).mascara;
    var t = "lon,lat,este_m,norte_m,vertical_m,los_m,valido,riesgo_fase,metadatos_json\n";
    for (var j = 0; j < MALLA.ny; j++) for (var i = 0; i < MALLA.nx; i++) {
      var k = j * MALLA.nx + i;
      t += filaCSV([MALLA.lon[i], MALLA.lat[j], MALLA.e[k], MALLA.n[k], MALLA.u[k], los[k]], mascara, k, meta);
    }
    descargar("malla-okada.csv", t, "text/csv");
  });
  $("i-geojson").addEventListener("click", function () {
    try {
      var fc = MO.geojson(fallasModelo(), metadatos(null));
      descargar("fallas-okada.geojson", JSON.stringify(fc, null, 1), "application/geo+json");
    } catch (e) { nota(e.message); }
  });
  $("i-borrar").addEventListener("click", function () {
    try { sessionStorage.removeItem(CLAVE + "-sesion"); } catch (e) { /* nada */ }
    sesionCompartida = false; $("i-almacen").textContent = "Modelo guardado en este navegador.";
    revisionGNSS++; S = inicial(); $("g-inv").textContent = "";
    llenar(); recalcular(true); compararGNSS(true); try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } Marco.borrar(); nota("Datos borrados.");
  });

  // ---------------------------------------------------------------- lo que usan las fichas y el informe
  window.Deforma = {
    estado: function () { return S; }, abrirPanel: abrir, falla: function () { return S.fallas[S.sel]; }, fallas: fallasModelo, malla: function () { return MALLA; }, los: losVector, perfilAB: perfilAB, longitud: longitud,
    // Cambia un valor de la falla elegida, anota que lo puso la persona y vuelve a calcular.
    poner: function (k, v) { var x = S.fallas[S.sel]; x[k] = v; S.puesto[k] = 1; S.ej = ""; S.ajustado = false; if (k === "slip" || k === "mw") x.modo = k; llenar(); recalcular(); },
    modo: function (m) { $("f-modo").value = m; $("f-modo").dispatchEvent(new Event("change")); }, elegir: function (i) { S.sel = i; llenar(); recalcular(); }, componente: function (c) { S.comp = c; llenar(); pintarCapa(); guardar(); Marco.refrescar(); },
    gnss: function (t) { $("g-texto").value = t; editarGNSS(); compararGNSS(true); Marco.refrescar(); }, unidad: function (u) { $("g-unidad").value = u; $("g-unidad").dispatchEvent(new Event("change")); Marco.refrescar(); },
    comparado: function () { var o = MO.leerGNSS(S.gnss, S.gnssUnidad); return { errores: o.errores, r: o.obs.length ? MO.comparar(fallasModelo(), o.obs, S.nu) : null }; }, ajustar: function () { $("g-invertir").click(); var a = $("g-inv").querySelector(".aviso"); return a ? a.textContent : ""; },
    avisos: function () { return Array.from($("f-avisos").querySelectorAll(".aviso")).map(function (p) { return p.textContent; }); }, ejemplo: function () { $("x-ejemplo").value = "pedernales"; $("x-ejemplo").dispatchEvent(new Event("change")); }
  };

  // ---------------------------------------------------------------- arranque
  cargar();
  llenar();
  recalcular(true);
})();

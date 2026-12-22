"use strict";
// Hojas de cálculo en español exportan «;» o tabulador con coma decimal. La coma no puede partir el número.
const {test} = require("node:test"), assert = require("node:assert/strict");
const M = require("../js/modelo");
const cerca = (o, v) => ["lon", "lat", "e", "n"].forEach((k, i) => assert.ok(Math.abs(o[k] - v[i]) < 1e-12, k + " = " + o[k]));
for (const [nombre, sep] of [["punto y coma", ";"], ["tabulador", "\t"], ["espacios", "  "]]) {
  test("coma decimal con " + nombre, () => {
    for (const f of [["-80,39", "-0,65", "-300,5", "55,1"], ["-80,39", "-0,65", "-300", "55"]]) {
      const r = M.leerGNSS(["BAHI", ...f].join(sep), "mm");
      assert.deepEqual(r.errores, []);
      cerca(r.obs[0], [-80.39, -0.65, Number(f[2].replace(",", ".")) / 1000, Number(f[3].replace(",", ".")) / 1000]);
    }
  });
}
test("vertical, incertidumbres y vacíos con coma decimal", () => {
  const o = M.leerGNSS("BAHI;-80,39;-0,65;-300,5;55,1;;2,5;2,5;", "mm").obs[0];
  assert.ok(Number.isNaN(o.u) && Math.abs(o.se - 0.0025) < 1e-12);
});
test("la coma sigue separando columnas cuando es el separador", () => {
  for (const l of ["A,-80.39,-0.65,-300.5,55.1", "A, -80.39, -0.65, -300.5, 55.1, , 2, 2", "A,-80,-1,30,5", "A, -80, -1, 30, 5"]) {
    const r = M.leerGNSS(l, "mm");
    assert.deepEqual(r.errores, [], l); assert.ok(r.obs[0].lon < -79 && r.obs[0].lat > -2 && r.obs[0].lat < 0, l);
  }
});

// Ejecutar con node --test tests/integridad.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../js/okada");
const M = require("../js/modelo");
const F = { lon: 0, lat: 0, ztop: 2, rumbo: 0, buz: 45, L: 20, W: 10, rake: 90, slip: 1, apertura: 1 };
const puntos = [[.01, .01], [.03, -.05], [-.04, .02], [.08, .07]];
function datos(fs) {
  return M.enPuntos(fs, puntos, .25).map(([e, n, u], i) =>
    ({ id: "S" + i, lon: puntos[i][0], lat: puntos[i][1], e, n, u }));
}
function cerca(a, b, tol) { assert.ok(Math.abs(a - b) < tol, a + " frente a " + b); }

test("GNSS conserva huecos, rechaza sufijos y valida coordenadas y sigmas", () => {
  for (const sep of [",", ";", "\t"]) {
    for (const unidad of ["mm", "m"]) {
      const k = unidad === "mm" ? .001 : 1;
      const {obs, errores} = M.leerGNSS(["A",0,0,10,20,"",2,3,4].join(sep), unidad);
      assert.deepEqual(errores, []);
      assert.ok(Number.isNaN(obs[0].u));
      assert.deepEqual([obs[0].se, obs[0].sn, obs[0].su], [2*k, 3*k, 4*k]);
    }
  }
  const r = M.leerGNSS("A 1 1 3m 4\nB,2,2,,3,4\nC 181 0 1 2\nD 0 -91 1 2\nE 0 0 1 2 x -3\nF 0 0 1 2 NaNx\nG 0 0 1 2 x", "m");
  assert.deepEqual(r.errores, [1,2,3,4,5,6]);
  assert.equal(r.obs.length, 1);
});

for (const fs of [[F], [{...F, apertura:0}], [F, {...F, lon:.06, rake:-35, apertura:-.12}]]) {
  for (const vertical of [true, false]) {
    test("Recuperación con apertura " + fs[0].apertura + ", segmentos " + fs.length + ", U " + vertical, () => {
      const obs = datos(fs);
      const r = M.invertir(fs, obs, .25, vertical);
      assert.ifError(r.error);
      fs.forEach((f, i) => {
        cerca(r.fallas[i].slip, f.slip, 1e-8);
        cerca(r.fallas[i].rake, f.rake, 1e-6);
        assert.equal(r.fallas[i].apertura, f.apertura);
      });
      cerca(r.chi2, 0, 1e-15);
    });
  }
}
test("Traza devuelve error sin solución", () => {
  const r = M.invertir([{...F, ztop:0}], datos([F]).concat({id:"TR",lon:0,lat:0,e:0,n:0,u:0}), .25, true);
  assert.ok(r.error && !r.fallas);
});
test("Rechaza columnas duplicadas o casi iguales", () => {
  for (const lon of [0, 1e-6, 1e-9]) {
    const fs = [F, {...F,lon}].map(f => ({...f,apertura:0}));
    assert.ok(M.invertir(fs, datos([F]), .25, true).error);
  }
});
test("El salto permanece en la traza y enmascara ambos extremos", () => {
  const limite = Math.acos(1e-4)*180/Math.PI;
  for (const buz of [89.99, limite-1e-8, limite, limite+1e-8, 89.995, 90]) {
    const f = {...F, e0:0, n0:0, ztop:0, rake:0, buz, apertura:0};
    for (const n of [-10,0,10]) assert.ok(O.desplazamiento(0,n,f).every(Number.isNaN), String(buz));
    cerca(O.desplazamiento(.0003,0,f)[1] - O.desplazamiento(-.0003,0,f)[1], 1, .001);
  }
});
test("Referencia vertical independiente, DC3D UB en superficie, ν=0.30", () => {
  const ref = [-.05970692850202397,.016491137981186843,.016449938412006947];
  O.okada85(4,3,9,90,12,6,1,0,0,.3).forEach((u,i) => cerca(u,ref[i],1e-12));
});
test("Fase y máscara para ambas bandas, rampa suave, huecos y salto entre filas", () => {
  for (const l of [.05547,.2384]) {
    for (const a of [-12,-168,-11.7,-168.3]) {
      const v = O.vectorLOS(a,37.5);
      const los = [0,l/8,-l/8,l/2];
      const m = {nx:4,ny:1,e:[0,0,0,0],n:[0,0,0,0],u:los.map(x=>x/v[2])};
      M.componente(m,"fase",v,l).forEach((x,i)=>cerca(i === 3 ? Math.min(x,1-x) : x,[0,.25,.75,0][i],1e-12));
    }
    assert.equal(M.muestreoFase([0,l/5,NaN,0,l/5,2*l/5],3,l).pares,0);
    assert.deepEqual([...M.muestreoFase([0,0,l/2,l/2],2,l).mascara],[1,1,1,1]);
  }
});
test("Pedernales, número de pares sobre λ/4", () => {
  const fs = [{...F,lon:-80.5682,lat:-.0634,ztop:15,rumbo:20.5,buz:23.4,L:100,W:37.77,rake:122,slip:4.766,apertura:0}];
  for (const [n,k] of [[80,1413],[140,3135],[220,5469]]) {
    const m = M.malla(fs,M.extension(fs,1.6),n,n,.25);
    const los = M.componente(m,"los",O.vectorLOS(-168,37.5));
    assert.equal(M.muestreoFase(los,n,.05547).pares,k);
  }
});

test("Control SVD con ruido y pesos distintos, dos fallas", () => {
  const fs = [F, {...F, lon:.06, rumbo:23, rake:35, apertura:-.2}];
  const obs = datos(fs).map((o,i) => ({
    ...o, e:o.e+.002*Math.sin(i+1), n:o.n-.003*Math.cos(i), u:o.u+.006*Math.sin(i),
    se:.006+i*.001, sn:.005, su:.01
  }));
  const r = M.invertir(fs,obs,.25,true);
  assert.ifError(r.error);
  // Pseudoinversa por SVD de la matriz ponderada (numeric 1.2.6).
  const esperado = [-.006116716949375875,1.0025700123138832,.8310349745107733,.5875395383786359];
  r.fallas.forEach((x,i) => {
    cerca(x.slip*Math.cos(x.rake*Math.PI/180),esperado[2*i],1e-10);
    cerca(x.slip*Math.sin(x.rake*Math.PI/180),esperado[2*i+1],1e-10);
  });
  const cmp = M.comparar(r.fallas,obs,.25);
  const chi2 = cmp.filas.reduce((total,f,i) =>
    total + (f.res[0]/obs[i].se)**2 + (f.res[1]/obs[i].sn)**2 + (f.res[2]/obs[i].su)**2,0);
  cerca(r.chi2,chi2,1e-10);
});

test("Umbral vertical coherente entre esquinas, núcleo y referencia", () => {
  const f = {...F,e0:0,n0:0,ztop:3,buz:89.995,L:12,W:6,rake:0,apertura:0};
  assert.deepEqual(O.esquinas(f),O.esquinas({...f,buz:90}));
  const ref = [-.016491137981186843,-.05970692850202397,.016449938412006947];
  O.desplazamiento(-3,-2,f,.3).forEach((u,i)=>cerca(u,ref[i],1e-12));
});

test("No se comparan el final de una fila con el inicio de otra", () => {
  const d = M.muestreoFase([0,.02,.04,0,.02,.04],3,.1);
  assert.equal(d.pares,0);
  assert.deepEqual([...d.mascara],[0,0,0,0,0,0]);
});

"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const M = require("../js/modelo");
const G = require("../js/geo");
const O = require("../js/okada");
const f = {lon:0,lat:0,rumbo:0,buz:90,L:20,W:10,ztop:0,rake:0,slip:1,apertura:0};
const gem = JSON.parse(fs.readFileSync(__dirname+"/../data/fallas_gem_ecuador.geojson")).features;
const ped = require("../data/pedernales_gnss_bejar2018.json");

test("Licencia de tabla 1 y separación de tolerancias", () => {
  assert.equal(ped.licencia, "CC BY 4.0");
  assert.equal(ped.estaciones.length,17);
  assert.equal(ped.doi,"10.3390/rs10060899");
  const readme = fs.readFileSync(__dirname+"/../README.md","utf8");
  assert.match(readme,/DC3D vertical/);
  assert.match(readme,/CC BY 4.0/);
});
test("RMS y VR no ponderados, U incompleta, fila singular", () => {
  const obs = [{lon:.1,lat:.1,e:.003,n:.004,u:.012},{lon:.1,lat:.2,e:-.004,n:0,u:NaN},{lon:0,lat:0,e:1,n:2,u:3}];
  const r = M.comparar([{...f,slip:0}],obs,.25);
  assert.deepEqual(r.cuentas,[2,2,1]);
  assert.equal(r.filas[1].res[0],-.004);
  assert.ok(Math.abs(r.rms[0]-Math.sqrt(.000025/2))<1e-12);
  assert.equal(r.vr,0);
  assert.equal(r.rms[2],.012);
});
test("No conectar la traza entre muestras. Rechazar longitud cero", () => {
  assert.throws(()=>M.perfil([f],[0,0],[0,0],300,.25),RangeError);
  for(const n of [300,301]){
    const p=M.perfil([f],[-.1,0],[.1,0],n,.25);
    assert.equal(p.cortes.length,1);
    assert.ok(Math.abs(p.cortes[0]-p.largo/2)<1e-9);
    assert.deepEqual(M.perfil([{...f,ztop:1}],[-.1,0],[.1,0],n,.25).cortes,[]);
    assert.deepEqual(M.perfil([f],[-.1,1],[.1,1],n,.25).cortes,[]);
  }
});
test("Antimeridiano, arco corto y origen común", () => {
  const d=G.rumboDistancia(179.9,0,-179.9,0);
  assert.ok(Math.abs(d.d-22.263898)<1e-5);
  assert.equal(d.az,90);
  const fs=[{...f,lon:179.9},{...f,lon:-179.9}];
  assert.ok(Math.abs(Math.abs(M.origen(fs).lon0)-180)<1e-9);
  assert.ok(M.extension(fs,1).este-M.extension(fs,1).oeste<1);
});
test("GEM conserva el estado original y distingue preferidos, heredados y orientación", () => {
  const a=M.propuestaGem(gem[0],f);
  assert.equal(a.fuentes.buz,"heredado");
  assert.equal(a.fuentes.W,"heredado");
  const b=M.propuestaGem({geometry:{type:"LineString",coordinates:[[0,0],[0,.1]]},
    properties:{dip_dir:"W",average_dip:"(30,15,55)",upper_seis_depth:"(1,,)",lower_seis_depth:"(6,,)"}},f);
  assert.equal(b.falla.rumbo,180);
  assert.equal(b.falla.buz,30);
  assert.ok(Math.abs(b.falla.W-10)<1e-9);
  assert.equal(b.fuentes.W,"derivado");
  const nan = gem.find(x=>String(x.properties.upper_seis_depth).includes("nan"));
  assert.equal(M.propuestaGem(nan,f).fuentes.ztop,"heredado");
  assert.equal(f.rumbo,0);
  assert.equal(f.buz,90);
});
test("GeoJSON vertical y reconstrucción desde metadatos sin estaciones", () => {
  for (const rumbo of [-12,-168]) {
    const sat={rumbo,inc:37.5,lambda:5.547};
    const meta=M.metadatos([f],.25,30,sat,{nx:80,ny:80},null);
    const geo=M.geojson([f],meta);
    assert.equal(geo.features[0].geometry.type,"LineString");
    assert.equal(geo.features[0].geometry.coordinates.length,2);
    assert.equal(M.geojson([{...f,buz:45}],meta).features[0].geometry.type,"Polygon");
    assert.equal(meta.radar.lambda_m,.05547);
    const punto=[[.01,.02]];
    const u=M.enPuntos(meta.fallas,punto,meta.nu)[0];
    const v=O.vectorLOS(meta.radar.rumbo_deg,meta.radar.incidencia_deg);
    assert.equal(O.los(u,v),O.los(M.enPuntos([f],punto,.25)[0],O.vectorLOS(rumbo,37.5)));
  }
});

test("Límites del mapa y perfiles alejados del origen", () => {
  const zonas = [{...f, lat:85, L:600}];
  const lim = M.extension(zonas, 2.5);
  assert.ok(lim.norte <= 85.051129 && lim.recortada);
  const m = M.malla(zonas,lim,5,5,.25);
  assert.ok(m.lat.every(Number.isFinite));
  const p = M.perfil([f],[179.9,0],[-179.9,0],300,.25);
  assert.ok(Math.abs(p.largo-22.263898)<1e-5);
  assert.equal(p.az,90);
  assert.deepEqual(p.cortes,[]);
});

test("Lectura de puntos de control geodésicos WGS84", () => {
  // GeographicLib 2.1, Geodesic.WGS84.Inverse(lat,0,lat+1,2).
  for(const [lat,d,az] of [[0,248.575565168,63.581584896],[45,191.789889632,53.876753244],[80,117.575195677,17.286554436]]){
    const r=G.rumboDistancia(0,lat,2,lat+1);
    assert.ok(Math.abs(r.d/d-1)<.00015);
    assert.ok(Math.abs(r.az-az)<1);
  }
});

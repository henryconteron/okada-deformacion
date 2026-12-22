// node tests/fuentes.js gem_active_faults.geojson sam_slab2_dep_02.23.18_contours.in
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { Proyeccion } = require("../js/geo");

function leer(ruta, sha) {
  const datos = fs.readFileSync(ruta);
  assert.equal(createHash("sha256").update(datos).digest("hex"), sha, "Versión distinta de " + ruta);
  return datos.toString("utf8");
}
const globales = JSON.parse(leer(process.argv[2],
  "603513086b4693de6008e3444959995c34683b30dac291856340522a76d8505e")).features;
const locales = JSON.parse(fs.readFileSync(__dirname + "/../data/fallas_gem_ecuador.geojson")).features;

// Índices desde cero de las trazas completas en la instantánea GEM 5681650.
const seleccion = [
  739, 742, 743, 826, 827, 828, 829, 833, 835, 836, 837, 838, 839,
  841, 858, 861, 862, 863, 864, 867, 868, 869, 871, 872, 873, 875,
  876, 877, 878, 879, 880, 881, 882, 883, 884, 885, 886, 888, 889,
  890, 891, 892, 893, 894, 895, 896, 897, 898, 900, 901, 902, 903,
  904, 905, 906, 907, 908, 909, 910, 911, 912, 913, 914, 915, 916,
  924, 925, 987, 988, 989, 1003, 1004, 1007, 1008, 1009, 1010, 1011, 1021,
  1022, 1040, 1041, 1042, 1058, 1059, 1167, 1169, 1170, 1171, 1172, 1173, 1174,
  1175, 1176, 1177, 1178, 1179, 1180, 1181, 1182, 1183, 1184, 1185, 1186, 1187,
  1188, 1189, 1190, 1191, 1199, 1200, 1204, 1208, 1209, 1213, 1245, 1246, 1247,
  8918, 8924, 8930, 8931, 8935, 8936, 8937, 8942, 8965, 8966, 8967, 8968, 8969,
  8970, 8971, 9095, 9096, 9097, 9098, 9099, 9100, 9101, 9102, 9103, 9104, 9105,
  9106, 9107, 9108, 9109, 9110, 9111, 9112, 9113, 9114, 9115, 9116, 9117, 9118,
  9119, 9120, 9121, 9122, 9123, 9124, 9125, 9126, 9127, 9128, 9129, 9130, 9131,
  9132, 9133, 9134, 9135, 9136, 9137, 9138, 9139, 9140, 9141, 9142, 9143, 9144,
  9145, 9146, 9147, 9148, 9149, 9150, 9151, 9152, 9153, 9161, 9166, 9193, 9194,
  9199
];
assert.equal(seleccion.length, locales.length);
seleccion.forEach((id, i) => {
  const original = globales[id], local = locales[i];
  assert.deepEqual(original.properties, local.properties);
  assert.equal(original.geometry.type, local.geometry.type);
  const coords = original.geometry.coordinates.map(p => p.map(x => +x.toFixed(4)));
  assert.deepEqual(coords, local.geometry.coordinates);
});
console.log("Trazas y atributos verificados", seleccion.length);

const lineas = leer(process.argv[3],
  "8dbf6ce9c4cf074258d5a88da9c5e4680fa04616316381e0ab80b4374e4efb84").split(/\r?\n/);
const proy = Proyeccion(-80, -.1);
const media = xs => xs.reduce((a,b) => a+b, 0) / xs.length;
function recta(z) {
  const xy = lineas.map(l => l.split(/\s+/).map(Number))
    .filter(([x,y,h]) => x>278 && x<282 && y>=-.6 && y<=.4 && h===z)
    .map(([x,y]) => proy.aKm(x-360, y));
  const e = media(xy.map(p => p[0])), n = media(xy.map(p => p[1]));
  const b = media(xy.map(([x,y]) => (x-e)*(y-n))) / media(xy.map(([,y]) => (y-n)**2));
  return { a: e-b*n, b, puntos: xy.length };
}
const superior = recta(-20), inferior = recta(-40);
const az = Math.atan(superior.b);
const distancia = (inferior.a - superior.a) * Math.cos(az);
const buzamiento = Math.atan2(20, distancia) * 180 / Math.PI;
assert.deepEqual([superior.puntos,inferior.puntos], [28,29]);
assert.ok(Math.abs(buzamiento - 23.41232) < 1e-5);
console.log({ rumbo: az*180/Math.PI, longitud20: proy.aGeo(superior.a,0)[0], distancia, buzamiento });

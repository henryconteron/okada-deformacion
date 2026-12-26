// Prueba de navegador sin instalar paquetes en la aplicación.
// PLAYWRIGHT_CORE puede apuntar a una instalación externa de playwright-core.
"use strict";
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const { once } = require("node:events");
const root = path.resolve(process.argv.slice(2).find(a=>!a.startsWith("--")) || path.join(__dirname,".."));
const tipos = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",
  ".json":"application/json",".geojson":"application/geo+json",".png":"image/png",".woff2":"font/woff2"};
const server = http.createServer((req,res)=>{
  const ruta = new URL(req.url,"http://localhost").pathname.slice(1) || "index.html";
  const file = path.resolve(root,ruta), tipo = tipos[path.extname(file)];
  if (!tipo || !file.startsWith(root+path.sep) || !fs.existsSync(file)) {
    res.writeHead(404); res.end(); return;
  }
  res.writeHead(200,{"Content-Type":tipo}); fs.createReadStream(file).pipe(res);
});
function verificar(nombre, valor) {
  console.log(valor?"OK":"FALLO",nombre);
  if (!valor) process.exitCode=1;
}
async function ensayo(browser,url,modo) {
  const page=await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(30000);
  const errores=[];
  let externas=0, teselas=0, reales=0;
  page.on("pageerror",e=>errores.push(e.message));
  page.on("response",r=>{
    if (modo==="red" && r.url().includes(".tile.") && r.ok() && !r.fromServiceWorker()) reales++;
  });
  await page.route("**/*",route=>{
    const u=new URL(route.request().url());
    if (modo==="sin-biblioteca" && u.pathname.endsWith("/leaflet.js")) return route.abort();
    if (modo==="sin-gem" && u.pathname.endsWith(".geojson")) return route.abort();
    if (u.origin===url) return route.continue();
    if (u.hostname==="unpkg.com") {
      externas++;
      if (modo!=="sin-biblioteca" && process.env.REFERENCIA_LEAFLET) {
        return route.fulfill({path:path.join(process.env.REFERENCIA_LEAFLET,u.pathname.split('/dist/')[1]),headers:{"Access-Control-Allow-Origin":"*"}});
      }
      return route.abort();
    }
    if (u.hostname.endsWith(".tile.opentopomap.org")) {
      teselas++;
      if (modo==="red") return route.continue();
      if (modo==="normal" || modo==="sin-gem") return route.fulfill({
        contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'});
    }
    return route.abort();
  });
  try {
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.querySelector("#r-cifras").textContent || !window.L);
    await page.waitForTimeout(400);
    console.log("Escenario",modo);
    const lista=await page.evaluate(()=>!!document.querySelector("#r-cifras").textContent);
    verificar("arranque y resultados",lista && !errores.length);
    if (!lista || errores.length) { console.log("Excepciones",errores); return; }
    await page.click("[data-hacer=ejemplo]"); await page.click("[data-hacer=completo]");
    await page.waitForFunction(()=>document.querySelector("#g-texto").value.includes("PEEC")); await page.waitForTimeout(600);
    if (modo==="red") await page.waitForLoadState("networkidle",{timeout:18000}).catch(()=>{});
    const estado=await page.evaluate(()=>({
      capa:!!document.querySelector(".img-deformacion"),
      mapa:document.getElementById("m-estado")?.textContent||"",
      gem:document.getElementById("m-gem")?.textContent||"",
      trazar:document.getElementById("p-trazar").disabled
    }));
    console.log({externas,teselas,reales,estado});
    verificar("sin CDN",externas===0);
    if (modo==="sin-biblioteca") verificar("fallo de Leaflet aislado",!estado.capa&&estado.trazar&&estado.mapa.includes("Leaflet"));
    else verificar("capa disponible",estado.capa&&!estado.trazar);
    if (modo==="sin-teselas") verificar("aviso de fondo",estado.mapa.includes("teselas"));
    if (modo==="sin-gem") verificar("aviso de GEM",estado.gem.includes("GEM"));
    if (modo==="normal") verificar("sin aviso espurio",estado.mapa==="");
    if (modo==="red") verificar("respuesta real o aviso explícito",reales>0||estado.mapa.includes("teselas"));
    if (modo==="normal") {
      const mediciones=await page.evaluate(()=>{
        const original=HTMLCanvasElement.prototype.toDataURL;
        let n=0;
        HTMLCanvasElement.prototype.toDataURL=function(...a){n++;return original.apply(this,a);};
        function cambiar(id,v,event){
          const el=document.getElementById(id);
          el.value=v;el.dispatchEvent(new Event(event,{bubbles:true}));
        }
        const datos=[];
        for(const resolucion of [80,140,220]){
          cambiar("v-res",resolucion,"change");
          const ms=[],renders=[];
          for(let i=0;i<7;i++){
            const t=performance.now(); n=0;
            cambiar("f-slip",i%2?"4.765":"4.766","input");
            ms.push(+(performance.now()-t).toFixed(2));renders.push(n);
          }
          datos.push({resolucion,mediana:[...ms].sort((a,b)=>a-b)[3],ms,renders});
        }
        n=0;document.getElementById("v-flechas").click();
        const flechas=n;
        HTMLCanvasElement.prototype.toDataURL=original;
        return {datos,flechas};
      });
      console.log(JSON.stringify(mediciones));
      verificar("una imagen por edición",mediciones.datos.every(d=>d.renders.every(x=>x===1)));
      verificar("sin rasterizar al ocultar flechas",mediciones.flechas===0);
    }
    await page.click(".pestanas [data-panel=gnss]");
    verificar("comparación GNSS", (await page.innerText("#g-cifras")).includes("84 %"));
    if (modo==="sin-biblioteca") {
      await page.click("#g-invertir");
      verificar("ajuste sin mapa", (await page.innerText("#g-inv")).includes("488.1"));
      const descarga=page.waitForEvent("download");
      await page.evaluate(()=>document.querySelector("#i-csv").click());
      const archivo=await descarga;
      verificar("CSV sin mapa",archivo.suggestedFilename()==="malla-okada.csv" && !(await archivo.failure()));
      await archivo.delete();
    }
    await page.click(".pestanas [data-panel=perfil]");
    verificar("perfil",await page.locator("#g-perfil svg").count()===1);
    await page.click(".pestanas [data-panel=metodologia]");
    verificar("ecuaciones",await page.locator(".katex").count()>0);
    verificar("sin excepciones",!errores.length);
  } finally { await page.close(); }
}
(async()=>{
  server.listen(0,"127.0.0.1"); await once(server,"listening");
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||undefined,headless:true});
    console.log("Chromium",browser.version());
    const modos=process.argv.includes("--medir")?["normal"]:["normal","sin-teselas","sin-biblioteca","sin-gem"];
    if(process.argv.includes("--red")) modos.push("red");
    for(const modo of modos) await ensayo(browser,"http://127.0.0.1:"+server.address().port,modo);
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

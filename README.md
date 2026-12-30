# Deformación cosísmica (Okada)

Herramienta web para calcular cuánto se mueve la superficie del terreno con un sismo: dibujas una o varias fallas rectangulares, les das deslizamiento o magnitud y la página muestra el desplazamiento Este, Norte y vertical en mapa y en perfil, la línea de vista y el interferograma que vería un satélite radar, y lo compara con desplazamientos GNSS medidos.

Página: https://henryconteron.github.io/okada-deformacion/

## Fichas e informe

El inicio tiene cinco fichas: la falla, el movimiento, el terreno, el corte y el GPS. Cada una hace una pregunta y responde al momento, con un dibujo que sale del cálculo de Okada (1985). La falla empieza con valores redondos de partida; el informe dice cuáles no cambiaste. **Más detalle** abre la misma parte en las secciones completas, que siguen el mismo orden y colores, y **Menos detalle** regresa.

El informe se arma con lo que haya, incluso un solo dato, y sale en PDF o como texto. El nombre del estudio, el sitio, el autor y las notas se guardan en el navegador y no van en los enlaces.

## Qué hace

- Desplazamiento de la superficie de un semiespacio elástico homogéneo por deslizamiento uniforme en fallas rectangulares, con las ecuaciones de Okada (1985). Rumbo, buzamiento, apertura y varios segmentos.
- El deslizamiento se da en metros o sale de la magnitud (M0 = μLWD, Mw de Hanks y Kanamori).
- Mapa de cualquier componente, horizontal total, línea de vista InSAR (Sentinel-1, ALOS-2 u otra geometría) e interferograma envuelto, con flechas del movimiento horizontal.
- Perfil entre dos puntos y corte vertical con la falla.
- Comparación con GNSS: pegas tus estaciones y ves residuos, RMS y reducción de varianza; puede ajustar el deslizamiento y el rake de cada segmento por mínimos cuadrados.
- Traza de fallas de la base GEM, enlace para compartir el modelo y descarga de la malla (CSV) y de las fallas (GeoJSON).

La pestaña **Metodología** tiene todas las ecuaciones, la verificación y las referencias con DOI.

## Verificación

```
node tests/pruebas.js
```

107 pruebas, entre ellas:

- Los 18 desplazamientos de la tabla 2 de Okada (1985), casos 2 y 3, en las cuatro cifras de la tabla, y sus 36 derivadas por diferencias finitas.
- 1500 puntos de 60 fallas al azar comparados con DC3D (Okada, 1992; traducción en C de pyrocko) y con dislocaciones triangulares (Nikkhoo y Walter, 2015; librería cutde): máximos absolutos divididos por el máximo absoluto de DC3D de cada caso. Umbrales de la suite para DC3D inclinado, DC3D vertical y cutde de 10⁻⁶, 10⁻³ y 2 × 10⁻⁶ respectivamente. Valores medidos en las referencias guardadas de 1,271 × 10⁻⁷, 5,583 × 10⁻⁴ y 4,664 × 10⁻⁷. Los valores están en `tests/referencias.json` y se generan con `tests/generar_referencias.py` (necesita `pip install pyrocko cutde`).
- Simetrías, superposición, salto a través de la traza (D·sen δ), decaimiento lejano, línea de vista, proyección, inversión con datos sintéticos y lectura de archivos GNSS.
- El sismo de Pedernales 2016 con los 17 desplazamientos GNSS de Béjar-Pizarro et al. (2018): con rumbo, largo y profundidades fijos y ajuste de posición, buzamiento, rake y deslizamiento, el experimento b recupera un momento de 5.1 × 10²⁰ N·m y un rake de 120°, cerca de los valores publicados (4.9–5.4 × 10²⁰ N·m y 120–123°). `node tests/ajuste-pedernales.js` reproduce los tres experimentos de la sección 6 de la metodología.
- El sismo de L'Aquila 2009: la falla publicada por Serpelloni et al. (2012), sin ajustar nada, explica 95 % de la varianza de las 28 estaciones GNSS de Biagi et al. (2011). El deslizamiento ajustado es 0.64 m con rake −105°; el publicado, 0.60 m y −105°.

El caso a es una predicción directa y el c optimiza nueve parámetros. El botón de ajuste de la web solo estima dos componentes de cizalla por segmento con geometría y apertura fijas. Para el ejemplo inicial con vertical da 3,95 m, rake 118° y Mw 7,70.

Ejecuta también `node --test tests/integridad.js tests/resultados.js tests/coma-decimal.js` para las regresiones de cálculo, datos y exportación.

Necesitan Node 18 o más nuevo.

## Archivos

```
index.html                         página
js/okada.js                        ecuaciones de Okada (1985)
js/geo.js                          proyección local
js/modelo.js                       malla, perfil, GNSS e inversión
js/app.js                          interfaz y mapa
js/fichas.js                       preguntas, dibujos e informe
js/marco.js                        inicio, fichas e informe: piezas comunes con mis otras herramientas
js/graficos.js, js/colores.js      gráficos SVG y escalas de color
js/metodologia.js                  metodología
data/pedernales_gnss_bejar2018.json  GNSS de Pedernales 2016
data/fallas_gem_ecuador.geojson    fallas GEM recortadas al Ecuador
vendor/katex/                      KaTeX para las ecuaciones (MIT)
tests/                             pruebas
vendor/letras/                     Fredoka y Nunito Sans (SIL OFL 1.1)
```

## Datos y licencias

- Código bajo licencia [MIT](LICENSE).
- `data/pedernales_gnss_bejar2018.json`: tabla 1 de Béjar-Pizarro et al. (2018), *Remote Sensing* 10(6), 899, doi:10.3390/rs10060899, bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Transcripción a JSON sin cambios numéricos.
- `data/fallas_gem_ecuador.geojson`: GEM Global Active Faults Database (Styron y Pagani, 2020), bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), no bajo la licencia MIT.
- Mapas base de OpenStreetMap, OpenTopoMap y Esri, con sus atribuciones en el mapa. Leaflet 1.9.4 se distribuye localmente con [licencia BSD-2-Clause](vendor/leaflet/LICENSE). El navegador verifica la integridad del JS y CSS. No requiere un CDN para iniciar el cálculo.
- Las letras Fredoka y Nunito Sans van en `vendor/letras/` con su licencia SIL OFL 1.1.

## Dependencias y operación sin conexión externa

| Componente | Procedencia | Uso y condiciones |
|---|---|---|
| Leaflet 1.9.4 | [Distribución oficial](https://leafletjs.com/download.html), archivos de dist y recursos de imágenes | Mapa y vectores. Se preserva la licencia y los archivos sin modificar. |
| KaTeX 0.19.1 | [KaTeX](https://github.com/KaTeX/KaTeX), [MIT](vendor/katex/LICENSE) | Fórmulas locales. Los 20 archivos WOFF2 incluyen sus propios avisos y nombres reservados bajo [SIL OFL 1.1](vendor/katex/fonts/OFL.txt). |
| OpenTopoMap, OpenStreetMap y Esri | Proveedores externos de teselas | Al abrir el mapa se solicitan teselas de la zona visible al proveedor seleccionado. Este recibe la IP y las coordenadas de tesela. No se envía la tabla GNSS como parte de esas solicitudes. Si falta el fondo, siguen disponibles los cálculos y la capa de deformación. |
| Node, Playwright Core y Chromium | Herramientas de prueba, sin dependencia de ejecución pública | Verificado con Node 24.24.0, playwright-core 1.55.0 (Apache-2.0) y Edge 159. Las pruebas científicas externas requieren el entorno indicado en Trazabilidad. |

Usar un servidor HTTP estático con la raíz en esta carpeta. Por ejemplo, con Python instalado, ejecutar `python -m http.server 8000 --bind 127.0.0.1` y abrir http://127.0.0.1:8000/. Abrir index.html directamente desde el disco puede impedir la lectura de los datos locales. La carga desde una URL pública sigue necesitando acceso al servidor. No se precargan ni redistribuyen teselas.

Si no carga Leaflet, la aplicación identifica el problema y mantiene disponibles el cálculo, las descargas, el perfil por coordenadas, GNSS y la metodología. Las trazas GEM y las teselas tienen avisos diferenciados.

### Controles de navegador

Con playwright-core 1.55.0 disponible, definir `BROWSER_EXE` con la ruta de Edge o Chromium. Se puede usar `PLAYWRIGHT_CORE` para indicar la ruta absoluta del módulo externo. Ejecutar `node tests/navegador.cjs`. La prueba sirve el proyecto en el bucle local, usa un contexto nuevo, simula las teselas y bloquea conexiones externas por defecto. Comprueba arranque, perfil, datos, ecuaciones y fallos de teselas, biblioteca y GEM. Añadir `--red` para probar además OpenTopoMap con el ejemplo público. Usar `--medir` para aislar el escenario normal.

Se cuentan las codificaciones de la imagen de deformación y se mide el tiempo síncrono de siete cambios de deslizamiento a 80, 140 y 220 nodos por lado. Estos tiempos dependen del equipo y de la carga. No incluyen la presentación del fotograma por el navegador.

## Límites

Semiespacio homogéneo, superficie plana y deslizamiento uniforme por segmento: un modelo de primer orden. Una Tierra estratificada, la topografía y el deslizamiento variable cambian el resultado, sobre todo en la vertical y lejos de la falla. Solo deformación cosísmica estática.

## Reproducir una simulación

El CSV de malla y el de perfil incluyen `valido`, `riesgo_fase` y una columna `metadatos_json` con un objeto en la primera fila de datos. Usar un lector CSV que respete comillas. Las celdas numéricas vacías corresponden a una evaluación indefinida. La máscara indica diferencias de LOS superiores a λ/4 entre vecinos, no una medición de coherencia SAR. En el perfil, los cruces superficiales quedan en `perfil.cortes_km`. La distancia y las componentes se exportan sin redondeo de presentación.

El GeoJSON contiene el mismo esquema `okada-deformacion/1` en `metadatos`. Para reconstruir, usar `MODELO.malla(m.fallas, m.malla.limites, m.malla.nx, m.malla.ny, m.nu)` y `OKADA.vectorLOS(m.radar.rumbo_deg, m.radar.incidencia_deg)`. El perfil usa los extremos y número de muestras indicados. En las fallas verticales una línea Z representa el borde superior, y las profundidades y ancho conservan el plano. Las demás se proyectan como polígonos. Z es una altura de modelo referida al plano de superficie, sin ajuste a un datum altimétrico observado. Se rechazan huellas que excedan los límites de coordenadas geográficas. Los límites de la malla se recortan al dominio de Web Mercator (±85,0511°) con aviso en pantalla. Las longitudes de malla y perfil pueden continuar más allá de ±180° para mantener el orden local. Normalizarlas para lectores que lo requieran.

Estos archivos y el enlace incluyen ubicaciones del modelo. Las observaciones GNSS quedan fuera. Los datos GNSS se conservan en el navegador de origen hasta que se borren. Copiar el enlace actualizado no retira copias antiguas.

## Trazabilidad de los ejemplos

- Se contrastaron las 196 trazas completas con [GEM en 5681650](https://github.com/GEMScienceTools/gem-global-active-faults/tree/56816508ad92fd6846dad1163b1c8c01376a2cd1). Se conservan atributos y coordenadas redondeadas a cuatro decimales. Es un subconjunto regional de trazas completas. Dos entidades comparten ATA_11. El procedimiento de comprobación no demuestra qué versión se utilizó originalmente. Para reconstruir la selección desde esa instantánea, véase `tests/fuentes.js`. Si faltan valores preferidos, la vista previa indica qué parámetros se mantienen. La dirección del buzamiento puede invertir el orden de los extremos.
- Para Pedernales se contrastó [Slab2 Sudamérica, USGS](https://www.sciencebase.gov/catalog/item/5aa41473e4b0b1c392eaaf2d), archivo `sam_slab2_dep_02.23.18_contours.in`. Se ajusta Este sobre Norte para cada contorno en 0,6° S a 0,4° N, con radios locales WGS84 en 0,1° S. La distancia entre las rectas a esa latitud se proyecta sobre la normal de la primera. El contraste da rumbo 20,648°, longitud −80,46424° y buzamiento 23,412°. El ejemplo conserva los parámetros aproximados previos de 20,5°, −80,471° para la isóbata de 20 km y 23,4°. No se confunde esa longitud con el centro del borde superior a 15 km.
- Ejecutar `node tests/fuentes.js gem_active_faults.geojson sam_slab2_dep_02.23.18_contours.in` con ambas fuentes originales. Para el contraste numérico se usaron Python 3.12.16, NumPy 2.5.5, Pyrocko 2026.11.20 y cutde 26.3.6 en CPU. Generar en una ruta nueva para comparar sin sobrescribir las referencias archivadas.

## Ver también

- [Calculadora paleosísmica](https://henryconteron.github.io/calculadora-paleosismica/)
- [Escenario sísmico](https://henryconteron.github.io/escenario-sismico/)
- [Mapa de sismos](https://henryconteron.github.io/mapa-sismos/)

## Sin conexión

Abre [la página](https://henryconteron.github.io/okada-deformacion/) una vez con internet. Después abre también sin conexión, y el navegador ofrece instalarla («Agregar a pantalla de inicio» en el celular). El fondo del mapa sí necesita internet; las fallas y los cálculos, no.

`sw.js` guarda la copia. La lista de archivos y la versión las escribe `node tests/version.cjs --poner`: córrelo después de cambiar cualquier archivo de la página. `node tests/sinconexion.cjs` comprueba que la copia está completa, que no mezcla versiones y que no toca las de otras páginas del mismo dominio.

## Citar y cambios

Los datos para citar están en [CITATION.cff](CITATION.cff) (GitHub los muestra en «Cite this repository») y los cambios, en [CHANGELOG.md](CHANGELOG.md). Cada cambio corre las pruebas de cálculo y `node tests/pagina.mjs`, que abre la página en Chrome y recorre pestañas, fichas e informe. Los `.js` y `.css` se piden con `?v=` y una huella de su contenido: después de cambiarlos, `node tests/version.cjs --poner` (necesita Node 22, sin instalar nada más).

Para avisar de un error o proponer un cambio, mira [CONTRIBUTING.md](CONTRIBUTING.md).

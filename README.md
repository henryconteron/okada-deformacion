# Deformación cosísmica (Okada)

Herramienta web para calcular cuánto se mueve la superficie del terreno con un sismo: dibujas una o varias fallas rectangulares, les das deslizamiento o magnitud y la página muestra el desplazamiento Este, Norte y vertical en mapa y en perfil, la línea de vista y el interferograma que vería un satélite radar, y lo compara con desplazamientos GNSS medidos.

Página: https://henryconteron.github.io/okada-deformacion/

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

102 pruebas, entre ellas:

- Los 18 desplazamientos de la tabla 2 de Okada (1985), casos 2 y 3, en las cuatro cifras de la tabla, y sus 36 derivadas por diferencias finitas.
- 1500 puntos de 60 fallas al azar comparados con DC3D (Okada, 1992; traducción en C de pyrocko) y con dislocaciones triangulares (Nikkhoo y Walter, 2015; librería cutde): diferencias menores que una millonésima del desplazamiento máximo. Los valores están en `tests/referencias.json` y se generan con `tests/generar_referencias.py` (necesita `pip install pyrocko cutde`).
- Simetrías, superposición, salto a través de la traza (D·sen δ), decaimiento lejano, línea de vista, proyección, inversión con datos sintéticos y lectura de archivos GNSS.
- El sismo de Pedernales 2016 con los 17 desplazamientos GNSS de Béjar-Pizarro et al. (2018): con la geometría publicada, el ajuste recupera un momento de 5.1 × 10²⁰ N·m y un rake de 120°, cerca de los valores publicados (4.9–5.4 × 10²⁰ N·m y 120–123°). `node tests/ajuste-pedernales.js` reproduce los tres experimentos de la sección 6 de la metodología.

Necesitan Node 18 o más nuevo.

## Archivos

```
index.html                         página
js/okada.js                        ecuaciones de Okada (1985)
js/geo.js                          proyección local
js/modelo.js                       malla, perfil, GNSS e inversión
js/app.js                          interfaz y mapa
js/graficos.js, js/colores.js      gráficos SVG y escalas de color
js/metodologia.js                  pestaña de metodología
data/pedernales_gnss_bejar2018.json  GNSS de Pedernales 2016
data/fallas_gem_ecuador.geojson    fallas GEM recortadas al Ecuador
vendor/katex/                      KaTeX para las ecuaciones (MIT)
tests/                             pruebas
```

## Datos y licencias

- Código bajo licencia [MIT](LICENSE).
- `data/pedernales_gnss_bejar2018.json`: tabla 1 de Béjar-Pizarro et al. (2018), *Remote Sensing* 10(6), 899, doi:10.3390/rs10060899, bajo [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- `data/fallas_gem_ecuador.geojson`: GEM Global Active Faults Database (Styron y Pagani, 2020), bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), no bajo la licencia MIT.
- Mapas base de OpenStreetMap, OpenTopoMap y Esri, con sus atribuciones en el mapa. Leaflet (BSD-2) se carga desde unpkg.

## Límites

Semiespacio homogéneo, superficie plana y deslizamiento uniforme por segmento: un modelo de primer orden. Una Tierra estratificada, la topografía y el deslizamiento variable cambian el resultado, sobre todo en la vertical y lejos de la falla. Solo deformación cosísmica estática.

## Ver también

- [Calculadora paleosísmica](https://henryconteron.github.io/calculadora-paleosismica/)
- [Escenario sísmico](https://henryconteron.github.io/escenario-sismico/)
- [Mapa de sismos](https://henryconteron.github.io/mapa-sismos/)

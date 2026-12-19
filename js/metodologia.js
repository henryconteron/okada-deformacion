/* Pestaña de metodología: ecuaciones (KaTeX), verificación y referencias. */
(function (root) {
  "use strict";
  function ec(tex) { return "<div class='ecuacion' data-tex='" + tex.replace(/'/g, "&#39;") + "'></div>"; }
  function i(tex) { return "<span data-texi='" + tex.replace(/'/g, "&#39;") + "'></span>"; }
  function doi(d) { return "<a href='https://doi.org/" + d + "'>doi:" + d + "</a>"; }

  var HTML = [
    "<h2>Metodología</h2>",
    "<p>La herramienta calcula el desplazamiento estático de la superficie que produce un deslizamiento uniforme sobre una o varias fallas rectangulares en un <b>semiespacio elástico, homogéneo e isótropo</b>, con las soluciones analíticas de Okada (1985). Es el modelo directo que se usa en la mayoría de las inversiones de datos InSAR y GNSS de primer orden.</p>",

    "<h3>1. Geometría y convenciones</h3>",
    "<p>Cada segmento se define por el punto medio de su borde superior (longitud, latitud y profundidad " + i("z_t") + "), el rumbo " + i("\\phi") + ", el buzamiento " + i("\\delta") + ", el largo " + i("L") + " a lo largo del rumbo y el ancho " + i("W") + " a lo largo del buzamiento. La falla buza hacia la derecha del rumbo (convención de Aki y Richards). La base está a " + i("z_b = z_t + W\\sin\\delta") + ". Si usas la traza de una falla de la base GEM (Styron y Pagani, 2020), se toman sus extremos, y su buzamiento y espesor sismogénico cuando existen (el valor preferido de cada campo); el rumbo se orienta para que la falla buce hacia el lado que indica GEM.</p>",
    "<p>El deslizamiento " + i("D") + " y el rake " + i("\\lambda") + " dan las componentes de Okada, que describen el movimiento del bloque colgante respecto del yacente:</p>",
    ec("U_1 = D\\cos\\lambda \\ (\\text{rumbo, + sinestral}), \\qquad U_2 = D\\sin\\lambda \\ (\\text{buzamiento, + inverso}), \\qquad U_3 \\ (\\text{apertura})"),
    "<p>Así, " + i("\\lambda = 90°") + " es inversa, " + i("-90°") + " normal, " + i("0°") + " sinestral y " + i("180°") + " dextral.</p>",
    "<p>En el sistema de Okada, " + i("x") + " va a lo largo del rumbo, " + i("y") + " perpendicular hacia la izquierda y " + i("z") + " hacia arriba; el origen está en un extremo del borde inferior, a profundidad " + i("d = z_t + W\\sin\\delta") + ". Un punto de la superficie con coordenadas locales Este–Norte " + i("(e, n)") + " respecto del punto medio del borde superior queda en:</p>",
    ec("x = n\\cos\\phi + e\\sin\\phi + \\tfrac{L}{2}, \\qquad y = n\\sin\\phi - e\\cos\\phi + W\\cos\\delta"),
    "<p>y los desplazamientos vuelven a Este–Norte con " + i("u_E = u_x\\sin\\phi - u_y\\cos\\phi") + " y " + i("u_N = u_x\\cos\\phi + u_y\\sin\\phi") + ".</p>",

    "<h3>2. Ecuaciones de Okada (1985)</h3>",
    "<p>Con " + i("p = y\\cos\\delta + d\\sin\\delta") + " y " + i("q = y\\sin\\delta - d\\cos\\delta") + ", el desplazamiento de una falla finita se escribe con la notación de Chinnery (ecuación 24):</p>",
    ec("f(\\xi,\\eta)\\,\\big\\| = f(x,p) - f(x,p-W) - f(x-L,p) + f(x-L,p-W)"),
    ec("\\mathbf{u} = -\\frac{U_1}{2\\pi}\\,\\mathbf{f}_{1}\\big\\| - \\frac{U_2}{2\\pi}\\,\\mathbf{f}_{2}\\big\\| + \\frac{U_3}{2\\pi}\\,\\mathbf{f}_{3}\\big\\|"),
    "<p>donde, para el deslizamiento de rumbo (ecuación 25):</p>",
    ec("\\begin{aligned} f_{1x} &= \\frac{\\xi q}{R(R+\\eta)} + \\tan^{-1}\\frac{\\xi\\eta}{qR} + I_1\\sin\\delta \\\\ f_{1y} &= \\frac{\\tilde y\\, q}{R(R+\\eta)} + \\frac{q\\cos\\delta}{R+\\eta} + I_2\\sin\\delta \\\\ f_{1z} &= \\frac{\\tilde d\\, q}{R(R+\\eta)} + \\frac{q\\sin\\delta}{R+\\eta} + I_4\\sin\\delta \\end{aligned}"),
    "<p>para el deslizamiento de buzamiento (ecuación 26):</p>",
    ec("\\begin{aligned} f_{2x} &= \\frac{q}{R} - I_3\\sin\\delta\\cos\\delta \\\\ f_{2y} &= \\frac{\\tilde y\\, q}{R(R+\\xi)} + \\cos\\delta\\tan^{-1}\\frac{\\xi\\eta}{qR} - I_1\\sin\\delta\\cos\\delta \\\\ f_{2z} &= \\frac{\\tilde d\\, q}{R(R+\\xi)} + \\sin\\delta\\tan^{-1}\\frac{\\xi\\eta}{qR} - I_5\\sin\\delta\\cos\\delta \\end{aligned}"),
    "<p>y para la apertura (ecuación 27):</p>",
    ec("\\begin{aligned} f_{3x} &= \\frac{q^2}{R(R+\\eta)} - I_3\\sin^2\\delta \\\\ f_{3y} &= \\frac{-\\tilde d\\, q}{R(R+\\xi)} - \\sin\\delta\\left[\\frac{\\xi q}{R(R+\\eta)} - \\tan^{-1}\\frac{\\xi\\eta}{qR}\\right] - I_1\\sin^2\\delta \\\\ f_{3z} &= \\frac{\\tilde y\\, q}{R(R+\\xi)} + \\cos\\delta\\left[\\frac{\\xi q}{R(R+\\eta)} - \\tan^{-1}\\frac{\\xi\\eta}{qR}\\right] - I_5\\sin^2\\delta \\end{aligned}"),
    "<p>con " + i("\\tilde y = \\eta\\cos\\delta + q\\sin\\delta") + ", " + i("\\tilde d = \\eta\\sin\\delta - q\\cos\\delta") + ", " + i("R^2 = \\xi^2 + \\eta^2 + q^2") + " y " + i("X^2 = \\xi^2 + q^2") + " (ecuación 30). Los términos que dependen del medio (ecuación 28), para " + i("\\cos\\delta \\neq 0") + ":</p>",
    ec("\\begin{aligned} I_1 &= \\frac{\\mu}{\\lambda+\\mu}\\left[\\frac{-\\xi}{\\cos\\delta\\,(R+\\tilde d)}\\right] - \\tan\\delta\\, I_5 \\qquad I_2 = \\frac{\\mu}{\\lambda+\\mu}\\left[-\\ln(R+\\eta)\\right] - I_3 \\\\ I_3 &= \\frac{\\mu}{\\lambda+\\mu}\\left[\\frac{\\tilde y}{\\cos\\delta\\,(R+\\tilde d)} - \\ln(R+\\eta)\\right] + \\tan\\delta\\, I_4 \\\\ I_4 &= \\frac{\\mu}{\\lambda+\\mu}\\,\\frac{1}{\\cos\\delta}\\left[\\ln(R+\\tilde d) - \\sin\\delta\\ln(R+\\eta)\\right] \\\\ I_5 &= \\frac{\\mu}{\\lambda+\\mu}\\,\\frac{2}{\\cos\\delta}\\tan^{-1}\\frac{\\eta\\,(X+q\\cos\\delta) + X(R+X)\\sin\\delta}{\\xi\\,(R+X)\\cos\\delta} \\end{aligned}"),
    "<p>y para una falla vertical, " + i("\\cos\\delta = 0") + " (ecuación 29):</p>",
    ec("\\begin{aligned} I_1 &= -\\frac{\\mu}{2(\\lambda+\\mu)}\\,\\frac{\\xi q}{(R+\\tilde d)^2} \\qquad I_3 = \\frac{\\mu}{2(\\lambda+\\mu)}\\left[\\frac{\\eta}{R+\\tilde d} + \\frac{\\tilde y\\, q}{(R+\\tilde d)^2} - \\ln(R+\\eta)\\right] \\\\ I_4 &= -\\frac{\\mu}{\\lambda+\\mu}\\,\\frac{q}{R+\\tilde d} \\qquad I_5 = -\\frac{\\mu}{\\lambda+\\mu}\\,\\frac{\\xi\\sin\\delta}{R+\\tilde d} \\end{aligned}"),
    "<p>El medio entra solo por " + i("\\mu/(\\lambda+\\mu) = 1 - 2\\nu") + ", así que el desplazamiento depende del coeficiente de Poisson " + i("\\nu") + " (0.25 por defecto, " + i("\\lambda = \\mu") + ") y no del módulo de corte.</p>",
    "<p><b>Singularidades.</b> Se tratan como indica Okada (1992): si " + i("q = 0") + " el término " + i("\\tan^{-1}(\\xi\\eta/qR)") + " se anula; si " + i("R+\\eta = 0") + " se toma " + i("\\ln(R+\\eta) \\to -\\ln(R-\\eta)") + " y " + i("1/(R+\\eta) \\to 0") + "; si " + i("R+\\xi = 0") + ", " + i("1/(R+\\xi) \\to 0") + "; e " + i("I_5 = 0") + " cuando " + i("\\xi = 0") + ". Sobre la traza de una falla que llega a la superficie el desplazamiento salta y no tiene un valor único: ahí la herramienta no da valor (queda transparente en el mapa). Con " + i("|\\cos\\delta| < 10^{-4}") + " (buzamientos de más de 89.994°) se usan las fórmulas de la falla vertical, porque las generales pierden precisión por cancelación numérica cerca de 90°; el error de redondear a 90° es menor que 0.001 %.</p>",
    "<p>Con varios segmentos, el desplazamiento es la suma de cada uno (el problema es lineal).</p>",

    "<h3>3. Magnitud y deslizamiento</h3>",
    "<p>El momento sísmico es " + i("M_0 = \\mu\\, L\\, W\\, D") + " y la magnitud de momento de Hanks y Kanamori (1979) se calcula con la fórmula estándar de la IASPEI (Bormann y Dewey, 2012):</p>",
    ec("M_w = \\tfrac{2}{3}\\left(\\log_{10} M_0 - 9.1\\right), \\qquad M_0 \\text{ en N·m}"),
    "<p>Si eliges definir el segmento por su magnitud, el deslizamiento sale de " + i("D = M_0/(\\mu L W)") + ", con " + i("\\mu = 30") + " GPa por defecto, el valor que usan Nocquet et al. (2017) para la subducción ecuatoriana. Cambiar " + i("\\mu") + " cambia el deslizamiento que corresponde a una magnitud, pero no el desplazamiento que produce un deslizamiento dado.</p>",

    "<h3>4. Línea de vista InSAR</h3>",
    "<p>Para un radar que mira a la derecha de la órbita, con rumbo de vuelo " + i("\\alpha") + " (desde el norte) e incidencia " + i("\\theta") + ", el vector unitario del suelo al satélite y el desplazamiento en línea de vista son:</p>",
    ec("\\hat{\\mathbf{s}} = \\left(-\\sin\\theta\\cos\\alpha,\\ \\sin\\theta\\sin\\alpha,\\ \\cos\\theta\\right)_{ENU}, \\qquad d_{LOS} = \\mathbf{u}\\cdot\\hat{\\mathbf{s}}"),
    "<p>Positivo es acercamiento al satélite. El interferograma envuelto muestra la fase de ida y vuelta, " + i("4\\pi\\, d_{LOS}/\\lambda_r") + ", módulo " + i("2\\pi") + ": cada franja de color equivale a " + i("\\lambda_r/2") + " de movimiento en línea de vista (2.77 cm para Sentinel-1, banda C a 5.405 GHz, " + i("\\lambda_r = 5.547") + " cm, y 11.9 cm para ALOS-2, banda L a 1257.5 MHz, " + i("\\lambda_r = 23.84") + " cm; PALSAR-2 también puede operar a 1236.5 o 1278.5 MHz). El rumbo de vuelo de cada satélite se calculó para el ecuador con la inclinación y la altura de su órbita (98.18° y 693 km para Sentinel-1, 97.9° y 628 km para ALOS-2) y la rotación de la Tierra: unos −12° en órbita ascendente y −168° en descendente. La incidencia por defecto es la del centro del barrido (Sentinel-1 IW va de 29.1° a 46.0°; PALSAR-2 puede ir de 8° a 70°), así que conviene usar la de la escena que compares. Cuidado con el signo: muchos productos dan el desplazamiento positivo como alejamiento.</p>",

    "<h3>5. Verificación de la programación</h3>",
    "<p>El código está escrito desde las ecuaciones del artículo y se comprueba con tres referencias independientes, en <code>tests/</code>:</p>",
    "<ul>",
    "<li><b>Tabla 2 de Okada (1985).</b> La lista de valores para verificar cálculos numéricos del artículo, casos 2 (falla finita con " + i("\\delta = 70°") + ") y 3 (falla vertical), para rumbo, buzamiento y apertura: los 18 desplazamientos coinciden en las cuatro cifras que da la tabla, y las 36 derivadas espaciales (inclinaciones y deformaciones), calculadas aquí por diferencias finitas del desplazamiento, también. Los valores de la tabla se tomaron de la lista de comprobación que acompaña a <code>okada85.m</code> de F. Beauducel (IPGP), porque la copia escaneada del artículo no se pudo leer bien; que no haya errores de copia lo confirma que DC3D y las dislocaciones triangulares (abajo) dan esos mismos 18 valores en las cuatro cifras. El caso 4 de la tabla usa " + i("\\delta = -90°") + ", que la herramienta no admite, y no se incluye.</li>",
    "<li><b>DC3D (Okada, 1992).</b> La traducción a C que trae pyrocko (Heimann et al., 2017), evaluada en la superficie, para 60 fallas al azar (buzamientos de 5° a 90°, fallas ciegas y que llegan a la superficie, con apertura) y 1500 puntos. Para buzamientos menores que 90° la diferencia máxima es " + i("< 10^{-6}") + " del desplazamiento máximo de cada caso. Con buzamiento exactamente 90°, pyrocko se aleja hasta 0.06 % de la tabla 2 de Okada (da términos de " + i("10^{-5}") + " donde la tabla da cero), mientras que este código coincide con la tabla y con la referencia siguiente.</li>",
    "<li><b>Dislocaciones triangulares (Nikkhoo y Walter, 2015).</b> Con la librería <code>cutde</code>, partiendo cada rectángulo en dos triángulos: una formulación distinta, sin las singularidades de Okada. Diferencia máxima " + i("5\\times10^{-7}") + " del desplazamiento máximo en los mismos 1500 puntos, incluidos los verticales.</li>",
    "</ul>",
    "<p>Los valores de referencia se guardaron en <code>tests/referencias.json</code> con el programa <code>tests/generar_referencias.py</code>, para que las pruebas corran en el navegador o con Node sin instalar nada. Hay además pruebas de simetría (una falla de rumbo vertical da desplazamiento vertical antisimétrico), del salto a través de la traza de una falla que llega a la superficie (el salto vertical vale " + i("D\\sin\\delta") + ", como exige la geometría), de la proyección geográfica, de la línea de vista, de la inversión lineal (recupera el deslizamiento de datos sintéticos) y de la lectura de archivos GNSS.</p>",

    "<h3>6. Validación con el sismo de Pedernales (16 de abril de 2016, Mw 7.8)</h3>",
    "<p>Se usaron los desplazamientos cosísmicos de 17 estaciones GNSS continuas de la tabla 1 de Béjar-Pizarro et al. (2018), que es de acceso abierto (CC BY 3.0). Los autores los calcularon con Bernese 5.0 como la diferencia entre las coordenadas diarias antes y después del sismo, en ITRF2008, así que pueden incluir algo del deslizamiento posterior del primer día. El desplazamiento mayor es el de PEEC, en Pedernales: 69.3 cm hacia el oeste y 17.5 cm de hundimiento.</p>",
    "<p><b>a) Prueba directa, sin ajustar nada.</b> Un rectángulo con la geometría publicada: rumbo 20.5° y buzamiento 23.4° del techo de la placa en Slab2 (Hayes et al., 2018), medidos entre las curvas de 20 y 40 km de profundidad de 0.6° S a 0.4° N; deslizamiento entre 15 y 30 km de profundidad y a lo largo de 100 km, centrado en 0.1° S, al sur del epicentro (Nocquet et al., 2017), lo que da un ancho de 38 km; rake 122° y " + i("M_0 = 5.4\\times10^{20}") + " N·m con " + i("\\mu = 30") + " GPa (Nocquet et al., 2017), es decir, 4.8 m de deslizamiento (Mw 7.75 con la fórmula de la sección 3; los autores redondean a 7.8). Es el ejemplo que carga la herramienta al abrirse. Predice el patrón observado (movimiento hacia el oeste y la fosa en todas las estaciones, hundimiento en la costa y levantamiento leve tierra adentro) y explica 84 % de la varianza de los datos. En PEEC predice 80 cm hacia el oeste (observado 69 cm) pero 44 cm de hundimiento (observado 17.5 cm), porque un deslizamiento uniforme pone demasiado deslizamiento bajo la costa: el modelo publicado tiene el deslizamiento concentrado en dos asperezas.</p>",
    "<p><b>b) Ajuste con la geometría publicada.</b> Fijando el rumbo (26°), el largo (100 km) y el rango de profundidades (15–30 km) de Nocquet et al. (2017), y dejando libres la posición, el buzamiento, el rake y el deslizamiento, el mejor ajuste (RMS de 10, 8 y 13 mm) da " + i("M_0 = 5.1\\times10^{20}") + " N·m (Mw 7.74) y rake 120°. Los valores publicados son " + i("M_0 = 5.4\\times10^{20}") + " N·m y rake medio 122° (Nocquet et al., 2017, " + i("\\mu = 30") + " GPa), " + i("4.94\\times10^{20}") + " N·m y rake 123° (Béjar-Pizarro et al., 2018, " + i("\\mu = 33") + " GPa) y rake 120 ± 5° (Chlieh et al., 2021). El buzamiento ajustado (12°) queda por debajo de los 18–23° publicados: con 17 estaciones en tierra la geometría de un solo rectángulo está mal resuelta.</p>",
    "<p><b>c) Ajuste libre.</b> Con los nueve parámetros libres el rectángulo ajusta las estaciones con errores RMS de 2.7, 1.8 y 8.4 mm (Este, Norte, vertical), pero sale corto (30 km de largo), llega a la superficie y da Mw 7.63 y rake 106°; con otros puntos de partida el optimizador encuentra soluciones parecidas con largos de 20 a 30 km. Es un recordatorio de que un buen ajuste no garantiza una geometría realista: los parámetros se compensan entre sí. El programa <code>tests/ajuste-pedernales.js</code> reproduce los tres resultados.</p>",
    "<p>En resumen, el código reproduce los parámetros de la fuente que obtuvieron los autores con modelos más completos (Tierra estratificada, deslizamiento variable) en lo que un rectángulo uniforme puede resolver: el momento y el rake.</p>",

    "<h3>7. Ajuste del deslizamiento con GNSS</h3>",
    "<p>Con la geometría fija, el desplazamiento es lineal en " + i("U_1") + " y " + i("U_2") + " de cada segmento. La pestaña <b>Comparar con GNSS</b> resuelve por mínimos cuadrados ponderados:</p>",
    ec("\\min_{\\mathbf{m}} \\sum_k \\left(\\frac{d_k - (\\mathbf{G}\\mathbf{m})_k}{\\sigma_k}\\right)^2, \\qquad \\mathbf{m} = (\\mathbf{G}^T\\mathbf{W}\\mathbf{G})^{-1}\\mathbf{G}^T\\mathbf{W}\\mathbf{d}"),
    "<p>con " + i("\\sigma_k") + " al menos 5 mm en horizontal y 10 mm en vertical, porque las incertidumbres formales de las series GNSS suelen ser de décimas de milímetro y el error del modelo es mucho mayor. La reducción de varianza es " + i("1 - \\sum(d_k - \\hat d_k)^2/\\sum d_k^2") + ".</p>",

    "<h3>8. Límites</h3>",
    "<ul>",
    "<li>Semiespacio homogéneo: la Tierra real es estratificada y más rígida en profundidad. Para la misma fuente, los modelos estratificados dan desplazamientos algo distintos, sobre todo lejos de la falla y en la vertical (Savage, 1987; Wang et al., 2003).</li>",
    "<li>Superficie plana: no hay topografía ni curvatura de la Tierra. La proyección local es plana con los radios del elipsoide WGS84 en el centro del modelo, con error menor que 0.5 % a unos 300 km.</li>",
    "<li>Deslizamiento uniforme en cada rectángulo. Para deslizamiento variable, usa varios segmentos.</li>",
    "<li>Solo desplazamiento estático cosísmico; no incluye deformación postsísmica (relajación viscoelástica, deslizamiento posterior) ni el movimiento dinámico durante el sismo.</li>",
    "<li>Encima de la traza de una falla que llega a la superficie el desplazamiento es discontinuo y no tiene un valor único.</li>",
    "</ul>",

    "<h3>Referencias</h3>",
    "<ul class='referencias'>",
    "<li>Aki, K. y Richards, P. G. (1980). <i>Quantitative Seismology</i>. W. H. Freeman, San Francisco.</li>",
    "<li>Béjar-Pizarro, M., Álvarez Gómez, J. A., Staller, A., Luna, M. P., Pérez-López, R., Monserrat, O., Chunga, K., Lima, A., Galve, J. P., et al. y Herrera, G. (2018). InSAR-based mapping to support decision-making after an earthquake. <i>Remote Sensing</i>, 10(6), 899. " + doi("10.3390/rs10060899") + "</li>",
    "<li>Beauducel, F. (2025). okada85.m: Surface deformation due to a finite rectangular source. IPGP, licencia BSD. <a href='https://github.com/IPGP/deformation-lib'>github.com/IPGP/deformation-lib</a></li>",
    "<li>Bormann, P. y Dewey, J. W. (2012). The new IASPEI standards for determining magnitudes from digital data and their relation to classical magnitudes. En <i>New Manual of Seismological Observatory Practice 2</i> (NMSOP-2), Information Sheet IS 3.3. GFZ Potsdam. " + doi("10.2312/GFZ.NMSOP-2_IS_3.3") + "</li>",
    "<li>Chlieh, M., Beauval, C., Yepes, H., Marinière, J., Saillard, M. y Audin, L. (2021). Seismic and aseismic cycle of the Ecuador–Colombia subduction zone. <i>Frontiers in Earth Science</i>, 9, 701720. " + doi("10.3389/feart.2021.701720") + "</li>",
    "<li>Hanks, T. C. y Kanamori, H. (1979). A moment magnitude scale. <i>Journal of Geophysical Research</i>, 84(B5), 2348–2350. " + doi("10.1029/JB084iB05p02348") + "</li>",
    "<li>Hayes, G. P., Moore, G. L., Portner, D. E., et al. (2018). Slab2, a comprehensive subduction zone geometry model. <i>Science</i>, 362(6410), 58–61. " + doi("10.1126/science.aat4723") + "</li>",
    "<li>Heimann, S., Kriegerowski, M., Isken, M., et al. (2017). Pyrocko: an open-source seismology toolbox and library. GFZ Data Services. " + doi("10.5880/GFZ.2.1.2017.001") + "</li>",
    "<li>Nikkhoo, M. y Walter, T. R. (2015). Triangular dislocation: an analytical, artefact-free solution. <i>Geophysical Journal International</i>, 201(2), 1119–1141. " + doi("10.1093/gji/ggv035") + "</li>",
    "<li>Nocquet, J.-M., Jarrin, P., Vallée, M., et al. (2017). Supercycle at the Ecuadorian subduction zone revealed after the 2016 Pedernales earthquake. <i>Nature Geoscience</i>, 10, 145–149. " + doi("10.1038/ngeo2864") + "</li>",
    "<li>Okada, Y. (1985). Surface deformation due to shear and tensile faults in a half-space. <i>Bulletin of the Seismological Society of America</i>, 75(4), 1135–1154. " + doi("10.1785/BSSA0750041135") + "</li>",
    "<li>Okada, Y. (1992). Internal deformation due to shear and tensile faults in a half-space. <i>Bulletin of the Seismological Society of America</i>, 82(2), 1018–1040. " + doi("10.1785/BSSA0820021018") + "</li>",
    "<li>Savage, J. C. (1987). Effect of crustal layering upon dislocation modeling. <i>Journal of Geophysical Research</i>, 92(B10), 10595–10600. " + doi("10.1029/JB092iB10p10595") + "</li>",
    "<li>Styron, R. y Pagani, M. (2020). The GEM Global Active Faults Database. <i>Earthquake Spectra</i>, 36(1_suppl), 160–180. " + doi("10.1177/8755293020944182") + "</li>",
    "<li>Wang, R., Martín, F. L. y Roth, F. (2003). Computation of deformation induced by earthquakes in a multi-layered elastic crust: FORTRAN programs EDGRN/EDCMP. <i>Computers &amp; Geosciences</i>, 29(2), 195–207. " + doi("10.1016/S0098-3004(02)00111-5") + "</li>",
    "</ul>"
  ].join("\n");

  function render(cont) {
    cont.innerHTML = HTML;
    if (!root.katex) return;
    cont.querySelectorAll("[data-tex]").forEach(function (e) { root.katex.render(e.getAttribute("data-tex"), e, { displayMode: true, throwOnError: false }); });
    cont.querySelectorAll("[data-texi]").forEach(function (e) { root.katex.render(e.getAttribute("data-texi"), e, { displayMode: false, throwOnError: false }); });
  }
  root.METODO = { render: render, HTML: HTML };
})(this);

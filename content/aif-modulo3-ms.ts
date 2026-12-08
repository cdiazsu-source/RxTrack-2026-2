import type { ExerciseContent, FormulaContent, LabPracticeContent } from "./_schema";

/**
 * AIF — Laboratorio del Módulo III: Práctica X (demostrativa, GC-MS/EI) y
 * Práctica XI (índices de Kováts y de Van den Dool & Kratz).
 *
 * Fuentes (carpeta docs/aif-modulo3-fuentes/):
 *  · «Modulo_III_Cromatografía_HPLC_GC.pdf» (guía v5 de 2026, págs. 59–63).
 *  · «Indice de Kovats_Actual.pdf / .docx» (versión más reciente de la Práctica XI).
 *
 * Los NÚMEROS de los ejemplos resueltos son ILUSTRATIVOS (inventados para mostrar
 * el método): los datos reales salen de tu medición. Las fórmulas de Kováts y
 * Van den Dool & Kratz NO vienen en el PDF (la caja está en blanco para que la
 * llene el estudiante): son las fórmulas estándar de la literatura (complemento).
 * Material de referencia: no pasa por `db:seed`.
 */

// ───────────────────────────── Práctica X ─────────────────────────────

const desarrolloX = [
  "#### En una frase",
  "",
  "Vas a **conocer las partes de un cromatógrafo de gases acoplado a un espectrómetro de masas** (GC-MS: *gas chromatography–mass spectrometry*, cromatografía de gases–espectrometría de masas), aprender a **leer el informe de «autotune»** (la auto-sintonía diaria que comprueba que el espectrómetro está en forma) y **deducir qué molécula es** a partir de su **espectro de masas por impacto electrónico** (EI: *electron impact*).",
  "",
  "> **Analogía — el GC-MS es una huella digital con báscula.** El cromatógrafo de gases es la fila de entrada: ordena las moléculas por tiempo de llegada. El espectrómetro de masas es el puesto de control: rompe cada molécula en pedazos con un golpe de electrones y pesa los pedazos. El patrón de «pedazos y pesos» es la **huella digital** de esa molécula, y se compara con una biblioteca de huellas.",
  "",
  "#### Definiciones técnicas que debes manejar",
  "",
  "- **Espectrometría de masas (MS: *mass spectrometry*):** técnica que **ioniza** moléculas en fase gaseosa, **separa los iones por su relación masa/carga (m/z)** y mide su abundancia. Resultado: el **espectro de masas** (eje x = m/z; eje y = intensidad relativa, con el pico más alto fijado en 100 %).",
  "- **Ionización por impacto electrónico (EI):** un filamento caliente emite electrones que se aceleran a **70 eV** (electronvoltios) y chocan con la molécula M, arrancándole un electrón: M + e⁻ → M⁺• + 2 e⁻. A 70 eV el espectro es **reproducible entre equipos**, por eso existen bibliotecas como la de NIST (*National Institute of Standards and Technology*, Instituto Nacional de Estándares y Tecnología). **No lleva gas nebulizador** (eso es de otras fuentes, como la electropulverización).",
  "- **Ion molecular (M⁺•):** la molécula que perdió un electrón sin romperse; su m/z da la **masa molar nominal**. **Pico base:** el pico más intenso (100 %). **Fragmentos:** iones más pequeños formados por rupturas; su patrón sirve para deducir la estructura.",
  "- **Analizador de cuadrupolo simple:** cuatro barras metálicas con voltajes de radiofrecuencia y corriente continua que dejan pasar **un valor de m/z a la vez**; barriéndolos se obtiene el espectro. El equipo del laboratorio, según la guía, es un **Thermo TRACE 1300 con ISQ QD** (*single quadrupole*).",
  "- **Autotune (auto-sintonía):** rutina del equipo que ajusta voltajes de la fuente y del analizador usando un **gas de calibración** y verifica **calibración de masas, resolución, abundancias relativas y estado del sistema**. *Complemento (no está en la guía):* el compuesto de calibración habitual es la perfluorotributilamina (PFTBA), con iones de referencia en m/z 69, 219 y 502; confirma con el técnico qué compuesto y qué criterios usa este equipo.",
  "",
  "#### Cómo se lee un espectro EI (receta de cuatro pasos)",
  "",
  "1. **Busca el ion molecular** (el m/z más alto con intensidad coherente). Con ello tienes la masa nominal.",
  "2. **Mira los grupos isotópicos.** El **cloro** tiene dos isótopos, ³⁵Cl y ³⁷Cl, en proporción ≈ **3 : 1**; el **bromo**, ⁷⁹Br y ⁸¹Br, ≈ **1 : 1**. Una molécula con **dos cloros** da tres picos M, M+2 y M+4 en proporción ≈ **9 : 6 : 1** (porque (3 + 1)² = 9 + 6 + 1).",
  "3. **Calcula las diferencias** entre iones: M − 35 = pérdida de un Cl; M − 36 = pérdida de HCl; M − 15 = pérdida de CH₃; M − 18 = pérdida de agua; M − 28 = pérdida de CO o de C₂H₄; M − 29 = pérdida de CHO o de C₂H₅. *(Complemento: tabla estándar de pérdidas neutras.)*",
  "4. **Arma la estructura** que explique el ion molecular, los isótopos y los fragmentos, y **compárala con la biblioteca**.",
  "",
  "#### El espectro de la guía (página 60), interpretado paso a paso",
  "",
  "La guía trae un espectro sin respuesta. Leyendo el gráfico (interpretación mía; confírmala con el docente), se distinguen:",
  "",
  "| m/z | Intensidad aprox. | Lectura |",
  "| --- | --- | --- |",
  "| **146** | 100 % (pico base) | Ion molecular con dos ³⁵Cl |",
  "| **148** | ≈ 63 % | M + 2 (un ³⁵Cl y un ³⁷Cl) |",
  "| **150** | ≈ 10 % | M + 4 (dos ³⁷Cl) |",
  "| 147 | ≈ 6 % | Contribución de ¹³C (6 carbonos × 1,1 % ≈ 6,6 %) |",
  "| **111** y **113** | ≈ 27 % y ≈ 9 % | M − 35 (pérdida de Cl•); la pareja 111 : 113 ≈ 3 : 1 indica **un solo cloro** restante |",
  "| 73, 74, **75** | ≈ 7, 12, 18 % | C₆H₃⁺ y vecinos: pérdida posterior de HCl (111 − 36 = 75) |",
  "| 37, 38, 49–51 | pequeños | Fragmentos del anillo aromático |",
  "",
  "**Razonamiento.** El patrón **146 : 148 : 150 ≈ 100 : 63 : 10** coincide con el teórico de **dos cloros** (9 : 6 : 1 → 100 : 67 : 11). Como 146 − 2×35 = 76, el resto de la molécula pesa 76 u, que es **C₆H₄** (6×12 + 4×1 = 76). La fórmula es **C₆H₄Cl₂: un diclorobenceno**. Que pierda Cl (111) y luego HCl (75) es típico de un cloroareno.",
  "",
  "> **Lección clave.** Los tres isómeros (**orto-, meta- y para-diclorobenceno**) dan espectros EI casi **idénticos**. El espectro dice «es un diclorobenceno», pero **no dice cuál**. Para decidir hay que añadir otra evidencia independiente: el **tiempo de retención** y, mejor aún, el **índice de retención (Kováts)**. Es exactamente la razón de la Práctica XI.",
  "",
  "#### Lo que debes llevarte",
  "",
  "- El EI a 70 eV da espectros reproducibles que se comparan con bibliotecas; el ion molecular da la masa y los fragmentos dan la estructura.",
  "- Los patrones isotópicos delatan los halógenos: Cl₂ → 9 : 6 : 1; Br → 1 : 1.",
  "- El autotune verifica la calibración de masas y el estado del instrumento **antes** de analizar muestras (es el «SST» del espectrómetro).",
  "- Un espectro **no siempre** distingue isómeros: se confirma con el índice de retención.",
].join("\n");

const procedureX = [
  "#### Actividad 1 — Partes y gases del GC-MS (≤ 20 minutos)",
  "",
  "1. El docente muestra las **partes principales** del Thermo TRACE 1300 (cromatógrafo de gases) acoplado al ISQ QD (espectrómetro de cuadrupolo simple) y el **sistema de suministro de gases**.",
  "2. Reconoce el recorrido: gas portador → inyector → columna capilar en el horno → **línea de transferencia** (calentada) → fuente de iones EI → cuadrupolo → detector de iones, todo bajo **vacío**.",
  "",
  "#### Actividad 2 — «Daily autotune»",
  "",
  "1. Se ejecuta el **autotune diario**; se **imprime** el informe.",
  "2. En la hoja «Análisis de Daily autotune» escribe qué comprobó cada parámetro (calibración de masas, abundancias relativas, estado del sistema) y si **pasó o no**. Si el informe trae iones de referencia, compara los m/z medidos contra los esperados.",
  "",
  "#### Actividad 3 — Interpretación de un espectro EI",
  "",
  "1. Con el espectro entregado (página 60), aplica la receta de cuatro pasos de la sección anterior: ion molecular, isótopos, pérdidas neutras y estructura propuesta.",
  "2. Escribe tu conclusión en «Análisis e interpretación del espectro de masas» y propón qué dato adicional (índice de retención, estándar) confirmaría la identidad.",
  "",
  "#### Registro de la práctica",
  "",
  "Llena el bloque «Resultados» con el **método instrumental**, las **condiciones cromatográficas** (columna, fase estacionaria, polaridad, mecanismo, isotérmico o rampas, *split*, temperaturas del inyector y del detector, programa de temperatura).",
].join("\n");

const keyPointsX = [
  "**Es demostrativa:** el docente opera el equipo (**Thermo TRACE 1300 + ISQ QD**, cuadrupolo simple); tú aprendes partes, autotune e interpretación.",
  "**Objetivos de la guía:** conocer las partes de un GC-MS/EI, entender el resultado del autotune y, con un espectro EI, **interpretar e identificar una molécula**.",
  "**Receta de interpretación:** ion molecular → patrón isotópico → pérdidas neutras → estructura → biblioteca.",
  "**Cloro:** ³⁵Cl : ³⁷Cl ≈ 3 : 1. Con **dos cloros**, M : M+2 : M+4 ≈ 9 : 6 : 1.",
  "**El espectro de la guía** (M⁺• = 146, M+2 = 148, M−35 = 111) corresponde a un **diclorobenceno** (interpretación mía; confirmar con el docente). Los tres isómeros se parecen: hace falta el **índice de retención** para distinguirlos.",
  "**EI = 70 eV, sin gas nebulizador:** ese gas pertenece a otras fuentes de ionización.",
];

const dataRequestedX = [
  "**Método instrumental y condiciones cromatográficas:** columna, fase estacionaria, polaridad, mecanismo de separación, modo isotérmico o rampas, relación de *split*, temperatura del inyector y del detector, programa de temperatura.",
  "**Análisis del «Daily autotune»:** qué parámetros evaluó, valores medidos frente a los esperados y conclusión (pasa / no pasa).",
  "**Análisis e interpretación del espectro de masas:** ion molecular, patrón isotópico, fragmentos principales y su asignación, estructura propuesta y justificación.",
];

const studyTopicsX = [
  "Partes de un GC-MS: línea de transferencia, fuente EI, cuadrupolo, detector de iones, vacío.",
  "Ionización por impacto electrónico a 70 eV y por qué da espectros reproducibles.",
  "Patrones isotópicos del Cl y del Br; regla del nitrógeno (complemento).",
  "Pérdidas neutras comunes (15, 18, 28, 29, 35, 36) y fragmentación de aromáticos halogenados.",
  "Qué verifica el autotune y qué hacer si falla.",
];

const quizX: ExerciseContent[] = [
  {
    question: "En el espectro EI de una molécula se observan picos en m/z **146, 148 y 150** con intensidades relativas ≈ **100 : 63 : 10**. ¿Cuántos átomos de cloro tiene y por qué?",
    solution: [
      "**Dos átomos de cloro.**",
      "",
      "1. El cloro natural es ³⁵Cl : ³⁷Cl ≈ 3 : 1 (75,8 % y 24,2 %).",
      "2. Con **n** cloros las intensidades siguen el binomio (3 + 1)ⁿ. Para n = 2: (3 + 1)² = 9 + 6 + 1.",
      "3. Normalizando al pico más alto (9 → 100): 9 : 6 : 1 → **100 : 67 : 11**, muy cercano a 100 : 63 : 10.",
      "4. Un solo cloro daría 3 : 1 (100 : 33) y tres cloros 27 : 27 : 9 : 1 (100 : 100 : 33 : 4).",
      "",
      "**Conclusión.** El grupo M / M+2 / M+4 con relación ≈ 9 : 6 : 1 es la firma de **dos cloros**.",
    ].join("\n"),
  },
  {
    question: "El mismo espectro muestra un par intenso en **m/z 111 y 113** (≈ 27 % y 9 %). ¿Qué pérdida explica el 111 y cuántos cloros quedan en ese fragmento?",
    solution: [
      "**Cálculo.** 146 − 111 = **35 u** = pérdida de un radical cloro (Cl•, ³⁵Cl).",
      "",
      "Para el isótopo con ³⁷Cl: 148 − 113 = 35 (pierde ³⁵Cl y se queda con ³⁷Cl).",
      "",
      "El par 111 : 113 ≈ 27 : 9 = **3 : 1** es la firma de **un solo cloro** (un ³⁵Cl por cada ³⁷Cl). Por tanto el fragmento [M − Cl]⁺ conserva **un cloro**.",
      "",
      "**Conclusión.** La molécula perdió un cloro y conserva otro: coherente con C₆H₄Cl₂ → C₆H₄Cl⁺.",
    ].join("\n"),
  },
  {
    question: "¿Por qué el espectro de masas por sí solo **no** permite decidir si la molécula es **orto-, meta- o para-diclorobenceno**, y qué evidencia adicional se usa?",
    solution: [
      "**Porque los tres isómeros tienen la misma fórmula (C₆H₄Cl₂), el mismo ion molecular y se fragmentan casi igual:** las rupturas (pérdida de Cl, luego HCl) no dependen de la posición relativa de los cloros en el anillo de forma apreciable.",
      "",
      "**Evidencia adicional:** el **tiempo de retención** frente a estándares, y sobre todo el **índice de retención de Kováts** (o de Van den Dool & Kratz si hay rampa de temperatura), que sí cambia entre isómeros porque depende de la volatilidad y la polaridad. Se compara el índice experimental con el de la literatura (o de NIST).",
      "",
      "**Conclusión.** Espectro + índice de retención = identificación confirmatoria.",
    ].join("\n"),
  },
];

const flowX = [
  "flowchart TD",
  '  A["Conocer partes y gases del GC-MS"] --> B["Daily autotune"]',
  '  B --> C["Imprimir e interpretar el informe"]',
  '  C --> D["Recibir espectro EI problema"]',
  '  D --> E["Ion molecular y patron isotopico"]',
  '  E --> F["Perdidas neutras y fragmentos"]',
  '  F --> G["Proponer estructura"]',
  '  G --> H["Que dato la confirma? indice de retencion"]',
].join("\n");

// ───────────────────────────── Práctica XI ─────────────────────────────

const desarrolloXI = [
  "#### En una frase",
  "",
  "Vas a **convertir un tiempo de retención (que cambia de un equipo a otro) en un número casi universal**, el **índice de retención**, usando una escala de **n-alcanos**; calcularás el **índice de Kováts (IK)** en modo **isotérmico** y el de **Van den Dool & Kratz (IVDK)** en modo con **programación de temperatura**, y lo usarás junto con el **espectro de masas** para identificar compuestos.",
  "",
  "> **Analogía — los mojones de una carretera.** Los n-alcanos son mojones numerados (C₁₆ = kilómetro 1600, C₁₇ = kilómetro 1700). Un viajero (tu analito) pasa entre dos mojones. Tu tiempo de paso cambia si hay tráfico (otro flujo, otra columna), pero **su posición relativa entre los mojones casi no cambia**. El índice dice «estás en el kilómetro 1654»: ese número lo puede entender cualquier laboratorio.",
  "",
  "#### Definiciones técnicas",
  "",
  "- **Índice de retención de Kováts (IK, o *I*):** valor adimensional que ubica un compuesto entre **dos n-alcanos consecutivos** de la serie homóloga. Por **definición** el n-alcano de *n* carbonos tiene índice **100 × n** (el decano vale 1000, el hexadecano 1600), **sea cual sea la columna y la temperatura**. Se define para **condiciones isotérmicas**.",
  "- **Serie homóloga:** familia de compuestos que difieren en un grupo CH₂ constante (n-alcanos C₈, C₉, C₁₀…). En GC los **logaritmos** de los tiempos de retención ajustados de una serie homóloga crecen de forma **lineal** con el número de carbonos; por eso el IK usa logaritmos.",
  "- **Tiempo de retención ajustado (t′ᵣ):** t′ᵣ = tᵣ − t₀, donde t₀ es el **tiempo muerto** (lo que tarda un compuesto no retenido, por ejemplo metano). Es el tiempo que el analito realmente pasa «pegado» a la fase estacionaria.",
  "- **Índice de Van den Dool & Kratz (IVDK):** versión para **programación lineal de temperatura**. Como el tiempo ya no es función logarítmica del tamaño, se **interpola linealmente** con los tiempos de retención (sin restar t₀).",
  "- **Por qué el IK solo vale en isotérmico:** la relación lineal entre log t′ᵣ y el número de carbonos **solo existe si T es constante**. Con rampa de temperatura la columna se calienta durante la corrida y esa relación desaparece; por eso se usa la interpolación lineal del IVDK.",
  "- **Utilidad:** el IK/IVDK es **reproducible entre laboratorios** (si la fase estacionaria es la misma), así que sirve para **identificación confirmatoria** junto con el espectro, sobre todo para **nuevas sustancias psicoactivas (NSP)**, donde hay isómeros casi idénticos en MS.",
  "",
  "#### Las fórmulas (complemento: la guía deja la caja en blanco)",
  "",
  "```formula",
  "I_{x} = 100 × [ n + #{log t′_{R(x)} − log t′_{R(n)}|log t′_{R(n+1)} − log t′_{R(n)}} ]",
  "```",
  "",
  "```formula",
  "I_{x} = 100 × [ n + #{t_{R(x)} − t_{R(n)}|t_{R(n+1)} − t_{R(n)}} ]",
  "```",
  "",
  "La primera es **Kováts (isotérmico)**; la segunda, **Van den Dool & Kratz (rampa)**. En ambas, *n* es el número de carbonos del n-alcano que **eluye justo antes** del analito y *n + 1* el que eluye justo después.",
  "",
  "#### Por qué hace falta que los dos n-alcanos «encierren» al analito",
  "",
  "Debe cumplirse **t′ᵣ(n) < t′ᵣ(x) < t′ᵣ(n+1)**. Si el analito sale fuera del rango C₈–C₃₀ hay que ampliar la serie. De ahí la importancia de **inyectar una mezcla de n-alcanos C₈–C₃₀ con las mismas condiciones** del analito.",
  "",
  "#### Por qué los valores experimentales difieren de los de la literatura",
  "",
  "- **Fase estacionaria distinta** (aunque se llame igual, cambia el fabricante, el grosor de película o el envejecimiento).",
  "- **Temperatura isotérmica diferente** o **rampa distinta** (para el IVDK la velocidad de rampa importa).",
  "- **Mal t₀** (en isotérmico cambia el cálculo de t′ᵣ) y **sobrecarga** de columna (picos deformados que corren el máximo).",
  "- **Series de n-alcanos mal elegidas** (que no encierran al analito) y **integración** de picos con cola.",
  "- **Comparar con un valor de otra columna** (polar frente a apolar): el IK sí depende de la polaridad de la fase.",
].join("\n");

const procedureXI = [
  "#### Antes de empezar",
  "",
  "1. Define los **materiales de referencia (MR)**: cafeína, levamisol y fenacetina (versión actual del documento; la guía v5 añadía también **ketamina**; pregunta cuál se usa en tu grupo).",
  "2. Define el **disolvente**: metanol para los MR y las muestras; **verifica el disolvente de la mezcla de n-alcanos** (la guía pide verificarlo; los alcanos son apolares y pueden requerir un disolvente distinto).",
  "",
  "#### Preparación de soluciones",
  "",
  "1. Con micropipetas, prepara **soluciones madre (SM) individuales de 500 ppm** (µg/mL) de **máximo 5 mL** en metanol para cada MR.",
  "2. A partir de las SM, prepara una **solución mezcla de 10 ppm** en metanol. La guía la llama **SPI** (solución para inyección).",
  "3. Prepara una **mezcla de n-alcanos C₈–C₃₀ a 10 ppm** y las **dos muestras problema**.",
  "",
  "#### Sistema de idoneidad (SST: *system suitability test*)",
  "",
  "1. Inyecta **tres veces** la solución SPI y evalúa el SST **según la USP** (*United States Pharmacopeia*, Farmacopea de los Estados Unidos; capítulo ⟨621⟩).",
  "2. Calcula, **para cada inyección**: HETP (altura equivalente a un plato teórico), asimetría (As), NPT (número de platos teóricos), R (resolución), K (factor de retención), α (factor de separación) y áreas. Calcula **promedio y CV** (coeficiente de variación).",
  "",
  "#### Corridas",
  "",
  "1. **Modo isotérmico:** inyecta la mezcla de n-alcanos, los MR y las muestras. Registra **tiempos de retención** y **espectros de masas**. Calcula el **IK** de cada compuesto.",
  "2. **Modo gradiente de temperatura:** repite todo con un programa de temperatura. Calcula el **IVDK**.",
  "3. Compara los índices experimentales (E) con los teóricos o bibliográficos (T) y con la **biblioteca NIST** para confirmar la identidad. Identifica las **dos muestras problema** con espectro + índice.",
  "",
  "#### Qué tabla llenar",
  "",
  "- **Condiciones cromatográficas:** elige **cinco parámetros relevantes** para un método de GC-MS (por ejemplo: columna, flujo del gas portador, temperatura del inyector, *split*, temperatura de la línea de transferencia) y anota su valor, **por separado** para el programa isotérmico y para el de gradiente de temperatura (7 filas cada uno).",
  "- **Resultados del SST:** tabla de 3 inyecciones con promedio y CV.",
  "- **Índices:** tabla con **tᵣ, IK (E y T), IVDK (E y T) e IC** (iones característicos: **ion molecular, pico base y tres picos característicos**, en ese orden).",
].join("\n");

const keyPointsXI = [
  "**Objetivo:** determinar el **IK (isotérmico)** y el **IVDK (gradiente de temperatura)** de los MR y de **dos muestras problema** por **GC-MS/EI**, y compararlos con la literatura y con NIST.",
  "**Serie de referencia:** **n-alcanos C₈–C₃₀ a 10 ppm**; el IK del n-alcano de n carbonos es **100·n por definición**.",
  "**MR a 500 ppm (SM, máx. 5 mL en metanol) → mezcla a 10 ppm (SPI).** Tres inyecciones de la SPI para el SST (USP).",
  "**IK solo en isotérmico** (usa logaritmos de t′ᵣ); **IVDK en rampa** (interpolación lineal de tᵣ). No se mezclan las fórmulas.",
  "**Identificación confirmatoria:** índice de retención **+** espectro de masas (**IC**: ion molecular, pico base y 3 picos característicos).",
  "**Preguntas orientadoras:** diferencia IK/IVDK; por qué el IK solo es isotérmico; ventaja de combinar índice + espectro; factores que cambian el índice; utilidad para **NSP**; importancia de una serie homóloga.",
  "**Referencias que cita la guía:** García (2006), *An accurate and easy procedure to obtain isothermal Kováts retention indices in gas chromatography*; Ghavami (2010), modelos QSRR de índices de Kováts. **Verifica los datos completos antes de citarlos** (el PDF solo da autor y título).",
  "**Ojo con las versiones:** la guía v5 incluye **ketamina** y habla de «cinco condiciones relevantes» solo en el documento actualizado; usa el **«Indice de Kovats_Actual»** como referencia más reciente.",
];

const dataRequestedXI = [
  "**Preparación:** pesos reales de cada MR (mg), concentración real de cada SM (ppm) y de la SPI, composición de la mezcla de n-alcanos y disolventes usados.",
  "**Condiciones cromatográficas (cinco relevantes por modo):** parámetro y valor con unidades, para el programa **isotérmico** y para el de **gradiente de temperatura**.",
  "**SST (3 inyecciones de la SPI):** HETP, As, NPT, R, K, α y áreas, con promedio y CV.",
  "**Tiempos de retención** de cada n-alcano (C₈–C₃₀), de los MR y de las dos muestras problema, en **ambos modos**, más el **t₀** del isotérmico.",
  "**Tabla de índices:** tᵣ, IK experimental y teórico, IVDK experimental y teórico, y los iones característicos (ion molecular, pico base y tres picos).",
  "**Discusión** de las diferencias entre valores experimentales y teóricos, y **respuestas** a las seis preguntas orientadoras.",
];

const studyTopicsXI = [
  "Índice de Kováts: definición, serie homóloga y relación lineal log t′ᵣ vs. número de carbonos.",
  "Tiempo muerto (t₀) y tiempo ajustado (t′ᵣ).",
  "Índice de Van den Dool & Kratz: cuándo reemplaza al de Kováts.",
  "Fases estacionarias y su polaridad: por qué el índice depende de la columna.",
  "Identificación confirmatoria: índice de retención + espectro EI (biblioteca NIST).",
  "Nuevas sustancias psicoactivas (NSP) e isómeros de posición.",
];

const equationsXI: FormulaContent[] = [
  {
    name: "Tiempo de retención ajustado",
    expression: "t′_{R} = t_{R} − t_{0}",
    variables: "t_{R} = tiempo de retención (min) · t_{0} = tiempo muerto de un compuesto no retenido (min)",
    description: "Se usa en el cálculo de Kováts isotérmico.",
    moduleSlug: "hplc-gc",
  },
  {
    name: "Índice de Kováts (isotérmico)",
    expression: "I_{x} = 100 × [ n + #{log t′_{R(x)} − log t′_{R(n)}|log t′_{R(n+1)} − log t′_{R(n)}} ]",
    variables: "n = n.° de carbonos del n-alcano que eluye antes del analito · t′_{R(x)} = tiempo ajustado del analito · t′_{R(n)} y t′_{R(n+1)} = tiempos ajustados de los n-alcanos de n y n+1 carbonos",
    description: "Adimensional. Se define a temperatura constante. Fórmula estándar de la literatura (la guía deja la caja en blanco).",
    moduleSlug: "hplc-gc",
  },
  {
    name: "Índice de Van den Dool & Kratz (rampa de temperatura)",
    expression: "I_{x} = 100 × [ n + #{t_{R(x)} − t_{R(n)}|t_{R(n+1)} − t_{R(n)}} ]",
    variables: "t_{R} = tiempos de retención (sin restar t_{0}) del analito y de los n-alcanos que lo encierran",
    description: "Interpolación lineal; vale para programación lineal de temperatura.",
    moduleSlug: "hplc-gc",
  },
  {
    name: "Diferencia con el índice de la literatura",
    expression: "Δ_{I} = I_{exp} − I_{lit}\n%Δ = #{Δ_{I}|I_{lit}} × 100",
    variables: "I_{exp} = índice experimental · I_{lit} = índice teórico o de NIST (misma fase estacionaria)",
    description: "Se toma el valor absoluto de Δ. Una desviación de pocas unidades (≈ 5–10) suele considerarse concordante; el criterio exacto lo fija el docente.",
    moduleSlug: "hplc-gc",
  },
];

const examXI: ExerciseContent[] = [
  {
    question: [
      "**Kováts isotérmico (números ilustrativos).** En una corrida **isotérmica** a 200 °C el metano sale a t₀ = **0,60 min**. Los n-alcanos dan: **C₁₆** t_R = **5,20 min** y **C₁₇** t_R = **7,45 min**. Un analito sale a t_R = **6,30 min**. Calcula su **índice de Kováts**.",
    ].join("\n"),
    solution: [
      "**Paso 1 — el analito está encerrado entre C₁₆ y C₁₇ (5,20 < 6,30 < 7,45), así que n = 16.**",
      "",
      "**Paso 2 — tiempos ajustados** (t′ᵣ = t_R − t₀):",
      "- C₁₆: 5,20 − 0,60 = **4,60 min**",
      "- C₁₇: 7,45 − 0,60 = **6,85 min**",
      "- Analito: 6,30 − 0,60 = **5,70 min**",
      "",
      "**Paso 3 — logaritmos (base 10):** log 4,60 = 0,6628 · log 6,85 = 0,8357 · log 5,70 = 0,7559.",
      "",
      "**Paso 4 — fracción entre los alcanos:**",
      "(0,7559 − 0,6628) ÷ (0,8357 − 0,6628) = 0,0931 ÷ 0,1729 = **0,5385**.",
      "",
      "**Paso 5 — índice:** I = 100 × (16 + 0,5385) = **1653,8**.",
      "",
      "**Interpretación.** El analito se ubica ≈ 54 % del camino entre el hexadecano (1600) y el heptadecano (1700): **IK ≈ 1654**.",
      "",
      "**Comparación.** Si en la literatura (misma fase) vale 1650, Δ = +3,8 unidades (0,23 %): concordante.",
      "",
      "**Ojo.** Restar t₀ es **obligatorio** en Kováts. Si no lo restas: (log 6,30 − log 5,20)/(log 7,45 − log 5,20) = 0,0834/0,1561 = 0,534 → 1653,4; aquí casi no cambia, pero con tiempos cortos y t₀ grande el error crece.",
    ].join("\n"),
  },
  {
    question: [
      "**Van den Dool & Kratz (números ilustrativos).** Con **programa de temperatura** los tiempos son: **C₁₆** = **12,40 min**, **C₁₇** = **13,60 min** y el mismo analito a **13,05 min**. Calcula el **IVDK**. ¿Por qué aquí **no** se resta t₀ ni se usan logaritmos?",
    ].join("\n"),
    solution: [
      "**Paso 1 — el analito está entre C₁₆ y C₁₇ (12,40 < 13,05 < 13,60); n = 16.**",
      "",
      "**Paso 2 — interpolación lineal:**",
      "(13,05 − 12,40) ÷ (13,60 − 12,40) = 0,65 ÷ 1,20 = **0,5417**.",
      "",
      "**Paso 3 — índice:** I = 100 × (16 + 0,5417) = **1654,2**.",
      "",
      "**¿Por qué sin t₀ ni logaritmos?** Con rampa de temperatura la columna se calienta mientras corre. La relación logarítmica entre el tiempo ajustado y el tamaño del alcano **solo existe a temperatura constante**; con rampa, tR crece casi **linealmente** con el número de carbonos, así que se interpola linealmente sobre los tR medidos. Además t₀ es prácticamente igual para todos y se cancela en las diferencias.",
      "",
      "**Conclusión.** Mismo analito → IK ≈ 1653,8 (isotérmico) y IVDK ≈ 1654,2 (rampa): valores muy cercanos, como debe ser cuando el método es consistente.",
    ].join("\n"),
  },
  {
    question: "**Análisis.** El espectro de la Práctica X indica **diclorobenceno** (M⁺• = 146, 148, 150) y el cromatograma da un IK experimental de **1 318** en una columna 5 % fenil. Para los isómeros, supón valores de la literatura (ilustrativos): **orto 1 304 · meta 1 285 · para 1 289** (no son valores de NIST). ¿Qué isómero es y qué debes hacer antes de afirmarlo?",
    solution: [
      "**Comparación (Δ = experimental − literatura):**",
      "",
      "| Isómero | I literatura (ilustrativo) | Δ |",
      "| --- | --- | --- |",
      "| orto | 1 304 | +14 |",
      "| meta | 1 285 | +33 |",
      "| para | 1 289 | +29 |",
      "",
      "El más cercano es el **orto** (Δ = +14), pero **14 unidades sigue siendo mucho** para una concordancia buena (lo típico es de 5–10).",
      "",
      "**Qué hacer antes de afirmarlo:**",
      "1. Comprobar que los índices de literatura son de **la misma fase estacionaria** y de **condiciones comparables** (isotérmico o rampa).",
      "2. Revisar **t₀**, la **serie de n-alcanos** y la **integración**; repetir la inyección.",
      "3. Inyectar **estándares de los tres isómeros** en el mismo equipo: es la prueba definitiva.",
      "",
      "**Conclusión.** El espectro dice «diclorobenceno»; el índice **orienta** hacia un isómero, pero la identidad solo se afirma con **estándar** o con concordancia dentro del criterio del laboratorio. *(Los valores de este ejercicio son inventados para practicar el razonamiento.)*",
    ].join("\n"),
  },
];

const quizXI: ExerciseContent[] = [
  {
    question: "¿Cuál es la diferencia entre el índice de **Kováts** y el de **Van den Dool & Kratz**?",
    solution: [
      "- **Kováts (IK):** para **temperatura constante (isotérmico)**; usa **logaritmos** de los **tiempos de retención ajustados** (t′ᵣ = tᵣ − t₀).",
      "- **Van den Dool & Kratz (IVDK):** para **programación lineal de temperatura**; usa **interpolación lineal** de los **tiempos de retención**.",
      "",
      "Ambos expresan el resultado en la misma escala (100 × n para el n-alcano de n carbonos), pero se calculan distinto porque la física del recorrido es distinta.",
    ].join("\n"),
  },
  {
    question: "¿Por qué el índice de Kováts solo se aplica en condiciones isotérmicas?",
    solution: [
      "Porque la relación **lineal** entre **log t′ᵣ** y el **número de carbonos** de una serie homóloga **solo es válida cuando la temperatura es constante** (la constante de distribución depende de T). Si la columna se calienta durante la corrida, esa relación se pierde y la fórmula logarítmica deja de ser correcta; por eso se usa la interpolación lineal de Van den Dool & Kratz.",
    ].join("\n"),
  },
  {
    question: "¿Qué ventajas ofrece combinar el índice de retención con el espectro de masas?",
    solution: [
      "- El **espectro** identifica la estructura, pero puede ser **casi idéntico entre isómeros**.",
      "- El **índice** es independiente del espectro y cambia entre isómeros, y es **reproducible entre equipos**.",
      "- Juntos dan **dos evidencias independientes** (estructura + comportamiento de retención): identificación **confirmatoria**, útil sobre todo en análisis forense y de **nuevas sustancias psicoactivas (NSP)**.",
    ].join("\n"),
  },
  {
    question: "¿Por qué los índices de retención son especialmente útiles para las **NSP** y por qué hace falta una **serie homóloga de n-alcanos**?",
    solution: [
      "**NSP:** aparecen continuamente **isómeros y análogos** con espectros EI muy similares y sin estándar disponible; el índice aporta un dato de identificación comparable con bases de datos.",
      "",
      "**Serie homóloga de n-alcanos:** ofrece una **escala fija y equiespaciada** (índice = 100 × n por definición) que **encierra** al analito. Al expresar la retención **relativa** a esa escala, se cancelan en buena parte las diferencias de columna, flujo y equipo.",
    ].join("\n"),
  },
];

export const aifLabPracticesModuloIIIMS: LabPracticeContent[] = [
  {
    number: 10,
    labModule: "Módulo III",
    title: "Práctica demostrativa X: interpretación e identificación de una sustancia a partir de un espectro de masas obtenido por GC-MS/EI (autotune diario)",
    moduleSlug: "tecnicas-acopladas-ms",
    fundamento:
      "En esta práctica **demostrativa** se conocen las **partes y el suministro de gases de un GC-MS/EI** (Thermo TRACE 1300 + ISQ QD de cuadrupolo simple), se interpreta el informe del **«daily autotune»** (la auto-sintonía diaria) y, con un **espectro por impacto electrónico**, se identifica una molécula: ion molecular → patrón isotópico → pérdidas neutras → estructura. Con el espectro de la guía (M⁺• = 146, 148, 150; fragmento 111) se llega a un **diclorobenceno**, y se descubre que el espectro **no distingue los isómeros**: hace falta el índice de retención (Práctica XI).",
    desarrollo: desarrolloX,
    keyPoints: keyPointsX,
    procedure: procedureX,
    flowcharts: [{ title: "Secuencia de la práctica demostrativa", definition: flowX }],
    dataRequested: dataRequestedX,
    studyTopics: studyTopicsX,
    quizQuestions: quizX,
  },
  {
    number: 11,
    labModule: "Módulo III",
    title: "Práctica XI: determinación del índice de Kováts (isotérmico) y del índice de Van den Dool & Kratz (gradiente de temperatura) por GC-MS/EI",
    moduleSlug: "hplc-gc",
    fundamento:
      "Se determina el **índice de retención de Kováts (IK)**, en modo **isotérmico**, y el **de Van den Dool & Kratz (IVDK)**, en modo con **programación de temperatura**, para **cafeína, levamisol y fenacetina** (materiales de referencia) y **dos muestras problema**, por **GC-MS/EI**. Se usa una **mezcla de n-alcanos C₈–C₃₀** como escala. Los índices experimentales se comparan con los de la literatura y con la biblioteca **NIST**, y se identifican las muestras problema combinando **índice + espectro de masas**. La idea de fondo: un tiempo de retención cambia de equipo a equipo, pero **su posición entre dos n-alcanos casi no cambia**.",
    desarrollo: desarrolloXI,
    keyPoints: keyPointsXI,
    procedure: procedureXI,
    flowcharts: [
      {
        title: "Secuencia de la Práctica XI",
        definition: [
          "flowchart TD",
          '  A["SM de 500 ppm de cada MR en metanol"] --> B["Mezcla SPI de 10 ppm"]',
          '  B --> C["SST: 3 inyecciones de la SPI"]',
          '  C --> D["Mezcla de n-alcanos C8-C30 y dos muestras problema"]',
          '  D --> E["Modo isotermico: tR y espectros"]',
          '  E --> F["Calcular IK con t0 y logaritmos"]',
          '  D --> G["Modo gradiente: tR y espectros"]',
          '  G --> H["Calcular IVDK por interpolacion lineal"]',
          '  F --> I["Comparar con literatura y NIST"]',
          '  H --> I',
          '  I --> J["Identificar las dos muestras problema"]',
        ].join("\n"),
      },
    ],
    equations: equationsXI,
    dataRequested: dataRequestedXI,
    studyTopics: studyTopicsXI,
    quizQuestions: quizXI,
    examExercises: examXI,
  },
];

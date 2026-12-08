import type { ExerciseContent, FormulaContent, LabPracticeContent } from "./_schema";
import { EQ_SST, cv, f, fx, linfit, mean, sci, table } from "./aif-modulo3-comun";

/**
 * AIF — Laboratorio del Módulo III · Práctica 9 (HPLC-DAD).
 *
 * Fuente: guía «PRÁCTICA IX: PRÁCTICA CUALI-CUANTITATIVA CROMATOGRAFÍA LÍQUIDA DE ALTA
 * EFICIENCIA (HPLC-DAD)» (PDF, Depto. de Farmacia, UNAL; Prof. Jorge Ariel Martínez
 * Ramírez). Material de referencia (no pasa por `db:seed`). Mezcla acetaminofén +
 * cafeína (Dolex Forte) con ácido benzoico como estándar interno.
 * Los NÚMEROS de los ejemplos son ILUSTRATIVOS y se calculan en código; los datos
 * reales salen de tu medición. Constantes fisicoquímicas: de referencia (verifica
 * en la SDS o en la farmacopea).
 */

// ───────────────────────────── datos de la guía ─────────────────────────────

const STOCK = { ACF: { mg: 12.5, ml: 25 }, CAF: { mg: 2.5, ml: 25 }, AB: { mg: 15, ml: 25 } };
const cStock = (k: "ACF" | "CAF" | "AB") => (STOCK[k].mg / STOCK[k].ml) * 1000; // µg/mL = ppm
const CURVA = {
  ACF: [25, 50, 100, 150, 200],
  CAF: [2, 5, 10, 15, 20],
  vF: 5, // mL
  vAB: 0.5, // mL de SAB
};
const aliACF = CURVA.ACF.map((c) => (c * CURVA.vF) / cStock("ACF"));
const aliCAF = CURVA.CAF.map((c) => (c * CURVA.vF) / cStock("CAF"));
const cAB = (cStock("AB") * CURVA.vAB) / CURVA.vF; // ppm en cada punto

// Muestra (Dolex Forte: 500 mg ACF + 65 mg CAF por tableta, según la guía)
const LABEL = { ACF: 500, CAF: 65 };
const PESOS = [782.4, 776.1, 782.9];
const mProm = mean(PESOS);
const mPolvo = 391.0; // mg pesados (≈ lo equivalente a 250 mg de ACF)
const fracTab = mPolvo / mProm;
const teor = (k: "ACF" | "CAF") => ({
  mgPolvo: fracTab * LABEL[k], // mg del activo en el polvo pesado
  dp1: (fracTab * LABEL[k] * 1000) / 50, // µg/mL en DP1 (50 mL)
});
const FD_DP1_DP3 = (10 / 1) * (5 / 1); // DP1→DP2 (1 mL a 10 mL) × DP2→DP3 (1 mL a 5 mL)
const cDP3teor = (k: "ACF" | "CAF") => teor(k).dp1 / FD_DP1_DP3;

// Curvas ilustrativas (áreas en mAU·s)
const M1 = 0.0256; // pendiente de R_a(λ1) para ACF (ppm⁻¹)
const M2 = 0.112; // pendiente de R_a(λ2) para CAF (ppm⁻¹)
const DEV1 = [0.008, -0.006, 0.004, -0.003, 0.002];
const DEV2 = [-0.012, 0.009, -0.005, 0.006, -0.002];
const AAB1 = [10120, 9940, 10060, 9980, 10090];
const AAB2 = [2610, 2580, 2630, 2570, 2600];
const aACF = CURVA.ACF.map((c, i) => Math.round(M1 * c * (1 + DEV1[i]) * AAB1[i]));
const aCAF = CURVA.CAF.map((c, i) => Math.round(M2 * c * (1 + DEV2[i]) * AAB2[i]));
const ra1 = aACF.map((a, i) => a / AAB1[i]);
const ra2 = aCAF.map((a, i) => a / AAB2[i]);
const fit1 = linfit(CURVA.ACF, ra1);
const fit2 = linfit(CURVA.CAF, ra2);

// muestra problema (concentración «verdadera» en DP3 ligeramente bajo lo teórico)
const trueACF = 98.6;
const trueCAF = 12.7;
const mAAB1 = 10040;
const mAAB2 = 2590;
const mAACF = Math.round(M1 * trueACF * 1.003 * mAAB1);
const mACAF = Math.round(M2 * trueCAF * 0.996 * mAAB2);
const mRa1 = mAACF / mAAB1;
const mRa2 = mACAF / mAAB2;
const cACF = (mRa1 - fit1.b) / fit1.m;
const cCAF = (mRa2 - fit2.b) / fit2.m;
const mgBase = (c: number) => (c * FD_DP1_DP3 * 50) / 1000; // mg del activo en el polvo pesado
const labelPct = (c: number, k: "ACF" | "CAF") => (c / cDP3teor(k)) * 100;
const mgTab = (c: number) => (mgBase(c) / mPolvo) * mProm;

// SST ilustrativo (columna supuesta de 150 mm; t₀ = 2,00 min a 0,5 mL/min)
const L_COL = 150; // mm (supuesto: anota el real)
const T0 = 2.0;
const SST = {
  acf: { tR: [4.21, 4.22, 4.21], w: [0.3, 0.31, 0.3], area: [25_610, 25_340, 25_790], T: [1.12, 1.15, 1.11] },
  caf: { tR: [6.02, 6.03, 6.02], w: [0.4, 0.41, 0.4], area: [28_980, 29_310, 29_120], T: [1.05, 1.06, 1.04] },
};
const nPT = (t: number, w: number) => 16 * (t / w) ** 2;

// ───────────────────────────── secciones ─────────────────────────────

const preparacion: string[] = [
  "#### 1. Preparación de las soluciones (todo se calcula antes de pesar)",
  "",
  "**Interpretación.** Cada solución es una dilución: la **cantidad de soluto no cambia** al agregar disolvente, solo su concentración. Por eso en todo el procedimiento se usa C₁·V₁ = C₂·V₂ y, para concentraciones de masa/volumen, **1 mg/mL = 1000 µg/mL = 1000 ppm** (1 ppm = 1 µg/mL = 1 mg/L en agua diluida).",
  "",
  "**Fase móvil y mezcla de disolventes.**",
  "",
  ...table(["Solución", "Composición", "Para 1 L (fase móvil A)", "Para 600 mL de mezcla de disolventes (MD, 80:20)"], [
    ["A (80 %)", "Agua destilada – ácido acético glacial 99:1", "990 mL de agua + **10 mL** de ácido acético glacial (agua filtrada por 0,45 µm)", "600 mL × 0,80 = **480 mL** de A"],
    ["B (20 %)", "Metanol", "metanol grado HPLC (fase móvil)", "600 mL × 0,20 = **120 mL** de metanol grado reactivo"],
  ]),
  "",
  "(Las proporciones 99:1 y 80:20 son **v/v**; 99 + 1 = 100 partes, 80 + 20 = 100 partes. La tabla 2 de la guía trae las «Cantidad (mL)» en blanco: son 480 y 120 mL si se prepara el volumen completo.)",
  "",
  "**Soluciones madre (balón de 25 mL aforado con MD).** C = m ÷ V. Si el patrón no es 100 % puro, multiplica por la pureza (C = m × pureza ÷ V).",
  "",
  ...table(["Solución", "Masa pesada", "Cálculo", "Concentración"], [
    ["SEA (acetaminofén)", "12,5 mg", "12,5 mg ÷ 25 mL = 0,5 mg/mL → × 1000 µg/mg", `**${f(cStock("ACF"), 0)} µg/mL** (ppm)`],
    ["SEC (cafeína)", "2,5 mg", "2,5 mg ÷ 25 mL = 0,1 mg/mL → × 1000 µg/mg", `**${f(cStock("CAF"), 0)} µg/mL** (ppm)`],
    ["SAB (ácido benzoico, EI)", "15 mg", "15 mg ÷ 25 mL = 0,6 mg/mL → × 1000 µg/mg", `**${f(cStock("AB"), 0)} µg/mL** (ppm)`],
  ]),
  "",
  "(El «mg» se cancela con el «mg» del factor de conversión 1000 µg/mg y el «mL» queda en el denominador: µg/mL.) **Con el peso REAL que marque la balanza recalcula la concentración**: si pesas 12,6 mg, SEA = 504 ppm y las alícuotas cambian.",
  "",
  "**Curva de calibración: 5 balones de 5 mL, cada uno con los tres compuestos.** Alícuota: V_ali = C_final × V_final ÷ C_madre; el «ppm» se cancela y queda mL.",
  "",
  ...fx("V_{ali} = #{C_{final} × V_{final}|C_{madre}}", "C_{AB,punto} = #{C_{SAB} × V_{SAB}|V_{final}}"),
  "",
  ...table(["Punto", "ACF final (ppm)", "Alícuota SEA (mL)", "CAF final (ppm)", "Alícuota SEC (mL)", "Alícuota SAB (mL)", "AB final (ppm)", "V final (mL)"], CURVA.ACF.map((c, i) => [`STD ${i + 1}`, f(c, 0), f(aliACF[i], 2), f(CURVA.CAF[i], 1), f(aliCAF[i], 2), f(CURVA.vAB, 1), f(cAB, 0), f(CURVA.vF, 0)])),
  "",
  `Ejemplo STD 3: ACF = (100 ppm × 5 mL) ÷ ${f(cStock("ACF"), 0)} ppm = **${f(aliACF[2], 2)} mL**; CAF = (10 × 5) ÷ ${f(cStock("CAF"), 0)} = **${f(aliCAF[2], 2)} mL**; AB = (${f(cStock("AB"), 0)} ppm × 0,5 mL) ÷ 5 mL = **${f(cAB, 0)} ppm**. Volumen de alícuotas del STD 5: ${f(aliACF[4], 2)} + ${f(aliCAF[4], 2)} + 0,5 = ${f(aliACF[4] + aliCAF[4] + 0.5, 2)} mL < 5 mL: cabe y se afora con MD.`,
  "",
  "> **Ojo.** La guía dice «medir las alícuotas con **bureta**»: una alícuota de 0,10 mL (STD 1 de cafeína) con una bureta tiene una incertidumbre relativa muy grande (la lectura de una bureta de 50 mL se estima a ±0,02–0,05 mL, es decir 20–50 % de 0,10 mL). Pregunta si ese punto se hace con micropipeta o con una dilución intermedia de la madre.",
  "",
  "**Muestra problema (Dolex Forte, según la guía: 500 mg de acetaminofén + 65 mg de cafeína por tableta).** Se pesan 3 tabletas por separado → peso promedio; se pulveriza y se pesa una porción **equivalente a 250 mg de ACF** (= 32,5 mg de CAF): m_polvo = (250 ÷ 500) × peso promedio.",
  "",
  ...table(["Dato", "Cálculo", "Valor"], [
    ["Peso promedio de la tableta", `(${PESOS.map((p) => f(p, 1)).join(" + ")}) ÷ 3`, `**${f(mProm, 2)} mg**`],
    ["Polvo a pesar (≈ 250 mg de ACF)", `(250 mg ÷ 500 mg/tab) × ${f(mProm, 2)} mg`, `**${f(0.5 * mProm, 1)} mg** (se pesa lo más cercano: ${f(mPolvo, 1)} mg)`],
    ["ACF realmente pesado (de lo declarado)", `${f(mPolvo, 1)} ÷ ${f(mProm, 2)} × 500 mg`, `**${f(teor("ACF").mgPolvo, 1)} mg**`],
    ["DP1 (50 mL; 10 mL MeOH + ultrasonido + MD)", `${f(teor("ACF").mgPolvo, 1)} mg ÷ 50 mL × 1000 µg/mg`, `ACF **${f(teor("ACF").dp1, 0)} ppm**; CAF **${f(teor("CAF").dp1, 0)} ppm**`],
    ["DP2 (1 mL de DP1 filtrada → balón de 10 mL)", "factor 10", `ACF ${f(teor("ACF").dp1 / 10, 0)} ppm; CAF ${f(teor("CAF").dp1 / 10, 1)} ppm`],
    ["DP3 (1 mL de DP2 + 0,5 mL de SAB → balón de 5 mL)", "factor 5", `**ACF ${f(cDP3teor("ACF"), 1)} ppm; CAF ${f(cDP3teor("CAF"), 1)} ppm; AB ${f(cAB, 0)} ppm**`],
  ]),
  "",
  `**Por qué esas diluciones.** El diseño hace que, si la tableta cumple lo declarado, el ACF de DP3 caiga cerca del **STD 3 (100 ppm)** y la CAF cerca de **13 ppm**, dentro del rango de la curva (2–20 ppm) y entre los puntos STD 3 y STD 4: se **interpola** (nunca se extrapola) y el EI está en la misma concentración (${f(cAB, 0)} ppm) que en los estándares. Factor total DP1 → DP3 = 10 × 5 = **${FD_DP1_DP3}**.`,
];

const fichasRows: string[] = [
  "| ![Estructura del acetaminofén](/molecules/acetaminofen.png) | **Acetaminofén (paracetamol)** · C₈H₉NO₂ · **PM 151,16 g/mol** · CAS 103-90-2 <br> **Qué es:** analgésico/antipirético; anillo aromático con un –OH fenólico y una amida. <br> **Datos clave:** pKa ≈ **9,5** (fenol; neutro a pH ≈ 3) · log P ≈ 0,5 · solubilidad en agua ≈ 14 g/L (20 °C) · **λ máx. ≈ 243–249 nm**. <br> **En esta práctica:** analito 1 (se mide en **λ₁**). |",
  "| ![Estructura de la cafeína](/molecules/cafeina.png) | **Cafeína** · C₈H₁₀N₄O₂ · **PM 194,19 g/mol** · CAS 58-08-2 <br> **Qué es:** xantina (alcaloide); base muy débil, **neutra** en la fase móvil ácida. <br> **Datos clave:** pKa del ácido conjugado ≈ 0,6 · log P ≈ −0,1 · solubilidad en agua ≈ 20 g/L (20 °C) · **λ máx. ≈ 273 nm**. <br> **En esta práctica:** analito 2 (se mide en **λ₂**). |",
  "| ![Estructura del ácido benzoico](/molecules/acido-benzoico.svg) | **Ácido benzoico** · C₇H₆O₂ · **PM 122,12 g/mol** · CAS 65-85-0 <br> **Qué es:** ácido carboxílico aromático (conservante); no está en la tableta. <br> **Datos clave:** pKa ≈ **4,2** (con el ácido acético al 1 %, pH ≈ 3, está **protonado**, neutro y más retenido) · log P ≈ 1,9 · solubilidad en agua ≈ 3,4 g/L (25 °C) · máx. UV ≈ 230 nm (banda débil ≈ 273 nm). <br> **En esta práctica:** **estándar interno (EI)**: se mide en λ₁ y en λ₂. |",
  "| ![Estructura del ácido acético](/molecules/acido-acetico.png) | **Ácido acético glacial** · C₂H₄O₂ · **PM 60,05 g/mol** · pKa 4,76 <br> **En esta práctica:** acidifica la fase móvil (1 % → pH ≈ 3) para que el ácido benzoico quede **sin ionizar** y su retención sea reproducible. **Corrosivo:** guantes y campana. |",
];

const desarrollo = [
  "#### En una frase",
  "",
  "Vas a comprobar cómo **tres condiciones cromatográficas** (flujo, temperatura y gradiente) cambian la calidad de la separación de **acetaminofén y cafeína**, a confirmar que cada pico es **un solo compuesto** (pureza con el detector de arreglo de diodos) y a cuantificar ambos fármacos en **tabletas comerciales** usando **ácido benzoico como estándar interno**.",
  "",
  "> **Analogía — dos viajeros con equipaje.** La fase móvil es una cinta transportadora de agua y metanol; la columna es un pasillo cubierto con cinta pegajosa (C18, aceitosa). Los compuestos **más afines al aceite** (menos polares) se quedan más tiempo pegados al pasillo y salen después; los más afines al agua salen primero. Subir el metanol es como aflojar la cinta: todos pasan más rápido.",
  "",
  "#### Ojo con la guía: cosas que hay que aclarar",
  "",
  "- **Referencias cruzadas con errata:** la nota de la Tabla 3 dice «con tres inyecciones del punto 3 … complete la **tabla 9**», pero la idoneidad va en la **Tabla 8** (la 9 es la pureza de pico); y la sección 3.3 manda registrar la pureza «bajo las condiciones … de la **tabla 3**», cuando las condiciones están en la **Tabla 4**.",
  "- **Concentración de cafeína del STD 1:** la guía imprime **2,0 ppm**; los otros puntos siguen 10:1 con el acetaminofén (5, 10, 15, 20 ppm). Por esa relación se esperaría **2,5 ppm**: confirma el valor. Con 2,0 ppm la alícuota es 0,10 mL; con 2,5 ppm, 0,125 mL.",
  "- **Alícuotas con bureta:** una alícuota de 0,10–0,25 mL con bureta es poco exacta (ver más abajo): confirma si se permite micropipeta.",
  "- **«% Acetaminofén / % Cafeína en tabletas»:** puede ser **% de lo declarado** (500 mg y 65 mg por tableta) o **% p/p del polvo**; aquí se calculan ambos. Confirma cuál pide el docente.",
  "- **Gradiente de la Tabla 7:** vuelve a 80/20 en el minuto 5 y no indica tiempo de **reequilibrio**; con una columna de volumen muerto grande puede hacer falta equilibrar 5–10 volúmenes de columna antes de la siguiente inyección. La tabla del Ensayo C dice «0,5 (gradiente 1)»: hay un solo gradiente.",
  "- **Columna y detector:** la Tabla 5 pide que **tú** anotes columna (fase, dimensiones, tamaño de partícula), volumen de inyección, λ₁ y λ₂. Los cálculos de HETP y de t₀ necesitan esos datos.",
  "- **Composición de la tableta** (500 mg ACF + 65 mg CAF) es la que da la guía; verifícala en el empaque del lote que uses. Verifica también con un **blanco de excipientes** que la tableta **no contenga ácido benzoico/benzoato** (algunos excipientes lo traen), porque entonces no serviría como EI.",
  "",
  "#### Fichas de las moléculas y reactivos de esta práctica",
  "",
  "Estructuras dibujadas para la app; constantes de referencia (PubChem/farmacopeas). Varían con la fuente y la temperatura: **verifícalas en la SDS**.",
  "",
  "| Estructura | Ficha |",
  "| --- | --- |",
  ...fichasRows,
  "",
  "**Metanol:** PM 32,04 g/mol; límite de corte UV ≈ 205 nm (por eso sirve para detectar a 243 y 273 nm); inflamable y tóxico. Grado **HPLC** para la fase móvil; grado reactivo basta para la mezcla de disolventes.",
  "",
  "#### Cómo funciona un HPLC-DAD en una vuelta",
  "",
  "1. **Bombas y mezclador:** impulsan la fase móvil a un caudal fijo (0,5 mL/min) mezclando A y B en la proporción pedida (isocrático 80:20 o gradiente).",
  "2. **Inyector:** introduce **5 µL** de muestra en el flujo.",
  "3. **Columna (en un horno a 45 °C o 25 °C):** fase **inversa** (apolar, normalmente C18) con fase móvil polar. El mecanismo es **reparto/adsorción hidrofóbica**: más afín al C18 = más retenido.",
  "4. **Detector de arreglo de diodos (DAD):** mide el **espectro UV completo** en cada instante, no solo una λ. Con él se extraen cromatogramas a **λ₁ (acetaminofén, ≈ 243–249 nm)** y **λ₂ (cafeína, ≈ 273 nm)** y se evalúa la **pureza de pico**.",
  "5. **Cromatograma:** t_R en el eje x, absorbancia en el y; el **área** es proporcional a la cantidad.",
  "",
  "**Orden de salida esperado en fase inversa:** acetaminofén → cafeína → ácido benzoico (de la más polar a la más retenida; a pH ≈ 3 el benzoico está protonado y es el más afín al C18). **Confírmalo con tus cromatogramas y con los espectros del DAD**; el orden exacto depende de la columna.",
  "",
  ...preparacion,
  "",
  "#### Ensayo A, B y C — la idoneidad del sistema bajo tres cambios",
  "",
  "**Interpretación.** Con el **STD 3** (100 ppm de ACF, 10 ppm de CAF y 60 ppm de AB) se comparan cuatro condiciones: la **base** (0,5 mL/min, 45 °C, isocrático 80:20; con **3 inyecciones** para promedio y %RSD) y tres variaciones: **A** (flujo 0,2 mL/min), **B** (temperatura 25 °C) y **C** (gradiente). Para cada una se calculan los parámetros de la Tabla 8 (asimetría, HETP, N, R_s, k′, α, áreas).",
  "",
  ...fx("N = 16 #{t_{R}|W}^{2}", "H = #{L|N}", "k′ = #{t_{R} − t_{0}|t_{0}}", "α = #{k′_{2}|k′_{1}}", "R_{s} = #{2(t_{R2} − t_{R1})|W_{1} + W_{2}}"),
  "",
  `*Ejemplo ilustrativo de la corrida base* (columna supuesta de ${L_COL} mm; t₀ = ${f(T0, 2)} min a 0,5 mL/min → V₀ = 1,00 mL):`,
  "",
  ...table(["Inyección", "ACF t_R", "ACF W", "ACF N", "ACF H (mm)", "ACF T", "CAF t_R", "CAF W", "CAF N", "CAF T", "R_s (ACF–CAF)"], [0, 1, 2].map((i) => [
    String(i + 1), f(SST.acf.tR[i], 2), f(SST.acf.w[i], 2), f(nPT(SST.acf.tR[i], SST.acf.w[i]), 0), f(L_COL / nPT(SST.acf.tR[i], SST.acf.w[i]), 4), f(SST.acf.T[i], 2),
    f(SST.caf.tR[i], 2), f(SST.caf.w[i], 2), f(nPT(SST.caf.tR[i], SST.caf.w[i]), 0), f(SST.caf.T[i], 2), f((2 * (SST.caf.tR[i] - SST.acf.tR[i])) / (SST.acf.w[i] + SST.caf.w[i]), 2),
  ])),
  "",
  `Ejemplo (ACF, inyección 1): N = 16 × (${f(SST.acf.tR[0], 2)} ÷ ${f(SST.acf.w[0], 2)})² = **${f(nPT(SST.acf.tR[0], SST.acf.w[0]), 0)}**; H = ${L_COL} mm ÷ ${f(nPT(SST.acf.tR[0], SST.acf.w[0]), 0)} = **${f(L_COL / nPT(SST.acf.tR[0], SST.acf.w[0]), 4)} mm** (≈ ${f((L_COL / nPT(SST.acf.tR[0], SST.acf.w[0])) * 1000, 0)} µm); k′ = (${f(SST.acf.tR[0], 2)} − ${f(T0, 2)}) ÷ ${f(T0, 2)} = **${f((SST.acf.tR[0] - T0) / T0, 2)}**; k′(CAF) = **${f((SST.caf.tR[0] - T0) / T0, 2)}** → α = ${f((SST.caf.tR[0] - T0) / (SST.acf.tR[0] - T0), 2)}. Áreas ACF: %RSD = **${f(cv(SST.acf.area), 2)} %**; CAF: **${f(cv(SST.caf.area), 2)} %**.`,
  "",
  "**Criterios típicos (USP ⟨621⟩):** %RSD de áreas ≤ 2,0 % (con 5 réplicas; con 3 es indicativo), T ≤ 2,0, R_s ≥ 2,0 entre el pico de interés y el vecino, N alto (la monografía fija el mínimo) [verificar en la monografía vigente].",
  "",
  "**Ensayo A — flujo 0,2 mL/min (en vez de 0,5).** El tiempo que una molécula pasa en la columna es **V ÷ F**: con menos flujo todo tarda más. Y como el DAD es un detector sensible a la **concentración**, el área crece porque el pico pasa más tiempo por la celda:",
  "",
  ...fx("t_{R} = #{V_{R}|F}", "A = #{K · m_{inj}|F}", "H = A + #{B|u} + C·u"),
  "",
  `*Predicción numérica* (la base de arriba): 0,5 ÷ 0,2 = **2,5** → t₀ = ${f(T0 * 2.5, 2)} min; t_R(ACF) = ${f(SST.acf.tR[0] * 2.5, 2)} min; t_R(CAF) = ${f(SST.caf.tR[0] * 2.5, 2)} min; las **áreas** suben ≈ ×2,5 (la masa inyectada no cambia, pero el flujo es 2,5 veces menor); el **ancho** W sube también ≈ ×2,5 (con N parecido), así que la **altura** del pico queda casi igual. **k′ y α no cambian** (dependen de la química, no del flujo): lo que cambia es el tiempo. **HETP:** la curva de van Deemter (H = A + B/u + C·u) tiene un mínimo; a flujos **por debajo** de ese óptimo domina la difusión longitudinal (B/u) y H **sube**: tu flujo de 0,2 mL/min probablemente esté a la izquierda del mínimo para una columna de 4,6 mm y más cerca para una de 2,1–3,0 mm. Compara con tus datos.`,
  "",
  "**Ensayo B — temperatura 25 °C (en vez de 45 °C).** A menor temperatura la fase móvil es **más viscosa** (la presión sube) y los compuestos se retienen **más**. La dependencia de k′ con T sigue la ecuación de van 't Hoff:",
  "",
  ...fx("ln k′ = −#{ΔH°|R·T} + #{ΔS°|R} + ln φ", "ln #{k′_{25}|k′_{45}} = −#{ΔH°|R}(#{1|T_{25}} − #{1|T_{45}})"),
  "",
  `*Predicción:* para ΔH° ≈ −15 kJ/mol (valor típico en fase inversa), T₂₅ = 298,15 K y T₄₅ = 318,15 K: ln(k′₂₅ ÷ k′₄₅) = (15 000 J/mol ÷ 8,314 J/mol·K) × (1/298,15 − 1/318,15) K⁻¹ = **${f((15000 / 8.314) * (1 / 298.15 - 1 / 318.15), 3)}** → k′ ×**${f(Math.exp((15000 / 8.314) * (1 / 298.15 - 1 / 318.15)), 2)}** (≈ +${f((Math.exp((15000 / 8.314) * (1 / 298.15 - 1 / 318.15)) - 1) * 100, 0)} %; regla práctica ≈ 1–2 % de k′ por °C). Con t₀ casi igual, los t_R suben; la **eficiencia (N)** suele **bajar** un poco a 25 °C (la difusión es más lenta y la transferencia de masa peor: sube el término C·u) y el **pico se ensancha**; la **resolución** puede subir o bajar según cómo cambie α.`,
  "",
  "**Ensayo C — gradiente (Tabla 7: 20 → 50 → 80 → 20 % de B en 0, 2, 4, 5 min).** El gradiente va **aumentando el metanol** mientras corre; así los compuestos retenidos se despegan antes y salen **más finos y más rápido**. En fase inversa log k′ baja casi linealmente con la fracción de orgánico φ:",
  "",
  ...fx("log k′ = log k′_{w} − S·φ"),
  "",
  `*Predicción:* con S ≈ 3 (valor típico de moléculas pequeñas), pasar de φ = 0,20 a φ = 0,50 baja log k′ en 3 × 0,30 = 0,90 → k′ ÷ **${f(Math.pow(10, 0.9), 1)}**. El ácido benzoico, que en isocrático sale tarde y ancho, aquí sale agrupado y estrecho. Por eso con gradiente: **menores t_R, picos más estrechos, mejor altura**; pero el cálculo de k′ ya no es único (cambia la fase móvil durante la corrida: se usa un k* promedio) y N «por tangentes» deja de ser comparable con el isocrático; en gradiente se prefiere hablar de **resolución** y **capacidad de picos**. Y hay que **reequilibrar** la columna al volver a 80/20.`,
  "",
  ...table(["Variación", "t_R", "Área", "Ancho / altura", "k′ y α", "N / HETP", "R_s"], [
    ["A · flujo 0,2 mL/min", "↑ ×2,5", "↑ ×2,5 (A ∝ 1/F)", "W ↑ ×2,5; altura ≈ igual", "sin cambio", "H puede ↑ (B/u)", "≈ igual o algo mejor"],
    ["B · 25 °C", "↑ (≈ +30–50 %)", "≈ igual", "picos algo más anchos", "k′ ↑; α puede cambiar", "N ↓ (peor transferencia de masa)", "depende de α"],
    ["C · gradiente", "↓ (sobre todo el AB)", "≈ igual (altura ↑)", "picos más finos", "k′ no es único", "no comparable con isocrático", "se mantiene o mejora; el AB sale mucho antes"],
  ]),
  "",
  "#### Pureza de pico con el DAD (Tabla 9)",
  "",
  "**Interpretación.** Una señal con un solo máximo puede esconder **dos compuestos que salen juntos** (coelución). El DAD guarda un espectro en cada punto del pico; si el pico es **puro**, el espectro de la subida, del ápice y de la bajada es **el mismo** (solo cambia la intensidad). Se mide con el **ángulo espectral** entre dos espectros tomados como vectores:",
  "",
  ...fx("cos θ = #{a · b|‖a‖ · ‖b‖}"),
  "",
  `*Ejemplo ilustrativo (4 longitudes de onda):* a = (0,20; 0,80; 1,00; 0,30) y b = (0,21; 0,79; 1,00; 0,31): a·b = ${f(0.2 * 0.21 + 0.8 * 0.79 + 1 * 1 + 0.3 * 0.31, 4)}; ‖a‖ = ${f(Math.sqrt(0.04 + 0.64 + 1 + 0.09), 4)}; ‖b‖ = ${f(Math.sqrt(0.0441 + 0.6241 + 1 + 0.0961), 4)} → cos θ = **${f((0.2 * 0.21 + 0.8 * 0.79 + 1 + 0.3 * 0.31) / (Math.sqrt(1.77) * Math.sqrt(1.7643)), 5)}** → θ ≈ **${f((Math.acos((0.2 * 0.21 + 0.8 * 0.79 + 1 + 0.3 * 0.31) / (Math.sqrt(1.77) * Math.sqrt(1.7643))) * 180) / Math.PI, 2)}°**. Un θ cercano a 0 indica espectros iguales.`,
  "",
  "**Cómo se reporta.** Los programas dan un **ángulo (o factor) de pureza** y un **umbral** calculado a partir del ruido: si el ángulo de pureza es **menor que el umbral**, el pico es espectralmente homogéneo; si es mayor, hay una impureza o coelución (el nombre exacto de los índices depende del software: anótalos como los muestre el tuyo). Para el **ácido benzoico** y el acetaminofén, el espectro de cada pico también sirve para **identificar**: se compara con el patrón en la biblioteca.",
  "",
  "**Límites.** La pureza espectral no detecta una impureza con espectro casi idéntico al del analito ni una de absorción muy baja a esa λ; por eso se usa junto con la resolución y el t_R.",
  "",
  "#### Parte cuantitativa: estándar interno en HPLC",
  "",
  "**Interpretación.** El **ácido benzoico** está en **la misma concentración (60 ppm)** en los cinco estándares y en la muestra (DP3). Se mide su área a **λ₁** (para normalizar el acetaminofén) y a **λ₂** (para normalizar la cafeína): dos cocientes, dos curvas.",
  "",
  ...fx("R_{a,1} = #{A_{ACF}(λ_{1})|A_{AB}(λ_{1})}", "R_{a,2} = #{A_{CAF}(λ_{2})|A_{AB}(λ_{2})}", "R_{a} = m·C + b"),
  "",
  `**Qué corrige el EI y qué no.** Como el ácido benzoico se agrega en el **último** paso (DP3), corrige la variación del **volumen inyectado**, de la **evaporación** del solvente del vial y de la **deriva del detector**; **no** corrige pérdidas anteriores (extracción incompleta, filtrado). Por eso la extracción con ultrasonido debe hacerse con cuidado.`,
  "",
  "**Curva a λ₁ (acetaminofén; áreas en mAU·s, datos ilustrativos).**",
  "",
  ...table(["Punto", "C_ACF (ppm)", "A_ACF (λ₁)", "A_AB (λ₁)", "R_a,1"], CURVA.ACF.map((c, i) => [`STD ${i + 1}`, f(c, 0), f(aACF[i], 0), f(AAB1[i], 0), f(ra1[i], 4)])),
  "",
  `x̄ = ${f(fit1.xm, 0)} ppm; ȳ = ${f(fit1.ym, 4)}; Σ(x − x̄)² = ${f(fit1.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(fit1.sxy, 2)}. **m₁** = ${f(fit1.sxy, 2)} ÷ ${f(fit1.sxx, 0)} = **${sci(fit1.m, 3)} ppm⁻¹**; **b₁** = ${f(fit1.b, 4)}; **R² = ${f(fit1.r2, 5)}**.`,
  "",
  "**Curva a λ₂ (cafeína).**",
  "",
  ...table(["Punto", "C_CAF (ppm)", "A_CAF (λ₂)", "A_AB (λ₂)", "R_a,2"], CURVA.CAF.map((c, i) => [`STD ${i + 1}`, f(c, 1), f(aCAF[i], 0), f(AAB2[i], 0), f(ra2[i], 4)])),
  "",
  `**m₂** = **${sci(fit2.m, 3)} ppm⁻¹**; **b₂** = ${f(fit2.b, 4)}; **R² = ${f(fit2.r2, 5)}**. *Nota:* el ácido benzoico absorbe poco a 273 nm, su área A_AB(λ₂) es pequeña y su ruido relativo mayor: la curva de cafeína suele ser **menos precisa** que la del acetaminofén. Compara los %RSD.`,
  "",
  `**Muestra problema (DP3).** A_ACF = ${f(mAACF, 0)}, A_AB(λ₁) = ${f(mAAB1, 0)} → R_a,1 = ${f(mRa1, 4)} → C = (R_a − b) ÷ m = (${f(mRa1, 4)} ${fit1.b < 0 ? "+" : "−"} ${f(Math.abs(fit1.b), 4)}) ÷ ${sci(fit1.m, 3)} = **${f(cACF, 1)} ppm**. A_CAF = ${f(mACAF, 0)}, A_AB(λ₂) = ${f(mAAB2, 0)} → R_a,2 = ${f(mRa2, 4)} → C = **${f(cCAF, 2)} ppm**.`,
  "",
  `**De DP3 a la tableta (deshacer las diluciones).** mg del activo en el polvo pesado = C_DP3 × (factor DP1→DP3 = ${FD_DP1_DP3}) × V_DP1 (50 mL) ÷ 1000 µg/mg. Para el acetaminofén: ${f(cACF, 1)} × ${FD_DP1_DP3} × 50 ÷ 1000 = **${f(mgBase(cACF), 1)} mg**. Eso estaba en ${f(mPolvo, 1)} mg de polvo → por tableta (${f(mProm, 2)} mg): ${f(mgBase(cACF), 1)} ÷ ${f(mPolvo, 1)} × ${f(mProm, 2)} = **${f(mgTab(cACF), 1)} mg/tableta**.`,
  "",
  ...table(["Resultado", "Acetaminofén", "Cafeína"], [
    ["C en DP3 (hallada)", `${f(cACF, 1)} ppm`, `${f(cCAF, 2)} ppm`],
    ["C en DP3 (teórica según lo pesado)", `${f(cDP3teor("ACF"), 1)} ppm`, `${f(cDP3teor("CAF"), 2)} ppm`],
    ["**% de lo declarado** = hallada ÷ teórica × 100", `**${f(labelPct(cACF, "ACF"), 1)} %**`, `**${f(labelPct(cCAF, "CAF"), 1)} %**`],
    ["mg por tableta hallados", `${f(mgTab(cACF), 1)} mg (declarado 500 mg)`, `${f((mgBase(cCAF) / mPolvo) * mProm, 1)} mg (declarado 65 mg)`],
    ["% p/p en el polvo", `${f((mgBase(cACF) / mPolvo) * 100, 2)} %`, `${f((mgBase(cCAF) / mPolvo) * 100, 2)} %`],
  ]),
  "",
  "**Conclusión.** Ambos activos quedan entre el 97 y el 99 % de lo declarado. Las tabletas de acetaminofén suelen exigir **90–110 %** de lo declarado [verificar en la monografía USP vigente]; este resultado cumple. La cuantificación es válida porque la muestra **cae dentro del rango** de la curva y porque el EI no está en la tableta.",
  "",
  "**Comportamiento teórico esperado y su sustento.**",
  "",
  ...table(["Qué deberías ver", "Por qué"], [
    ["Orden ACF → CAF → AB en fase inversa", "Polaridad: lo menos afín al C18 sale antes; el AB protonado (pH ≈ 3) es el más retenido."],
    ["Área del EI casi constante entre estándares (%RSD de pocos %)", "Misma cantidad de AB (60 ppm) en cada vial."],
    ["R_a lineal con C; R² ≥ 0,998 en λ₁ y algo menor en λ₂", "Ley de Beer–Lambert (señal ∝ concentración) y menor señal del AB a 273 nm."],
    ["Flujo 0,2: t_R ×2,5 y áreas ×2,5; k′ y α iguales", "t_R = V_R ÷ F; A = K·m ÷ F para un detector de concentración."],
    ["25 °C: t_R y k′ mayores, N menor", "van 't Hoff (ΔH° < 0) y mayor viscosidad/difusión más lenta."],
    ["Gradiente: picos más finos y rápidos", "log k′ cae al subir φ; los compuestos tardíos se «aceleran»."],
    ["Espectros del ápice y de los flancos idénticos (pico puro)", "Un solo compuesto en el pico; ángulo de pureza < umbral."],
    ["% de lo declarado en 90–110 %", "Criterio habitual de farmacopea para el ensayo de tabletas [verificar]."],
  ]),
  "",
  "#### Qué debe quedar en tu informe",
  "",
  "- Cálculos de **fase móvil, mezcla de disolventes, madres y alícuotas** (con los pesos reales y sus concentraciones corregidas).",
  "- Tabla 5 (λ₁, λ₂, columna, volumen de inyección), Tabla 8 (idoneidad: base con 3 inyecciones + ensayos A, B y C), Tabla 9 (pureza de pico) y Tabla 10 (áreas y cocientes de los 5 estándares y la muestra).",
  "- Cromatogramas a λ₁ y λ₂ con los picos identificados y los espectros del DAD de cada pico.",
  "- Ecuaciones de las dos curvas (λ₁ y λ₂), coeficientes de correlación, % de acetaminofén y de cafeína en las tabletas (**de lo declarado y p/p**).",
  "- Discusión: efecto de flujo, temperatura y gradiente sobre k′, α, N, R_s y área; papel del estándar interno y de qué errores corrige; pureza de pico; comparación con el criterio de la monografía.",
].join("\n");

const procedure = [
  "#### 1. Preparación de soluciones",
  "1. Preparar **1 L de fase móvil A** (agua destilada filtrada por 0,45 µm : ácido acético glacial, 99:1) y tener metanol grado HPLC como fase B; rotular los botellones; desgasificar según el equipo.",
  "2. Preparar **600 mL de mezcla de disolventes (MD)**: 480 mL de A + 120 mL de metanol grado reactivo (80:20).",
  "3. **SEA:** pesar 12,5 mg de acetaminofén, pasar a balón de 25 mL y aforar con MD. **SEC:** 2,5 mg de cafeína en balón de 25 mL con MD. **SAB:** 15 mg de ácido benzoico en balón de 25 mL con MD. Anotar el peso real y la concentración real (mg/mL).",
  "",
  "#### 2. Curva de calibración",
  "1. Calcular las alícuotas de SEA y SEC y la concentración final de AB (0,5 mL de SAB en 5 mL) para los 5 puntos de la Tabla 3.",
  "2. Medir las alícuotas, añadir **0,5 mL de SAB** a cada balón y aforar a **5 mL con MD**. Cada solución contiene los tres compuestos.",
  "",
  "#### 3. Muestra problema",
  "1. Pesar **3 tabletas** de Dolex Forte por separado, calcular el peso promedio y pulverizar hasta polvo homogéneo.",
  "2. Pesar una porción **equivalente a 250 mg de acetaminofén y 32,5 mg de cafeína**; pasar a balón de 50 mL, agregar 10 mL de metanol (RA), **ultrasonido 10 min** y completar con MD → **DP1**.",
  "3. Filtrar 3 mL de DP1 por cartucho de 0,45 µm; tomar **1 mL** (pipeta aforada) a balón de 10 mL y aforar con MD → **DP2**.",
  "4. Tomar **1 mL de DP2** (pipeta aforada) y **0,5 mL de SAB** y llevar a balón de 5 mL con MD → **DP3**.",
  "5. Filtrar 1 mL de DP3 (0,45 µm) directamente al vial de HPLC y rotular «MP#» (muestra problema – número de grupo).",
  "",
  "#### 4. Práctica cualitativa: idoneidad del sistema (STD 3)",
  "1. Configurar el sistema (Tabla 4: **0,5 mL/min, 5 µL, 45 °C, fase móvil A:B 80:20**) y completar la Tabla 5 (λ₁, λ₂, columna, volumen de inyección).",
  "2. Inyectar **3 veces el STD 3** en las condiciones base y calcular los parámetros de la Tabla 8 (asimetría, HETP, N, R_s, k′, α y áreas; promedio y %RSD).",
  "3. **Ensayo A:** repetir con flujo **0,2 mL/min** (45 °C, isocrático 80:20). **Ensayo B:** **25 °C** (0,5 mL/min, isocrático). **Ensayo C:** **gradiente** de la Tabla 7 (0,5 mL/min, 45 °C). Anotar observaciones y calcular los parámetros de cada uno.",
  "4. Registrar la **pureza de pico** del STD 3 (acetaminofén a λ₁, cafeína a λ₂ y ácido benzoico) en la Tabla 9.",
  "",
  "#### 5. Práctica cuantitativa",
  "1. Inyectar los **5 estándares** y la muestra **MP#** en las condiciones de la Tabla 4.",
  "2. Registrar en la Tabla 10 las áreas de ACF, CAF y AB (a λ₁ y a λ₂) y los **cocientes** de áreas.",
  "3. Obtener la ecuación y el coeficiente de correlación a **λ₁** y a **λ₂** y calcular el **% de acetaminofén y de cafeína** en las tabletas.",
].join("\n");

const equations: FormulaContent[] = [
  { name: "Dilución (conservación del soluto)", expression: "C_{1} · V_{1} = C_{2} · V_{2}", variables: "C = concentración (ppm = µg/mL) · V = volumen (mL)", description: "Sirve para alícuotas, DP2 y DP3. Las ppm y los mL se cancelan al despejar." },
  { name: "Alícuota de la madre para un punto de la curva", expression: "V_{ali} = #{C_{final} × V_{final}|C_{madre}}", variables: "C_{final} = concentración del punto (ppm) · V_{final} = 5 mL · C_{madre} = concentración REAL de la madre (ppm)", description: "El resultado queda en mL." },
  { name: "Concentración de una madre pesada", expression: "C = #{m × pureza|V}", variables: "m = masa pesada (mg) · V = volumen del balón (mL) · C en mg/mL (× 1000 = µg/mL = ppm)", description: "Con el peso real, no el nominal." },
  { name: "Relación de áreas con estándar interno", expression: "R_{a,1} = #{A_{ACF}(λ_{1})|A_{AB}(λ_{1})}\nR_{a,2} = #{A_{CAF}(λ_{2})|A_{AB}(λ_{2})}", variables: "AB = ácido benzoico (EI) · cada cociente usa el área del EI a la MISMA longitud de onda que el analito", description: "Cancela variaciones de inyección y de detector." },
  { name: "Curva de calibración e interpolación", expression: "R_{a} = m·C + b\nC_{DP3} = #{R_{a} − b|m}", variables: "m = pendiente (ppm⁻¹) · b = intercepto · C en ppm (µg/mL)", description: "Una curva por analito (λ₁ para ACF, λ₂ para CAF)." },
  { name: "Del extracto DP3 al polvo pesado", expression: "m_{activo} = #{C_{DP3} × FD × V_{DP1}|1000}", variables: "C_{DP3} = ppm hallada · FD = 10 × 5 = 50 (DP1→DP3) · V_{DP1} = 50 mL · m_{activo} en mg del polvo pesado", description: "El 1000 convierte µg a mg." },
  { name: "Contenido por tableta y % de lo declarado", expression: "m_{tab} = #{m_{activo}|m_{polvo}} × m_{prom}\n%decl = #{C_{hallada}|C_{teórica}} × 100", variables: "m_{prom} = peso promedio de la tableta · C_{teórica} = C_{DP3} esperada según lo pesado y lo declarado", description: "Ambas formas dan el mismo %." },
  ...EQ_SST.filter((e) => ["Factor de retención", "Selectividad", "Platos teóricos (NPT)", "Altura equivalente a un plato teórico (HETP)", "Resolución (USP)", "Factor de asimetría (USP)"].includes(e.name)),
  { name: "Efecto del flujo sobre el tiempo y el área", expression: "t_{R} = #{V_{R}|F}\nA = #{K · m_{inj}|F}", variables: "V_{R} = volumen de retención · F = caudal · K = constante del detector · m_{inj} = masa inyectada", description: "Para un detector de concentración (UV/DAD): menos flujo → más tiempo y más área." },
  { name: "Van Deemter", expression: "H = A + #{B|u} + C·u", variables: "u = velocidad lineal de la fase móvil (∝ flujo) · A = caminos múltiples · B = difusión longitudinal · C = transferencia de masa", description: "El mínimo de H marca el flujo óptimo." },
  { name: "Retención vs. temperatura (van 't Hoff)", expression: "ln k′ = −#{ΔH°|R·T} + #{ΔS°|R} + ln φ", variables: "ΔH° = entalpía de transferencia (negativa) · R = 8,314 J/mol·K · T en K · φ = relación de fases", description: "Si la temperatura baja, k′ sube." },
  { name: "Retención vs. fracción de orgánico", expression: "log k′ = log k′_{w} − S·φ", variables: "φ = fracción de metanol (0–1) · S ≈ 3–4 en moléculas pequeñas · k′_{w} = k′ en agua pura", description: "Explica por qué el gradiente acorta los tiempos." },
  { name: "Ángulo espectral (pureza de pico)", expression: "cos θ = #{a · b|‖a‖ · ‖b‖}", variables: "a, b = espectros UV (vectores) de dos puntos del mismo pico", description: "θ ≈ 0 → espectros iguales → pico puro (comparar con el umbral del software)." },
];

const dataRequested = [
  "**Preparación:** pesos reales de acetaminofén, cafeína y ácido benzoico (mg), concentración real de SEA, SEC y SAB (mg/mL), composición de la fase móvil y de la MD (mL), alícuotas de la Tabla 3 y concentración final de ácido benzoico.",
  "**Muestra:** peso de las 3 tabletas (mg) y promedio, peso del polvo (mg), y las diluciones DP1, DP2 y DP3.",
  "**Tabla 5:** λ₁ (máx. del acetaminofén), λ₂ (máx. de la cafeína), columna (fase, dimensiones, partícula) y volumen de inyección.",
  "**Tabla 8 (idoneidad del STD 3):** asimetría, HETP, N, R_s, k′, α y áreas para ACF y CAF en las 3 inyecciones base (con promedio y %RSD) y en los Ensayos A, B y C (con sus observaciones).",
  "**Tabla 9:** pureza de pico de acetaminofén (λ₁), cafeína (λ₂) y ácido benzoico.",
  "**Tabla 10:** áreas de ACF, CAF y AB (λ₁ y λ₂) y cocientes de los STD 1–5 y de MP#.",
  "**Cuantificación:** ecuación de la curva y coeficiente de correlación a λ₁ y a λ₂; % de acetaminofén y de cafeína en las tabletas.",
];

const keyPoints = [
  "**Equipo y método:** HPLC con detector de **arreglo de diodos (DAD)**, fase inversa; **0,5 mL/min, 5 µL, 45 °C**, fase móvil A:B **80:20** (A = agua–ácido acético 99:1; B = metanol).",
  "**Estándar interno: ácido benzoico** a **60 ppm** (0,5 mL de SAB en 5 mL) en estándares y muestra; se mide a **λ₁ y λ₂**.",
  "**Curva de 5 puntos** en balones de 5 mL: acetaminofén **25–200 ppm** y cafeína **2–20 ppm** (alícuotas de SEA = 500 ppm y SEC = 100 ppm).",
  "**Muestra:** 3 tabletas de Dolex Forte → polvo equivalente a 250 mg de ACF → DP1 (50 mL) → DP2 (÷10) → DP3 (÷5 + EI): ACF ≈ **100 ppm**, CAF ≈ **13 ppm**.",
  "**Idoneidad con el STD 3:** 3 inyecciones base + **Ensayo A (0,2 mL/min)**, **B (25 °C)** y **C (gradiente)**; calcula asimetría, HETP, N, R_s, k′, α y áreas.",
  "**Pureza de pico** del STD 3 con los espectros del DAD (Tabla 9).",
  "**Cuantificación:** dos curvas (λ₁ para ACF y λ₂ para CAF) con R_a = A_analito ÷ A_AB a la misma λ; **corrige las diluciones** (factor DP1→DP3 = 50) y reporta % de lo declarado y p/p.",
  "**Seguridad:** metanol (tóxico e inflamable) y ácido acético glacial (corrosivo): campana, guantes y gafas; filtra y desgasifica la fase móvil; residuos orgánicos al recipiente de solventes.",
];

const studyTopics = [
  "HPLC en fase inversa: mecanismo de retención, polaridad, fuerza eluotrópica del metanol y efecto de la fracción de orgánico (log k′ vs. φ).",
  "Detector de arreglo de diodos: espectro por punto, selección de λ, pureza de pico y ángulo espectral.",
  "Parámetros de idoneidad (USP ⟨621⟩): N, HETP, T, R_s, k′, α y %RSD; criterios de aceptación.",
  "Ecuación de van Deemter y efecto del flujo; efecto de la temperatura (van 't Hoff, viscosidad).",
  "Elución isocrática vs. gradiente: capacidad de picos, reequilibrio y tiempo de retraso del gradiente.",
  "Estándar interno: criterios de elección (ácido benzoico) y qué errores corrige según el paso donde se agrega.",
  "Preparación de soluciones y diluciones seriadas; factores de dilución y trazabilidad de las alícuotas (bureta vs. micropipeta).",
  "Ensayo de tabletas de acetaminofén y cafeína en farmacopea: criterio de aceptación y sistema cromatográfico.",
];

// ───────────────────────────── quiz y ejercicios ─────────────────────────────

const quiz: ExerciseContent[] = [
  {
    question: "Pesas **12,6 mg** de acetaminofén (pureza 100 %) para SEA y lo llevas a 25 mL. ¿Cuál es su concentración real en ppm y cuántos mL de SEA necesitas ahora para el punto STD 2 (50 ppm en 5 mL)?",
    solution: [
      "**Interpretación.** La concentración se calcula con el peso **real**, no con el nominal de la guía.",
      "",
      `**Factor de conversión.** C = 12,6 mg ÷ 25 mL = 0,504 mg/mL → × 1000 µg/mg = **${f(504, 0)} µg/mL (ppm)** (el mg se cancela con el del factor).`,
      "",
      `**Alícuota.** V = (50 ppm × 5 mL) ÷ 504 ppm = **${f((50 * 5) / 504, 3)} mL** (las ppm se cancelan). Con 0,50 mL pipeteados la concentración real del punto sería 504 × 0,50 ÷ 5 = **${f((504 * 0.5) / 5, 1)} ppm**, no 50.`,
      "",
      "**Conclusión.** Reporta siempre la concentración **real** de cada estándar (la que usarás en la curva), aunque la nominal sea 50 ppm.",
    ].join("\n"),
  },
  {
    question: "Con SEC = 100 ppm, ¿qué alícuota (mL) se necesita para 2,0 ppm en 5 mL, y qué incertidumbre relativa tiene si la medida con una bureta se lee a ±0,02 mL? ¿Qué alternativa propones?",
    solution: [
      "**Interpretación.** V = C_final × V_final ÷ C_madre.",
      "",
      `**Cálculo.** (2,0 ppm × 5 mL) ÷ 100 ppm = **${f((2 * 5) / 100, 2)} mL**. Incertidumbre relativa = 0,02 mL ÷ 0,10 mL × 100 = **${f((0.02 / 0.1) * 100, 0)} %** (mL ÷ mL: sin unidades).`,
      "",
      "**Conclusión.** Un 20 % de incertidumbre en el primer punto de la cafeína hace que ese punto de la curva sea poco confiable. Alternativas: usar micropipeta, o preparar una **dilución intermedia** de SEC (p. ej. 1:10 → 10 ppm) y tomar 1,0 mL para obtener 2,0 ppm en 5 mL, con una alícuota fácil de medir.",
    ].join("\n"),
  },
  {
    question: `Con el peso promedio de tableta ${f(mProm, 2)} mg, ¿cuánto polvo pesas para tener 250 mg de acetaminofén? Si realmente pesaste ${f(mPolvo, 1)} mg, ¿qué concentración **teórica** de acetaminofén y de cafeína debería haber en DP3?`,
    solution: [
      "**Interpretación.** Una tableta (500 mg de ACF y 65 mg de CAF) pesa ≈ 780 mg; la porción de polvo es proporcional.",
      "",
      `**Polvo a pesar.** (250 mg ÷ 500 mg/tab) × ${f(mProm, 2)} mg/tab = **${f(0.5 * mProm, 1)} mg** (mg/tab se cancela).`,
      "",
      `**Lo realmente pesado.** ${f(mPolvo, 1)} ÷ ${f(mProm, 2)} = ${f(fracTab, 5)} tabletas → ACF = ${f(fracTab, 5)} × 500 = **${f(teor("ACF").mgPolvo, 2)} mg**; CAF = ${f(fracTab, 5)} × 65 = **${f(teor("CAF").mgPolvo, 2)} mg**.`,
      "",
      `**Hasta DP3.** DP1: ${f(teor("ACF").mgPolvo, 2)} mg ÷ 50 mL × 1000 = ${f(teor("ACF").dp1, 0)} ppm. ÷10 (DP2) ÷5 (DP3) = **${f(cDP3teor("ACF"), 2)} ppm de ACF** y **${f(cDP3teor("CAF"), 2)} ppm de CAF**.`,
      "",
      "**Conclusión.** El diseño pone el ACF cerca del STD 3 (100 ppm) y la CAF entre STD 3 y STD 4: la muestra se **interpola** dentro de la curva.",
    ].join("\n"),
  },
  {
    question: "En las condiciones base el acetaminofén sale a t_R = 4,21 min con t₀ = 2,00 min (0,5 mL/min). Si bajas el flujo a **0,2 mL/min**, ¿cuánto valdrán t₀, t_R y k′? ¿Y el área, si el detector es de concentración?",
    solution: [
      "**Interpretación.** El tiempo es volumen ÷ flujo: V₀ = t₀ × F = 2,00 min × 0,5 mL/min = 1,00 mL (el min se cancela).",
      "",
      `**Cálculo.** F = 0,2 → t₀ = 1,00 mL ÷ 0,2 mL/min = **${f(5, 2)} min**. Factor 0,5 ÷ 0,2 = **2,5**: t_R = 4,21 × 2,5 = **${f(4.21 * 2.5, 2)} min**. k′ = (${f(4.21 * 2.5, 2)} − 5,00) ÷ 5,00 = **${f((4.21 * 2.5 - 5) / 5, 2)}**, igual que antes (${f((4.21 - 2) / 2, 2)}).`,
      "",
      "**Área.** A = K·m ÷ F → ×2,5 (la masa inyectada es la misma pero cada elemento de volumen pasa 2,5 veces más tiempo por la celda).",
      "",
      "**Conclusión.** Menos flujo = más tiempo y más área, pero **no** más selectividad: k′ y α dependen de la química, no del flujo.",
    ].join("\n"),
  },
  {
    question: "¿Por qué la corrida a **25 °C** da retenciones mayores que a 45 °C? Estima el cambio de k′ con ΔH° = −12 kJ/mol.",
    solution: [
      "**Interpretación.** Pasar del disolvente a la fase estacionaria es **exotérmico** (ΔH° < 0): al enfriar, el equilibrio se desplaza hacia la fase estacionaria y k′ aumenta (van 't Hoff). Además la fase móvil es más viscosa.",
      "",
      `**Cálculo.** ln(k′₂₅ ÷ k′₄₅) = (12 000 ÷ 8,314) × (1/298,15 − 1/318,15) = 1443,4 × 2,1085 × 10⁻⁴ = **${f((12000 / 8.314) * (1 / 298.15 - 1 / 318.15), 3)}** → factor **${f(Math.exp((12000 / 8.314) * (1 / 298.15 - 1 / 318.15)), 2)}** (≈ +${f((Math.exp((12000 / 8.314) * (1 / 298.15 - 1 / 318.15)) - 1) * 100, 0)} %). (K⁻¹ × J/mol·K ÷ J/mol: adimensional.)`,
      "",
      "**Conclusión.** A 25 °C todos los picos salen más tarde y algo más anchos (peor transferencia de masa); la presión sube por la viscosidad.",
    ].join("\n"),
  },
  {
    question: "El ácido benzoico se agrega en el último paso (DP3). ¿Qué errores corrige como estándar interno y cuáles no? Si la extracción con ultrasonido recupera solo 90 % del acetaminofén, ¿cómo se ve en el resultado?",
    solution: [
      "**Interpretación.** El EI solo corrige los errores que ocurren **después** de agregarlo y que afectan por igual a analito y EI.",
      "",
      "**Sí corrige:** variación del volumen inyectado, evaporación del solvente del vial, deriva de sensibilidad del detector.",
      "",
      "**No corrige:** pérdidas anteriores a DP3 (extracción incompleta, adsorción en el filtro, error al aforar DP1 o DP2), porque el EI no estaba ahí.",
      "",
      "**Cálculo.** Con 90 % de recuperación, C_DP3 sale 0,90 × teórica: p. ej. 0,90 × 100,2 = **90,2 ppm** → resultado **≈ 90 % de lo declarado**, y el EI no lo detecta.",
      "",
      "**Conclusión.** La recuperación se comprueba aparte (ensayo de recuperación) o agregando el EI al inicio de la preparación.",
    ].join("\n"),
  },
  {
    question: "El software reporta para el pico de la cafeína un ángulo de pureza **mayor** que el umbral. ¿Qué significa y qué harías?",
    solution: [
      "**Interpretación.** Los espectros del ápice y de los flancos no coinciden dentro del ruido: el pico **no es espectralmente homogéneo**.",
      "",
      "**Posibles causas:** coelución con otro compuesto (excipiente, impureza), saturación del detector (absorbancia muy alta), línea base inestable o ruido alto.",
      "",
      "**Qué hacer:** comparar el espectro del pico con el del patrón; revisar si la absorbancia máxima es < 1 UA; inyectar un blanco de excipientes; cambiar la selectividad (gradiente, metanol → acetonitrilo, pH) para separar el pico.",
      "",
      "**Conclusión.** Un ángulo mayor que el umbral **no** es una conclusión definitiva sobre la presencia de una impureza; es una alarma que obliga a verificar. Con un pico impuro, el área sobreestima el analito.",
    ].join("\n"),
  },
  {
    question: "¿Por qué al pasar de isocrático a **gradiente** disminuye el tiempo de retención del ácido benzoico y su pico sale más fino? ¿Qué cuidado hay que tener entre inyecciones?",
    solution: [
      "**Interpretación.** El gradiente **aumenta la fracción de metanol (φ)** durante la corrida: log k′ = log k′_w − S·φ, así que k′ del compuesto más retenido cae mucho mientras viaja.",
      "",
      `**Cálculo.** Con S ≈ 3, subir φ de 0,20 a 0,50 baja log k′ en 0,90 → k′ ÷ ${f(Math.pow(10, 0.9), 1)}; a 0,80 la caída es de 1,8 unidades → k′ ÷ ${f(Math.pow(10, 1.8), 0)}.`,
      "",
      "**Conclusión.** El frente de la banda recibe antes la fase fuerte que su cola, por lo que la banda se **comprime** y el pico sale fino. Entre inyecciones hay que **reequilibrar** la columna con la fase inicial (80/20) varios volúmenes de columna; si no, el t_R de la siguiente corrida cambia.",
    ].join("\n"),
  },
];

const exam: ExerciseContent[] = [
  {
    question: [
      "**Curva de acetaminofén a λ₁ y cuantificación en tabletas.** Estándares con ácido benzoico a 60 ppm:",
      "",
      ...table(["Punto", "C_ACF (ppm)", "A_ACF", "A_AB (λ₁)"], CURVA.ACF.map((c, i) => [`STD ${i + 1}`, f(c, 0), f(aACF[i], 0), f(AAB1[i], 0)])),
      "",
      `La muestra DP3 dio A_ACF = ${f(mAACF, 0)} y A_AB(λ₁) = ${f(mAAB1, 0)}. Se pesaron ${f(mPolvo, 1)} mg de polvo (peso promedio de tableta ${f(mProm, 2)} mg; declarado 500 mg ACF/tableta; DP1 de 50 mL; DP1→DP2 1:10; DP2→DP3 1:5). Calcula (a) R_a, (b) la recta, (c) C en DP3, (d) mg por tableta y (e) el % de lo declarado.`,
    ].join("\n"),
    solution: [
      `**(a) R_a = A_ACF ÷ A_AB:** ${CURVA.ACF.map((_, i) => `**${f(ra1[i], 4)}**`).join(" · ")} (mAU·s ÷ mAU·s: sin unidades).`,
      "",
      `**(b) Recta.** x̄ = ${f(fit1.xm, 0)}; ȳ = ${f(fit1.ym, 4)}; Σ(x − x̄)² = ${f(fit1.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(fit1.sxy, 2)}. **m** = **${sci(fit1.m, 3)} ppm⁻¹**; **b** = **${f(fit1.b, 4)}**; R² = ${f(fit1.r2, 5)}.`,
      "",
      `**(c) Muestra.** R_a = ${f(mAACF, 0)} ÷ ${f(mAAB1, 0)} = ${f(mRa1, 4)}; C = (${f(mRa1, 4)} ${fit1.b < 0 ? "+" : "−"} ${f(Math.abs(fit1.b), 4)}) ÷ ${sci(fit1.m, 3)} = **${f(cACF, 1)} ppm**.`,
      "",
      `**(d) Por tableta.** m_activo = ${f(cACF, 1)} × 50 × 50 ÷ 1000 = **${f(mgBase(cACF), 1)} mg** en ${f(mPolvo, 1)} mg de polvo → ${f(mgBase(cACF), 1)} ÷ ${f(mPolvo, 1)} × ${f(mProm, 2)} = **${f(mgTab(cACF), 1)} mg/tableta**.`,
      "",
      `**(e) % de lo declarado.** Teórica en DP3 = (${f(mPolvo, 1)} ÷ ${f(mProm, 2)} × 500) ÷ 50 mL × 1000 ÷ 50 = ${f(cDP3teor("ACF"), 1)} ppm → ${f(cACF, 1)} ÷ ${f(cDP3teor("ACF"), 1)} × 100 = **${f(labelPct(cACF, "ACF"), 1)} %** (= ${f(mgTab(cACF), 1)} ÷ 500).`,
      "",
      `**Conclusión.** Está dentro del criterio habitual de 90–110 % [verificar la monografía]; la muestra cae dentro del rango (100 ppm ≈ STD 3), así que se interpoló.`,
    ].join("\n"),
  },
  {
    question: `**Idoneidad del sistema.** En la corrida base (columna de ${L_COL} mm, t₀ = ${f(T0, 2)} min) el acetaminofén dio t_R = ${f(SST.acf.tR[0], 2)} min con W = ${f(SST.acf.w[0], 2)} min y la cafeína t_R = ${f(SST.caf.tR[0], 2)} min con W = ${f(SST.caf.w[0], 2)} min. En el Ensayo A (0,2 mL/min) todos los tiempos se multiplican por 2,5 y los anchos también. Calcula N, HETP, k′, α y R_s en ambos casos y concluye.`,
    solution: [
      `**Base.** N(ACF) = 16 × (${f(SST.acf.tR[0], 2)} ÷ ${f(SST.acf.w[0], 2)})² = **${f(nPT(SST.acf.tR[0], SST.acf.w[0]), 0)}**; N(CAF) = 16 × (${f(SST.caf.tR[0], 2)} ÷ ${f(SST.caf.w[0], 2)})² = **${f(nPT(SST.caf.tR[0], SST.caf.w[0]), 0)}**. H(ACF) = ${L_COL} ÷ ${f(nPT(SST.acf.tR[0], SST.acf.w[0]), 0)} = **${f(L_COL / nPT(SST.acf.tR[0], SST.acf.w[0]), 4)} mm**.`,
      "",
      `k′(ACF) = (${f(SST.acf.tR[0], 2)} − 2,00) ÷ 2,00 = **${f((SST.acf.tR[0] - T0) / T0, 2)}**; k′(CAF) = **${f((SST.caf.tR[0] - T0) / T0, 2)}**; α = k′(CAF) ÷ k′(ACF) = ${f((SST.caf.tR[0] - T0) / T0, 2)} ÷ ${f((SST.acf.tR[0] - T0) / T0, 2)} = **${f((SST.caf.tR[0] - T0) / (SST.acf.tR[0] - T0), 2)}**. R_s = 2 × (${f(SST.caf.tR[0], 2)} − ${f(SST.acf.tR[0], 2)}) ÷ (${f(SST.acf.w[0], 2)} + ${f(SST.caf.w[0], 2)}) = **${f((2 * (SST.caf.tR[0] - SST.acf.tR[0])) / (SST.acf.w[0] + SST.caf.w[0]), 2)}**.`,
      "",
      `**Ensayo A.** t_R(ACF) = ${f(SST.acf.tR[0] * 2.5, 2)} min, W = ${f(SST.acf.w[0] * 2.5, 3)} min, t₀ = ${f(T0 * 2.5, 2)} min; t_R(CAF) = ${f(SST.caf.tR[0] * 2.5, 2)} min, W = ${f(SST.caf.w[0] * 2.5, 2)} min. N = 16 × (${f(SST.acf.tR[0] * 2.5, 2)} ÷ ${f(SST.acf.w[0] * 2.5, 3)})² = **${f(nPT(SST.acf.tR[0] * 2.5, SST.acf.w[0] * 2.5), 0)}** (**igual**: los factores se cancelan); k′ y α **iguales**; R_s = 2 × (${f(SST.caf.tR[0] * 2.5, 2)} − ${f(SST.acf.tR[0] * 2.5, 2)}) ÷ (${f(SST.acf.w[0] * 2.5, 3)} + ${f(SST.caf.w[0] * 2.5, 2)}) = **${f((2 * (SST.caf.tR[0] - SST.acf.tR[0]) * 2.5) / ((SST.acf.w[0] + SST.caf.w[0]) * 2.5), 2)}** (**igual**).`,
      "",
      "**Conclusión.** Si el ancho crece en la misma proporción que el tiempo, N, k′, α y R_s no cambian: lo único que cambia es el **tiempo** (×2,5) y el **área** (×2,5). Si en tu experimento N o H cambian, el efecto es de difusión (van Deemter), no del simple escalado.",
    ].join("\n"),
  },
  {
    question: "**Preparación.** (a) ¿Cuántos mL de agua y de ácido acético glacial para 1 L de fase móvil A (99:1)? (b) ¿Cuántos mL de A y de metanol para 600 mL de MD 80:20? (c) Calcula las alícuotas de SEA (500 ppm) y SEC (100 ppm) para el punto STD 4 (150 ppm ACF y 15 ppm CAF en 5 mL) y la concentración final de AB si se toman 0,5 mL de SAB (600 ppm).",
    solution: [
      "**(a)** 99:1 → 99 + 1 = 100 partes: agua = 1000 × 0,99 = **990 mL**; ácido acético = 1000 × 0,01 = **10 mL**.",
      "",
      "**(b)** 80:20 → A = 600 × 0,80 = **480 mL**; metanol = 600 × 0,20 = **120 mL**.",
      "",
      `**(c)** V_ACF = (150 ppm × 5 mL) ÷ 500 ppm = **${f(aliACF[3], 2)} mL**; V_CAF = (15 × 5) ÷ 100 = **${f(aliCAF[3], 2)} mL**; AB = (600 ppm × 0,5 mL) ÷ 5 mL = **${f(cAB, 0)} ppm**. Volumen total tomado = ${f(aliACF[3], 2)} + ${f(aliCAF[3], 2)} + 0,5 = ${f(aliACF[3] + aliCAF[3] + 0.5, 2)} mL < 5 mL → se afora con MD.`,
      "",
      "**Conclusión.** En cada punto debe quedar la misma cantidad de EI (60 ppm); lo que cambia entre estándares es solo la concentración de los analitos.",
    ].join("\n"),
  },
];

// ───────────────────────────── práctica ─────────────────────────────

export const aifLabPracticesModuloIIIHPLC: LabPracticeContent[] = [
  {
    number: 9,
    labModule: "Módulo III",
    title: "Práctica cuali-cuantitativa por HPLC-DAD: acetaminofén y cafeína en tabletas con ácido benzoico como estándar interno (idoneidad del sistema y pureza de pico)",
    moduleSlug: "hplc-gc",
    fundamento:
      "En un **HPLC con detector de arreglo de diodos (DAD)** se separan **acetaminofén, cafeína y ácido benzoico** (estándar interno) en fase inversa (fase móvil agua–ácido acético 99:1 / metanol 80:20). La práctica tiene dos partes: **cualitativa**, donde con el punto 3 de la curva se evalúa cómo **cambian el flujo (0,2 mL/min), la temperatura (25 °C) y el modo de elución (gradiente)** los parámetros de idoneidad (asimetría, HETP, N, R_s, k′, α, áreas) y se verifica la **pureza de pico** con los espectros del DAD; y **cuantitativa**, donde con dos curvas de **estándar interno** (λ₁ para acetaminofén y λ₂ para cafeína) se determina el **contenido de ambos en tabletas de Dolex Forte** y se expresa como % de lo declarado.",
    desarrollo,
    keyPoints,
    procedure,
    flowcharts: [
      {
        title: "Secuencia de la práctica",
        definition: [
          "flowchart TD",
          '  A["Preparar fase movil A y B y la mezcla de disolventes"] --> B["Pesar y aforar SEA SEC y SAB"]',
          '  B --> C["Calcular alicuotas y preparar 5 estandares con EI a 60 ppm"]',
          '  C --> D["Preparar la muestra: DP1 DP2 y DP3 con EI"]',
          '  D --> E["Idoneidad: 3 inyecciones del STD 3 en condiciones base"]',
          '  E --> F["Ensayos A flujo 0,2 y B 25 C y C gradiente"]',
          '  F --> G["Pureza de pico con los espectros del DAD"]',
          '  G --> H["Inyectar 5 estandares y la muestra"]',
          '  H --> I["Curvas Ra vs C a lambda 1 y lambda 2"]',
          '  I --> J["Deshacer diluciones y calcular porcentaje de lo declarado"]',
        ].join("\n"),
      },
    ],
    equations,
    dataRequested,
    studyTopics,
    quizQuestions: quiz,
    examExercises: exam,
  },
];

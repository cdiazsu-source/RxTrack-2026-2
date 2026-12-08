import type { ExerciseContent, FormulaContent } from "./_schema";

/**
 * AIF · Módulo III — piezas comunes de las Prácticas 2 a 9.
 *
 * Las guías de las Prácticas 2 a 8 (GC) comparten ensayos (micropipetas, idoneidad
 * del sistema, split, normalización de áreas) y solo cambian el analito, el estándar
 * interno y el método de cuantificación (estándar interno, externo o adición de
 * estándar). Aquí viven los helpers y las secciones comunes; `aif-modulo3-gc.ts`
 * arma cada práctica y `aif-modulo3-hplc.ts` la Práctica 9 (HPLC-DAD).
 *
 * Los NÚMEROS de los ejemplos son ILUSTRATIVOS (muestran el método) y se calculan
 * en código, así que las tablas siempre cuadran con sus fórmulas. Tus datos reales
 * salen de tu medición.
 */

// ───────────────────────────── helpers numéricos ─────────────────────────────

/** Número con coma decimal; agrupa de a tres con espacio desde 5 dígitos enteros. */
export function f(x: number, d = 2): string {
  const s = Math.abs(x).toFixed(d);
  let [i, dec] = s.split(".");
  if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const neg = x < 0 && Number(s) !== 0;
  return (neg ? "−" : "") + i + (dec ? "," + dec : "");
}

/** Notación científica corta: 1,63 × 10⁻³ (exponente en superíndices Unicode). */
export function sci(x: number, d = 2): string {
  if (x === 0) return "0";
  const exp = Math.floor(Math.log10(Math.abs(x)));
  const man = x / Math.pow(10, exp);
  const sup: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  const e = String(exp).split("").map((c) => sup[c]).join("");
  return `${f(man, d)} × 10${e}`;
}

export const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
export const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};
export const cv = (a: number[]) => (sd(a) / mean(a)) * 100;

/** Regresión lineal por mínimos cuadrados y = m·x + b. */
export function linfit(x: number[], y: number[]) {
  const n = x.length;
  const xm = mean(x);
  const ym = mean(y);
  const sxx = x.reduce((s, v) => s + (v - xm) ** 2, 0);
  const sxy = x.reduce((s, v, i) => s + (v - xm) * (y[i] - ym), 0);
  const syy = y.reduce((s, v) => s + (v - ym) ** 2, 0);
  const m = sxy / sxx;
  const b = ym - m * xm;
  const r2 = (sxy * sxy) / (sxx * syy);
  return { n, xm, ym, sxx, sxy, syy, m, b, r2 };
}

/** Bloque ```formula con las líneas dadas. */
export const fx = (...lines: string[]): string[] => ["```formula", ...lines, "```"];

/** Tabla Markdown. */
export function table(head: string[], rows: string[][]): string[] {
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)];
}

// ───────────────────────────── compuestos ─────────────────────────────

export interface Comp {
  key: "benceno" | "tolueno" | "acetato";
  nombre: string;
  formula: string;
  pm: number;
  rho: number; // g/mL a 20 °C
  pe: number; // °C
  vp: string;
  sol: string;
  cas: string;
  img: string;
  clase: string;
  que: string;
  nC?: number;
}

export const BENCENO: Comp = {
  key: "benceno", nombre: "Benceno", formula: "C₆H₆", pm: 78.11, rho: 0.8765, pe: 80.1, vp: "≈ 95 mmHg (25 °C)", sol: "≈ 1,8 g/L",
  cas: "71-43-2", img: "benceno.svg", nC: 6,
  clase: "**Clase 1** (solvente a evitar; límite 2 ppm)",
  que: "hidrocarburo aromático; líquido incoloro, muy volátil, **carcinógeno**.",
};
export const TOLUENO: Comp = {
  key: "tolueno", nombre: "Tolueno", formula: "C₇H₈", pm: 92.14, rho: 0.8669, pe: 110.6, vp: "≈ 28 mmHg (25 °C)", sol: "≈ 0,5 g/L",
  cas: "108-88-3", img: "tolueno.svg", nC: 7,
  clase: "**Clase 2** (solvente a limitar; 890 ppm con EDP = 8,9 mg/día)",
  que: "benceno con un grupo metilo; líquido incoloro, volátil, inflamable.",
};
export const ACETATO: Comp = {
  key: "acetato", nombre: "Acetato de etilo", formula: "C₄H₈O₂", pm: 88.11, rho: 0.902, pe: 77.1, vp: "≈ 93 mmHg (25 °C)", sol: "≈ 80 g/L",
  cas: "141-78-6", img: "acetato-etilo.svg",
  clase: "**Clase 3** (baja toxicidad; 5000 ppm)",
  que: "éster; líquido incoloro de olor afrutado, volátil, inflamable.",
};

const C_ATOMIC = 12.011;
/** Fracción en masa de carbono de un hidrocarburo. */
export const wC = (c: Comp) => ((c.nC ?? 0) * C_ATOMIC) / c.pm;
/** Respuesta relativa FID (masa de C por mL de líquido puro) analito ÷ referencia. */
export const rrfVol = (a: Comp, r: Comp) => (a.rho * wC(a)) / (r.rho * wC(r));

export function ficha(c: Comp, rol: string): string {
  const dato = `**Datos clave:** densidad ≈ **${f(c.rho, c.key === "acetato" ? 3 : 4)} g/mL** (20 °C) · p. ebullición ≈ **${f(c.pe, 1)} °C** · presión de vapor ${c.vp} · solubilidad en agua ${c.sol}.`;
  return `| ![Estructura del ${c.nombre.toLowerCase()}](/molecules/${c.img}) | **${c.nombre}** · ${c.formula} · **PM ${f(c.pm, 2)} g/mol** · CAS ${c.cas} <br> **Qué es:** ${c.que} <br> ${dato} <br> **USP ⟨467⟩:** ${c.clase}. <br> **En esta práctica:** ${rol} |`;
}

export function fichas(rows: string[]): string[] {
  return [
    "Estructuras dibujadas para la app; constantes de referencia (PubChem/HSDB/USP). Varían con la fuente y la temperatura: **verifícalas en la SDS** antes de llenar la tabla que te piden.",
    "",
    "| Estructura | Ficha |",
    "| --- | --- |",
    ...rows,
  ];
}

// ───────────────────────────── conversiones útiles ─────────────────────────────

/** µL de madre necesarios: V = C_punto / C_madre × V_final. */
export const vMadre = (cPunto: number, cMadre: number, vFinal = 1000) => (cPunto / cMadre) * vFinal;

// ───────────────────────────── secciones comunes ─────────────────────────────

/** Ensayo I (micropipetas) con un ejemplo de volumen MÍNIMO de la pipeta de bajo volumen. */
export function secMicropipetas(): string[] {
  const rho = 0.99777; // agua a 22 °C
  const mg = [19.9, 19.7, 20.1, 19.6, 19.8, 19.9, 19.5, 19.8, 20.0, 19.7];
  const ul = mg.map((m) => m / rho);
  const prom = mean(ul);
  const s = sd(ul);
  const eabs = prom - 20;
  return [
    "#### Ensayo I — Verificación de la calibración de las micropipetas",
    "",
    "**Interpretación.** Toda la curva se arma con volúmenes medidos con micropipeta. Si la pipeta entrega de más o de menos, **todas** tus concentraciones se corren en el mismo porcentaje y la recta sale «bonita» pero falsa. Se pesa agua porque su densidad se conoce con precisión: **masa → volumen**. (El cálculo con el volumen máximo de la pipeta de alto volumen está desarrollado en la Práctica 1; aquí se muestra el caso más delicado, el **volumen mínimo** de la pipeta de bajo volumen.)",
    "",
    ...fx("V = #{m|ρ}", "E_{abs} = V̄ − V_{nom}", "E_{rel} = #{E_{abs}|V_{nom}} × 100", "%CV = #{s|V̄} × 100"),
    "",
    `*Ejemplo ilustrativo:* pipeta de **20–200 µL** a su **mínimo (20 µL)**, T = 22 °C (ρ del agua = 0,99777 g/mL = 0,99777 mg/µL). Diez pesadas (mg): ${mg.map((m) => f(m, 1)).join(" · ")}.`,
    "",
    ...table(["Cálculo", "Resultado"], [
      ["Cada pesada → µL (m ÷ ρ; el «mg» se cancela con el mg/µL)", `19,9 mg ÷ 0,99777 mg/µL = **${f(19.9 / rho, 2)} µL** (y así las 10)`],
      ["Promedio", `**${f(prom, 2)} µL**`],
      ["Desviación estándar (n − 1)", `**${f(s, 3)} µL**`],
      ["%CV = s ÷ promedio × 100", `${f(s, 3)} µL ÷ ${f(prom, 2)} µL × 100 = **${f((s / prom) * 100, 2)} %**`],
      ["Error absoluto = promedio − nominal", `${f(prom, 2)} − 20 = **${f(eabs, 2)} µL**`],
      ["Error relativo = error absoluto ÷ nominal × 100", `${f(eabs, 2)} µL ÷ 20 µL × 100 = **${f((eabs / 20) * 100, 2)} %**`],
    ]),
    "",
    `**Conclusión.** La pipeta entrega ≈ ${f(Math.abs((eabs / 20) * 100), 1)} % de menos (error **sistemático**) con %CV de ${f((s / prom) * 100, 1)} % (error **aleatorio**). A volúmenes pequeños el error relativo crece, porque el mismo desvío en µL pesa más frente a un volumen nominal menor: por eso se verifican **los dos extremos** y, al diseñar la curva, se evita pipetear menos de 20 µL con la pipeta de bajo volumen. Compara con la tolerancia del fabricante o de **ISO 8655** [verificar el límite exacto de tu pipeta].`,
    "",
    "**Detalles que cambian el resultado:** misma temperatura de agua, balanza y pipeta; tarar el vaso de 25 mL; puntas bien selladas; descargar con la punta pegada a la pared; no calentar la pipeta con la mano.",
  ];
}

export interface SstData {
  analito: Comp;
  otro: Comp; // pico vecino para R y α
  tR: [number, number, number]; // analito
  w: [number, number, number];
  tROtro: number;
  wOtro: number;
  area: [number, number, number];
  tAs: [number, number, number]; // asimetría T por inyección
  t0?: number;
  L?: number; // mm
}

/** Ensayo II: idoneidad del sistema con tres inyecciones. */
export function secSST(d: SstData, titulo = "Ensayo II — Evaluación del sistema de idoneidad (SST)"): string[] {
  const t0 = d.t0 ?? 1.0;
  const L = d.L ?? 30000;
  const N = d.tR.map((t, i) => 16 * (t / d.w[i]) ** 2);
  const H = N.map((n) => L / n);
  const kA = (d.tR[0] - t0) / t0;
  const kO = (d.tROtro - t0) / t0;
  const alpha = Math.max(kA, kO) / Math.min(kA, kO);
  const Rs = (i: number) => (2 * Math.abs(d.tROtro - d.tR[i])) / (d.w[i] + d.wOtro);
  return [
    `#### ${titulo}`,
    "",
    `**Interpretación.** Antes de analizar nada se comprueba que el sistema funciona: picos finos, simétricos, bien separados y repetibles. Inyectas **tres veces** el punto medio de la curva y calculas, para el **EE (${d.analito.nombre.toLowerCase()})**, HETP, asimetría, NPT, R (USP), k′, α y áreas, con promedio y %CV.`,
    "",
    ...fx("N = 16 #{t_{R}|W}^{2}", "H = #{L|N}", "R_{s} = #{2(t_{R2} − t_{R1})|W_{1} + W_{2}}", "k′ = #{t_{R} − t_{0}|t_{0}}", "α = #{k′_{2}|k′_{1}}", "T = #{W_{0,05}|2f}"),
    "",
    `*Ejemplo ilustrativo* (columna de ${f(L / 1000, 0)} m = ${f(L, 0)} mm; t₀ = ${f(t0, 2)} min; ${d.analito.nombre.toLowerCase()} t_R ≈ ${f(d.tR[0], 2)} min y ${d.otro.nombre.toLowerCase()} t_R = ${f(d.tROtro, 2)} min con W = ${f(d.wOtro, 3)} min):`,
    "",
    ...table(["Inyección", "t_R (min)", "W (min)", "N = 16(t_R/W)²", "HETP (mm)", "T", "R_s", "Área (µV·s)"], [
      ...[0, 1, 2].map((i) => [String(i + 1), f(d.tR[i], 2), f(d.w[i], 3), f(N[i], 0), f(H[i], 3), f(d.tAs[i], 2), f(Rs(i), 2), f(d.area[i], 0)]),
      ["**Promedio**", f(mean(d.tR), 2), f(mean(d.w), 3), f(mean(N), 0), f(mean(H), 3), f(mean(d.tAs), 2), f(mean([0, 1, 2].map(Rs)), 2), f(mean(d.area), 0)],
      ["**%CV**", f(cv(d.tR), 2), "—", f(cv(N), 1), f(cv(H), 1), "—", "—", f(cv(d.area), 2)],
    ]),
    "",
    `Ejemplo del cálculo (inyección 1): N = 16 × (${f(d.tR[0], 2)} min ÷ ${f(d.w[0], 3)} min)² = 16 × ${f((d.tR[0] / d.w[0]) ** 2, 1)} = **${f(N[0], 0)}** (los «min» se cancelan: N no tiene unidades). H = ${f(L, 0)} mm ÷ ${f(N[0], 0)} = **${f(H[0], 3)} mm**. k′ = (${f(d.tR[0], 2)} − ${f(t0, 2)}) ÷ ${f(t0, 2)} = **${f(kA, 2)}**; α = ${f(Math.max(kA, kO), 2)} ÷ ${f(Math.min(kA, kO), 2)} = **${f(alpha, 2)}**.`,
    "",
    "**Cómo se lee:** R ≥ 1,5 = línea base entre picos; T entre 0,9 y 1,5 (la USP pide ≤ 2,0); %CV de áreas de 3 inyecciones idealmente ≤ 2 % [verificar el criterio de tu monografía]; k′ entre 1 y 10 = retención útil (ni pegado al frente del disolvente ni eterno).",
    "",
    "**Isotérmico vs. rampa de temperatura (parte del objetivo).** En una corrida **isotérmica** los picos tempranos salen finos y los tardíos se ensanchan (el «problema general de elución»): W crece con t_R, N cae y la altura del pico baja. Con **rampa**, la temperatura sube mientras corre y los compuestos tardíos viajan más rápido: salen más finos, más altos y antes. Por eso con rampa suelen mejorar N (de los picos tardíos), la señal y el tiempo total; a cambio, k′ ya no es único (depende de la rampa) y la línea base puede subir por el sangrado de la columna.",
    "",
    "> **Analogía — la fila del mercado.** Isotérmico es dejar salir a todos al mismo ritmo desde el principio hasta el final: los últimos llegan separados, dispersos y cansados. Con rampa, a media carrera abres un carril rápido: los del final se apuran y llegan agrupados.",
  ];
}

/** Ensayo IV: efecto de la relación de split. */
export function secSplit(an: Comp, a0 = 2_000_000): string[] {
  const S = [10, 20, 50, 100, 200];
  const NPT = [41000, 44500, 46800, 47600, 47900];
  const T = [1.35, 1.22, 1.12, 1.08, 1.07];
  const R = [3.4, 3.7, 3.9, 4.0, 4.0];
  return [
    "#### Ensayo IV — La relación de split y la SST",
    "",
    `**Interpretación.** El split decide **cuánta de la muestra entra a la columna**: S = flujo de venteo ÷ flujo de columna; fracción a la columna = 1 ÷ (1 + S). Se inyecta 1 µL del punto medio con **cinco** relaciones (I–V) y se grafican área, HETP, R, asimetría y NPT contra la relación de split (para el ${an.nombre.toLowerCase()}).`,
    "",
    ...fx("S = #{F_{venteo}|F_{columna}}", "fracción = #{1|1 + S}", "A ≈ #{A_{0}|1 + S}"),
    "",
    `*Ejemplo:* S = 50 → fracción = 1 ÷ 51 = **0,0196** (≈ 2 % de la muestra llega a la columna); S = 10 → 1 ÷ 11 = **0,091** (≈ 9 %). Con A₀ = ${f(a0, 0)} (área hipotética sin split):`,
    "",
    ...table(["Split", "S", "Fracción", "Área ≈ A₀ ÷ (1 + S)", "HETP (mm)", "R", "Asimetría", "NPT"], S.map((s, i) => [
      ["I", "II", "III", "IV", "V"][i], `${s}:1`, f(1 / (1 + s), 4), f(a0 / (1 + s), 0), f(30000 / NPT[i], 3), f(R[i], 1), f(T[i], 2), f(NPT[i], 0),
    ])),
    "",
    "(Tendencia típica; HETP = 30 000 mm ÷ NPT. Los valores de R, T y NPT son ilustrativos: lo que importa es la **forma** de las curvas.)",
    "",
    "- **Área:** cae casi como 1 ÷ (1 + S), porque entra menos muestra. En una gráfica log-log contra S queda casi una recta de pendiente −1.",
    "- **HETP baja y se estabiliza; NPT, R y asimetría mejoran:** con split bajo entra tanta muestra que la columna se **sobrecarga** (picos anchos, con frente o cola); con split alto la banda de entrada es estrecha y el pico sale fino.",
    "- **Costo del split alto:** señales pequeñas → peor relación señal/ruido y peor límite de cuantificación. Se busca el **punto intermedio**: pico fino y simétrico, pero con señal suficiente.",
    "",
    "> **Analogía — la manguera y la llave.** El split es la llave que decide cuánta agua del balde entra a la manguera. Si dejas pasar todo, la manguera se desborda y el chorro sale desparramado; si casi la cierras, el chorro es fino y limpio, pero sale muy poca agua.",
  ];
}

/** Normalización de áreas con ejemplo calculado. */
export function secNormalizacion(an: Comp, extras: { ei?: Comp; nota?: string } = {}): string[] {
  const filas: [string, number][] = [
    ["1", 2150],
    [`2 (${an.nombre.toLowerCase()})`, 118900],
    ...(extras.ei ? ([[`3 (${extras.ei.nombre.toLowerCase()}, EI)`, 100100]] as [string, number][]) : ([["3", 5400]] as [string, number][])),
    ["4", 5400],
    ["5", 1350],
  ];
  const tot = filas.reduce((s, [, a]) => s + a, 0);
  return [
    "#### Normalización de áreas de la muestra",
    "",
    "**Interpretación.** Se toma el cromatograma de la **muestra**, se **excluye el pico del solvente** (acetato de etilo) y cada pico se expresa como fracción del área total.",
    "",
    ...fx("%_{i} = #{A_{i}|Σ A_{j}} × 100"),
    "",
    ...table(["N.° pico", "Área", "%"], [...filas.map(([n, a]) => [n, f(a, 0), f((a / tot) * 100, 2)]), ["**Suma total**", `**${f(tot, 0)}**`, "**100**"]]),
    "",
    `Ejemplo del pico del ${an.nombre.toLowerCase()}: ${f(filas[1][1], 0)} ÷ ${f(tot, 0)} × 100 = **${f((filas[1][1] / tot) * 100, 2)} %** (área ÷ área: el cociente no tiene unidades).`,
    "",
    `**Conclusión y advertencia.** El «porcentaje de ${an.nombre.toLowerCase()}» por normalización responde **«¿qué fracción del área total es ${an.nombre.toLowerCase()}?»**, no «¿cuántos ppm hay?». Solo equivale a una composición real si **todos los compuestos tienen la misma respuesta en el detector** y todos salen de la columna. En FID la respuesta es casi proporcional a la **masa de carbono** que arde, así que el % de área ≈ % **en masa** (no en volumen) para hidrocarburos parecidos; un oxigenado como el acetato de etilo responde menos por gramo.${extras.ei ? " Además **incluye al EI**, que tú agregaste: por eso el valor difiere de los ppm de la curva." : ""}${extras.nota ? " " + extras.nota : ""}`,
  ];
}

/** Resumen corto de la conexión con la USP ⟨467⟩ (el desarrollo completo está en la Práctica 1). */
export function secUSP(an: Comp): string[] {
  const lim =
    an.key === "benceno"
      ? "El **benceno** es Clase 1: se evita y, si es inevitable, el límite es **2 ppm** (carcinógeno)."
      : "El **tolueno** es Clase 2: se limita por una exposición diaria permitida **EDP = 8,9 mg/día**; con la Opción 1 (10 g/día) → 1000 × 8,9 ÷ 10 = **890 ppm** (µg/g).";
  return [
    "#### Conexión con la USP ⟨467⟩ (resumen; el desarrollo completo está en la Práctica 1)",
    "",
    `${lim} El **acetato de etilo** (Clase 3) se acepta hasta 50 mg/día → 5000 ppm (0,5 %).`,
    "",
    "La USP no inyecta líquido: usa **espacio de cabeza (headspace)** con FID, columnas de **dos polaridades** (G43 y G16) para confirmar la identidad (Procedimientos A y B) y, si hace falta cuantificar, **adición de estándar** (Procedimiento C). Tu práctica es la versión didáctica: líquido, un solo tipo de columna y varias formas de calibrar. Confirma la edición vigente del capítulo antes de citar números en un informe.",
  ];
}

// ───────────────────────────── ecuaciones comunes ─────────────────────────────

export const EQ_MICRO: FormulaContent[] = [
  {
    name: "Volumen dispensado por la micropipeta",
    expression: "V = #{m|ρ}",
    variables: "m = masa de agua (mg) · ρ = densidad del agua a la temperatura del lab (mg/µL = g/mL) · V = volumen (µL)",
    description: "Convierte la pesada en volumen. 1 g/mL = 1 mg/µL, por eso mg ÷ (mg/µL) da µL.",
  },
  {
    name: "Error absoluto y relativo de la micropipeta",
    expression: "E_{abs} = V̄ − V_{nom}\nE_{rel} = #{E_{abs}|V_{nom}} × 100",
    variables: "V̄ = volumen promedio (µL) · V_{nom} = volumen nominal (µL) · E_{rel} en %",
    description: "Miden la **exactitud** (error sistemático). Positivo = entrega de más; negativo = de menos.",
  },
  {
    name: "% CV (precisión)",
    expression: "%CV = #{s|x̄} × 100",
    variables: "s = desviación estándar · x̄ = promedio",
    description: "Mide la **repetibilidad** (error aleatorio). Se usa para pesadas, áreas y parámetros de la SST.",
  },
];

export const EQ_SST: FormulaContent[] = [
  {
    name: "Factor de retención",
    expression: "k′ = #{t_{R} − t_{0}|t_{0}}",
    variables: "t_{R} = tiempo de retención · t_{0} = tiempo muerto (compuesto no retenido)",
    description: "Cuántas veces más tiempo pasa el compuesto en la fase estacionaria que en la móvil. Adimensional.",
  },
  {
    name: "Selectividad",
    expression: "α = #{k′_{2}|k′_{1}} = #{t_{R2} − t_{0}|t_{R1} − t_{0}}",
    variables: "1 = pico que sale primero · 2 = pico que sale después",
    description: "Si α = 1 no hay separación posible; a mayor α, más fácil separar.",
  },
  {
    name: "Platos teóricos (NPT)",
    expression: "N = 16 #{t_{R}|W}^{2}   (por tangentes)\nN = 5,54 #{t_{R}|W_{1/2}}^{2}   (a media altura)",
    variables: "W = ancho en la base · W_{1/2} = ancho a media altura (mismas unidades que t_{R})",
    description: "Eficiencia de la columna. A mayor N, picos más finos.",
  },
  {
    name: "Altura equivalente a un plato teórico (HETP)",
    expression: "H = #{L|N}",
    variables: "L = longitud de la columna (mm) · N = platos teóricos",
    description: "A menor H, mejor la columna.",
  },
  {
    name: "Resolución (USP)",
    expression: "R_{s} = #{2(t_{R2} − t_{R1})|W_{1} + W_{2}}",
    variables: "t_{R1}, t_{R2} = tiempos de retención · W_{1}, W_{2} = anchos en la base",
    description: "R ≥ 1,5 = separación a línea base.",
  },
  {
    name: "Factor de asimetría (USP)",
    expression: "T = #{W_{0,05}|2f}",
    variables: "W_{0,05} = ancho del pico al 5 % de su altura · f = distancia del frente del pico al máximo, a esa altura",
    description: "T = 1: simétrico. T > 1: cola. T < 1: frente.",
  },
];

export const EQ_CURVA: FormulaContent[] = [
  {
    name: "Volumen de madre para un punto de la curva",
    expression: "V_{Sm} = #{C_{punto}|C_{Sm}} × V_{final}",
    variables: "C_{punto} = concentración del punto (ppm) · C_{Sm} = concentración de la madre (ppm) · V_{final} = 1000 µL",
    description: "Las ppm se cancelan y el resultado queda en µL. Verifica que cabe en la micropipeta (20–200 o 100–1000 µL).",
  },
  {
    name: "Tiempo de retención relativo y % de error",
    expression: "R_{tr} = #{t_{R,EE}|t_{R,EI}}\n%error = #{R_{tr,M} − R_{tr,ref}|R_{tr,ref}} × 100",
    variables: "M = muestra · ref = patrón · el numerador del error va en valor absoluto. Adimensional. En la guía aparece «Rtr … min»: como es una razón de tiempos, los min se cancelan.",
    description: "Sirve para identificar el pico en la muestra.",
  },
];

export const EQ_NORM: FormulaContent = {
  name: "Normalización de áreas",
  expression: "%_{i} = #{A_{i}|Σ A_{j}} × 100",
  variables: "A_{i} = área del pico i · Σ A_{j} = suma de todas las áreas, sin el solvente",
  description: "Supone la misma respuesta del detector para todos los picos.",
};

export const EQ_SPLIT: FormulaContent = {
  name: "Relación de split",
  expression: "S = #{F_{venteo}|F_{columna}}\nfracción a la columna = #{1|1 + S}",
  variables: "F_{venteo} = flujo que se desecha · F_{columna} = flujo que entra a la columna",
  description: "Un split 50:1 deja pasar ≈ 2 % de la muestra.",
};

export const EQ_IS: FormulaContent[] = [
  {
    name: "Relación de áreas (estándar interno)",
    expression: "R_{a} = #{A_{EE}|A_{EI}}",
    variables: "A_{EE} = área del analito · A_{EI} = área del estándar interno",
    description: "Cancela las variaciones del volumen inyectado.",
  },
  {
    name: "Curva de calibración e interpolación",
    expression: "R_{a} = m·C + b\nC_{muestra} = #{R_{a} − b|m}",
    variables: "m = pendiente (ppm⁻¹) · b = intercepto · C en ppm",
    description: "Se ajusta por mínimos cuadrados; se reporta la ecuación y el coeficiente de correlación.",
  },
  {
    name: "Respuesta relativa teórica en FID",
    expression: "m_{teórica} ≈ #{ρ_{A}·w_{C,A}|ρ_{EI}·w_{C,EI}} × #{1|C_{EI}}",
    variables: "ρ = densidad (g/mL) · w_{C} = fracción en masa de carbono · C_{EI} = concentración del EI en cada punto (ppm)",
    description: "El FID responde casi en proporción a la **masa de carbono** que arde: predice la pendiente esperada y sirve de control de cordura. No aplica al detector de masas.",
  },
];

export const EQ_ES: FormulaContent[] = [
  {
    name: "Curva de estándar externo e interpolación",
    expression: "A = m·C + b\nC_{muestra} = #{A_{M} − b|m}",
    variables: "A = área del analito (µV·s) · m = pendiente (µV·s/ppm) · b = intercepto (µV·s) · C en ppm",
    description: "Sin estándar interno: cualquier variación del volumen inyectado pasa **directo** al resultado.",
  },
  {
    name: "Factor de respuesta (comprobación de un punto)",
    expression: "F = #{A|C}",
    variables: "A = área (µV·s) · C = concentración (ppm) · F en µV·s/ppm",
    description: "Debe ser casi constante entre puntos si la respuesta es lineal y el intercepto es cercano a cero.",
  },
];

export const EQ_SA: FormulaContent[] = [
  {
    name: "Curva de adición de estándar",
    expression: "R_{a} = m·C_{add} + b\nC_{x,vial} = #{b|m}",
    variables: "C_{add} = concentración de analito AGREGADA en cada vial (ppm) · b = intercepto (respuesta de la muestra sola) · m = pendiente",
    description: "La recta cruza el eje x en −b/m: la distancia de ese corte al origen es la concentración del analito que **ya traía** la muestra en el vial.",
  },
  {
    name: "Concentración en la muestra original",
    expression: "C_{x} = C_{x,vial} × #{V_{final}|V_{muestra}} × FD",
    variables: "V_{final} = volumen del vial (µL) · V_{muestra} = volumen de muestra puesto en el vial (µL) · FD = factor de dilución previo de la muestra (si lo hubo)",
    description: "Deshace la dilución del vial y la dilución previa para volver a la muestra tal como llegó.",
  },
  {
    name: "Concentración agregada por cada adición",
    expression: "C_{add} = #{C_{Sm} × V_{add}|V_{final}}",
    variables: "C_{Sm} = concentración de la madre de EE (ppm) · V_{add} = volumen de madre agregado (µL) · V_{final} = 1000 µL",
    description: "Las ppm se mantienen y los µL se cancelan.",
  },
];

// ───────────────────────────── ejercicios de quiz comunes ─────────────────────────────

export function quizMicro(): ExerciseContent {
  const rho = 0.99705; // 25 °C
  const m = 98.9;
  return {
    question: `Una micropipeta de **100 µL** (volumen mínimo de la de alto volumen) entregó, a **25 °C** (ρ del agua = 0,99705 g/mL), una pesada de **${f(m, 1)} mg**. ¿Cuántos µL son y cuál es el error relativo de esa descarga?`,
    solution: [
      "**Interpretación.** Se pesa agua porque se conoce su densidad: con ella se pasa de masa a volumen.",
      "",
      `**Factor de conversión.** 1 g/mL = 1 mg/µL. V = m ÷ ρ = ${f(m, 1)} mg ÷ 0,99705 mg/µL. El «mg» de arriba se cancela con el de abajo y queda **µL**.`,
      "",
      `**Cálculo.** ${f(m, 1)} ÷ 0,99705 = **${f(m / rho, 2)} µL**. Error absoluto = ${f(m / rho, 2)} − 100 = **${f(m / rho - 100, 2)} µL** → error relativo = ${f(m / rho - 100, 2)} ÷ 100 × 100 = **${f(m / rho - 100, 2)} %**.`,
      "",
      "**Conclusión.** Esa descarga entregó un poco de menos de lo nominal. Una sola pesada no basta: se hacen 10 para separar el error **sistemático** (promedio − nominal) del **aleatorio** (%CV).",
    ].join("\n"),
  };
}

export function quizSplit(): ExerciseContent {
  return {
    question: "Al pasar de un split **20:1** a uno **200:1**, ¿qué fracción de la muestra llega a la columna en cada caso, cuántas veces cambia el área y qué esperas que le pase a la asimetría y a la sensibilidad?",
    solution: [
      "**Interpretación.** La fracción que entra a la columna es 1 ÷ (1 + S).",
      "",
      `**Cálculo.** S = 20 → 1 ÷ 21 = **${f(1 / 21, 4)}** (${f(100 / 21, 1)} %). S = 200 → 1 ÷ 201 = **${f(1 / 201, 5)}** (${f(100 / 201, 2)} %). Las dos fracciones son adimensionales. Cociente de áreas: 201 ÷ 21 = **${f(201 / 21, 1)} veces** menos área con el split de 200:1.`,
      "",
      "**Conclusión.** Entra ≈ 9,6 veces menos muestra, así que el área baja ≈ 9,6 veces. Con menos muestra la columna se sobrecarga menos: la **asimetría mejora** (se acerca a 1) y N sube; a cambio, la señal es más pequeña (peor sensibilidad y peor límite de cuantificación).",
    ].join("\n"),
  };
}

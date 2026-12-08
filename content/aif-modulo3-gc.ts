import type { ExerciseContent, LabPracticeContent } from "./_schema";
import {
  ACETATO, BENCENO, TOLUENO, type Comp,
  EQ_CURVA, EQ_ES, EQ_IS, EQ_MICRO, EQ_NORM, EQ_SA, EQ_SPLIT, EQ_SST,
  f, ficha, fichas, fx, linfit, mean, quizMicro, quizSplit, rrfVol, sci, secMicropipetas, secNormalizacion, secSplit, secSST, secUSP,
  table, vMadre, wC, cv,
} from "./aif-modulo3-comun";

/**
 * AIF — Laboratorio del Módulo III · Prácticas 2 a 8 (cromatografía de gases).
 *
 * Fuentes: guías «PRÁCTICA II … VIII» (PDF, Depto. de Farmacia, UNAL; Prof. Jorge Ariel
 * Martínez Ramírez). Material de referencia (no pasa por `db:seed`). Todas comparten el
 * mismo esqueleto y cambian el analito, el estándar interno y el método de calibración:
 *   P2  tolueno con benceno como EI ............. estándar interno (GC/FID)
 *   P3  benceno por estándar externo ............ estándar externo (GC/FID)
 *   P4  tolueno por estándar externo ............ estándar externo (GC/FID)
 *   P5  benceno por adición de estándar + EI .... adición de estándar (GC/FID)
 *   P6  tolueno por adición de estándar + EI .... adición de estándar (el título dice GC-MS)
 *   P7  benceno por adición de estándar ......... adición de estándar (GC-FID, muestra diluida)
 *   P8  tolueno por adición de estándar ......... adición de estándar (GC-FID, muestra diluida)
 * Los NÚMEROS de los ejemplos son ILUSTRATIVOS y se calculan en código
 * (`aif-modulo3-comun.ts`); los datos reales salen de tu medición.
 */

type Metodo = "IS" | "ES" | "SA";

interface Cfg {
  number: number;
  an: Comp; // analito (EE)
  ei?: Comp; // estándar interno
  metodo: Metodo;
  variante: "A" | "B"; // A: 4 ensayos (P2–P6) · B: adición con muestra diluida (P7–P8)
  det: string;
  titulo: string;
  k: number; // variación de los datos ilustrativos
  real: number; // concentración «real» asignada a la muestra del ejemplo
  avisos: string[];
}

const nom = (c: Comp) => c.nombre.toLowerCase();

// ───────────────────────────── datos ilustrativos ─────────────────────────────

const DEV = [
  [0.012, -0.008, 0.005, -0.004],
  [-0.01, 0.006, -0.003, 0.008],
  [0.007, 0.004, -0.009, 0.002],
];
const AEI = [
  [100300, 99700, 100500, 99600],
  [99800, 100400, 99500, 100700],
  [100100, 99900, 100600, 99400],
];
const tRof = (c: Comp) => (c.key === "benceno" ? 3.35 : c.key === "tolueno" ? 3.95 : 1.85);

function isData(c: Cfg) {
  const an = c.an;
  const ei = c.ei!;
  const Sm = 20000;
  const cEI = 600;
  const C = [400, 600, 900, 1200];
  const vSm = C.map((x) => vMadre(x, Sm));
  const vEI = vMadre(cEI, Sm);
  const vAe = vSm.map((v) => 1000 - v - vEI);
  const dev = DEV[c.k % 3];
  const aEI = AEI[c.k % 3];
  const mTh = rrfVol(an, ei) / cEI;
  const aEE = C.map((x, i) => Math.round(mTh * x * (1 + dev[i]) * aEI[i]));
  const ra = aEE.map((a, i) => a / aEI[i]);
  const fit = linfit(C, ra);
  const mAEI = 100100;
  const mAEE = Math.round(mTh * c.real * 1.012 * mAEI);
  const raM = mAEE / mAEI;
  const cx = (raM - fit.b) / fit.m;
  const tEE = tRof(an);
  const tEI = tRof(ei);
  const rtrRef = tEE / tEI;
  const tM = tEE + 0.02;
  const tEIm = tEI + 0.01;
  const rtrM = tM / tEIm;
  return { Sm, cEI, C, vSm, vEI, vAe, aEI, aEE, ra, fit, mTh, mAEI, mAEE, raM, cx, err: (Math.abs(cx - c.real) / c.real) * 100, tEE, tEI, rtrRef, tM, tEIm, rtrM, errRtr: (Math.abs(rtrM - rtrRef) / rtrRef) * 100 };
}

function esData(c: Cfg) {
  const an = c.an;
  const Sm = 20000;
  const C = [200, 400, 800, 1200];
  const vSm = C.map((x) => vMadre(x, Sm));
  const vAe = vSm.map((v) => 1000 - v);
  const F0 = 165 * (an.key === "tolueno" ? rrfVol(TOLUENO, BENCENO) : 1);
  const dev = [
    [0.018, -0.026, 0.012, -0.009],
    [-0.021, 0.015, -0.008, 0.011],
    [0.01, 0.022, -0.017, 0.004],
  ][c.k % 3];
  const A = C.map((x, i) => Math.round(F0 * x * (1 + dev[i]) + 220));
  const fit = linfit(C, A);
  const AM = Math.round(F0 * c.real * 1.015 + 220);
  const cx = (AM - fit.b) / fit.m;
  const FF = A.map((a, i) => a / C[i]);
  return { Sm, C, vSm, vAe, F0, A, fit, AM, cx, err: (Math.abs(cx - c.real) / c.real) * 100, FF, tEE: tRof(an), tM: tRof(an) + 0.02 };
}

function saData(c: Cfg) {
  const an = c.an;
  const ei = c.ei!;
  const mv = c.variante === "B"; // B: µg/mL y muestra diluida
  const vAdd = [0, 20, 40, 60, 80];
  const vM = 400;
  const FD = mv ? 2 : 1;
  const SmEE = mv ? (20 * an.rho * 1000) / 2 : 10000; // µg/mL (20 µL puros en 2 mL) · ppm v/v
  const vEI = mv ? 60 : 30;
  const SmEI = mv ? (20 * ei.rho * 1000) / 2 : 20000;
  const cEI = (SmEI * vEI) / 1000;
  const Cadd = vAdd.map((v) => (SmEE * v) / 1000);
  const real = c.real;
  const cxVialTrue = ((real / FD) * vM) / 1000;
  const mTh = mv ? wC(an) / wC(ei) / cEI : rrfVol(an, ei) / cEI;
  const dev = [0.006, -0.004, 0.003, -0.002, 0.001];
  const aEI = [100200, 99800, 100400, 99700, 100100];
  const aEE = Cadd.map((x, i) => Math.round(mTh * (x + cxVialTrue) * (1 + dev[i]) * aEI[i]));
  const ra = aEE.map((a, i) => a / aEI[i]);
  const fit = linfit(Cadd, ra);
  const cxVial = fit.b / fit.m;
  const cx = cxVial * (1000 / vM) * FD;
  const res = ra.map((r, i) => r - (fit.m * Cadd[i] + fit.b));
  const sres = Math.sqrt(res.reduce((s, v) => s + v * v, 0) / (ra.length - 2));
  const sx = (sres / Math.abs(fit.m)) * Math.sqrt(1 / ra.length + (fit.ym * fit.ym) / (fit.m * fit.m * fit.sxx));
  const vAe = vAdd.map((v) => 1000 - vM - vEI - v);
  return { mv, vAdd, vM, FD, SmEE, SmEI, vEI, cEI, Cadd, real, cxVialTrue, mTh, aEI, aEE, ra, fit, cxVial, cx, err: (Math.abs(cx - real) / real) * 100, sres, sx, vAe, tEE: tRof(an), tEI: tRof(ei) };
}

// ───────────────────────────── secciones por método ─────────────────────────────

function secIS(c: Cfg): string[] {
  const d = isData(c);
  const an = c.an;
  const ei = c.ei!;
  const fid = c.det.includes("FID");
  return [
    "#### Ensayo III — Identificación y cuantificación con estándar interno",
    "",
    `**Interpretación.** Preparas una curva de 4 puntos de **${nom(an)}** (el EE, concentración que va cambiando) a los que agregas siempre la **misma cantidad de ${nom(ei)}** (el EI). En lugar de graficar el área del analito, grafica la **relación de áreas** R_a = A_EE ÷ A_EI contra la concentración. Así, todo lo que afecte por igual a los dos picos (cuánto líquido entró realmente, pequeñas fugas, deriva del detector) **se cancela en el cociente**.`,
    "",
    `> **Analogía — la pesa en la balanza del mercado.** Quieres saber cuánto pesa una papa, pero la balanza se mueve un poco cada vez. Pones al lado una papa de peso conocido (el EI) y miras *cuántas veces* pesa la nueva respecto a la conocida: el vaivén de la balanza afecta a las dos por igual y se cancela en la razón.`,
    "",
    `**Por qué el ${nom(ei)} sirve de EI aquí.** Es químicamente parecido al ${nom(an)} (aromático), **no está en la muestra**, sale **cerca pero separado** (R ≥ 1,5) y es estable. Orden de salida esperado en una columna apolar (sigue el punto de ebullición): **acetato de etilo** (${f(ACETATO.pe, 1)} °C) → **benceno** (${f(BENCENO.pe, 1)} °C) → **tolueno** (${f(TOLUENO.pe, 1)} °C). ${an.key === "tolueno" ? "En esta práctica el **EI (benceno) sale ANTES que el analito (tolueno)**: es el orden contrario al de la Práctica 1." : "El EI (tolueno) sale **después** del analito (benceno)."}`,
    "",
    "**Paso 1 — diseñar la curva antes de pipetear.** Madres de 20 000 ppm (v/v) en acetato de etilo (p. ej. 40 µL del líquido puro llevados a 2 mL: 40 ÷ 2000 = 0,02 = 20 000 ppm). EI constante a 600 ppm. Fórmula: V_Sm = (C_punto ÷ C_Sm) × V_final; las «ppm» se cancelan y queda **µL**.",
    "",
    ...fx("V_{Sm} = #{C_{punto}|C_{Sm}} × V_{final}", "V_{acetato} = V_{final} − V_{Sm,EE} − V_{Sm,EI}"),
    "",
    ...table(["[EE] ppm", "V Sm EE (µL)", "V Sm EI (µL)", "V acetato (µL)", "V final (µL)"], d.C.map((x, i) => [f(x, 0), f(d.vSm[i], 0), f(d.vEI, 0), f(d.vAe[i], 0), "1000"])),
    "",
    `Ejemplo del punto de ${f(d.C[0], 0)} ppm: (${f(d.C[0], 0)} ppm ÷ 20 000 ppm) × 1000 µL = **${f(d.vSm[0], 0)} µL**; EI: (600 ÷ 20 000) × 1000 = **${f(d.vEI, 0)} µL**; acetato: 1000 − ${f(d.vSm[0], 0)} − ${f(d.vEI, 0)} = **${f(d.vAe[0], 0)} µL**. **Comprueba** que cada volumen cabe en una pipeta (20–200 µL o 100–1000 µL): el punto de **40 ppm** del rango de la guía pediría solo 2 µL → hay que usar una **dilución intermedia** de la madre.`,
    "",
    "**Paso 2 — áreas y relación de áreas (datos ilustrativos).**",
    "",
    ...table(["[EE] ppm", "A_EE (µV·s)", "A_EI (µV·s)", "R_a = A_EE ÷ A_EI"], d.C.map((x, i) => [f(x, 0), f(d.aEE[i], 0), f(d.aEI[i], 0), f(d.ra[i], 4)])),
    "",
    `El área del EI es casi constante (promedio ${f(mean(d.aEI), 0)}, %CV = ${f(cv(d.aEI), 2)} %): es la señal de que se inyectó lo mismo cada vez. Ejemplo: R_a(${f(d.C[0], 0)} ppm) = ${f(d.aEE[0], 0)} ÷ ${f(d.aEI[0], 0)} = **${f(d.ra[0], 4)}** (µV·s ÷ µV·s: sin unidades).`,
    "",
    `**Recta por mínimos cuadrados.** x̄ = ${f(d.fit.xm, 1)} ppm; ȳ = ${f(d.fit.ym, 4)}; Σ(x − x̄)² = ${f(d.fit.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(d.fit.sxy, 2)}. **m** = ${f(d.fit.sxy, 2)} ÷ ${f(d.fit.sxx, 0)} = **${sci(d.fit.m, 3)} ppm⁻¹**; **b** = ȳ − m·x̄ = ${f(d.fit.ym, 4)} − ${sci(d.fit.m, 3)} × ${f(d.fit.xm, 1)} = **${f(d.fit.b, 4)}**; R² = **${f(d.fit.r2, 5)}**.`,
    "",
    `**Conclusión de la recta:** R_a = ${sci(d.fit.m, 3)}·C ${d.fit.b < 0 ? "−" : "+"} ${f(Math.abs(d.fit.b), 4)}. El intercepto es casi cero (sin EE no hay señal de EE) y R² ≈ 1: la respuesta es lineal en este rango.`,
    "",
    "**Paso 3 — identificar.** Con una inyección del patrón y otra de la muestra se compara el **tiempo de retención relativo**: R_tr = t_R,EE ÷ t_R,EI (adimensional; la guía escribe «min» por error).",
    "",
    `| Dato | Patrón | Muestra |\n| --- | --- | --- |\n| t_R,EE (min) | ${f(d.tEE, 2)} | ${f(d.tM, 2)} |\n| t_R,EI (min) | ${f(d.tEI, 2)} | ${f(d.tEIm, 2)} |\n| R_tr | ${f(d.rtrRef, 4)} | ${f(d.rtrM, 4)} |`,
    "",
    `%error = |${f(d.rtrM, 4)} − ${f(d.rtrRef, 4)}| ÷ ${f(d.rtrRef, 4)} × 100 = **${f(d.errRtr, 2)} %**. **Conclusión:** el pico de la muestra coincide con el del patrón (error < 1 %): es ${nom(an)}. Usar el cociente de dos tiempos es más robusto que el tiempo absoluto, porque un cambio de flujo o de temperatura mueve a los dos picos juntos.`,
    "",
    "**Paso 4 — cuantificar la muestra.**",
    "",
    `La muestra (con el mismo EI) dio A_EE = ${f(d.mAEE, 0)} y A_EI = ${f(d.mAEI, 0)} → R_a = ${f(d.mAEE, 0)} ÷ ${f(d.mAEI, 0)} = **${f(d.raM, 4)}**. C = (R_a − b) ÷ m = (${f(d.raM, 4)} ${d.fit.b < 0 ? "+" : "−"} ${f(Math.abs(d.fit.b), 4)}) ÷ ${sci(d.fit.m, 3)} ppm⁻¹ = **${f(d.cx, 1)} ppm** (la unidad ppm⁻¹ del divisor devuelve ppm). Con una concentración real asignada de ${f(c.real, 0)} ppm: %error = |${f(d.cx, 1)} − ${f(c.real, 0)}| ÷ ${f(c.real, 0)} × 100 = **${f(d.err, 2)} %**.`,
    "",
    "**Comportamiento teórico esperado y su sustento.**",
    "",
    ...table(["Qué deberías ver", "Por qué"], [
      ["A_EI casi igual en los 4 puntos (%CV de unos pocos %)", "El EI se agrega en cantidad **constante**; si varía mucho, hay un problema de inyección o de pipeteo."],
      ["R_a lineal con C; intercepto ≈ 0; R² ≥ 0,998", "Respuesta del detector proporcional a la cantidad y cociente que cancela variaciones."],
      [fid ? `Pendiente ≈ ${sci(d.mTh, 2)} ppm⁻¹ (teórica) con el EI a 600 ppm` : "Pendiente medida (sin predicción simple)", fid ? `El FID responde ≈ a la **masa de carbono** que arde: m ≈ (ρ·w_C)_${an.key} ÷ (ρ·w_C)_${ei.key} ÷ C_EI = (${f(an.rho, 4)}·${f(wC(an), 4)}) ÷ (${f(ei.rho, 4)}·${f(wC(ei), 4)}) ÷ 600 = ${sci(d.mTh, 2)}. Tu pendiente debe quedar a pocos % de este valor (la teórica es un control de cordura).` : "Con detector de masas la respuesta depende de la ionización y de los fragmentos que se miden: **no** hay una pendiente teórica simple; se calibra."],
      ["R_tr de la muestra = R_tr del patrón (error < 1–2 %)", "La identidad se confirma por retención relativa; un error grande sugiere otro compuesto o un cambio de método."],
      ["Resultado dentro de ≈ ±5 % de lo asignado", "Si las micropipetas están verificadas (Ensayo I), el error remanente es de pipeteo y de integración."],
    ]),
  ];
}

function secES(c: Cfg): string[] {
  const d = esData(c);
  const an = c.an;
  const otro = an.key === "benceno" ? TOLUENO : BENCENO;
  return [
    "#### Ensayo III — Identificación y cuantificación con estándar externo",
    "",
    `**Interpretación.** Con **estándar externo (EE)** preparas patrones de **${nom(an)}** a concentraciones conocidas, los inyectas **por separado**, y graficas **área vs. concentración**. La muestra se mide aparte y se interpola. No hay estándar interno: **no existe nada que corrija** lo que cambie de una inyección a otra.`,
    "",
    "> **Analogía — la regla pintada en la pared.** Mides la altura de tus amigos contra una regla fija. Es sencillo y funciona si la regla no se mueve; pero si cada vez te paras a una distancia distinta de la cámara, el error entra directo en la medida. Con un estándar interno llevarías una segunda persona de altura conocida en la misma foto.",
    "",
    `**Orden de salida esperado (columna apolar):** acetato de etilo → ${nom(an)}${an.key === "benceno" ? "" : ""}. En esta práctica no hay tolueno ni benceno «extra»: solo el analito y el disolvente. (El ${nom(otro)} aparece en la tabla fisicoquímica porque la guía la pide para los tres solventes del módulo.)`,
    "",
    "**Paso 1 — una sola madre y cuatro puntos.** Madre de 20 000 ppm (v/v) en acetato de etilo (p. ej. 40 µL del líquido llevados a 2 mL). Cada punto de 1 mL: V_Sm = (C_punto ÷ C_Sm) × 1000 µL; el resto es acetato.",
    "",
    ...table(["[EE] ppm", "V Sm EE (µL)", "V acetato (µL)", "V final (µL)", "Pipeta"], d.C.map((x, i) => [f(x, 0), f(d.vSm[i], 0), f(d.vAe[i], 0), "1000", d.vSm[i] <= 200 ? "20–200 µL" : "100–1000 µL"])),
    "",
    `Ejemplo del punto de ${f(d.C[1], 0)} ppm: (${f(d.C[1], 0)} ÷ 20 000) × 1000 µL = **${f(d.vSm[1], 0)} µL** de madre + **${f(d.vAe[1], 0)} µL** de acetato. El punto de **40 ppm** del rango de la guía exigiría 2 µL: se resuelve con una **dilución intermedia** (p. ej. 1:10 de la madre → 2000 ppm → 20 µL).`,
    "",
    "**Paso 2 — áreas y recta (datos ilustrativos).**",
    "",
    ...table(["[EE] ppm", "Área (µV·s)", "F = Área ÷ C (µV·s/ppm)"], d.C.map((x, i) => [f(x, 0), f(d.A[i], 0), f(d.FF[i], 1)])),
    "",
    `El factor de respuesta F debería ser casi constante: aquí varía de ${f(Math.min(...d.FF), 1)} a ${f(Math.max(...d.FF), 1)} (%CV = ${f(cv(d.FF), 1)} %). Esa dispersión es **error de inyección**, mayor que con estándar interno.`,
    "",
    `**Recta.** x̄ = ${f(d.fit.xm, 0)} ppm; ȳ = ${f(d.fit.ym, 0)} µV·s; Σ(x − x̄)² = ${f(d.fit.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(d.fit.sxy, 0)}. **m** = ${f(d.fit.sxy, 0)} ÷ ${f(d.fit.sxx, 0)} = **${f(d.fit.m, 2)} µV·s/ppm**; **b** = ${f(d.fit.ym, 0)} − ${f(d.fit.m, 2)} × ${f(d.fit.xm, 0)} = **${f(d.fit.b, 0)} µV·s**; R² = **${f(d.fit.r2, 5)}**.`,
    "",
    "**Paso 3 — identificar.** Sin EI no hay R_tr: se compara el **tiempo de retención absoluto** de la muestra (t_R,M) con el del patrón (t_R,EE).",
    "",
    `t_R,EE = ${f(d.tEE, 2)} min; t_R,M = ${f(d.tM, 2)} min → %error = |${f(d.tM, 2)} − ${f(d.tEE, 2)}| ÷ ${f(d.tEE, 2)} × 100 = **${f((Math.abs(d.tM - d.tEE) / d.tEE) * 100, 2)} %**. **Conclusión:** misma retención → es ${nom(an)}. Ojo: el tiempo absoluto cambia si cambia el flujo o la temperatura, así que se compara **en la misma corrida/método**.`,
    "",
    "**Paso 4 — cuantificar la muestra.**",
    "",
    `A_M = ${f(d.AM, 0)} µV·s. C = (A_M − b) ÷ m = (${f(d.AM, 0)} − ${f(d.fit.b, 0)} µV·s) ÷ ${f(d.fit.m, 2)} µV·s/ppm = **${f(d.cx, 1)} ppm** (los µV·s se cancelan). Real asignada: ${f(c.real, 0)} ppm → %error = **${f(d.err, 2)} %**.`,
    "",
    "**Qué le cuesta al estándar externo (y por qué se enseña igual).** Si en la muestra entró un 5 % más de líquido que en los patrones, el área sube 5 % y el resultado sale 5 % alto: el EE **hereda** todo el error de inyección. Es el método más simple y el que mejor funciona con inyectores automáticos o *loops*; con inyección manual y split, el estándar interno suele ganar.",
    "",
    "**Comportamiento teórico esperado y su sustento.**",
    "",
    ...table(["Qué deberías ver", "Por qué"], [
      ["Área proporcional a C, recta casi por el origen; R² ≥ 0,995", "El FID responde en proporción a la masa de carbono que arde (intervalo lineal de ~10⁷)."],
      ["F = Área ÷ C casi constante, con %CV de unos pocos %", "Cada punto es una inyección independiente: el ruido de inyección se ve completo."],
      ["Más dispersión que con EI (R² algo menor)", "No hay un segundo pico que cancele el volumen inyectado."],
      ["Intercepto pequeño frente a las áreas de la curva", "Línea base bien integrada y sin contaminación del disolvente."],
      ["Resultado dentro de ≈ ±5–8 % de lo asignado", "El error de inyección (≈ 2–5 % con split manual) se suma al de pipeteo."],
    ]),
  ];
}

function secSA(c: Cfg): string[] {
  const d = saData(c);
  const an = c.an;
  const ei = c.ei!;
  const mv = d.mv;
  const u = mv ? "µg/mL" : "ppm";
  const uInv = mv ? "(µg/mL)⁻¹" : "ppm⁻¹";
  const sufijo = mv ? " (µg/mL = ppm masa/volumen)" : " (ppm v/v)";
  return [
    "#### Ensayo III — Adición de estándar (con estándar interno)",
    "",
    `**Interpretación.** En vez de preparar patrones aparte, **pones la propia muestra en los 5 viales** y a cada uno le agregas una cantidad **creciente** del estándar de ${nom(an)} (0, 1, 2, 3, 4 adiciones). Como todos los viales tienen **la misma matriz**, el analito de la muestra y el agregado se comportan igual. Graficas R_a = A_EE ÷ A_EI (el ${nom(ei)} es el EI, constante) contra la **concentración agregada**; la recta cruza el eje x en un valor **negativo** cuyo tamaño es lo que la muestra ya traía.`,
    "",
    "> **Analogía — el peso del mochilero.** Quieres saber cuánto pesa una mochila con una balanza cuya escala no conoces. La pesas, le agregas 1 kg conocido y la vuelves a pesar; después 2 kg, 3 kg… Si la aguja sube 6 cm por cada kg, sabes cuántos kg «traía» la mochila contando cuántos kg tendrías que *quitarle* para que la aguja marque cero. No necesitas confiar en la escala impresa.",
    "",
    `**Por qué se usa.** Cuando la matriz de la muestra puede cambiar la respuesta (efecto matriz), una curva en disolvente puro puede dar un resultado sesgado. Con la adición la calibración ocurre **dentro de la propia muestra**. El costo: 5 inyecciones por **una** muestra (no sirve para muchas muestras) y se **extrapola** hacia atrás (más incertidumbre que interpolar). Orden de salida esperado: acetato de etilo → benceno → tolueno; ${an.key === "tolueno" ? "el EI (benceno) sale **antes** que el analito." : "el EI (tolueno) sale **después** del analito."}`,
    "",
    `**Paso 1 — diseñar los 5 viales (1000 µL cada uno${mv ? "; muestra previamente diluida" : ""}).** ${mv ? `La muestra (1 mL inicial) se **diluye 1:${d.FD}** (500 µL llevados a 1 mL) antes de usarla. ` : ""}Cada vial: **${f(d.vM, 0)} µL de muestra${mv ? " diluida" : ""}** (¡el mismo en los 5!), **${f(d.vEI, 0)} µL de madre de EI**, cantidades crecientes de madre de EE y acetato hasta 1000 µL. Madre de EE = ${f(d.SmEE, mv ? 0 : 0)} ${u}; de EI = ${f(d.SmEI, 0)} ${u} → el EI queda en ${f(d.cEI, 1)} ${u} en cada vial. La concentración agregada es C_add = C_Sm × V_add ÷ V_final${sufijo}.`,
    "",
    ...table(["Vial", "V muestra (µL)", "V Sm EE (µL)", "V Sm EI (µL)", "V acetato (µL)", `C_add (${u})`], d.vAdd.map((v, i) => [i === 0 ? "M" : `M + ${i}`, f(d.vM, 0), f(v, 0), f(d.vEI, 0), f(d.vAe[i], 0), f(d.Cadd[i], mv ? 1 : 0)])),
    "",
    `Ejemplo del vial M + 2: C_add = ${f(d.SmEE, 0)} ${u} × ${f(d.vAdd[2], 0)} µL ÷ 1000 µL = **${f(d.Cadd[2], mv ? 1 : 0)} ${u}**; acetato = 1000 − ${f(d.vM, 0)} − ${f(d.vAdd[2], 0)} − ${f(d.vEI, 0)} = **${f(d.vAe[2], 0)} µL**.${mv ? ` Si la madre se prepara con líquido puro: C_Sm = V_puro × ρ ÷ V_final = 20 µL × ${f(an.rho * 1000, 1)} µg/µL ÷ 2 mL = **${f(d.SmEE, 0)} µg/mL** (1 g/mL = 1000 µg/µL; el µL se cancela y queda µg/mL).` : ""}`,
    "",
    "**Paso 2 — áreas y recta (datos ilustrativos).**",
    "",
    ...table(["Vial", `C_add (${u})`, "A_EE (µV·s)", "A_EI (µV·s)", "R_a"], d.vAdd.map((_, i) => [i === 0 ? "M" : `M + ${i}`, f(d.Cadd[i], mv ? 1 : 0), f(d.aEE[i], 0), f(d.aEI[i], 0), f(d.ra[i], 4)])),
    "",
    `**Recta.** x̄ = ${f(d.fit.xm, 1)} ${u}; ȳ = ${f(d.fit.ym, 4)}; **m** = Σ(x − x̄)(y − ȳ) ÷ Σ(x − x̄)² = **${sci(d.fit.m, 3)} ${uInv}**; **b** = **${f(d.fit.b, 4)}**; R² = **${f(d.fit.r2, 5)}**. La **ordenada en el origen b** es la respuesta de la muestra sin nada agregado; la pendiente m es la respuesta por unidad de analito.`,
    "",
    ...fx("R_{a} = m·C_{add} + b", "R_{a} = 0 → C_{add} = −#{b|m}", "C_{x,vial} = #{b|m}"),
    "",
    `**Cálculo.** C_x,vial = b ÷ m = ${f(d.fit.b, 4)} ÷ ${sci(d.fit.m, 3)} ${uInv} = **${f(d.cxVial, 1)} ${u}** (x-corte = −${f(d.cxVial, 1)}).`,
    "",
    `**Paso 3 — volver a la muestra original (deshacer diluciones).** C_x = C_x,vial × (V_final ÷ V_muestra)${mv ? " × FD" : ""} = ${f(d.cxVial, 1)} ${u} × (1000 µL ÷ ${f(d.vM, 0)} µL)${mv ? ` × ${d.FD}` : ""} = **${f(d.cx, 1)} ${u}** (los µL se cancelan). Real asignada: ${f(d.real, 0)} ${u} → %error = **${f(d.err, 2)} %**.`,
    "",
    `**Incertidumbre (por qué extrapolar cuesta).** s_res = ${sci(d.sres, 2)}; s_x = (s_res ÷ |m|)·√(1/n + ȳ² ÷ (m²·Σ(x − x̄)²)) = **${f(d.sx, 1)} ${u}** en el vial. El término ȳ²/(m²·Σ(x − x̄)²) crece cuanto más lejos esté el corte del centro de los datos: por eso se agrega hasta **1–3 veces** lo que se espera en la muestra.`,
    "",
    "**Comportamiento teórico esperado y su sustento.**",
    "",
    ...table(["Qué deberías ver", "Por qué"], [
      ["Recta con **b > 0** y corte con el eje x en un valor negativo", "La muestra ya aporta señal de analito antes de cualquier adición."],
      ["R² ≥ 0,99 y R_a creciente en los 5 viales", "Respuesta lineal; EI constante en todos."],
      [`Pendiente parecida a la de una curva en disolvente (≈ ${sci(d.mTh, 2)} ${uInv} con FID)`, "Si no hay efecto matriz, adición y calibración externa dan la **misma pendiente**; una diferencia grande delata efecto matriz."],
      ["Volumen de muestra y volumen final **idénticos** en los 5 viales", "Si cambian, la matriz y el EI dejan de ser constantes y la recta se tuerce."],
      ["Resultado dentro de ≈ ±5–10 % de lo asignado", "Extrapolar amplifica el error de cada punto."],
    ]),
  ];
}

// ───────────────────────────── preguntas y ejercicios ─────────────────────────────

function quizPreparacion(c: Cfg): ExerciseContent {
  const [vp, f1] = [3, 10];
  return {
    question: `Necesitas un punto de **60 ppm** (v/v) en 1000 µL y tienes una madre de **20 000 ppm**. (a) ¿Cuántos µL de madre pide? ¿Sirve la pipeta de 20–200 µL? (b) Propón una solución: una dilución intermedia **1:${f1}** y recalcula.`,
    solution: [
      "**Interpretación.** V_Sm = (C_punto ÷ C_Sm) × V_final: se conserva la cantidad de soluto al diluir.",
      "",
      `**(a) Cálculo.** (60 ppm ÷ 20 000 ppm) × 1000 µL = 0,003 × 1000 = **${f(vp, 0)} µL**. Las «ppm» se cancelan y queda µL. ${f(vp, 0)} µL está **por debajo** del mínimo de la pipeta de bajo volumen (20 µL): no se puede medir con exactitud.`,
      "",
      `**(b) Dilución intermedia 1:${f1}.** Se toman 100 µL de madre y se llevan a 1000 µL → 20 000 ÷ ${f1} = **2000 ppm**. Ahora: (60 ÷ 2000) × 1000 = **30 µL**, que sí cabe en la pipeta de 20–200 µL.`,
      "",
      `**Conclusión.** La dilución intermedia cambia un volumen imposible (${f(vp, 0)} µL) por uno medible (30 µL). El precio es un pipeteo más: su error se multiplica, por eso las pipetas se verifican (Ensayo I) y se prepara con cuidado. ${c.metodo === "ES" ? "Con estándar externo no hay EI que compense ese error: se nota más." : ""}`,
    ].join("\n"),
  };
}

function quizIS(c: Cfg): ExerciseContent[] {
  const an = c.an;
  const ei = c.ei!;
  const d = isData(c);
  return [
    quizMicro(),
    quizPreparacion(c),
    {
      question: `Un día la inyección entregó **20 % más** de muestra de la que debía. ¿Cómo cambian A_EE, A_EI y R_a en una curva de ${nom(an)} con ${nom(ei)} como EI? ¿Y si la inyección fuera con estándar externo?`,
      solution: [
        "**Interpretación.** El EE y el EI están disueltos en la misma solución: si entra 20 % más líquido, entra 20 % más de **cada uno**.",
        "",
        "**Cálculo.** A_EE′ = 1,20·A_EE y A_EI′ = 1,20·A_EI → R_a′ = (1,20·A_EE) ÷ (1,20·A_EI) = A_EE ÷ A_EI = R_a. El factor 1,20 se cancela.",
        "",
        "**Conclusión.** Las **áreas absolutas** suben 20 %, pero **R_a no cambia**. Con estándar externo (sin EI) la muestra saldría 20 % alta. *Matiz:* el EI corrige errores que afectan a ambos picos por igual; la **discriminación del inyector** (el componente más volátil o más pesado pasa distinto al split) no es exactamente igual para benceno y tolueno, pero es **constante** y la propia curva la absorbe si se trabaja siempre en las mismas condiciones.",
      ].join("\n"),
    },
    {
      question: `Con el método asignado, el patrón dio t_R(${nom(an)}) = ${f(d.tEE, 2)} min y t_R(${nom(ei)}) = ${f(d.tEI, 2)} min; la muestra, ${f(d.tM, 2)} min y ${f(d.tEIm, 2)} min. Calcula R_tr del patrón y de la muestra y el % de error de identificación. ¿Por qué se usa R_tr y no solo t_R?`,
      solution: [
        "**Interpretación.** R_tr = t_R,EE ÷ t_R,EI compara dos picos de la **misma** corrida.",
        "",
        `**Cálculo.** Patrón: ${f(d.tEE, 2)} ÷ ${f(d.tEI, 2)} = **${f(d.rtrRef, 4)}**. Muestra: ${f(d.tM, 2)} ÷ ${f(d.tEIm, 2)} = **${f(d.rtrM, 4)}**. %error = |${f(d.rtrM, 4)} − ${f(d.rtrRef, 4)}| ÷ ${f(d.rtrRef, 4)} × 100 = **${f(d.errRtr, 2)} %**. (min ÷ min: sin unidades.)`,
        "",
        "**Conclusión.** Error < 1 %: es el mismo compuesto. R_tr es más robusto porque un cambio de flujo, de temperatura o de columna desplaza a **los dos picos juntos** y el cociente casi no se mueve; el t_R absoluto sí cambia.",
      ].join("\n"),
    },
    quizSplit(),
  ];
}

function quizES(c: Cfg): ExerciseContent[] {
  const an = c.an;
  const d = esData(c);
  const real = 600;
  return [
    quizMicro(),
    quizPreparacion(c),
    {
      question: `Con estándar externo, la muestra tiene **${f(real, 0)} ppm** de ${nom(an)}, pero esa inyección entregó **5 % más** líquido que las del patrón. ¿Qué resultado reporta la curva? ¿Y si hubieras usado estándar interno?`,
      solution: [
        "**Interpretación.** Sin EI, el área absoluta se interpreta directo con la recta: lo que cambie el área cambia el resultado.",
        "",
        `**Cálculo.** A′ = 1,05·A → C′ = 1,05 × ${f(real, 0)} ppm = **${f(real * 1.05, 0)} ppm** (error +5 %; el 1,05 no tiene unidades).`,
        "",
        "**Conclusión.** El EE hereda el error de inyección completo. Con estándar interno, R_a = A_EE ÷ A_EI no cambia y el resultado seguiría en 600 ppm. Por eso con inyección manual y split se prefiere el EI; con inyector automático el EE es suficiente.",
      ].join("\n"),
    },
    {
      question: `En una curva de estándar externo de ${nom(an)} se obtuvieron los factores de respuesta F = Área ÷ C: ${d.FF.map((x) => f(x, 1)).join(" · ")} µV·s/ppm (para ${d.C.map((x) => f(x, 0)).join(", ")} ppm). ¿Qué punto sospechas y qué haces?`,
      solution: [
        "**Interpretación.** Si la respuesta es lineal y pasa casi por el origen, F debe ser casi constante.",
        "",
        `**Cálculo.** Promedio = ${f(mean(d.FF), 1)} µV·s/ppm; el mayor desvío es ${f(Math.max(...d.FF.map((x) => Math.abs(x - mean(d.FF)) / mean(d.FF) * 100)), 1)} % del promedio.`,
        "",
        "**Conclusión.** Los desvíos de pocos % son ruido de inyección y no justifican descartar nada. Un punto que se salga más de ≈ 5–10 % se **repite** (reinyectar o rehacer el vial) antes de eliminarlo; borrar datos «porque no gustan» no es válido. Si el punto bajo se desvía por la línea base, revisa la integración.",
      ].join("\n"),
    },
    quizSplit(),
  ];
}

function quizSA(c: Cfg): ExerciseContent[] {
  const an = c.an;
  const d = saData(c);
  const u = d.mv ? "µg/mL" : "ppm";
  const uInv = d.mv ? "(µg/mL)⁻¹" : "ppm⁻¹";
  // tres puntos manuales
  const x3 = [0, d.Cadd[2], d.Cadd[4]];
  const y3 = [d.ra[0], d.ra[2], d.ra[4]];
  const f3 = linfit(x3, y3);
  return [
    d.mv
      ? {
          question: `Preparas la madre de EE con **20 µL** de ${nom(an)} puro llevados a **2 mL** con acetato de etilo (ρ = ${f(an.rho, 4)} g/mL). ¿Cuántos µg/mL tiene? ¿Cuánto EE queda en un vial al que agregas **40 µL** de esa madre (vial de 1 mL)?`,
          solution: [
            "**Interpretación.** Se pasa de volumen de líquido puro a **masa** con la densidad, y esa masa se reparte en el volumen final.",
            "",
            `**Factor de conversión.** ${f(an.rho, 4)} g/mL = ${f(an.rho * 1000, 1)} µg/µL. Masa = 20 µL × ${f(an.rho * 1000, 1)} µg/µL = ${f(20 * an.rho * 1000, 0)} µg (el µL se cancela). C_Sm = ${f(20 * an.rho * 1000, 0)} µg ÷ 2 mL = **${f(d.SmEE, 0)} µg/mL**.`,
            "",
            `**Vial.** C_add = ${f(d.SmEE, 0)} µg/mL × 40 µL ÷ 1000 µL = **${f(d.Cadd[2], 1)} µg/mL** (los µL se cancelan).`,
            "",
            "**Conclusión.** Las «ppm» de esta guía son µg/mL (= mg/L). Si el docente pide ppm v/v, se trabaja con volúmenes y no se usa la densidad. Define la unidad **antes** de preparar.",
          ].join("\n"),
        }
      : quizMicro(),
    {
      question: `Tres viales de una adición de estándar de ${nom(an)} dieron: C_add = ${x3.map((x) => f(x, d.mv ? 1 : 0)).join(" · ")} ${u} → R_a = ${y3.map((y) => f(y, 4)).join(" · ")}. Con esos tres puntos, ¿cuál es la concentración del analito en el vial?`,
      solution: [
        "**Interpretación.** La recta R_a = m·C_add + b cruza el eje x en −b/m; el analito que ya había en el vial vale b ÷ m.",
        "",
        `**Cálculo.** x̄ = ${f(f3.xm, 1)}; ȳ = ${f(f3.ym, 4)}; **m** = ${sci(f3.m, 3)} ${uInv}; **b** = ${f(f3.b, 4)}. C_x,vial = b ÷ m = ${f(f3.b, 4)} ÷ ${sci(f3.m, 3)} = **${f(f3.b / f3.m, 1)} ${u}**.`,
        "",
        "**Conclusión.** Con la adición no hace falta conocer la respuesta del equipo de antemano: la propia pendiente la entrega. Con solo 3 puntos la incertidumbre es mayor; la guía pide 5 por eso.",
      ].join("\n"),
    },
    {
      question: `¿Por qué el volumen de muestra y el volumen final deben ser **iguales** en los 5 viales? ¿Qué pasaría si en un vial pusieras 500 µL de muestra y en otro 300 µL?`,
      solution: [
        "**Interpretación.** La adición de estándar supone que lo **único** que cambia entre viales es la cantidad agregada de EE. Todo lo demás (matriz, cantidad de analito de la muestra, EI) debe ser constante.",
        "",
        `**Cálculo.** Con ${f(d.vM, 0)} µL de muestra, la muestra aporta ${f(d.cxVialTrue, 1)} ${u} en cada vial. Con 500 µL aportaría ${f(d.cxVialTrue * 500 / d.vM, 1)} y con 300 µL ${f(d.cxVialTrue * 300 / d.vM, 1)} ${u}: el intercepto b dejaría de ser el mismo en todos los puntos.`,
        "",
        "**Conclusión.** Los puntos ya no formarían una recta única: el x-corte no representaría la muestra. Por eso se pipetea el mismo volumen de muestra y se completa siempre a 1000 µL.",
      ].join("\n"),
    },
    {
      question: `En esta práctica la muestra del vial se diluyó (FD = ${d.FD}) y solo se usan ${f(d.vM, 0)} µL en un vial de 1000 µL. Si el x-corte del vial fue ${f(d.cxVial, 1)} ${u}, ¿cuánto trae la muestra original?`,
      solution: [
        "**Interpretación.** Hay que deshacer las dos diluciones en orden inverso.",
        "",
        `**Factor de conversión.** 1000 µL ÷ ${f(d.vM, 0)} µL = ${f(1000 / d.vM, 1)} (la muestra se diluyó ${f(1000 / d.vM, 1)} veces dentro del vial)${d.FD > 1 ? ` y antes FD = ${d.FD}` : ""}.`,
        "",
        `**Cálculo.** C_x = ${f(d.cxVial, 1)} ${u} × ${f(1000 / d.vM, 1)}${d.FD > 1 ? ` × ${d.FD}` : ""} = **${f(d.cx, 1)} ${u}**.`,
        "",
        "**Conclusión.** Olvidar un factor de dilución es el error más común en este método; anótalos todos en la tabla antes de calcular.",
      ].join("\n"),
    },
    quizSplit(),
  ];
}

function examIS(c: Cfg): ExerciseContent {
  const d = isData(c);
  const an = c.an;
  const ei = c.ei!;
  return {
    question: [
      `**Curva con estándar interno.** Una curva de ${nom(an)} (EE) con ${nom(ei)} (EI) a 600 ppm en todos los puntos dio:`,
      "",
      ...table(["[EE] ppm", "A_EE", "A_EI"], d.C.map((x, i) => [f(x, 0), f(d.aEE[i], 0), f(d.aEI[i], 0)])),
      "",
      `La muestra (con el mismo EI) dio A_EE = ${f(d.mAEE, 0)} y A_EI = ${f(d.mAEI, 0)}. Su concentración real asignada es ${f(c.real, 0)} ppm. Calcula (a) R_a de cada punto, (b) la recta R_a = mC + b, (c) la concentración de la muestra y (d) el % de error.`,
    ].join("\n"),
    solution: [
      `**(a) Relaciones de áreas.** R_a = A_EE ÷ A_EI (µV·s ÷ µV·s: sin unidades): ${d.C.map((x, i) => `${f(d.aEE[i], 0)} ÷ ${f(d.aEI[i], 0)} = **${f(d.ra[i], 4)}**`).join("; ")}.`,
      "",
      `**(b) Recta por mínimos cuadrados.** x̄ = ${f(d.fit.xm, 1)} ppm; ȳ = ${f(d.fit.ym, 4)}. Σ(x − x̄)² = ${f(d.fit.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(d.fit.sxy, 2)}. **m** = ${f(d.fit.sxy, 2)} ÷ ${f(d.fit.sxx, 0)} = **${sci(d.fit.m, 3)} ppm⁻¹**; **b** = ȳ − m·x̄ = **${f(d.fit.b, 4)}**; R² = ${f(d.fit.r2, 5)}.`,
      "",
      "**Conclusión de (b):** el intercepto es casi cero y R² ≈ 1: calibración válida.",
      "",
      `**(c) Muestra.** R_a = ${f(d.mAEE, 0)} ÷ ${f(d.mAEI, 0)} = ${f(d.raM, 4)}. C = (R_a − b) ÷ m = (${f(d.raM, 4)} ${d.fit.b < 0 ? "+" : "−"} ${f(Math.abs(d.fit.b), 4)}) ÷ ${sci(d.fit.m, 3)} ppm⁻¹ = **${f(d.cx, 1)} ppm** (el divisor en ppm⁻¹ devuelve ppm).`,
      "",
      `**(d) Error.** |${f(d.cx, 1)} − ${f(c.real, 0)}| ÷ ${f(c.real, 0)} × 100 = **${f(d.err, 2)} %**.`,
      "",
      `**Conclusión final:** la muestra tiene ≈ ${f(d.cx, 0)} ppm de ${nom(an)}, a ${f(d.err, 1)} % del valor real: aceptable en una práctica de enseñanza; la fuente más probable es el pipeteo (por eso el Ensayo I).`,
    ].join("\n"),
  };
}

function examES(c: Cfg): ExerciseContent {
  const d = esData(c);
  const an = c.an;
  return {
    question: [
      `**Curva con estándar externo.** Una curva de ${nom(an)} dio:`,
      "",
      ...table(["[EE] ppm", "Área (µV·s)"], d.C.map((x, i) => [f(x, 0), f(d.A[i], 0)])),
      "",
      `La muestra dio un área de ${f(d.AM, 0)} µV·s y su concentración real asignada es ${f(c.real, 0)} ppm. Calcula (a) F = Área ÷ C de cada punto, (b) la recta, (c) la concentración de la muestra y (d) el % de error. (e) ¿Qué error obtendrías si esa inyección entregó 4 % menos líquido?`,
    ].join("\n"),
    solution: [
      `**(a) Factores de respuesta.** ${d.C.map((x, i) => `${f(d.A[i], 0)} ÷ ${f(x, 0)} = **${f(d.FF[i], 1)}**`).join("; ")} µV·s/ppm.`,
      "",
      `**(b) Recta.** x̄ = ${f(d.fit.xm, 0)}; ȳ = ${f(d.fit.ym, 0)}; Σ(x − x̄)² = ${f(d.fit.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(d.fit.sxy, 0)}. **m** = **${f(d.fit.m, 2)} µV·s/ppm**; **b** = **${f(d.fit.b, 0)} µV·s**; R² = ${f(d.fit.r2, 5)}.`,
      "",
      `**(c) Muestra.** C = (${f(d.AM, 0)} − ${f(d.fit.b, 0)}) ÷ ${f(d.fit.m, 2)} = **${f(d.cx, 1)} ppm** (µV·s ÷ µV·s/ppm = ppm).`,
      "",
      `**(d) Error.** |${f(d.cx, 1)} − ${f(c.real, 0)}| ÷ ${f(c.real, 0)} × 100 = **${f(d.err, 2)} %**.`,
      "",
      `**(e) Efecto de la inyección.** Con 4 % menos líquido, el área baja a ${f(d.AM * 0.96, 0)} µV·s y C′ = (${f(d.AM * 0.96, 0)} − ${f(d.fit.b, 0)}) ÷ ${f(d.fit.m, 2)} = **${f((d.AM * 0.96 - d.fit.b) / d.fit.m, 1)} ppm**: ≈ −4 % de error que **no** se puede corregir sin estándar interno.`,
    ].join("\n"),
  };
}

function examSA(c: Cfg): ExerciseContent {
  const d = saData(c);
  const an = c.an;
  const u = d.mv ? "µg/mL" : "ppm";
  const uInv = d.mv ? "(µg/mL)⁻¹" : "ppm⁻¹";
  return {
    question: [
      `**Adición de estándar.** A cinco viales de 1000 µL con ${f(d.vM, 0)} µL de muestra${d.mv ? ` (diluida 1:${d.FD})` : ""} y el mismo EI se les agregó ${nom(an)} y se obtuvo:`,
      "",
      ...table(["Vial", `C_add (${u})`, "A_EE", "A_EI"], d.vAdd.map((_, i) => [i === 0 ? "M" : `M + ${i}`, f(d.Cadd[i], d.mv ? 1 : 0), f(d.aEE[i], 0), f(d.aEI[i], 0)])),
      "",
      `Calcula (a) R_a, (b) la recta, (c) C_x en el vial, (d) C_x en la muestra original y (e) el % de error respecto de ${f(d.real, 0)} ${u}.`,
    ].join("\n"),
    solution: [
      `**(a) R_a = A_EE ÷ A_EI:** ${d.ra.map((r) => `**${f(r, 4)}**`).join(" · ")}.`,
      "",
      `**(b) Recta.** x̄ = ${f(d.fit.xm, 1)} ${u}; ȳ = ${f(d.fit.ym, 4)}; Σ(x − x̄)² = ${f(d.fit.sxx, 0)}; Σ(x − x̄)(y − ȳ) = ${f(d.fit.sxy, 2)}. **m** = **${sci(d.fit.m, 3)} ${uInv}**; **b** = **${f(d.fit.b, 4)}**; R² = ${f(d.fit.r2, 5)}.`,
      "",
      `**(c) En el vial.** C_x,vial = b ÷ m = ${f(d.fit.b, 4)} ÷ ${sci(d.fit.m, 3)} = **${f(d.cxVial, 1)} ${u}** (x-corte = −${f(d.cxVial, 1)}).`,
      "",
      `**(d) En la muestra original.** C_x = ${f(d.cxVial, 1)} × (1000 ÷ ${f(d.vM, 0)})${d.FD > 1 ? ` × ${d.FD}` : ""} = **${f(d.cx, 1)} ${u}**.`,
      "",
      `**(e) Error.** |${f(d.cx, 1)} − ${f(d.real, 0)}| ÷ ${f(d.real, 0)} × 100 = **${f(d.err, 2)} %**; incertidumbre del x-corte (1 s) ≈ **${f(d.sx, 1)} ${u}** en el vial.`,
      "",
      "**Conclusión.** Pendiente e intercepto salen de la propia muestra: si no hubiera efecto matriz, la pendiente coincidiría con la de una curva en disolvente puro.",
    ].join("\n"),
  };
}

function examSST(c: Cfg, otro: Comp): ExerciseContent {
  const L = 25000;
  const t0 = 1.0;
  const an = c.an;
  const tA = tRof(an);
  const tO = tRof(otro);
  const wA = 0.09;
  const wO = 0.1;
  const N = 16 * (tA / wA) ** 2;
  const H = L / N;
  const kA = (tA - t0) / t0;
  const kO = (tO - t0) / t0;
  const R = (2 * Math.abs(tO - tA)) / (wA + wO);
  return {
    question: `**Idoneidad del sistema.** Una corrida en una columna de **25 m** (t₀ = 1,00 min) dio para el ${nom(an)} t_R = ${f(tA, 2)} min con W = ${f(wA, 3)} min y para el ${nom(otro)} t_R = ${f(tO, 2)} min con W = ${f(wO, 3)} min. Calcula N y HETP del ${nom(an)}, k′ de cada uno, α y la resolución, e indica si el sistema es apto (criterio: R ≥ 1,5).`,
    solution: [
      `**N (${nom(an)}).** 16 × (${f(tA, 2)} ÷ ${f(wA, 3)})² = 16 × ${f((tA / wA) ** 2, 1)} = **${f(N, 0)}** (los min se cancelan).`,
      "",
      `**HETP.** L = 25 m = 25 000 mm → H = 25 000 ÷ ${f(N, 0)} = **${f(H, 3)} mm**.`,
      "",
      `**k′.** ${nom(an)}: (${f(tA, 2)} − 1,00) ÷ 1,00 = **${f(kA, 2)}**. ${nom(otro)}: (${f(tO, 2)} − 1,00) ÷ 1,00 = **${f(kO, 2)}**.`,
      "",
      `**α.** ${f(Math.max(kA, kO), 2)} ÷ ${f(Math.min(kA, kO), 2)} = **${f(Math.max(kA, kO) / Math.min(kA, kO), 3)}**.`,
      "",
      `**Resolución.** R = 2 × (${f(Math.max(tA, tO), 2)} − ${f(Math.min(tA, tO), 2)}) ÷ (${f(wA, 3)} + ${f(wO, 3)}) = **${f(R, 2)}**.`,
      "",
      `**Conclusión.** R = ${f(R, 2)} ${R >= 1.5 ? "≫ 1,5: los picos están separados a línea base y el sistema es apto en resolución" : "< 1,5: hay que optimizar (menos flujo, menos temperatura o mayor selectividad)"}. Falta confirmar asimetría y %CV de áreas con las tres inyecciones.`,
    ].join("\n"),
  };
}

// ───────────────────────────── armado de cada práctica ─────────────────────────────

function build(c: Cfg): LabPracticeContent {
  const an = c.an;
  const ei = c.ei;
  const otro = an.key === "benceno" ? TOLUENO : BENCENO;
  const A = c.variante === "A";
  const metodoTxt = c.metodo === "IS" ? "estándar interno" : c.metodo === "ES" ? "estándar externo" : "adición de estándar con estándar interno";
  const vecino: Comp = c.metodo === "ES" ? ACETATO : otro;
  const sst: Parameters<typeof secSST>[0] = {
    analito: an, otro: vecino,
    tR: [tRof(an), tRof(an) + 0.01, tRof(an)],
    w: an.key === "benceno" ? [0.075, 0.076, 0.075] : [0.085, 0.084, 0.085],
    tROtro: tRof(vecino), wOtro: vecino.key === "acetato" ? 0.07 : vecino.key === "tolueno" ? 0.085 : 0.075,
    area: an.key === "benceno" ? [1_204_000, 1_187_000, 1_216_000] : [1_165_000, 1_182_000, 1_171_000],
    tAs: [1.08, 1.1, 1.07],
  };

  const fichasRows = [
    ficha(an, `es el **analito** y el **estándar externo (EE)**${c.metodo === "SA" ? " al que se hacen las adiciones" : ""}.`),
    ...(ei ? [ficha(ei, "es el **estándar interno (EI)**: parecido al analito, **no está en la muestra** y se agrega en cantidad constante.")] : [ficha(otro, "**no se usa** en esta práctica (no hay EI); aparece porque la guía pide la tabla fisicoquímica de los tres solventes del módulo.")]),
    ficha(ACETATO, "es el **disolvente** de todo; su pico (enorme) **se excluye** al normalizar áreas."),
  ];

  const metodoSec = c.metodo === "IS" ? secIS(c) : c.metodo === "ES" ? secES(c) : secSA(c);

  const desarrollo = [
    "#### En una frase",
    "",
    c.metodo === "IS"
      ? `Vas a (1) comprobar que tus pipetas no te mienten, (2) comprobar que el cromatógrafo está en forma antes de medir, (3) armar una curva de **${nom(an)}** con una cantidad fija de **${nom(ei!)}** como referencia para descubrir cuánto ${nom(an)} hay en una muestra problema, y (4) ver qué le pasa a la calidad de los picos cuando cambias la cantidad de muestra que entra a la columna (el *split*).`
      : c.metodo === "ES"
        ? `Vas a (1) comprobar tus pipetas, (2) comprobar que el cromatógrafo está apto, (3) armar una curva de **${nom(an)}** con patrones de concentración conocida, inyectarlos por separado y **leer la muestra en esa curva**, y (4) ver cómo cambia la calidad de los picos con el *split*. Es el método más simple: sin referencia interna.`
        : `Vas a ${A ? "(1) comprobar tus pipetas, (2) comprobar la idoneidad del sistema, (3) " : ""}determinar **${nom(an)}** en una muestra **agregándole cantidades crecientes del propio analito** (adición de estándar) con **${nom(ei!)}** como estándar interno, y ${A ? "(4) ver el efecto del split" : "ver cómo el modo de elución (isotérmico o con rampa) y el split afectan la idoneidad y la cuantificación"}.`,
    "",
    `> **Analogía — tres maneras de pesar una papa.** *Estándar externo:* la pesas en una balanza que calibraste antes con pesas conocidas. *Estándar interno:* la pones en el plato junto a una papa de peso conocido y miras la proporción. *Adición de estándar:* la pesas, le agregas pesos conocidos sobre el mismo plato y ves cuánto sube la aguja. Las tres dan el mismo peso si todo va bien; difieren en **qué errores corrigen**.`,
    "",
    "#### Ojo con la guía: cosas que hay que aclarar",
    "",
    ...c.avisos.map((a) => `- ${a}`),
    "- **«ppm»**: la guía no dice si es **µL/L (v/v)** o **mg/L**. Aquí se trabaja en v/v (asume aditividad de **volúmenes**); para pasar a mg/L se multiplica por la densidad (benceno 0,8765 mg/µL; tolueno 0,8669 mg/µL).",
    "- Para **HETP** necesitas la **longitud de la columna** (L) y para **k′** el tiempo muerto (t₀): anótalos de la ficha del método.",
    "",
    "#### Fichas de las moléculas y reactivos de esta práctica",
    "",
    ...fichas(fichasRows),
    "",
    `**Por qué importa la clasificación USP ⟨467⟩.** Divide los solventes residuales por riesgo: **Clase 1** (se evitan; benceno), **Clase 2** (se limitan; tolueno) y **Clase 3** (poco tóxicos; acetato de etilo). Cuantificar ${nom(an)} es un caso real de control de calidad: ${an.key === "benceno" ? "lo que se busca es que esté por debajo de **2 ppm**." : "lo que se busca es que esté por debajo de **890 ppm** (Opción 1)."}`,
    "",
    "#### Cómo funciona el cromatógrafo en una vuelta",
    "",
    "1. **Inyector:** 1 µL de líquido se evapora al instante en un bloque caliente.",
    "2. **Split:** una válvula **desvía** la mayor parte del vapor al desecho y deja pasar solo 1 ÷ (1 + S) a la columna.",
    "3. **Columna:** un tubo largo y delgado por donde el gas portador arrastra los vapores; los que «prefieren» la fase estacionaria se atrasan. En una fase apolar el orden sigue el **punto de ebullición**.",
    `4. **Detector:** ${c.det.includes("FID") ? "el FID quema el compuesto en una llama y mide una corriente proporcional a los carbonos que arden" : "el MS ioniza y fragmenta el compuesto (benceno m/z 78; tolueno m/z 91 y 92; acetato de etilo m/z 43 y 88)"}.`,
    "5. **Cromatograma:** el eje x es el tiempo (**t_R**) y el eje y es la señal; el **área** del pico es proporcional a la cantidad.",
    "",
    "> **Analogía — una carrera de relevos.** El gas portador es la pista; la fase estacionaria es el barro. Los corredores llegan a la meta en orden según cuánto se enlodan: el **tiempo** de llegada es el t_R y *cuántos* llegan es el área.",
    "",
    ...(A ? [...secMicropipetas(), "", ...secSST(sst), ""] : [...secSST(sst, "Sistema de idoneidad (SST) con tres inyecciones"), ""]),
    ...metodoSec,
    "",
    ...secNormalizacion(an, { ei, nota: !A ? "En la guía esta tabla admite hasta **15 picos**: la muestra puede ser más compleja que una mezcla de dos analitos." : undefined }),
    "",
    ...(A ? [...secSplit(an, an.key === "benceno" ? 2_000_000 : 1_900_000), ""] : [
      "#### Efecto del split y del modo de elución sobre la cuantificación",
      "",
      "El objetivo de la guía pide evaluar «cómo se afecta la cuantificación cuando se emplean diferentes relaciones de split» y la influencia de la elución **isotérmica** o con **rampas**. Repite la adición con dos relaciones de split (p. ej. 20:1 y 100:1) y compara: (a) el **área** (≈ 1 ÷ (1 + S)), (b) **R²** y **b ÷ m** (si la cuantificación depende del split, algo anda mal: el cociente R_a y el x-corte deben ser **casi iguales** porque el EI y el analito se reparten igual), y (c) la forma del pico. Con split bajo y concentraciones altas aparece **sobrecarga** (picos con frente) y la recta se curva.",
      "",
      `*Qué esperar:* el valor de ${nom(an)} calculado cambia poco (unos pocos %) mientras el pico siga simétrico; si cambia mucho, hay saturación del detector o discriminación del inyector.`,
      "",
    ]),
    ...secUSP(an),
    "",
    "#### Qué debe quedar en tu informe",
    "",
    ...(A ? ["- Tablas llenas de los **cuatro ensayos**, con unidades, y los cálculos de los volúmenes de la curva."] : ["- Tablas de la **SST (3 inyecciones)**, de la adición de estándar, de la normalización de áreas y las condiciones cromatográficas."]),
    "- Cromatogramas con el pico del solvente, el EE y (si hay) el EI identificados.",
    c.metodo === "IS" ? "- Ecuación de la curva, coeficiente de correlación, concentración hallada, concentración real y % de error; porcentaje por normalización." : c.metodo === "ES" ? "- Ecuación de la curva (área vs. ppm), coeficiente de correlación, concentración hallada, real y % de error; porcentaje por normalización." : "- Gráfica R_a vs. C_add con el x-corte señalado, ecuación, R², concentración en el vial y en la muestra original (con los factores de dilución) y % de error.",
    ...(A ? ["- Las gráficas del Ensayo IV: áreas, HETP, resolución, asimetría y NPT **contra la relación de split**."] : []),
    `- En la discusión: ${c.metodo === "IS" ? "por qué el EI mejora la cuantificación" : c.metodo === "ES" ? "por qué el EE es sensible al error de inyección" : "por qué la adición corrige el efecto matriz y por qué extrapolar aumenta la incertidumbre"}, isotérmico vs. rampa, límites de la normalización de áreas, compromiso del split y por qué ${nom(an)} se controla (USP ⟨467⟩).`,
  ].join("\n");

  const procedure = [
    ...(A ? [
      "#### Ensayo I — Verificación de la calibración de micropipetas",
      "1. Para **cada micropipeta asignada**, tarar un vaso de 25 mL y descargar **10 veces** el volumen **máximo** de **agua destilada** (alta: 1000 µL; baja: 200 µL), registrando el peso en mg.",
      "2. Repetir con el volumen **mínimo** (alta: 100 µL; baja: 20 µL).",
      "3. Anotar responsable, fecha, código de la pipeta, rango, última calibración, código de balanza, temperatura y densidad del agua; calcular promedio (mg y µL), desviación, %CV, error absoluto y relativo, y concluir.",
      "",
      "#### Ensayo II — Evaluación del sistema de idoneidad",
      "1. Con el **método asignado**, inyectar **3 veces** 1 µL del **punto medio** de la curva.",
      `2. Para el EE (${nom(an)}) registrar HETP, factor de asimetría, NPT, R (USP), k′, α y área de cada inyección; calcular promedio y %CV.`,
      "",
    ] : []),
    `#### ${A ? "Ensayo III — " : ""}Identificación y cuantificación${A ? "" : " (adición de estándar)"}`,
    ...(c.metodo === "IS" ? [
      `1. Con micropipetas, preparar **soluciones madre** de ${nom(an)} (EE) y ${nom(ei!)} (EI) en acetato de etilo (máximo 2 mL; si son dos madres, ≤ 1 mL cada una; asumir aditividad de volúmenes).`,
      "2. Calcular, **antes de pipetear**, los volúmenes de cada punto (V Sm EE, V Sm EI, V acetato y V final = 1 mL) para el rango asignado (40–1200 ppm) y comprobar que cada uno cabe en una micropipeta.",
      "3. Preparar los **4 puntos** de la curva en viales (el vial debe contener entre 1 y 2 mL).",
      "4. Inyectar 1 µL de cada punto (método asignado: isotérmico o gradiente) y registrar áreas de EE y EI y R_a.",
      "5. Inyectar 1 µL de la **muestra** y registrar t_R de la muestra y del EI.",
      "6. **Identificar:** comparar R_tr de la muestra con el del patrón y calcular el % de error.",
      "7. **Cuantificar:** ecuación de la curva, coeficiente de correlación, concentración hallada (ppm), concentración real y % de error.",
    ] : c.metodo === "ES" ? [
      `1. Con micropipetas, preparar **una solución madre** de ${nom(an)} (EE) en acetato de etilo (máximo 2 mL; asumir aditividad de volúmenes).`,
      "2. Calcular los volúmenes (V Sm EE, V acetato, V final = 1 mL) de **4 puntos** entre 40 y 1200 ppm (valores asignados) y comprobar que caben en las micropipetas.",
      "3. Preparar los 4 puntos (vial entre 1 y 2 mL) e inyectar 1 µL de cada uno en el método asignado; registrar las áreas.",
      "4. Inyectar 1 µL de la **muestra**; **identificar** comparando su t_R con el del patrón (% de error).",
      "5. **Cuantificar:** ecuación área vs. ppm, coeficiente de correlación, concentración hallada, real y % de error.",
    ] : A ? [
      `1. Preparar **soluciones madre** de ${nom(an)} (EE) y ${nom(ei!)} (EI) en acetato de etilo (máximo 2 mL; ≤ 1 mL cada una si son dos).`,
      "2. Preparar **5 puntos** de 1 mL «incluyendo la muestra»: un vial con la **muestra sola (M)** y cuatro con la **misma cantidad de muestra** más un volumen **creciente de EE (M + 1 … M + 4)**; el EI constante en todos.",
      "3. Inyectar 1 µL de cada vial y registrar áreas de EE y EI y R_a.",
      "4. Graficar R_a vs. concentración **agregada**; hallar la recta y el x-corte; **cuantificar** la muestra (corrigiendo diluciones), real y % de error.",
      "5. Anotar condiciones cromatográficas y llenar la tabla de **normalización de áreas** de la muestra (sin el solvente).",
    ] : [
      `1. Con micropipetas, preparar **soluciones madre** de ${nom(an)} (EE) y ${nom(ei ?? otro)} (EI) de máximo 2 mL en acetato de etilo (asumir aditividad de volúmenes). **Anota las concentraciones de las madres en µg/mL.**`,
      "2. **Diluir la muestra** (V inicial 1 mL → V de dilución en la curva, «µL en mL» de la tabla) y registrar el factor de dilución.",
      "3. Preparar **5 puntos de 1 mL** «incluyendo la muestra»: M (muestra sola) y M + EE creciente (cuatro adiciones), con **EI constante** y **el mismo volumen de muestra** en todos.",
      "4. Inyectar 1 µL de cada vial (GC-FID); registrar t_R del EE y del EI y las áreas.",
      "5. Con tres inyecciones del **punto medio** completar la SST (HETP, asimetría, NPT, R, k′, α, áreas; promedio y %CV).",
      "6. Cuantificar por adición de estándar (ecuación, r, resultado, concentración real y % de error) y por **normalización de áreas** de la muestra (hasta 15 picos, sin el solvente).",
    ]),
    "",
    ...(A ? [
      "#### Ensayo IV — SST con diferentes relaciones de split",
      "1. Con el **punto medio** de la curva, inyectar 1 µL con los métodos de split **I, II, III, IV y V**.",
      "2. Registrar para cada uno: relación de split, área, HETP, R (USP), asimetría y NPT.",
      "3. Graficar área, HETP, resolución, asimetría y NPT **contra la relación de split**.",
    ] : []),
  ].join("\n");

  const equations = [
    ...(A ? EQ_MICRO : []),
    ...EQ_SST,
    ...(c.metodo === "IS" ? [EQ_CURVA[0], ...EQ_IS, EQ_CURVA[1]] : c.metodo === "ES" ? [EQ_CURVA[0], ...EQ_ES, { ...EQ_CURVA[1], name: "Identificación por t_R y % de error", expression: "%error = #{t_{R,M} − t_{R,EE}|t_{R,EE}} × 100", variables: "M = muestra · EE = patrón · el numerador va en valor absoluto", description: "Sin EI no hay R_tr: se compara el tiempo absoluto en la misma corrida." }] : [...EQ_SA, EQ_IS[0], EQ_CURVA[1]]),
    EQ_NORM,
    EQ_SPLIT,
  ];

  const dataRequested = [
    ...(A ? [
      "**Ensayo I** (por micropipeta, volumen máximo y mínimo): responsable, fecha, código, rango, fecha de última calibración, código de balanza, solvente, T del lab, densidad del agua; 10 pesadas (mg); promedio (mg y µL), desviación (µL), %CV, error absoluto (µL), error relativo (%) y conclusión.",
    ] : []),
    `**${A ? "Ensayo II" : "Sistema de idoneidad"}:** HETP, factor de asimetría, NPT, R (USP), k′, α y área de las 3 inyecciones, con promedio y %CV.`,
    c.metodo === "IS"
      ? "**Cuantificación:** cálculos de la curva; tabla [ppm], V Sm EE, V Sm EI, V acetato, V final, área EE, área EI y R_a; t_R del EE, del EI y R_tr del patrón y de la muestra; % de error de identificación; ecuación, coeficiente de correlación, código de la muestra, resultado (ppm), concentración real y % de error."
      : c.metodo === "ES"
        ? "**Cuantificación:** cálculos de la curva; tabla [ppm], V Sm EE, V acetato, V final y área (las columnas de EI y R_a quedan tachadas); t_R del patrón y de la muestra y % de error; ecuación, coeficiente de correlación, código de la muestra, resultado (ppm), concentración real y % de error."
        : `**Cuantificación (adición de estándar):** tabla M, M + 1 … M + 4 con ${c.variante === "B" ? "V mL" : "V µL"} de Sm EE, Sm EI, acetato, muestra y final, áreas de EE y EI y R_a${c.variante === "B" ? "; V del EE y del EI (µL), concentración de cada madre (µg/mL), V inicial de muestra (1 mL) y dilución en la curva (µL en mL); t_R del EE y del EI" : ""}; ecuación, coeficiente de correlación, código de la muestra, resultado, concentración real y % de error.`,
    "**Condiciones cromatográficas:** método usado, características de la columna, fase estacionaria, polaridad, mecanismo de separación, isotérmico o rampas, split, T del inyector, T del detector y programación de temperatura.",
    `**Normalización de áreas:** tabla de picos (${A ? "hasta 5" : "hasta 15"}; área y %), suma total y porcentaje de ${nom(an)}.`,
    ...(A ? ["**Ensayo IV:** para cada split (1 a 5): relación de split, área, HETP, R (USP), asimetría y NPT, y las gráficas contra la relación de split."] : []),
    ...(A ? ["**Tabla de características** de benceno, tolueno y acetato de etilo (estructura, clase USP ⟨467⟩, PM, densidad, presión de vapor, p. ebullición, solubilidad) para entregar el día de la práctica."] : []),
  ];

  const keyPoints = [
    ...(A ? ["**Antes de la práctica:** traer **llena** la tabla de benceno, tolueno y acetato de etilo (estructura, **clase USP ⟨467⟩**, PM, densidad, presión de vapor, p. ebullición, solubilidad). Datos de partida en el desarrollo; verifica en la SDS."] : []),
    c.metodo === "ES"
      ? `**Roles:** ${nom(an)} = **analito y estándar externo (EE)** · acetato de etilo = **disolvente** · **sin estándar interno**: todo error de inyección pasa al resultado.`
      : `**Roles:** ${nom(an)} = **analito y EE** · ${nom(ei!)} = **estándar interno (EI)** · acetato de etilo = **disolvente** (su pico se excluye al normalizar).`,
    "**Seguridad:** benceno carcinógeno, los tres inflamables y volátiles → **campana**, guantes para aromáticos, gafas, sin llamas; residuos al recipiente de solventes orgánicos.",
    ...(A ? [
      "**Ensayo I:** 10 pesadas de **agua destilada** con el volumen máximo y el mínimo de cada micropipeta; V = m ÷ ρ_agua; reporta promedio, desviación, **%CV**, error absoluto y relativo.",
      "**Ensayo II:** **3 inyecciones** del punto medio; HETP, asimetría, NPT, R (USP), k′, α y áreas (solo EE), con promedio y %CV.",
    ] : ["**SST:** **3 inyecciones** del punto medio de la curva; HETP, asimetría, NPT, R (USP), k′, α y áreas, con promedio y %CV."]),
    c.metodo === "IS"
      ? "**Curva:** madres en acetato de etilo (≤ 2 mL; ≤ 1 mL si son dos); **4 puntos de 1 mL** entre 40 y 1200 ppm; **EI constante**; cada volumen debe caber en una pipeta (20–200 o 100–1000 µL). **Identifica** con R_tr y **cuantifica** con R_a vs. C."
      : c.metodo === "ES"
        ? "**Curva:** **una sola madre**, 4 puntos de 1 mL entre 40 y 1200 ppm; cada volumen debe caber en una pipeta; inyecta cada punto y la muestra con el mismo método. **Identifica** por t_R y **cuantifica** con área vs. C."
        : `**Adición:** 5 viales de 1 mL: **muestra sola + 4 adiciones crecientes** de EE; **mismo volumen de muestra y mismo EI** en todos; x-corte = concentración del analito en el vial; **corrige diluciones**${c.variante === "B" ? " (la muestra se diluye antes y las madres se expresan en µg/mL)" : ""}.`,
    "**Condiciones del método:** anota columna (fase estacionaria, polaridad, mecanismo de separación), si es **isotérmico o con rampas**, split, T del inyector y del detector y la programación de temperatura.",
    ...(A ? ["**Ensayo IV:** 1 µL del punto medio con **5 relaciones de split (I–V)**; gráficas de área, HETP, R, asimetría y NPT vs. split."] : ["**Split:** compara al menos dos relaciones de split y verifica que el resultado cuantitativo casi no cambie."]),
  ];

  const studyTopics = [
    "Cromatografía de gases: inyector (split/splitless), columna capilar, gas portador, detectores FID y MS.",
    "Parámetros de la SST (USP ⟨621⟩): N, HETP, R, T, k′, α y repetibilidad de áreas.",
    c.metodo === "IS" ? "Estándar interno: criterios de elección, relación de áreas y qué errores cancela." : c.metodo === "ES" ? "Estándar externo: linealidad, factor de respuesta y sensibilidad al error de inyección." : "Adición de estándar: efecto matriz, extrapolación, factores de dilución e incertidumbre del x-corte.",
    "Normalización de áreas: supuestos (misma respuesta del detector) y límites.",
    "Isotérmico vs. programación de temperatura: efecto sobre el ancho de pico y la resolución.",
    "Solventes residuales: USP ⟨467⟩, clases 1, 2 y 3, EDP y límite en ppm.",
    "Calibración gravimétrica de micropipetas (ISO 8655): error sistemático y aleatorio.",
    "Regresión lineal por mínimos cuadrados, residuos y coeficiente de correlación.",
  ];

  const quiz = c.metodo === "IS" ? quizIS(c) : c.metodo === "ES" ? quizES(c) : quizSA(c);
  const exam = [c.metodo === "IS" ? examIS(c) : c.metodo === "ES" ? examES(c) : examSA(c), examSST(c, vecino)];

  const flowcharts = [
    {
      title: A ? "Secuencia de los cuatro ensayos" : "Secuencia de la práctica",
      definition: ["flowchart TD",
        ...(A ? [
          '  A["Ensayo I: calibrar micropipetas con agua"] --> B["Ensayo II: 3 inyecciones del punto medio y calcular la SST"]',
          '  B --> C["Preparar madres en acetato de etilo"]',
        ] : [
          '  A["Preparar madres en acetato de etilo"] --> B["Diluir la muestra y calcular los volumenes"]',
          '  B --> C["Preparar 5 viales: muestra sola y 4 adiciones"]',
        ]),
        c.metodo === "IS" ? '  C --> D["Calcular y preparar 4 puntos de 1 mL con EI constante"]' : c.metodo === "ES" ? '  C --> D["Calcular y preparar 4 puntos de 1 mL sin EI"]' : A ? '  C --> D["Preparar M y M mas EE creciente con EI constante"]' : '  C --> D["Inyectar los 5 viales y 3 veces el punto medio"]',
        '  D --> E["Inyectar los puntos y la muestra"]',
        c.metodo === "IS" ? '  E --> F["Identificar con R_tr y cuantificar con R_a"]' : c.metodo === "ES" ? '  E --> F["Identificar por tR y cuantificar con area vs C"]' : '  E --> F["Graficar R_a vs C agregada y hallar el x-corte"]',
        '  F --> G["Normalizar areas de la muestra sin el solvente"]',
        ...(A ? ['  G --> H["Ensayo IV: punto medio con 5 relaciones de split"]', '  H --> I["Graficas, discusion e informe"]'] : ['  G --> H["Comparar splits o modos de elucion"]', '  H --> I["Discusion e informe"]']),
      ].join("\n"),
    },
  ];

  return {
    number: c.number,
    labModule: "Módulo III",
    title: c.titulo,
    moduleSlug: "cromatografia-fundamentos",
    fundamento:
      `En un **cromatógrafo de gases (${c.det})** se separan los componentes de una mezcla volátil y cada uno aparece como un **pico**. Esta práctica cuantifica **${nom(an)}** (analito) en una muestra por **${metodoTxt}**, con **acetato de etilo** como disolvente, y ${A ? "tiene cuatro ensayos: (I) verificar las **micropipetas**; (II) la **idoneidad del sistema (SST)**; (III) **identificar** por retención y **cuantificar**, y comparar con la **normalización de áreas**; (IV) el efecto de la **relación de split** en la SST." : "evalúa además cómo la **idoneidad del sistema** (isotérmico vs. rampa) y el **split** afectan la cuantificación de una muestra más compleja (hasta 15 picos)."} ${c.metodo === "IS" ? "El estándar interno cancela las variaciones de inyección." : c.metodo === "ES" ? "Sin estándar interno, la repetibilidad de la inyección manda el resultado." : "La adición corrige el efecto de la matriz porque calibra dentro de la propia muestra."}`,
    desarrollo,
    keyPoints,
    procedure,
    equations,
    dataRequested,
    studyTopics,
    quizQuestions: quiz,
    examExercises: exam,
    flowcharts,
  };
}

// ───────────────────────────── configuración de cada práctica ─────────────────────────────

const AVISO_DETECTOR_FID = "El título y los objetivos dicen **GC/FID**: el detector es de ionización de llama (las áreas vienen en µV·s).";

export const aifLabPracticesModuloIIIGC: LabPracticeContent[] = [
  build({
    number: 2, an: TOLUENO, ei: BENCENO, metodo: "IS", variante: "A", det: "GC/FID", k: 1, real: 700,
    titulo: "Identificación y cuantificación de tolueno con benceno como estándar interno por GC/FID (micropipetas, idoneidad del sistema y relación de split)",
    avisos: [
      AVISO_DETECTOR_FID,
      "**Es la Práctica 1 «al revés»:** el analito es el **tolueno (EE)** y el **benceno** es el **estándar interno (EI)**. El EI sale **antes** que el analito (benceno 80,1 °C < tolueno 110,6 °C), y R_tr = t_R,EE ÷ t_R,EI queda **> 1**.",
      "**Seguridad:** aquí el benceno (carcinógeno) se usa como **patrón interno** en cada vial, no solo como analito: mismo cuidado de campana y guantes.",
      "**«Rtr … min»**: es una razón de tiempos, adimensional; los «min» de la guía sobran. **«R y α únicamente para el EE»:** comparan dos picos; lo natural es EE contra el EI (confirma con el docente).",
    ],
  }),
  build({
    number: 3, an: BENCENO, metodo: "ES", variante: "A", det: "GC/FID", k: 0, real: 750,
    titulo: "Identificación y cuantificación de benceno por estándar externo por GC/FID (micropipetas, idoneidad del sistema y relación de split)",
    avisos: [
      AVISO_DETECTOR_FID,
      "**No hay estándar interno:** la guía pide una sola solución madre de EE; en la tabla las columnas de **EI y R_a aparecen tachadas** («XXX»). Se grafica **área vs. concentración**.",
      "**Identificación sin EI:** no existe R_tr; se compara el **t_R de la muestra con el del patrón** (en la misma corrida). El formato de resultados conserva los campos t_R,EI y R_tr heredados de la Práctica 1: **no aplican** sin EI.",
      "**R y α «únicamente para el EE»:** sin EI, el vecino más cercano es el disolvente o una impureza; confirma con el docente contra qué pico se calculan.",
    ],
  }),
  build({
    number: 4, an: TOLUENO, metodo: "ES", variante: "A", det: "GC/FID", k: 1, real: 800,
    titulo: "Identificación y cuantificación de tolueno por estándar externo por GC/FID (micropipetas, idoneidad del sistema y relación de split)",
    avisos: [
      AVISO_DETECTOR_FID,
      "**Es la Práctica 3 con tolueno:** una sola madre de EE, 4 puntos, **sin EI** (columnas de EI y R_a tachadas). El tolueno sale **después** del acetato de etilo; al ser menos volátil que el benceno, en isotérmico tarda más y su pico tiende a ser más ancho.",
      "**Identificación sin EI:** por t_R absoluto de muestra vs. patrón.",
      "**Detalle de la guía:** el formato de resultados conserva los campos de EI (t_R,EI, R_tr) heredados de la Práctica 1: **no aplican** sin estándar interno; confirma con el docente cuáles se llenan.",
    ],
  }),
  build({
    number: 5, an: BENCENO, ei: TOLUENO, metodo: "SA", variante: "A", det: "GC/FID", k: 0, real: 1500,
    titulo: "Identificación y cuantificación de benceno por adición de estándar con tolueno como estándar interno por GC/FID",
    avisos: [
      AVISO_DETECTOR_FID,
      "**La curva ya no es de 4 puntos sino de 5 «incluyendo la muestra»:** M (muestra sola) y cuatro viales con **volumen creciente de EE** (M + 1 … M + 4).",
      "**La tabla no trae columna de volumen de muestra:** define con el docente cuántos µL de muestra van en cada vial (el **mismo** en los 5).",
      "**«Concentración real» y «% de error»:** se comparan con el valor asignado a tu muestra; el resultado de la adición se corrige por las diluciones del vial.",
    ],
  }),
  build({
    number: 6, an: TOLUENO, ei: BENCENO, metodo: "SA", variante: "A", det: "GC-MS", k: 1, real: 1800,
    titulo: "Identificación y cuantificación de tolueno por adición de estándar con benceno como estándar interno (GC-MS / GC-FID)",
    avisos: [
      "**El título dice «GC-MS» pero el objetivo dice «GC/FID»** (y las áreas vienen en µV, típicas del FID). Pregunta con qué detector se corre; si es **MS**, además de áreas verás espectros (tolueno m/z 91 y 92; benceno m/z 78) y **no** aplica la predicción teórica de la pendiente por masa de carbono.",
      "**Es la Práctica 5 «al revés»:** el EE al que se hacen las adiciones es el **tolueno** y el EI es el **benceno**, que sale **antes**.",
      "**Seguridad:** el benceno (carcinógeno) se agrega a los 5 viales como EI: campana, guantes y gafas.",
      "**La tabla no trae columna de volumen de muestra:** define el volumen (el mismo en los 5 viales) con el docente.",
    ],
  }),
  build({
    number: 7, an: BENCENO, ei: TOLUENO, metodo: "SA", variante: "B", det: "GC-FID", k: 0, real: 2400,
    titulo: "Cuantificación de benceno por adición de estándar por GC-FID (muestra diluida, idoneidad del sistema y normalización de áreas)",
    avisos: [
      "**Es una práctica más corta:** no trae el Ensayo I (micropipetas) ni una tabla de split aparte; sí trae **SST con 3 inyecciones**, **adición de estándar** y **normalización de áreas** (hasta **15 picos**).",
      "**El objetivo menciona el split, pero el procedimiento no dice cómo evaluarlo:** pregunta al docente si se repite la adición con otra relación de split.",
      "**Unidades en µg/mL y volúmenes en mL:** la tabla pide la concentración de cada madre en **µg/mL** (usa la densidad) y la columna de volúmenes está en **mL**, no en µL.",
      "**Muestra diluida:** «V. inicial 1 mL» y «V. dilución en la C.C. … µL en … mL»: la muestra se diluye antes de entrar a la curva; anota el factor de dilución.",
      "**La guía trae día de la semana (miércoles/jueves/viernes)**: son los grupos; verifica el tuyo.",
    ],
  }),
  build({
    number: 8, an: TOLUENO, ei: BENCENO, metodo: "SA", variante: "B", det: "GC-FID", k: 1, real: 2100,
    titulo: "Cuantificación de tolueno por adición de estándar por GC-FID (muestra diluida, idoneidad del sistema y normalización de áreas)",
    avisos: [
      "**Errata de la guía:** el procedimiento dice «soluciones madre de tolueno (EE) y de máximo 2 mL…» y **omite el estándar interno**; la tabla sí trae las columnas de EI y R_a. Por simetría con la Práctica 7, el EI sería el **benceno**: **confírmalo con el docente** antes de preparar.",
      "**Es la Práctica 7 con tolueno:** SST con 3 inyecciones, adición de estándar con muestra diluida y normalización de áreas (hasta 15 picos).",
      "**Unidades en µg/mL y volúmenes en mL** (misma advertencia de la Práctica 7); la densidad del tolueno es 0,8669 g/mL = 866,9 µg/µL.",
      "**Seguridad:** si el EI es benceno (carcinógeno), trabaja en campana.",
    ],
  }),
];

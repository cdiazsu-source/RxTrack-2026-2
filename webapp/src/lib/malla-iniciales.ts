/**
 * Iniciales de cada asignatura para el mapa de la malla (`components/malla-map.tsx`). Son solo de
 * presentación: no se guardan en la base de datos. Para cambiar una, edita su renglón de `INICIALES`
 * (la clave es el nombre tal como está en la malla; da igual la tilde o la mayúscula).
 *
 * Lo que no esté aquí (una materia que añadas a mano) recibe iniciales automáticas: la primera letra de
 * sus dos primeras palabras con contenido, y un número si ya las usa otra.
 */
import { normName, type MallaRow } from "@/lib/malla";

const INICIALES: Record<string, string> = {
  // I
  "Principios de química": "PQ",
  "Laboratorio de técnicas básicas en química": "LT",
  "Cálculo diferencial": "CD",
  "Biología molecular y celular": "BC",
  "Introducción a la farmacia": "IF",
  // II
  "Química orgánica I": "O1",
  "Laboratorio de química orgánica I": "LO",
  "Principios de análisis químico": "PA",
  "Laboratorio de principios de análisis químico": "LA",
  "Mecánica y ondas para biociencias": "MO",
  "Bioestadística fundamental": "BE",
  // III
  "Química orgánica II": "O2",
  "Química inorgánica farmacéutica": "QI",
  Bioquímica: "BQ",
  "Fisicoquímica I": "FQ",
  // IV
  Fisioanatomía: "FA",
  "Microbiología general": "MG",
  "Operaciones unitarias farmacéuticas": "OU",
  "Farmacognosia y fitoquímica": "FN",
  // V
  Fisiopatología: "FP",
  "Microbiología farmacéutica": "MF",
  "Farmacotecnia I": "F1",
  "Farmacia química I": "Q1",
  // VI
  "Farmacología general": "FG",
  "Salud pública y farmacia": "SP",
  "Farmacotecnia II": "F2",
  "Análisis instrumental farmacéutico": "AI",
  "Biofarmacia y farmacocinética": "BF",
  "Farmacia química II": "Q2",
  "Administración farmacéutica": "AD",
  // VII
  "Farmacología especial": "FE",
  "Gestión de servicios farmacéuticos": "GS",
  "Legislación farmacéutica": "LF",
  Toxicología: "TX",
  // VIII
  "Farmacia industrial": "FI",
  "Control de calidad farmacéutico": "CC",
  "Aseguramiento de calidad": "AC",
  // IX y X
  "Farmacia hospitalaria": "FH",
  "Trabajo de grado": "TG",
  // Optativas y libre elección que ya viste
  "Álgebra lineal": "AL",
  "Estadística social fundamental": "ES",
  "Introducción a la ciencia de materiales": "CM",
  Farmacoterapia: "TE",
  "Historia e identidad de la medicina y las profesiones de la salud": "HI",
  "Biología molecular de la célula": "BL",
  "Cátedra Nacional en sostenibilidad y cambio climático": "CS",
  "A luchar por la educación superior de servicio a derecho fundamental": "EL",
  "Resistencia a insecticidas": "RI",
  "Biotecnología para no biotecnólogos": "BN",
  "Cátedra de Sede Manuel Ancízar: Centenario Orlando Fals Borda": "MA",
  "Constitución, democracia y paz": "CP",
  "Filosofía de la Mente": "FM",
  "Psicoanálisis, sujeto y problemáticas": "PS",
  "Cuántica para todos y para todo": "CT",
  Odontogeriatría: "OG",
  // Filas genéricas del plan (varias comparten las mismas iniciales)
  "Libre elección": "LE",
  "Optativa disciplinar": "OD",
  "Optativa de fundamentación": "OF",
};

const FIJAS = new Map(Object.entries(INICIALES).map(([nombre, iniciales]) => [normName(nombre), iniciales]));
const GENERICAS = new Set(["LE", "OD", "OF"]);
const SIN_CONTENIDO = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "para", "a", "en", "con", "por", "un", "una", "al", "lo", "su", "sus", "que"]);

/** Iniciales por id de fila. Las genéricas (LE, OD, OF) pueden repetirse; las demás son únicas. */
export function initialsFor(rows: Pick<MallaRow, "id" | "name">[]): Map<string, string> {
  const result = new Map<string, string>();
  const used = new Set<string>();

  for (const r of rows) {
    const fija = FIJAS.get(normName(r.name));
    if (!fija) continue;
    result.set(r.id, fija);
    if (!GENERICAS.has(fija)) used.add(fija);
  }

  for (const r of rows) {
    if (result.has(r.id)) continue;
    const words = normName(r.name)
      .split(/[^a-z0-9]+/)
      .filter((w) => w && !SIN_CONTENIDO.has(w));
    const base = ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? words[0]?.[1] ?? "")).toUpperCase();
    let code = base;
    for (let n = 2; used.has(code); n++) code = `${base}${n}`;
    used.add(code);
    result.set(r.id, code);
  }
  return result;
}

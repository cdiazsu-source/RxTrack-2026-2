/**
 * Semestre activo y cortes de visibilidad.
 *
 * 2026-2S terminó (18-dic-2026) y ahora se trabaja 2027-1S. Nada se borra de la base:
 * estos cortes solo dejan de MOSTRAR lo anterior en la portada y el calendario. Para
 * volver a verlo basta mover la fecha (o, cuando exista el selector de semestre,
 * reemplazar estos cortes por el semestre elegido).
 */

export const ACTIVE_SEMESTER = "2027-1S";

/** Valor de `Subject.semester` de las asignaturas del semestre activo (la portada solo lista estas). */
export const ACTIVE_SUBJECT_SEMESTER = "2027-1";

/** «Últimas actualizaciones» de la portada arranca vacío: solo muestra actividad desde esta hora (Bogotá). */
export const FEED_SINCE = new Date("2026-12-19T00:00:00-05:00");

/** Fechas clave, clases y eventos del calendario: solo desde el inicio del año del semestre activo. */
export const CALENDAR_SINCE = new Date("2027-01-01T00:00:00Z");

// ───────────────────────── Semanas del semestre 2027-1S ─────────────────────────
// Las 16 semanas de clase salen del calendario académico oficial (`horario-2027-1.ts`):
// del 1-feb al 29-may son 17 semanas de calendario y Semana Santa (22 al 26-mar) no cuenta,
// así que quedan 16. Todo en fechas «solo día» (`YYYY-MM-DD`), calculadas en UTC.

import { HORARIO_BREAKS, SEMESTER_END, SEMESTER_START } from "@/lib/horario-2027-1";

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type WeekCell = {
  /** Número de semana de clase (1..16); `null` en la semana sin clases. */
  n: number | null;
  /** Lunes y domingo de esa semana (`YYYY-MM-DD`). */
  start: string;
  end: string;
  isBreak: boolean;
  breakName?: string;
};

export type SemesterWeeksState = {
  semester: string;
  cells: WeekCell[];
  /** Semanas de clase (16). */
  total: number;
  phase: "before" | "during" | "after";
  /** Índice en `cells` de la semana de hoy (null fuera del semestre). */
  currentIndex: number | null;
  /** Número de semana de clase de hoy (null en Semana Santa o fuera del semestre). */
  currentN: number | null;
  inBreak: boolean;
  /** Semanas de clase ya terminadas por completo. */
  doneWeeks: number;
  /** 0..100: semanas transcurridas (con la fracción de la actual) sobre el total. */
  value: number;
  /** Semanas de clase que quedan después de la actual. */
  weeksLeft: number;
  daysToStart: number;
  daysLeft: number;
  start: string;
  end: string;
};

/** Construye las semanas y dónde está `todayIso` (hora de Bogotá) dentro de ellas. */
export function semesterWeeksState(todayIso: string): SemesterWeeksState {
  const startMs = utc(SEMESTER_START);
  const endMs = utc(SEMESTER_END);
  const dow = new Date(startMs).getUTCDay(); // 0 = domingo
  const firstMonday = startMs - ((dow + 6) % 7) * DAY;

  const cells: WeekCell[] = [];
  let n = 0;
  for (let m = firstMonday; m <= endMs; m += 7 * DAY) {
    const start = iso(m);
    const end = iso(m + 6 * DAY);
    const brk = HORARIO_BREAKS.find((b) => b.start <= end && b.end >= start);
    if (!brk) n += 1;
    cells.push({ n: brk ? null : n, start, end, isBreak: Boolean(brk), breakName: brk?.name });
  }
  const total = n;

  const today = utc(todayIso);
  const phase = today < startMs ? "before" : today > endMs ? "after" : "during";
  const currentIndex = phase === "during" ? cells.findIndex((c) => c.start <= todayIso && todayIso <= c.end) : null;
  const cur = currentIndex !== null && currentIndex >= 0 ? cells[currentIndex] : null;

  const doneWeeks = cells.filter((c) => !c.isBreak && c.end < todayIso && (phase !== "before")).length;
  const offset = cur && !cur.isBreak ? Math.round((today - utc(cur.start)) / DAY) : 0;
  const frac = cur && !cur.isBreak ? Math.min(1, offset / 7) : 0;
  const value = phase === "after" ? 100 : phase === "before" ? 0 : ((doneWeeks + frac) / total) * 100;
  const weeksLeft = phase === "after" ? 0 : phase === "before" ? total : total - doneWeeks - (cur && !cur.isBreak ? 1 : 0);

  return {
    semester: ACTIVE_SEMESTER,
    cells,
    total,
    phase,
    currentIndex: cur ? currentIndex : null,
    currentN: cur?.n ?? null,
    inBreak: Boolean(cur?.isBreak),
    doneWeeks: phase === "after" ? total : doneWeeks,
    value,
    weeksLeft,
    daysToStart: Math.max(0, Math.round((startMs - today) / DAY)),
    daysLeft: Math.max(0, Math.round((endMs - today) / DAY)),
    start: SEMESTER_START,
    end: SEMESTER_END,
  };
}

/** Hoy en hora de Bogotá (UTC-5), como `YYYY-MM-DD`. */
export function bogotaTodayIso(now: Date = new Date()): string {
  return new Date(now.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
}

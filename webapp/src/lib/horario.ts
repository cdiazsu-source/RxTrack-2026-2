/**
 * Horario de clase: tipos y funciones puras (sin React ni acceso a datos), seguras para el cliente.
 * Los datos del semestre viven en `lib/horario-2027-1.ts`; la interfaz, en `components/horario/`.
 * Basado en el proyecto «QF Horario Interactivo» (github.com/cdiazsu-source/QF-Horario-Interactivo).
 */

import { canUseCourses } from "@/lib/courses";

/** Como los cursos personales y la malla: solo la cuenta con acceso total y sin alcance acotado. */
export const canUseHorario = canUseCourses;

export const DAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
export const DAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;
/** Días con clase en la cuadrícula (lunes a sábado). */
export const GRID_DAYS = [1, 2, 3, 4, 5, 6] as const;
/** Rango horario visible de la cuadrícula. */
export const DAY_START = 7;
export const DAY_END = 19;

export type HorarioSession = {
  day: number; // 0 = domingo … 6 = sábado
  start: string; // "HH:MM"
  end: string;
  room: string;
  roomCode: string;
  building: string;
};

export type HorarioCourse = {
  id: string;
  /** Código del SIA; `null` en actividades sin código (p. ej. UIFCE). */
  code: string | null;
  name: string;
  short: string;
  color: string;
  credits: number | null;
  type: string;
  kind: string;
  group: string;
  profs: string[];
  sessions: HorarioSession[];
};

export type PersonalBlock = {
  id: string;
  name: string;
  day: number;
  start: string;
  end: string;
  place: string;
  color: string;
  note: string;
};

export type HorarioEvent = {
  key: string;
  kind: "course" | "personal";
  courseId: string | null;
  title: string;
  short: string;
  color: string;
  day: number;
  start: string;
  end: string;
  place: string;
  building: string;
};

export type LaidOutEvent = HorarioEvent & { lane: number; lanes: number };

// ---------- Tiempo ----------

export const toMin = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (min: number): string => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const durH = (s: { start: string; end: string }): number => (toMin(s.end) - toMin(s.start)) / 60;

export function fmtDur(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h && m) return `${h} h ${m} min`;
  if (h) return h === 1 ? "1 hora" : `${h} horas`;
  return `${m} min`;
}

/** Horas con una cifra decimal y coma: 1,5. */
export const fmtH = (h: number): string => (Math.round(h * 10) / 10).toString().replace(".", ",");

export const roomLabel = (s: Pick<HorarioSession, "room" | "roomCode">): string =>
  s.room ? s.room + (s.roomCode ? ` (${s.roomCode})` : "") : "";

export const weeklyHours = (c: Pick<HorarioCourse, "sessions">): number => c.sessions.reduce((a, s) => a + durH(s), 0);

/** «2027-02-15» → fecha local (sin desfase de zona horaria). */
export function parseDate(v: string): Date {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export const validRange = (start: string, end: string): boolean => Boolean(start) && Boolean(end) && end >= start;

/** Periodo sin clases (p. ej. Semana Santa), ambos extremos incluidos. */
export type Break = { name: string; start: string; end: string };
const ymdStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const inBreak = (d: Date, breaks: Break[]): boolean => {
  const k = ymdStr(d);
  return breaks.some((b) => k >= b.start && k <= b.end);
};

// ---------- Festivos de Colombia (Ley Emiliani), calculados para cualquier año ----------

const holidayCache: Record<number, Set<string>> = {};
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

function holidaySet(year: number): Set<string> {
  if (holidayCache[year]) return holidayCache[year];
  const set = new Set<string>();
  const add = (d: Date) => set.add(dayKey(d));
  const nextMonday = (d: Date) => {
    const x = new Date(d);
    x.setDate(x.getDate() + ((8 - x.getDay()) % 7));
    return x;
  };
  // Fijos
  ([[0, 1], [4, 1], [6, 20], [7, 7], [11, 8], [11, 25]] as const).forEach(([m, d]) => add(new Date(year, m, d)));
  // Trasladados al lunes siguiente
  ([[0, 6], [2, 19], [5, 29], [7, 15], [9, 12], [10, 1], [10, 11]] as const).forEach(([m, d]) => add(nextMonday(new Date(year, m, d))));
  // Pascua (algoritmo anónimo gregoriano)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = new Date(year, month, day);
  const off = (n: number) => {
    const x = new Date(easter);
    x.setDate(x.getDate() + n);
    return x;
  };
  // Jueves y Viernes Santo; Ascensión (+43), Corpus Christi (+64) y Sagrado Corazón (+71), ya en lunes
  [-3, -2, 43, 64, 71].forEach((n) => add(off(n)));
  return (holidayCache[year] = set);
}

export const isHoliday = (dt: Date): boolean => holidaySet(dt.getFullYear()).has(dayKey(dt));

/** Fechas (hora local) en que cae `day` entre `startStr` y `endStr`, ambas incluidas. */
export function sessionDates(day: number, startStr: string, endStr: string, skipHolidays: boolean, breaks: Break[] = []): Date[] {
  const out: Date[] = [];
  const start = parseDate(startStr);
  const end = parseDate(endStr);
  const d = new Date(start);
  d.setDate(d.getDate() + ((day - d.getDay() + 7) % 7));
  for (; d <= end; d.setDate(d.getDate() + 7)) {
    if (skipHolidays && isHoliday(d)) continue;
    if (breaks.length && inBreak(d, breaks)) continue;
    out.push(new Date(d));
  }
  return out;
}

// ---------- Eventos de la semana ----------

export function buildEvents(
  courses: HorarioCourse[],
  personal: PersonalBlock[],
  hidden: string[],
  includeHidden = false,
): HorarioEvent[] {
  const out: HorarioEvent[] = [];
  courses.forEach((c) => {
    if (!includeHidden && hidden.includes(c.id)) return;
    c.sessions.forEach((s, i) =>
      out.push({
        key: `${c.id}:${i}`,
        kind: "course",
        courseId: c.id,
        title: c.name,
        short: c.short,
        color: c.color,
        day: s.day,
        start: s.start,
        end: s.end,
        place: roomLabel(s),
        building: s.building,
      }),
    );
  });
  if (includeHidden || !hidden.includes("personal")) {
    personal.forEach((p) =>
      out.push({
        key: `p:${p.id}`,
        kind: "personal",
        courseId: null,
        title: p.name,
        short: p.name,
        color: p.color || "#6b7280",
        day: Number(p.day),
        start: p.start,
        end: p.end,
        place: p.place || "",
        building: "",
      }),
    );
  }
  return out.sort((a, b) => a.day - b.day || toMin(a.start) - toMin(b.start));
}

/** Reparte en carriles los eventos de un mismo día que se solapan (p. ej. un bloque personal sobre una clase). */
export function layoutLanes(events: HorarioEvent[]): LaidOutEvent[] {
  const sorted = events.slice().sort((a, b) => toMin(a.start) - toMin(b.start) || toMin(b.end) - toMin(a.end));
  const out: LaidOutEvent[] = [];
  let cluster: LaidOutEvent[] = [];
  let clusterEnd = -1;
  let lanesEnd: number[] = [];
  const flush = () => {
    const n = lanesEnd.length;
    cluster.forEach((e) => (e.lanes = n));
    cluster = [];
    lanesEnd = [];
  };
  sorted.forEach((e) => {
    const s = toMin(e.start);
    const en = toMin(e.end);
    if (s >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    let lane = lanesEnd.findIndex((x) => x <= s);
    if (lane === -1) {
      lane = lanesEnd.length;
      lanesEnd.push(en);
    } else {
      lanesEnd[lane] = en;
    }
    const item: LaidOutEvent = { ...e, lane, lanes: 1 };
    cluster.push(item);
    out.push(item);
    clusterEnd = Math.max(clusterEnd, en);
  });
  flush();
  return out;
}

// ---------- Ahora / siguiente ----------

export type NowInfo = { day: number; min: number; live: HorarioEvent[]; next: HorarioEvent | null; delta: number };

export function nowInfo(events: HorarioEvent[], date: Date): NowInfo {
  const day = date.getDay();
  const min = date.getHours() * 60 + date.getMinutes();
  const live = events.filter((e) => e.day === day && toMin(e.start) <= min && min < toMin(e.end));
  let next: HorarioEvent | null = null;
  let best = Infinity;
  const nowAbs = day * 1440 + min;
  events.forEach((e) => {
    if (live.includes(e)) return;
    let delta = e.day * 1440 + toMin(e.start) - nowAbs;
    if (delta <= 0) delta += 7 * 1440;
    if (delta < best) {
      best = delta;
      next = e;
    }
  });
  return { day, min, live, next, delta: best };
}

export function relWhen(delta: number, e: HorarioEvent, day: number): string {
  if (delta < 60 * 18 && e.day === day) return `en ${fmtDur(delta)}`;
  if ((e.day - day + 7) % 7 === 1) return `mañana ${e.start}`;
  return `${DAYS[e.day].toLowerCase()} ${e.start}`;
}

// ---------- Contador de horas del semestre ----------

export type CourseCount = { total: number; done: number; sessions: number; holidaysLost: number; breaksLost: number; weekly: number };

export function courseCount(
  c: Pick<HorarioCourse, "sessions">,
  range: { start: string; end: string; skipHolidays: boolean; breaks?: Break[] },
  now: Date | null,
): CourseCount {
  let total = 0;
  let done = 0;
  let sessions = 0;
  let holidaysLost = 0;
  let breaksLost = 0;
  const breaks = range.breaks ?? [];
  if (validRange(range.start, range.end)) {
    c.sessions.forEach((s) => {
      const h = durH(s);
      sessionDates(s.day, range.start, range.end, false).forEach((d) => {
        if (inBreak(d, breaks)) {
          breaksLost += h; // Semana Santa: no hay clase (no se cuenta además como festivo)
          return;
        }
        if (isHoliday(d)) {
          holidaysLost += h;
          if (range.skipHolidays) return;
        }
        sessions++;
        total += h;
        if (!now) return;
        const st = new Date(d);
        const en = new Date(d);
        const [sh, sm] = s.start.split(":").map(Number);
        const [eh, em] = s.end.split(":").map(Number);
        st.setHours(sh, sm, 0, 0);
        en.setHours(eh, em, 0, 0);
        if (now >= en) done += h;
        else if (now > st) done += (now.getTime() - st.getTime()) / 3600000;
      });
    });
  }
  return { total, done, sessions, holidaysLost, breaksLost, weekly: weeklyHours(c) };
}

// ---------- Exportar a calendario (.ics, RFC 5545) ----------

const icsText = (s: string) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** Líneas de máx. 75 octetos UTF-8, sin partir caracteres ni secuencias de escape «\x». */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  const chars = Array.from(line);
  for (let i = 0; i < chars.length; i++) {
    let piece = chars[i];
    if (piece === "\\" && i + 1 < chars.length) piece += chars[++i];
    const b = enc.encode(piece).length;
    if (bytes + b > 75) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += piece;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

const ymd = (d: Date) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export type IcsOptions = {
  semester: string;
  start: string;
  end: string;
  skipHolidays: boolean;
  /** Periodos sin clases (Semana Santa): siempre se excluyen del calendario. */
  breaks?: Break[];
  alarm: boolean;
  courses: HorarioCourse[];
  personal: PersonalBlock[];
  events: HorarioEvent[];
  notes: Record<string, string>;
};

/** Devuelve el texto del .ics y cuántos eventos recurrentes incluye (0 = nada que exportar). */
export function buildIcs(o: IcsOptions): { text: string; count: number } {
  const start = parseDate(o.start);
  const end = parseDate(o.end);
  const untilStr = `${ymd(end)}T235959`;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const L: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//RxTrack//Horario ${o.semester}//ES`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:Horario ${o.semester} · QF UNAL`,
    "X-WR-TIMEZONE:America/Bogota",
    "BEGIN:VTIMEZONE",
    "TZID:America/Bogota",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0500",
    "TZOFFSETTO:-0500",
    "TZNAME:-05",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  let count = 0;
  o.events.forEach((x) => {
    const first = new Date(start);
    first.setDate(first.getDate() + ((x.day - first.getDay() + 7) % 7));
    if (first > end) return;
    const d = ymd(first);
    const course = x.courseId ? o.courses.find((c) => c.id === x.courseId) : null;
    const personal = x.kind === "personal" ? o.personal.find((p) => `p:${p.id}` === x.key) : null;
    const session = course ? course.sessions[Number(x.key.split(":")[1])] : null;
    const desc = course
      ? [
          course.name + (course.code ? ` (${course.code})` : ""),
          [course.kind, course.group, course.credits ? `${course.credits} créditos` : ""].filter(Boolean).join(" · "),
          course.profs.length ? `Profesores: ${course.profs.join(", ")}` : "",
          session?.building ?? "",
          o.notes[course.id] ? `Notas: ${o.notes[course.id]}` : "",
        ]
          .filter(Boolean)
          .join("\n")
      : ["Bloque personal", personal?.note ?? ""].filter(Boolean).join("\n");
    const breaks = o.breaks ?? [];
    const holidays = sessionDates(x.day, o.start, o.end, false).filter((dt) => inBreak(dt, breaks) || (o.skipHolidays && isHoliday(dt)));
    L.push(
      "BEGIN:VEVENT",
      `UID:${o.semester}-${x.key.replace(/[^a-z0-9]/gi, "")}-${d}@rxtrack-horario`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=America/Bogota:${d}T${x.start.replace(":", "")}00`,
      `DTEND;TZID=America/Bogota:${d}T${x.end.replace(":", "")}00`,
      `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[x.day]};UNTIL=${untilStr}`,
    );
    if (holidays.length) L.push(`EXDATE;TZID=America/Bogota:${holidays.map((h) => `${ymd(h)}T${x.start.replace(":", "")}00`).join(",")}`);
    L.push(`SUMMARY:${icsText(x.title)}`);
    if (x.place) L.push(`LOCATION:${icsText(`${x.place}${x.building ? ` – ${x.building}` : ""}, Universidad Nacional de Colombia, Bogotá`)}`);
    L.push(`DESCRIPTION:${icsText(desc)}`, x.kind === "course" ? `CATEGORIES:${icsText(`Clase,${o.semester}`)}` : "CATEGORIES:Personal");
    if (o.alarm) L.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(x.title)}`, "TRIGGER:-PT15M", "END:VALARM");
    L.push("END:VEVENT");
    count++;
  });
  L.push("END:VCALENDAR");
  return { text: `${L.filter(Boolean).map(fold).join("\r\n")}\r\n`, count };
}

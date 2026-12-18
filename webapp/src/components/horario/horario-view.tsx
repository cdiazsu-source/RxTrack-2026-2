"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, List, Plus, Printer, Table2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DAYS,
  DAYS_SHORT,
  DAY_END,
  DAY_START,
  GRID_DAYS,
  buildEvents,
  courseCount,
  durH,
  fmtH,
  fromMin,
  inBreak,
  isHoliday,
  layoutLanes,
  nowInfo,
  parseDate,
  relWhen,
  toMin,
  validRange,
  weeklyHours,
  type HorarioEvent,
  type PersonalBlock,
} from "@/lib/horario";
import { HORARIO_BREAKS, HORARIO_KEY_DATES, HORARIO_OFICIAL, HORARIO_SEMESTER, SEMESTER_END, SEMESTER_START } from "@/lib/horario-2027-1";
import { BlockDialog, CourseDialog, IcsDialog, NEW_BLOCK, type BlockDraft } from "@/components/horario/horario-dialogs";

type View = "week" | "list";
type Saved = {
  hidden: string[];
  notes: Record<string, string>;
  personal: PersonalBlock[];
  view: View | null;
  start: string;
  end: string;
  skipHolidays: boolean;
};

const KEY = "rxtrack:horario:2027-1:v1";
const DEFAULTS: Saved = { hidden: [], notes: {}, personal: [], view: null, start: SEMESTER_START, end: SEMESTER_END, skipHolidays: true };

/** Alto en píxeles de una hora en la cuadrícula semanal. */
const HOUR_PX = 56;
const HOURS = DAY_END - DAY_START;

const chip = "press inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors";
const chipIdle = "border-border bg-card text-foreground hover:border-primary/40 hover:bg-accent";

export function HorarioView() {
  const courses = HORARIO_OFICIAL;
  const [s, setS] = useState<Saved>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [detail, setDetail] = useState<{ id: string; idx: number | null } | null>(null);
  const [block, setBlock] = useState<BlockDraft | null>(null);
  const [icsOpen, setIcsOpen] = useState(false);

  // Carga lo guardado en este navegador (después del primer pintado, para no desajustar el HTML del servidor).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = { ...DEFAULTS, ...JSON.parse(raw) } as Saved;
        // Las fechas provisionales de la primera versión (15-feb a 12-jun) se reemplazan por el calendario oficial.
        if (saved.start === "2027-02-15" && saved.end === "2027-06-12") Object.assign(saved, { start: SEMESTER_START, end: SEMESTER_END });
        setS(saved);
      }
    } catch {
      /* sin almacenamiento o dato dañado: se usan los valores por defecto */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      /* sin almacenamiento: los cambios duran solo esta visita */
    }
  }, [s, ready]);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 760px)");
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const patch = (p: Partial<Saved>) => setS((x) => ({ ...x, ...p }));
  const view: View = s.view ?? (narrow ? "list" : "week");
  const range = { start: s.start, end: s.end, skipHolidays: s.skipHolidays, breaks: HORARIO_BREAKS };

  const events = useMemo(() => buildEvents(courses, s.personal, s.hidden), [courses, s.personal, s.hidden]);
  const info = useMemo(() => (now ? nowInfo(events, now) : null), [events, now]);
  // Semana Santa y festivos: el horario semanal no aplica ese día.
  const todayBreak = now ? HORARIO_BREAKS.find((b) => inBreak(now, [b])) : undefined;
  const todayHoliday = Boolean(now && !todayBreak && s.skipHolidays && isHoliday(now));
  const noClassToday = Boolean(todayBreak || todayHoliday);
  const liveKeys = new Set(noClassToday ? [] : info?.live.map((e) => e.key));
  const nextKey = todayBreak ? null : (info?.next?.key ?? null);

  const visible = courses.filter((c) => !s.hidden.includes(c.id));
  const credits = visible.reduce((a, c) => a + (c.credits ?? 0), 0);
  const hours = visible.reduce((a, c) => a + weeklyHours(c), 0);
  const subjects = visible.filter((c) => c.credits || c.code).length;

  function openByKey(key: string) {
    if (key.startsWith("p:")) {
      const p = s.personal.find((x) => x.id === key.slice(2));
      if (p) setBlock({ ...p });
      return;
    }
    const [id, idx] = key.split(":");
    setDetail({ id, idx: Number(idx) });
  }

  function saveBlock(b: BlockDraft) {
    const clean: PersonalBlock = { ...b, id: b.id ?? Math.random().toString(36).slice(2, 10), day: Number(b.day) };
    setS((x) => ({
      ...x,
      personal: b.id ? x.personal.map((p) => (p.id === clean.id ? clean : p)) : [...x.personal, clean],
      hidden: x.hidden.filter((h) => h !== "personal"),
    }));
    setBlock(null);
  }

  const course = detail ? (courses.find((c) => c.id === detail.id) ?? null) : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Resumen */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex w-full gap-2 sm:w-auto sm:gap-2.5">
          {(
            [
              [credits, "créditos"],
              [fmtH(hours), "horas de clase / semana"],
              [subjects, "asignaturas"],
            ] as const
          ).map(([n, label]) => (
            <div key={label} className="min-w-0 flex-1 rounded-xl border border-border bg-card px-3 py-2 sm:min-w-28 sm:flex-none sm:px-4">
              <b className="block text-xl tabular-nums">{n}</b>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Ahora / siguiente */}
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-xl border border-border border-l-4 border-l-destructive bg-card px-4 py-2.5 text-sm" aria-live="polite">
        {info && now ? (
          <>
            <span>
              <Lbl>Hoy</Lbl>
              {DAYS[info.day]} {fromMin(info.min)}
            </span>
            <span>
              <Lbl>Ahora</Lbl>
              {todayBreak ? (
                <>
                  Sin clases: {todayBreak.name} ({formatShort(todayBreak.start)} al {formatShort(todayBreak.end)})
                </>
              ) : todayHoliday ? (
                "Hoy es festivo: sin clases"
              ) : info.live.length ? (
                info.live.map((e, i) => (
                  <span key={e.key}>
                    {i > 0 && " | "}
                    <button type="button" onClick={() => openByKey(e.key)} className="underline decoration-border underline-offset-2 hover:decoration-primary">
                      {e.title}
                    </button>
                    {e.place && ` · ${e.place}`} · termina {e.end}
                  </span>
                ))
              ) : (
                "Sin clase"
              )}
            </span>
            {info.next && !todayBreak && (
              <span>
                <Lbl>Siguiente</Lbl>
                <button type="button" onClick={() => openByKey(info.next!.key)} className="underline decoration-border underline-offset-2 hover:decoration-primary">
                  {info.next.title}
                </button>{" "}
                · {relWhen(info.delta, info.next, info.day)}
                {info.next.place && ` · ${info.next.place}`}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">Cargando la hora…</span>
        )}
      </div>

      {/* Barra de herramientas */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div role="group" aria-label="Vista del horario" className="inline-flex overflow-hidden rounded-md border border-border">
          {(
            [
              ["week", "Semana", Table2],
              ["list", "Lista por día", List],
            ] as const
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              aria-pressed={view === k}
              onClick={() => patch({ view: k })}
              className={cn(
                "press inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium transition-colors",
                view === k ? "bg-primary text-primary-foreground" : "bg-card text-foreground hover:bg-accent",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {label}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button type="button" className={cn(chip, chipIdle)} onClick={() => setBlock({ ...NEW_BLOCK })}>
          <Plus className="h-4 w-4" aria-hidden />
          Bloque personal
        </button>
        <button type="button" className={cn(chip, chipIdle)} onClick={() => setIcsOpen(true)}>
          <CalendarPlus className="h-4 w-4" aria-hidden />
          Exportar a calendario (.ics)
        </button>
        <button type="button" className={cn(chip, chipIdle)} onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden />
          Imprimir
        </button>
      </div>

      {/* Asignaturas: marcar o desmarcar para mostrar u ocultar */}
      <section aria-label="Asignaturas (marca o desmarca para mostrar u ocultar)" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
        {courses.map((c) => {
          const off = s.hidden.includes(c.id);
          const when = c.sessions.map((x) => `${DAYS_SHORT[x.day]} ${x.start}–${x.end}`).join(" · ");
          return (
            <LegendChip
              key={c.id}
              off={off}
              color={c.color}
              name={c.name}
              onToggle={(on) => patch({ hidden: on ? s.hidden.filter((h) => h !== c.id) : [...s.hidden, c.id] })}
              onOpen={() => setDetail({ id: c.id, idx: null })}
              meta={
                <>
                  {c.credits ? [c.code, `${c.credits} créditos`].filter(Boolean).join(" · ") : `${c.kind} · sin créditos`} · {fmtH(weeklyHours(c))} h/sem
                  <br />
                  {when}
                </>
              }
            />
          );
        })}
        {s.personal.length > 0 && (
          <LegendChip
            off={s.hidden.includes("personal")}
            color="#6b7280"
            name="Bloques personales"
            striped
            onToggle={(on) => patch({ hidden: on ? s.hidden.filter((h) => h !== "personal") : [...s.hidden, "personal"] })}
            onOpen={() => setBlock({ ...NEW_BLOCK })}
            meta={`${s.personal.length} ${s.personal.length === 1 ? "bloque" : "bloques"} · guardados en este navegador`}
          />
        )}
      </section>

      {/* Cuadrícula semanal */}
      {view === "week" && (
        <section aria-label="Cuadrícula semanal" className="overflow-x-auto rounded-xl border border-border bg-card">
          <div className="min-w-[680px]">
            <div className="grid grid-cols-[3.5rem_repeat(6,minmax(0,1fr))] border-b border-border">
              <div />
              {GRID_DAYS.map((d) => {
                const h = events.filter((e) => e.day === d).reduce((a, e) => a + durH(e), 0);
                const today = info?.day === d;
                return (
                  <div key={d} className={cn("px-1.5 py-2 text-center text-sm font-semibold", today && "bg-secondary")}>
                    {DAYS[d]}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {h ? `${fmtH(h)} h` : "libre"}
                      {today && " · hoy"}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-[3.5rem_repeat(6,minmax(0,1fr))]">
              <div>
                {Array.from({ length: HOURS }, (_, i) => (
                  <div key={i} style={{ height: HOUR_PX }} className="pr-2 text-right text-xs tabular-nums text-muted-foreground">
                    <span className={cn("relative", i > 0 && "-top-2")}>{fromMin((DAY_START + i) * 60)}</span>
                  </div>
                ))}
              </div>
              {GRID_DAYS.map((d) => {
                const today = info?.day === d;
                const laid = layoutLanes(events.filter((e) => e.day === d));
                const total = HOURS * 60;
                return (
                  <div
                    key={d}
                    className={cn("relative border-l border-border", today && "bg-secondary/60")}
                    style={{
                      height: HOUR_PX * HOURS,
                      backgroundImage: `repeating-linear-gradient(to bottom, hsl(var(--border)) 0 1px, transparent 1px ${HOUR_PX}px)`,
                    }}
                  >
                    {laid.map((e) => {
                      const st = Math.max(toMin(e.start), DAY_START * 60);
                      const en = Math.min(toMin(e.end), DAY_END * 60);
                      if (en <= st) return null;
                      const top = ((st - DAY_START * 60) / total) * 100;
                      const height = ((en - st) / total) * 100;
                      const w = 100 / e.lanes;
                      const live = liveKeys.has(e.key);
                      const next = nextKey === e.key && info?.next?.day === info?.day;
                      return (
                        <button
                          key={e.key}
                          type="button"
                          onClick={() => openByKey(e.key)}
                          aria-label={`${e.title}, ${DAYS[e.day]} ${e.start} a ${e.end}${e.place ? `, ${e.place}` : ""}`}
                          className={cn(
                            "absolute overflow-hidden rounded-md p-1.5 text-left text-xs leading-tight text-white shadow-sm transition hover:brightness-110 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground",
                            live && "outline outline-[3px] outline-offset-1 outline-destructive",
                            next && "outline-dashed outline-2 outline-offset-1 outline-destructive",
                          )}
                          style={{
                            top: `calc(${top}% + 2px)`,
                            height: `calc(${height}% - 4px)`,
                            left: `calc(${w * e.lane}% + 3px)`,
                            width: `calc(${w}% - 6px)`,
                            backgroundColor: e.color,
                            ...(e.kind === "personal"
                              ? { backgroundImage: "repeating-linear-gradient(135deg, rgba(255,255,255,.16) 0 6px, transparent 6px 12px)" }
                              : null),
                          }}
                        >
                          <span className="block font-bold">{e.short}</span>
                          {e.place && <span className="block opacity-90">{e.place}</span>}
                          <span className="block tabular-nums opacity-85">
                            {e.start}–{e.end}
                          </span>
                        </button>
                      );
                    })}
                    {info && today && info.min >= DAY_START * 60 && info.min <= DAY_END * 60 && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20 h-0.5 bg-destructive before:absolute before:-left-1 before:-top-[3px] before:h-2 before:w-2 before:rounded-full before:bg-destructive"
                        style={{ top: `${((info.min - DAY_START * 60) / total) * 100}%` }}
                        title="Hora actual"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Lista por día */}
      {view === "list" && (
        <section aria-label="Lista por día" className="flex flex-col gap-2.5">
          {GRID_DAYS.map((d) => {
            const de = events.filter((e) => e.day === d);
            const h = de.reduce((a, e) => a + durH(e), 0);
            const today = info?.day === d;
            return (
              <div key={d} className={cn("overflow-hidden rounded-xl border bg-card", today ? "border-destructive" : "border-border")}>
                <h3 className="flex items-center justify-between border-b border-border px-4 py-2 text-base font-semibold">
                  <span>
                    {DAYS[d]}
                    {today && <span className="ml-2 rounded-full bg-destructive px-2 py-0.5 align-middle text-[10px] font-bold text-destructive-foreground">HOY</span>}
                  </span>
                  <small className="font-normal text-muted-foreground">{h ? `${fmtH(h)} h` : ""}</small>
                </h3>
                {de.length === 0 && <p className="px-4 py-2.5 text-sm text-muted-foreground">Sin clases</p>}
                {de.map((e) => (
                  <ListItem key={e.key} e={e} live={liveKeys.has(e.key)} next={nextKey === e.key} onOpen={() => openByKey(e.key)} kind={e.courseId ? (courses.find((c) => c.id === e.courseId)?.kind ?? "") : ""} />
                ))}
              </div>
            );
          })}
        </section>
      )}

      <KeyDates now={now} />

      {/* Contador de horas del semestre */}
      <Counter
        courses={courses}
        hidden={s.hidden}
        range={range}
        now={now}
        onRange={(r) => patch(r)}
        onOpen={(id) => setDetail({ id, idx: null })}
      />

      <p className="text-xs text-muted-foreground">
        Fechas del calendario académico oficial del primer período de 2027. Horarios tomados del SIA (semestre 2026-2S, grupo 1 de cada asignatura); se asume que se repiten en {HORARIO_SEMESTER}.{" "}
        <b>Por confirmar:</b> verifica en el SIA cuando se publique la oferta. Edificio
        564 = Gloria Amparo Galeano Garcés · Edificio 476 = Juan Herkrath Müller.
        <span className="print:hidden"> Tus notas, bloques personales y fechas se guardan solo en este navegador.</span>
      </p>

      <CourseDialog
        course={course}
        highlight={detail?.idx ?? null}
        note={course ? (s.notes[course.id] ?? "") : ""}
        onNote={(id, text) =>
          setS((x) => {
            const notes = { ...x.notes };
            if (text.trim()) notes[id] = text;
            else delete notes[id];
            return { ...x, notes };
          })
        }
        range={range}
        now={now}
        onClose={() => setDetail(null)}
      />
      <BlockDialog
        block={block}
        onSave={saveBlock}
        onDelete={(id) => {
          setS((x) => ({ ...x, personal: x.personal.filter((p) => p.id !== id) }));
          setBlock(null);
        }}
        onClose={() => setBlock(null)}
      />
      <IcsDialog
        open={icsOpen}
        start={s.start}
        end={s.end}
        skipHolidays={s.skipHolidays}
        courses={courses}
        personal={s.personal}
        hidden={s.hidden}
        notes={s.notes}
        buildAllEvents={(inc) => buildEvents(courses, s.personal, s.hidden, inc)}
        onApply={(r) => patch(r)}
        onClose={() => setIcsOpen(false)}
      />
    </div>
  );
}

/** Fechas clave del período académico, en relativo («en 45 días») y con la fecha al lado. */
function KeyDates({ now }: { now: Date | null }) {
  const today = now ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : null;
  return (
    <section aria-labelledby="horario-calendario" className="rounded-xl border border-border bg-card p-4">
      <h2 id="horario-calendario" className="font-display text-lg font-semibold">
        Calendario académico · primer período de 2027
      </h2>
      <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-5">
        {HORARIO_KEY_DATES.map((k) => {
          const d = parseDate(k.date);
          const diff = today ? Math.round((d.getTime() - today.getTime()) / 86400000) : null;
          const rel = diff === null ? "" : diff === 0 ? "hoy" : diff > 0 ? `en ${diff} ${diff === 1 ? "día" : "días"}` : `hace ${-diff} ${diff === -1 ? "día" : "días"}`;
          return (
            <li key={k.label} className="text-sm">
              <span className="block text-xs font-medium text-muted-foreground">{k.label}</span>
              <b>
                {k.until && "Hasta el "}
                {d.toLocaleDateString("es-CO", { day: "numeric", month: "long" })}
              </b>
              <span className="block text-xs text-muted-foreground">
                {[k.detail, rel].filter(Boolean).join(" · ")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** «2027-03-22» → «22 de marzo». */
const formatShort = (iso: string) => parseDate(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long" });

function Lbl({ children }: { children: React.ReactNode }) {
  return <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{children}</span>;
}

function LegendChip({
  off,
  color,
  name,
  meta,
  striped,
  onToggle,
  onOpen,
}: {
  off: boolean;
  color: string;
  name: string;
  meta: React.ReactNode;
  striped?: boolean;
  onToggle: (visible: boolean) => void;
  onOpen: () => void;
}) {
  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5", off && "opacity-50")}>
      <input
        type="checkbox"
        checked={!off}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={`Mostrar ${name}`}
        className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
      />
      <span
        className="mt-1.5 h-3 w-3 shrink-0 rounded-[3px]"
        style={{ background: color, ...(striped ? { backgroundImage: "repeating-linear-gradient(135deg, rgba(255,255,255,.35) 0 3px, transparent 3px 6px)" } : null) }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className="text-left font-semibold hover:underline">
          {name}
        </button>
        <div className="text-xs text-muted-foreground">{meta}</div>
      </div>
    </div>
  );
}

function ListItem({ e, live, next, kind, onOpen }: { e: HorarioEvent; live: boolean; next: boolean; kind: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-stretch gap-3 border-b border-border px-4 py-2.5 text-left last:border-b-0 hover:bg-accent/50">
      <span className="w-1.5 shrink-0 rounded" style={{ background: e.color }} aria-hidden />
      <span className="w-24 shrink-0 font-semibold tabular-nums">
        {e.start}–{e.end}
      </span>
      <span className="min-w-0 text-sm">
        <b>{e.title}</b>
        {live && <span className="ml-2 rounded-full bg-destructive px-2 py-0.5 align-middle text-[10px] font-bold text-destructive-foreground">AHORA</span>}
        {!live && next && <span className="ml-2 rounded-full border border-destructive px-2 py-0.5 align-middle text-[10px] font-bold text-destructive">SIGUIENTE</span>}
        <small className="block text-muted-foreground">
          {e.place || (e.kind === "personal" ? "Bloque personal" : "")}
          {kind && ` · ${kind}`}
        </small>
      </span>
    </button>
  );
}

function Counter({
  courses,
  hidden,
  range,
  now,
  onRange,
  onOpen,
}: {
  courses: typeof HORARIO_OFICIAL;
  hidden: string[];
  range: { start: string; end: string; skipHolidays: boolean; breaks: typeof HORARIO_BREAKS };
  now: Date | null;
  onRange: (r: { start?: string; end?: string; skipHolidays?: boolean }) => void;
  onOpen: (id: string) => void;
}) {
  const ok = validRange(range.start, range.end);
  const custom = range.start !== SEMESTER_START || range.end !== SEMESTER_END;

  let status = "";
  if (ok && now) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const a = parseDate(range.start);
    const b = parseDate(range.end);
    const week = Math.floor((today.getTime() - a.getTime()) / (7 * 86400000)) + 1;
    const weeks = Math.floor((b.getTime() - a.getTime()) / (7 * 86400000)) + 1;
    status =
      today < a
        ? `El semestre empieza en ${Math.round((a.getTime() - today.getTime()) / 86400000)} días (${a.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })}).`
        : today > b
          ? "Semestre terminado."
          : `Semana ${week} de ${weeks}.`;
  }

  const rows = ok
    ? courses.map((c) => {
        const k = courseCount(c, range, now);
        return { c, k, off: hidden.includes(c.id), pct: k.total ? Math.min(100, (k.done / k.total) * 100) : 0 };
      })
    : [];
  const T = rows.filter((r) => !r.off).reduce((a, r) => ({ weekly: a.weekly + r.k.weekly, sessions: a.sessions + r.k.sessions, total: a.total + r.k.total, done: a.done + r.k.done }), {
    weekly: 0,
    sessions: 0,
    total: 0,
    done: 0,
  });
  const tp = T.total ? Math.min(100, (T.done / T.total) * 100) : 0;

  return (
    <section aria-labelledby="horario-contador" className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="horario-contador" className="font-display text-lg font-semibold">
            Horas del semestre
          </h2>
          <p className="text-sm text-muted-foreground">Cuántas horas de clase tendrás en total, cuántas llevas y cuántas faltan{status && ` · ${status}`}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3 text-sm print:hidden">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Inicio
            <input type="date" value={range.start} onChange={(e) => onRange({ start: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            Fin
            <input type="date" value={range.end} onChange={(e) => onRange({ end: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground" />
          </label>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input type="checkbox" checked={range.skipHolidays} onChange={(e) => onRange({ skipHolidays: e.target.checked })} className="h-4 w-4 accent-[hsl(var(--primary))]" />
            Descontar festivos
          </label>
        </div>
      </div>

      {(!ok || custom) && (
        <p className="mt-3 rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
          {ok ? (
            <>
              <b>Fechas personalizadas.</b> El calendario académico oficial va del {SEMESTER_START} al {SEMESTER_END}.{" "}
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => onRange({ start: SEMESTER_START, end: SEMESTER_END })}>
                Volver a las fechas oficiales
              </button>
            </>
          ) : (
            <>
              <b>Revisa las fechas:</b> el fin debe ser igual o posterior al inicio.
            </>
          )}
        </p>
      )}

      {ok && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                {["Materia", "h/sem", "Sesiones", "Total semestre", "Cursadas", "Faltan", "Avance"].map((h) => (
                  <th key={h} className="px-2 py-1.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ c, k, off, pct }) => (
                <tr key={c.id} className={cn("border-b border-border/60", off && "opacity-50")}>
                  <td className="px-2 py-1.5">
                    <button type="button" onClick={() => onOpen(c.id)} className="flex items-center gap-2 text-left hover:underline">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: c.color }} aria-hidden />
                      {c.name}
                    </button>
                    {(k.holidaysLost > 0 || k.breaksLost > 0) && (
                      <small className="block pl-[18px] text-muted-foreground">
                        {[
                          k.breaksLost > 0 ? `${fmtH(k.breaksLost)} h de Semana Santa descontadas` : "",
                          k.holidaysLost > 0 ? (range.skipHolidays ? `${fmtH(k.holidaysLost)} h en festivos descontadas` : `${fmtH(k.holidaysLost)} h caen en festivo`) : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    )}
                  </td>
                  <td className="px-2 py-1.5 tabular-nums">{fmtH(k.weekly)}</td>
                  <td className="px-2 py-1.5 tabular-nums">{k.sessions}</td>
                  <td className="px-2 py-1.5 tabular-nums">{fmtH(k.total)} h</td>
                  <td className="px-2 py-1.5 tabular-nums">{fmtH(k.done)} h</td>
                  <td className="px-2 py-1.5 tabular-nums">{fmtH(k.total - k.done)} h</td>
                  <td className="px-2 py-1.5">
                    <Progress pct={pct} color={c.color} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td className="px-2 py-2">Total (materias visibles)</td>
                <td className="px-2 py-2 tabular-nums">{fmtH(T.weekly)}</td>
                <td className="px-2 py-2 tabular-nums">{T.sessions}</td>
                <td className="px-2 py-2 tabular-nums">{fmtH(T.total)} h</td>
                <td className="px-2 py-2 tabular-nums">{fmtH(T.done)} h</td>
                <td className="px-2 py-2 tabular-nums">{fmtH(T.total - T.done)} h</td>
                <td className="px-2 py-2">
                  <Progress pct={tp} color="hsl(var(--primary))" />
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}

/** Barra de avance con el número crudo al lado (regla de producto: el progreso siempre visible). */
function Progress({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="w-9 text-xs tabular-nums text-muted-foreground">{Math.round(pct)}%</span>
    </div>
  );
}

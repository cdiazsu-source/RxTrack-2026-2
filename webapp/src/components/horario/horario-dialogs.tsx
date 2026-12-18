"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  DAYS,
  DAY_END,
  DAY_START,
  buildIcs,
  courseCount,
  fmtH,
  roomLabel,
  toMin,
  validRange,
  weeklyHours,
  type HorarioCourse,
  type HorarioEvent,
  type PersonalBlock,
} from "@/lib/horario";
import { HORARIO_BREAKS, HORARIO_SEMESTER, SEMESTER_END, SEMESTER_START } from "@/lib/horario-2027-1";

/** Ventana modal nativa (<dialog>): cierra con Esc o al tocar fuera, y devuelve el foco sola. */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  swatch,
  wide,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  swatch?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="horario-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto max-h-[calc(100vh-2rem)] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/40",
        wide ? "max-w-2xl" : "max-w-lg",
      )}
    >
      {open && (
        <>
          <div className="flex items-start gap-3 border-b border-border px-5 pb-3 pt-4">
            {swatch && <span className="mt-0.5 h-10 w-3.5 shrink-0 rounded" style={{ background: swatch }} aria-hidden />}
            <div className="min-w-0 flex-1">
              <h2 id="horario-dialog-title" className="font-display text-lg font-semibold leading-tight">
                {title}
              </h2>
              {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}

const FIELD = "flex flex-col gap-1 text-sm font-medium";

// ---------------------------------------------------------------------------------------------
// Detalle de una asignatura (con notas propias)
// ---------------------------------------------------------------------------------------------

export function CourseDialog({
  course,
  highlight,
  note,
  onNote,
  range,
  now,
  onClose,
}: {
  course: HorarioCourse | null;
  highlight: number | null;
  note: string;
  onNote: (courseId: string, text: string) => void;
  range: { start: string; end: string; skipHolidays: boolean; breaks?: typeof HORARIO_BREAKS };
  now: Date | null;
  onClose: () => void;
}) {
  const c = course;
  const cnt = c ? courseCount(c, range, now) : null;
  return (
    <Modal
      open={Boolean(c)}
      onClose={onClose}
      title={c?.name ?? ""}
      swatch={c?.color}
      subtitle={c ? [c.code ? `Código ${c.code}` : "", c.kind, c.group].filter(Boolean).join(" · ") : ""}
    >
      {c && cnt && (
        <div className="flex flex-col gap-4 px-5 py-4">
          <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Créditos</dt>
            <dd>{c.credits ?? "—"}</dd>
            <dt className="text-muted-foreground">Tipología</dt>
            <dd>{c.type}</dd>
            {c.profs.length > 0 && (
              <>
                <dt className="text-muted-foreground">Profesores</dt>
                <dd>
                  <ul className="list-disc pl-4">
                    {c.profs.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </dd>
              </>
            )}
            <dt className="text-muted-foreground">Sesiones</dt>
            <dd>
              <ul className="flex flex-col gap-1">
                {c.sessions.map((s, i) => (
                  <li key={i} className={cn(i === highlight && "font-semibold")}>
                    {DAYS[s.day]} {s.start}–{s.end} · {roomLabel(s) || "lugar por definir"}
                    {s.building && <small className="block font-normal text-muted-foreground">{s.building}</small>}
                  </li>
                ))}
              </ul>
            </dd>
            <dt className="text-muted-foreground">Horas / semana</dt>
            <dd>{fmtH(weeklyHours(c))} h</dd>
            <dt className="text-muted-foreground">Horas semestre</dt>
            <dd>
              {fmtH(cnt.done)} de {fmtH(cnt.total)} h cursadas · faltan {fmtH(cnt.total - cnt.done)} h
            </dd>
          </dl>
          <label className={FIELD}>
            Mis notas (se guardan en este navegador)
            <Textarea
              value={note}
              onChange={(e) => onNote(c.id, e.target.value)}
              placeholder="Ej.: parcial 1 la semana 6, llevar bata, lecturas…"
              className="min-h-24 font-normal"
            />
          </label>
          <div className="flex justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------------------------
// Bloque personal (estudio, trabajo, monitoría…)
// ---------------------------------------------------------------------------------------------

export type BlockDraft = Omit<PersonalBlock, "id"> & { id: string | null };

export const NEW_BLOCK: BlockDraft = { id: null, name: "", day: 1, start: "09:00", end: "11:00", place: "", color: "#6b7280", note: "" };

export function BlockDialog({
  block,
  onSave,
  onDelete,
  onClose,
}: {
  block: BlockDraft | null;
  onSave: (b: BlockDraft) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={Boolean(block)}
      onClose={onClose}
      title={block?.id ? "Editar bloque personal" : "Nuevo bloque personal"}
      subtitle="Estudio, trabajo, monitoría, almuerzo… Se guarda en este navegador."
    >
      {block && <BlockForm key={block.id ?? "nuevo"} initial={block} onSave={onSave} onDelete={onDelete} onClose={onClose} />}
    </Modal>
  );
}

function BlockForm({ initial, onSave, onDelete, onClose }: { initial: BlockDraft; onSave: (b: BlockDraft) => void; onDelete: (id: string) => void; onClose: () => void }) {
  const [b, setB] = useState<BlockDraft>(initial);
  const [err, setErr] = useState("");
  const set = <K extends keyof BlockDraft>(k: K, v: BlockDraft[K]) => setB((x) => ({ ...x, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = b.name.trim();
    let msg = "";
    if (!name) msg = "Escribe un título.";
    else if (!b.start || !b.end || toMin(b.end) <= toMin(b.start)) msg = "La hora de fin debe ser posterior a la de inicio.";
    else if (toMin(b.start) < DAY_START * 60 || toMin(b.end) > DAY_END * 60) msg = "Usa horas entre 07:00 y 19:00.";
    setErr(msg);
    if (msg) return;
    onSave({ ...b, name, place: b.place.trim(), note: b.note.trim() });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 px-5 py-4">
      <label className={FIELD}>
        Título
        <Input value={b.name} onChange={(e) => set("name", e.target.value)} maxLength={60} placeholder="Ej.: Estudio Toxicología" autoFocus />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className={FIELD}>
          Día
          <Select value={b.day} onChange={(e) => set("day", Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((d) => (
              <option key={d} value={d}>
                {DAYS[d]}
              </option>
            ))}
          </Select>
        </label>
        <label className={FIELD}>
          Inicio
          <Input type="time" min="07:00" max="19:00" step={900} value={b.start} onChange={(e) => set("start", e.target.value)} />
        </label>
        <label className={FIELD}>
          Fin
          <Input type="time" min="07:00" max="19:00" step={900} value={b.end} onChange={(e) => set("end", e.target.value)} />
        </label>
      </div>
      <div className="grid grid-cols-[1fr_5rem] gap-3">
        <label className={FIELD}>
          Lugar (opcional)
          <Input value={b.place} onChange={(e) => set("place", e.target.value)} maxLength={60} placeholder="Ej.: Biblioteca Central" />
        </label>
        <label className={FIELD}>
          Color
          <Input type="color" value={b.color} onChange={(e) => set("color", e.target.value)} className="cursor-pointer p-1" />
        </label>
      </div>
      <label className={FIELD}>
        Nota (opcional)
        <Textarea value={b.note} onChange={(e) => set("note", e.target.value)} maxLength={500} className="font-normal" />
      </label>
      {err && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {err}
        </p>
      )}
      <div className="flex items-center gap-2 pt-1">
        {b.id && (
          <Button
            type="button"
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => {
              if (b.id && window.confirm(`¿Eliminar el bloque “${b.name}”?`)) onDelete(b.id);
            }}
          >
            Eliminar
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------
// Exportar a calendario (.ics)
// ---------------------------------------------------------------------------------------------

export function IcsDialog({
  open,
  start,
  end,
  skipHolidays,
  courses,
  personal,
  hidden,
  notes,
  buildAllEvents,
  onApply,
  onClose,
}: {
  open: boolean;
  start: string;
  end: string;
  skipHolidays: boolean;
  courses: HorarioCourse[];
  personal: PersonalBlock[];
  hidden: string[];
  notes: Record<string, string>;
  buildAllEvents: (includeHidden: boolean) => HorarioEvent[];
  onApply: (range: { start: string; end: string; skipHolidays: boolean }) => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Exportar a calendario" subtitle="Genera un archivo .ics para Google Calendar, Outlook o el calendario del celular.">
      {open && (
        <IcsForm
          start={start}
          end={end}
          skipHolidays={skipHolidays}
          courses={courses}
          personal={personal}
          hidden={hidden}
          notes={notes}
          buildAllEvents={buildAllEvents}
          onApply={onApply}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function IcsForm({
  start: s0,
  end: e0,
  skipHolidays: h0,
  courses,
  personal,
  hidden,
  notes,
  buildAllEvents,
  onApply,
  onClose,
}: Omit<Parameters<typeof IcsDialog>[0], "open">) {
  const [start, setStart] = useState(s0);
  const [end, setEnd] = useState(e0);
  const [incPersonal, setIncPersonal] = useState(personal.length > 0);
  const [incHidden, setIncHidden] = useState(false);
  const [alarm, setAlarm] = useState(true);
  const [skip, setSkip] = useState(h0);
  const [err, setErr] = useState("");
  const official = start === SEMESTER_START && end === SEMESTER_END;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validRange(start, end)) {
      setErr("Revisa las fechas: el fin debe ser igual o posterior al inicio.");
      return;
    }
    onApply({ start, end, skipHolidays: skip });
    let events = buildAllEvents(incHidden);
    if (!incPersonal) events = events.filter((x) => x.kind !== "personal");
    const { text, count } = buildIcs({ semester: HORARIO_SEMESTER, start, end, skipHolidays: skip, breaks: HORARIO_BREAKS, alarm, courses, personal, events, notes });
    if (!count) {
      setErr("No hay eventos para exportar con esas opciones.");
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `horario-${HORARIO_SEMESTER}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    onClose();
  }

  const check = "flex items-center gap-2 text-sm";
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 px-5 py-4">
      <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
        {official ? (
          <>
            <b>Calendario académico oficial ({SEMESTER_START} a {SEMESTER_END}).</b> Semana Santa (22 al 26 de marzo) queda sin clases en el archivo.
          </>
        ) : (
          <>
            <b>Fechas personalizadas.</b> El calendario académico oficial {HORARIO_SEMESTER} va del {SEMESTER_START} al {SEMESTER_END}.
          </>
        )}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className={FIELD}>
          Primer día de clases
          <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label className={FIELD}>
          Último día de clases
          <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
        </label>
      </div>
      <label className={check}>
        <input type="checkbox" checked={incPersonal} disabled={!personal.length} onChange={(e) => setIncPersonal(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
        Incluir mis bloques personales
      </label>
      <label className={check}>
        <input type="checkbox" checked={incHidden} disabled={!hidden.length} onChange={(e) => setIncHidden(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
        Incluir asignaturas ocultas por el filtro
      </label>
      <label className={check}>
        <input type="checkbox" checked={alarm} onChange={(e) => setAlarm(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
        Recordatorio 15 minutos antes
      </label>
      <label className={check}>
        <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--primary))]" />
        Quitar las clases que caen en festivo (Colombia)
      </label>
      {err && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {err}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        En Google Calendar: <i>Configuración → Importar y exportar → Importar</i>, elige el archivo y un calendario (mejor uno nuevo, p. ej. «U {HORARIO_SEMESTER}», para poder borrarlo entero si
        cambian las fechas).
      </p>
      <div className="flex items-center gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setStart(SEMESTER_START);
            setEnd(SEMESTER_END);
          }}
        >
          Usar las fechas oficiales
        </Button>
        <span className="flex-1" />
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Descargar .ics</Button>
      </div>
    </form>
  );
}

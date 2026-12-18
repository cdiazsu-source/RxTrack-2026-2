import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { SemesterWeeksState, WeekCell } from "@/lib/semester";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «2027-03-22» → «22 mar». */
function short(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Barra de las 16 semanas de clase del semestre: una casilla por semana (llena = ya pasó,
 * con borde = la de hoy, vacía = falta) y una casilla angosta rayada para Semana Santa, que
 * no cuenta. Se alimenta del calendario académico oficial (`lib/semester.ts`).
 */
export function SemesterWeeks({ state }: { state: SemesterWeeksState }) {
  const { cells, total, phase, currentIndex, currentN, inBreak, doneWeeks, value, weeksLeft, daysToStart, daysLeft } = state;

  let headline: string;
  let detail: string;
  if (phase === "before") {
    headline = `Empieza en ${plural(daysToStart, "día", "días")}`;
    detail = `Clases del ${short(state.start)} al ${short(state.end)} · ${total} semanas`;
  } else if (phase === "after") {
    headline = "Semestre terminado";
    detail = `${total} de ${total} semanas`;
  } else if (inBreak) {
    headline = "Semana Santa · sin clases";
    detail = `Van ${doneWeeks} de ${total} semanas · retomas el ${short(cells[(currentIndex ?? 0) + 1]?.start ?? state.end)}`;
  } else {
    headline = `Semana ${currentN} de ${total}`;
    detail =
      weeksLeft === 0
        ? `Última semana de clases · termina el ${short(state.end)}`
        : `${plural(weeksLeft, "semana más", "semanas más")} · termina el ${short(state.end)} (en ${plural(daysLeft, "día", "días")})`;
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Semestre {state.semester}</p>
            <p className="text-lg font-bold leading-tight">{headline}</p>
          </div>
          <p className="text-sm tabular-nums text-muted-foreground">
            {Math.round(value)} % <span className="hidden sm:inline">· {detail}</span>
          </p>
        </div>

        <div
          role="progressbar"
          aria-label={`Semanas del semestre ${state.semester}`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={doneWeeks}
          aria-valuetext={`${headline}. ${detail}`}
          className="flex items-stretch gap-[3px]"
        >
          {cells.map((c, i) => (
            <Cell key={c.start} cell={c} state={cellState(c, i, currentIndex, phase)} />
          ))}
        </div>

        <p className="text-sm text-muted-foreground sm:hidden">{detail}</p>
      </CardContent>
    </Card>
  );
}

type CellState = "done" | "now" | "todo" | "break" | "break-now";

function cellState(c: WeekCell, i: number, currentIndex: number | null, phase: SemesterWeeksState["phase"]): CellState {
  if (c.isBreak) return currentIndex === i ? "break-now" : "break";
  if (phase === "after") return "done";
  if (phase === "before") return "todo";
  if (currentIndex === i) return "now";
  return currentIndex !== null && i < currentIndex ? "done" : "todo";
}

function Cell({ cell, state }: { cell: WeekCell; state: CellState }) {
  const when = `${short(cell.start)} al ${short(cell.end)}`;
  if (cell.isBreak) {
    return (
      <div
        title={`${cell.breakName ?? "Sin clases"} · ${when}`}
        className={cn(
          "flex w-3.5 shrink-0 items-center justify-center rounded-[4px] border border-dashed border-muted-foreground/50 bg-muted sm:w-5",
          state === "break-now" && "border-primary ring-2 ring-primary/40",
        )}
        aria-hidden
      />
    );
  }
  return (
    <div
      title={`Semana ${cell.n} · ${when}`}
      className={cn(
        "flex h-9 min-w-0 flex-1 items-center justify-center rounded-[4px] text-[10px] font-semibold tabular-nums sm:text-xs",
        state === "done" && "bg-primary text-primary-foreground",
        state === "now" && "bg-primary/25 text-foreground ring-2 ring-primary",
        state === "todo" && "bg-secondary text-muted-foreground",
      )}
      aria-hidden
    >
      {cell.n}
    </div>
  );
}

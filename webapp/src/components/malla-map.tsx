"use client";

import { useMemo, useState, useTransition, type CSSProperties } from "react";
import Link from "next/link";
import { ExternalLink, Lock, X } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  MALLA_STATUS_LABEL,
  buildGraph,
  isAvailable,
  missingFor,
  relatedRows,
  requirementsOf,
  type MallaRow,
  type MallaStatus,
} from "@/lib/malla";
import { MALLA_AREA_LABEL } from "@/lib/malla-plan";
import { initialsFor } from "@/lib/malla-iniciales";
import { setMallaStatus } from "@/lib/actions/malla";
import { Button } from "@/components/ui/button";

/** Componente del plan al que pertenece una asignatura; define el color de su casilla. */
type Group = "fund" | "farm" | "bio" | "soc" | "otro";

const GROUP_OF_AREA: Record<string, Group> = { Q: "fund", FME: "fund", BG: "fund", OF: "fund", F: "farm", BM: "bio", AS: "soc" };
const GROUP_VAR: Record<Group, string> = {
  fund: "var(--malla-fund)",
  farm: "var(--malla-farm)",
  bio: "var(--malla-bio)",
  soc: "var(--malla-soc)",
  otro: "var(--malla-otro)",
};
const GROUP_LABEL: Record<Group, string> = {
  fund: "Fundamentación",
  farm: "Farmacéutica",
  bio: "Biomédica",
  soc: "Sociohumanística",
  otro: "Optativa, libre y trabajo de grado",
};
const GROUPS = Object.keys(GROUP_LABEL) as Group[];
const groupOf = (area: string | null): Group => (area && GROUP_OF_AREA[area]) || "otro";

/** Optativas y libre elección van en una franja aparte: en la base ocupan el hueco del plan, no el semestre en que se cursaron. */
const ELECTIVE_AREAS = ["OF", "OD", "LE"];
const isElective = (r: MallaRow) => r.area != null && ELECTIVE_AREAS.includes(r.area);
const STATUS_RANK: Record<MallaStatus, number> = { APROBADA: 0, EN_CURSO: 1, PENDIENTE: 2 };

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"];
const NEXT_STATUS: Record<MallaStatus, MallaStatus> = { PENDIENTE: "EN_CURSO", EN_CURSO: "APROBADA", APROBADA: "PENDIENTE" };

type Relation = "self" | "needs" | "unlocks" | null;
const RELATION_RING: Record<Exclude<Relation, null>, string> = {
  self: "ring-2 ring-offset-2 ring-offset-background ring-primary",
  needs: "ring-2 ring-offset-2 ring-offset-background ring-warning",
  unlocks: "ring-2 ring-offset-2 ring-offset-background ring-success",
};

/** Relleno, borde y texto de una casilla según su estado; el color del componente llega en `--g`. */
function tileTone(status: MallaStatus, available: boolean) {
  if (status === "APROBADA") return "border border-[hsl(var(--g)/0.55)] bg-[hsl(var(--g)/0.14)] text-[hsl(var(--g))]";
  if (status === "EN_CURSO") return "border-2 border-[hsl(var(--g))] bg-card text-[hsl(var(--g))]";
  return available
    ? "border border-solid border-[hsl(var(--g)/0.6)] bg-[hsl(var(--g)/0.05)] text-[hsl(var(--g))]"
    : "border border-dashed border-[hsl(var(--g)/0.6)] bg-transparent text-[hsl(var(--g))]";
}

const tileVars = (group: Group, height?: number) => ({ "--g": GROUP_VAR[group], ...(height ? { height } : {}) }) as CSSProperties;

function Tile({
  row,
  code,
  height,
  available,
  relation,
  dimmed,
  onEnter,
  onSelect,
}: {
  row: MallaRow;
  code: string;
  height: number;
  available: boolean;
  relation: Relation;
  dimmed: boolean;
  onEnter: () => void;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={onEnter}
      onFocus={onEnter}
      aria-pressed={relation === "self"}
      aria-label={`${row.name}, ${row.credits ?? "?"} créditos, ${MALLA_STATUS_LABEL[row.status].toLowerCase()}${row.grade != null ? `, nota ${row.grade.toFixed(1)}` : ""}`}
      title={row.name}
      style={tileVars(groupOf(row.area), height)}
      className={cn(
        "relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-md outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-ring",
        tileTone(row.status, available),
        relation && RELATION_RING[relation],
        dimmed && "opacity-25",
      )}
    >
      <span className="text-sm font-semibold leading-none">{code}</span>
      {row.status === "APROBADA" && row.grade != null && <span className="text-[11px] leading-none opacity-80">{row.grade.toFixed(1)}</span>}
      {row.status === "EN_CURSO" && <span aria-hidden className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[hsl(var(--g))]" />}
    </button>
  );
}

function Swatch({ group, status = "APROBADA", available = false }: { group: Group; status?: MallaStatus; available?: boolean }) {
  return (
    <span
      aria-hidden
      style={tileVars(group)}
      className={cn("relative inline-block h-4 w-4 rounded", tileTone(status, available))}
    >
      {status === "EN_CURSO" && <span className="absolute right-0.5 top-0.5 h-1 w-1 rounded-full bg-[hsl(var(--g))]" />}
    </span>
  );
}

/**
 * Malla en casillas: una columna por semestre, cada asignatura es una casilla con sus iniciales (alto
 * proporcional a los créditos, color por componente, relleno por estado). Pasar el cursor o tocar una casilla
 * muestra su nombre, lo que necesita (ámbar) y lo que desbloquea (verde); al fijarla se le puede cambiar el estado.
 */
export function MallaMap({ rows, canEdit }: { rows: MallaRow[]; canEdit: boolean }) {
  const graph = useMemo(() => buildGraph(rows), [rows]);
  const codes = useMemo(() => initialsFor(rows), [rows]);
  const [pinned, setPinned] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [saving, start] = useTransition();

  const main = rows.filter((r) => !isElective(r));
  const electives = rows
    .filter(isElective)
    .sort((a, b) => ELECTIVE_AREAS.indexOf(a.area!) - ELECTIVE_AREAS.indexOf(b.area!) || STATUS_RANK[a.status] - STATUS_RANK[b.status]);
  const maxSemester = Math.max(10, ...rows.map((r) => r.semester));
  const semesters = Array.from({ length: maxSemester }, (_, i) => i + 1);
  const nowCount = (s: number) => main.filter((r) => r.semester === s && r.status === "EN_CURSO").length;
  const currentSemester = semesters.reduce((best, s) => (nowCount(s) > nowCount(best) ? s : best), 1);
  const hasCurrent = nowCount(currentSemester) > 0;

  const activeId = pinned ?? hover;
  const active = rows.find((r) => r.id === activeId) ?? null;
  const related = active ? relatedRows(active, graph) : null;
  const req = active ? requirementsOf(active.name) : null;
  const relationOf = (r: MallaRow): Relation =>
    !active ? null : r.id === active.id ? "self" : related!.needs.some((n) => n.id === r.id) ? "needs" : related!.unlocks.some((u) => u.id === r.id) ? "unlocks" : null;

  const renderTile = (r: MallaRow, height: number) => {
    const relation = relationOf(r);
    return (
      <Tile
        key={r.id}
        row={r}
        code={codes.get(r.id) ?? "?"}
        height={height}
        available={isAvailable(r, graph)}
        relation={relation}
        dimmed={!!active && relation === null}
        onEnter={() => setHover(r.id)}
        onSelect={() => setPinned(pinned === r.id ? null : r.id)}
      />
    );
  };
  const heightByCredits = (r: MallaRow) => (r.credits ? Math.max(32, 11 * r.credits + 10) : 40);
  const cols = { gridTemplateColumns: `repeat(${maxSemester}, minmax(0, 1fr))` } as CSSProperties;

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[640px]" onMouseLeave={() => setHover(null)}>
          <div className="mb-1.5 grid gap-1.5" style={cols}>
            {semesters.map((s) => (
              <div
                key={s}
                className={cn("text-center text-xs", hasCurrent && s === currentSemester ? "font-semibold text-primary" : "text-muted-foreground")}
                title={hasCurrent && s === currentSemester ? "Semestre actual" : undefined}
              >
                {ROMAN[s - 1] ?? s}
              </div>
            ))}
          </div>
          <div className="grid items-start gap-1.5" style={cols}>
            {semesters.map((s) => (
              <div key={s} className="flex flex-col gap-1.5">
                {main.filter((r) => r.semester === s).map((r) => renderTile(r, heightByCredits(r)))}
              </div>
            ))}
          </div>
          {electives.length > 0 && (
            <>
              <p className="mb-1.5 mt-5 text-xs text-muted-foreground">Optativas y libre elección</p>
              <div className="grid gap-1.5" style={cols}>
                {electives.map((r) => renderTile(r, 44))}
              </div>
            </>
          )}
        </div>
      </div>

      <div role="status" aria-live="polite" className="min-h-[3.75rem] rounded-lg border border-border bg-card p-3 text-sm">
        {!active || !related ? (
          <p className="text-muted-foreground">Pasa el cursor o toca una casilla para ver su nombre, lo que necesita y lo que desbloquea.</p>
        ) : (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">
                <span className="mr-1.5 rounded bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground">{codes.get(active.id)}</span>
                {active.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {active.credits != null && <span>{active.credits} cr · </span>}
                {active.area && <span>{MALLA_AREA_LABEL[active.area] ?? active.area} · </span>}
                <span>{MALLA_STATUS_LABEL[active.status]}</span>
                {active.grade != null && <span className="font-semibold text-success"> · nota {active.grade.toFixed(1)}</span>}
              </p>
              {req ? (
                <>
                  <p>
                    <span className="text-xs font-semibold uppercase tracking-wide text-warning">Necesita: </span>
                    {related.needs.length > 0 || req.minCredits != null ? (
                      <>
                        {related.needs.map((n, i) => (
                          <span key={n.id}>
                            {i > 0 && ", "}
                            {n.name}
                            <span className={n.status === "APROBADA" ? "text-success" : "text-muted-foreground"}>
                              {" "}
                              ({n.status === "APROBADA" ? "vista" : MALLA_STATUS_LABEL[n.status].toLowerCase()})
                            </span>
                          </span>
                        ))}
                        {req.minCredits != null && (
                          <span>
                            {related.needs.length > 0 && ", "}
                            {req.minCredits} créditos vistos
                            <span className={graph.viewedCredits >= req.minCredits ? "text-success" : "text-muted-foreground"}> (llevas {graph.viewedCredits})</span>
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground">nada, se puede ver desde el inicio</span>
                    )}
                  </p>
                  <p>
                    <span className="text-xs font-semibold uppercase tracking-wide text-success">Desbloquea: </span>
                    {related.unlocks.length > 0 ? related.unlocks.map((u) => u.name).join(", ") : <span className="text-muted-foreground">ninguna materia del plan</span>}
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">Esta fila (optativa, libre elección o materia propia) no tiene prerrequisitos registrados en el plan.</p>
              )}
              {isAvailable(active, graph) && <p className="text-xs font-semibold text-success">Disponible: ya puedes verla</p>}
              {active.status === "PENDIENTE" && (missingFor(active, graph)?.length ?? 0) > 0 && (
                <p className="flex items-start gap-1 text-xs text-muted-foreground">
                  <Lock className="mt-px h-3 w-3 shrink-0" aria-hidden />
                  <span>Falta: {missingFor(active, graph)!.join(", ")}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {active.subjectSlug && (
                  <Link href={`/${active.subjectSlug}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                    <ExternalLink className="h-3 w-3" aria-hidden />
                    Abrir en la app
                  </Link>
                )}
                {canEdit && pinned === active.id && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    disabled={saving}
                    onClick={() => start(() => setMallaStatus(active.id, NEXT_STATUS[active.status]))}
                  >
                    Pasar a «{MALLA_STATUS_LABEL[NEXT_STATUS[active.status]]}»
                  </Button>
                )}
                {canEdit && pinned !== active.id && <span className="text-xs text-muted-foreground">Toca la casilla para fijarla y cambiar su estado.</span>}
              </div>
            </div>
            {pinned === active.id && (
              <button
                type="button"
                onClick={() => setPinned(null)}
                aria-label="Soltar la casilla"
                className="press rounded p-1 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground" aria-label="Leyenda">
        {GROUPS.map((g) => (
          <li key={g} className="inline-flex items-center gap-1.5">
            <Swatch group={g} />
            {GROUP_LABEL[g]}
          </li>
        ))}
        <li className="basis-full" aria-hidden />
        <li className="inline-flex items-center gap-1.5">
          <Swatch group="otro" />
          Vista (con su nota)
        </li>
        <li className="inline-flex items-center gap-1.5">
          <Swatch group="otro" status="EN_CURSO" />
          En curso
        </li>
        <li className="inline-flex items-center gap-1.5">
          <Swatch group="otro" status="PENDIENTE" available />
          Disponible ahora
        </li>
        <li className="inline-flex items-center gap-1.5">
          <Swatch group="otro" status="PENDIENTE" />
          Por ver
        </li>
        <li>Alto de la casilla = créditos</li>
      </ul>
    </div>
  );
}

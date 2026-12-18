"use client";

import { useEffect, useState } from "react";
import { Columns3, LayoutGrid } from "lucide-react";

import { cn } from "@/lib/utils";
import type { MallaRow } from "@/lib/malla";
import { MallaBoard } from "@/components/malla-board";
import { MallaMap } from "@/components/malla-map";

type View = "mapa" | "tablero";
const VIEW_KEY = "rxtrack:malla:view";

/** Interruptor entre el mapa de casillas y el tablero de tarjetas; recuerda la elección en este navegador. */
export function MallaViews({ rows, canEdit }: { rows: MallaRow[]; canEdit: boolean }) {
  const [view, setView] = useState<View>("mapa");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "mapa" || saved === "tablero") setView(saved);
    } catch {
      /* sin almacenamiento: se queda en el mapa */
    }
  }, []);
  const choose = (next: View) => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* ignorar */
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Vista de la malla" className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ["mapa", "Mapa", LayoutGrid],
            ["tablero", "Tablero", Columns3],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => choose(key)}
            className={cn(
              "press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              view === key ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden />
            {label}
          </button>
        ))}
        <span className="text-xs text-muted-foreground">
          {view === "mapa" ? "Casillas con iniciales: pasa el cursor o toca una para ver su nombre." : "Tarjetas con nombre: cambia estados, edita y filtra."}
        </span>
      </div>

      {view === "mapa" ? (
        <MallaMap rows={rows} canEdit={canEdit} />
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Leyenda">
            <li>○ Por ver</li>
            <li className="text-primary">◔ En curso</li>
            <li className="text-success">✓ Vista</li>
            <li>Créditos: barra verde = vistos, magenta = en curso</li>
            <li>Toca el nombre de una materia para ver qué necesita y qué desbloquea</li>
          </ul>
          <MallaBoard rows={rows} canEdit={canEdit} />
        </>
      )}
    </div>
  );
}

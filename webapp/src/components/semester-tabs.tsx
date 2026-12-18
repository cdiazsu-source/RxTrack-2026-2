import Link from "next/link";

import { cn } from "@/lib/utils";
import { ACTIVE_SUBJECT_SEMESTER, semesterLabel } from "@/lib/semester";

/**
 * Conmutador de semestre para páginas con vista por semestre (calendario, bandeja, repaso). Son enlaces
 * (`?s=2026-2`), sin estado en el cliente: el semestre activo lleva la URL limpia y los demás van en `s`.
 * No se dibuja si solo hay un semestre.
 */
export function SemesterTabs({
  current,
  semesters,
  basePath,
  extra = {},
}: {
  current: string;
  semesters: string[];
  basePath: string;
  /** Otros parámetros que se conservan al cambiar de semestre (p. ej. el mes del calendario). */
  extra?: Record<string, string>;
}) {
  if (semesters.length < 2) return null;
  const href = (sem: string) => {
    const q = new URLSearchParams(extra);
    if (sem !== ACTIVE_SUBJECT_SEMESTER) q.set("s", sem);
    const qs = q.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <nav aria-label="Semestre" className="inline-flex items-center gap-1 rounded-lg bg-secondary p-1 text-sm">
      {semesters.map((sem) => (
        <Link
          key={sem}
          href={href(sem)}
          aria-current={sem === current ? "page" : undefined}
          className={cn(
            "press rounded-md px-3 py-1 font-medium transition-colors",
            sem === current ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {semesterLabel(sem)}
        </Link>
      ))}
    </nav>
  );
}

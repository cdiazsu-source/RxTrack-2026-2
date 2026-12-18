import type { SubjectContent } from "./_schema";

/**
 * Legislación farmacéutica (UNAL) — semestre 2027-1S. Código SIA 2015676, 2 créditos, Disciplinar obligatoria.
 *
 * Esqueleto creado el 18-dic-2026 a partir del horario del SIA (grupo 1, semestre 2026-2S; se asume que se
 * repite en 2027-1S). **Por confirmar:** profesores, horario y salones cuando se publique la oferta del
 * 2027-1S. Todavía no está cargado el programa oficial: cuando se tenga, se llenan `modules`,
 * `keyDates`, `evaluation`, `glossary`, `formulas` y `bibliography` en este archivo y se corre `db:seed`.
 */
export const lf: SubjectContent = {
  code: "LF",
  slug: "lf",
  semester: "2027-1",
  name: "Legislación farmacéutica",
  credits: "2",
  professors: ["Carolina Gómez Muñoz"],
  scheduleTheory: "Lunes 14:00–16:00 · Salón 307 (564-307) · Jueves 13:00–14:00 · Salón 107 (564-107)",
  scheduleLab: "",
  hasLab: false,
  totalClasses: 32,
  descriptionSummary:
    "Asignatura del semestre 2027-1S (código SIA 2015676, 2 créditos, clase magistral). **El programa oficial aún no está cargado**: cuando se tenga, aquí irán el resumen, los módulos y la evaluación. Horario tomado del SIA 2026-2S, por confirmar.",
  objectiveGeneral: "",
  objectivesSpecific: [],
  sections: ["modulos", "proyectos", "fechas", "glosario", "formulas", "bibliografia", "insumos", "prompt-ia"],
  modules: [],
  keyDates: [],
  evaluation: [],
  glossary: [],
  formulas: [],
  bibliography: [],
  projects: [],
};

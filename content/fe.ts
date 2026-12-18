import type { SubjectContent } from "./_schema";

/**
 * Farmacología especial (UNAL) — semestre 2027-1S. Código SIA 2015682, 3 créditos, Disciplinar obligatoria.
 *
 * Esqueleto creado el 18-dic-2026 a partir del horario del SIA (grupo 1, semestre 2026-2S; se asume que se
 * repite en 2027-1S). **Por confirmar:** profesores, horario y salones cuando se publique la oferta del
 * 2027-1S. Todavía no está cargado el programa oficial: cuando se tenga, se llenan `modules`,
 * `keyDates`, `evaluation`, `glossary`, `formulas` y `bibliography` en este archivo y se corre `db:seed`.
 */
export const fe: SubjectContent = {
  code: "FE",
  slug: "fe",
  semester: "2027-1",
  name: "Farmacología especial",
  credits: "3",
  professors: ["Mario Francisco Guerrero Pabón", "Giovanny Garavito Cárdenas", "María Del Pilar Olaya Osorio"],
  scheduleTheory: "Lunes 11:00–13:00 · Auditorio Juan Herkrath Müller (476-109) · Viernes 09:00–11:00 · Salón 307 (564-307)",
  scheduleLab: "",
  hasLab: false,
  totalClasses: 32,
  descriptionSummary:
    "Asignatura del semestre 2027-1S (código SIA 2015682, 3 créditos, clase magistral). **El programa oficial aún no está cargado**: cuando se tenga, aquí irán el resumen, los módulos y la evaluación. Horario tomado del SIA 2026-2S, por confirmar.",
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

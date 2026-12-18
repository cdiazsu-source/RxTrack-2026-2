/**
 * Sincroniza el temario de `content/<code>.ts` hacia la base de datos.
 *
 * Es IDEMPOTENTE: se puede correr las veces que haga falta. Actualiza los campos
 * de contenido y AGREGA lo que falte, pero nunca borra ni sobrescribe el avance
 * de la persona:
 *   - Subject:  no toca attendanceMissed, weeklyGoal, driveUrl.
 *   - Module:   no toca status, driveUrl, notesUrl, labReportStatus. Solo módulos
 *               con fromContent=true.
 *   - KeyDate:  no toca `date`.  EvaluationItem: no toca `grade` ni sus quizzes;
 *               crea una fila por (name, owner) — Cesar y Diana llevan nota aparte.
 *   - Project:  no toca status, driveUrl, enlaces, bitácora ni checklist. Solo isManual=false;
 *               sí mantiene título (vía formerTitles), categoría y descripción desde el content.
 *   - Glosario/Fórmula/Bibliografía: se emparejan por texto; si renombras algo en
 *     el content se crea una fila nueva y la vieja se queda (seguro: solo agrega).
 *   - Nada con fromContent=false / isManual=true (creado dentro de la app).
 */
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import { ALL_SUBJECTS } from "../../content";

// Conexión por WebSocket (puerto 443) en vez de Postgres directo (5432): algunas
// redes bloquean el 5432 saliente y el seed nunca conecta. Solo afecta a este
// script — la app en Vercel (src/lib/prisma.ts) sigue con la conexión directa
// normal, que ahí sí funciona.
neonConfig.webSocketConstructor = ws;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaNeon(pool);
const prisma = new PrismaClient({ adapter });

/** Cesar y Diana llevan seguimiento de notas independiente del mismo curso. */
const EVAL_OWNERS = ["Cesar", "Diana"];

async function seedSubject(content: (typeof ALL_SUBJECTS)[number], order: number) {
  const subjectData = {
    code: content.code,
    name: content.name,
    credits: content.credits ?? null,
    professors: content.professors ?? [],
    scheduleTheory: content.scheduleTheory ?? null,
    scheduleLab: content.scheduleLab ?? null,
    descriptionSummary: content.descriptionSummary ?? null,
    objectiveGeneral: content.objectiveGeneral ?? null,
    objectivesSpecific: content.objectivesSpecific ?? [],
    hasLab: content.hasLab ?? false,
    totalClasses: content.totalClasses ?? 32,
    sections: content.sections ?? [],
    semester: content.semester ?? "2026-2",
    order,
    syncedAt: new Date(),
  };

  const subject = await prisma.subject.upsert({
    where: { id: content.slug },
    create: { id: content.slug, ...subjectData },
    update: subjectData,
  });

  // --- Módulos: emparejar por (subjectId, slug) ---
  const moduleIdBySlug = new Map<string, string>();
  const modules = content.modules ?? [];
  for (let i = 0; i < modules.length; i++) {
    const m = modules[i];
    const row = await prisma.module.upsert({
      where: { subjectId_slug: { subjectId: subject.id, slug: m.slug } },
      create: {
        subjectId: subject.id,
        slug: m.slug,
        title: m.title,
        description: m.description,
        order: i,
        hasLab: m.hasLab ?? false,
        labProtocol: m.labProtocol ?? null,
        chapter: m.chapter ?? null,
        fromContent: true,
      },
      update: {
        title: m.title,
        description: m.description,
        order: i,
        hasLab: m.hasLab ?? false,
        labProtocol: m.labProtocol ?? null,
        chapter: m.chapter ?? null,
      },
    });
    moduleIdBySlug.set(m.slug, row.id);

    // --- Ejercicios del módulo: emparejar por (moduleId, question), solo fromContent ---
    const exercises = m.exercises ?? [];
    for (let j = 0; j < exercises.length; j++) {
      const ex = exercises[j];
      const existingEx = await prisma.exercise.findFirst({
        where: { moduleId: row.id, question: ex.question, fromContent: true },
        select: { id: true },
      });
      if (existingEx) {
        await prisma.exercise.update({ where: { id: existingEx.id }, data: { solution: ex.solution, order: j } });
      } else {
        await prisma.exercise.create({
          data: { moduleId: row.id, question: ex.question, solution: ex.solution, order: j, fromContent: true },
        });
      }
    }
    // Poda de ejercicios de content que ya no están en el archivo (solo fromContent).
    const exKeep = exercises.map((e) => e.question);
    await prisma.exercise.deleteMany({
      where: { moduleId: row.id, fromContent: true, question: { notIn: exKeep.length ? exKeep : ["__none__"] } },
    });
  }
  const modId = (slug?: string | null) => (slug ? moduleIdBySlug.get(slug) ?? null : null);

  // --- Glosario: emparejar por (subjectId, term), solo fromContent ---
  for (const g of content.glossary ?? []) {
    const existing = await prisma.glossaryTerm.findFirst({
      where: { subjectId: subject.id, term: g.term, fromContent: true },
      select: { id: true },
    });
    const data = { definition: g.definition, moduleId: modId(g.moduleSlug) };
    if (existing) {
      await prisma.glossaryTerm.update({ where: { id: existing.id }, data });
    } else {
      await prisma.glossaryTerm.create({
        data: { subjectId: subject.id, term: g.term, fromContent: true, ...data },
      });
    }
  }

  // --- Fórmulas: emparejar por (subjectId, name), solo fromContent ---
  const formulas = content.formulas ?? [];
  for (let i = 0; i < formulas.length; i++) {
    const f = formulas[i];
    const existing = await prisma.formula.findFirst({
      where: { subjectId: subject.id, name: f.name, fromContent: true },
      select: { id: true },
    });
    const data = {
      expression: f.expression,
      variables: f.variables ?? "",
      description: f.description ?? "",
      derivation: f.derivation ?? "",
      examples: f.examples ?? [],
      // El orden en la pestaña Fórmulas = posición en content/<code>.ts.
      order: i,
      moduleId: modId(f.moduleSlug),
    };
    if (existing) {
      await prisma.formula.update({ where: { id: existing.id }, data });
    } else {
      await prisma.formula.create({
        data: { subjectId: subject.id, name: f.name, fromContent: true, ...data },
      });
    }
  }

  // --- Fechas clave: emparejar por (subjectId, name). NUNCA se toca `date`. ---
  for (const d of content.keyDates ?? []) {
    const existing = await prisma.keyDate.findFirst({
      where: { subjectId: subject.id, name: d.name, fromContent: true },
      select: { id: true },
    });
    const data = { weight: d.weight ?? null, note: d.note ?? null };
    if (existing) {
      await prisma.keyDate.update({ where: { id: existing.id }, data });
    } else {
      await prisma.keyDate.create({
        data: { subjectId: subject.id, name: d.name, fromContent: true, ...data },
      });
    }
  }

  // --- Evaluación: emparejar por (subjectId, name, owner). NUNCA se toca
  //     `grade`. Cesar y Diana tienen cada quien su propia fila. ---
  const evals = content.evaluation ?? [];
  for (const owner of EVAL_OWNERS) {
    for (let i = 0; i < evals.length; i++) {
      const e = evals[i];
      const existing = await prisma.evaluationItem.findFirst({
        where: { subjectId: subject.id, name: e.name, owner },
        select: { id: true },
      });
      const data = { weight: e.weight, order: i };
      if (existing) {
        await prisma.evaluationItem.update({ where: { id: existing.id }, data });
      } else {
        await prisma.evaluationItem.create({ data: { subjectId: subject.id, name: e.name, owner, ...data } });
      }
    }
  }

  // --- Bibliografía: emparejar por (subjectId, reference), solo fromContent ---
  for (const b of content.bibliography ?? []) {
    const existing = await prisma.bibliographyItem.findFirst({
      where: { subjectId: subject.id, reference: b.reference, fromContent: true },
      select: { id: true },
    });
    const data = { kind: b.kind, url: b.url ?? null, moduleId: modId(b.moduleSlug) };
    if (existing) {
      await prisma.bibliographyItem.update({ where: { id: existing.id }, data });
    } else {
      await prisma.bibliographyItem.create({
        data: { subjectId: subject.id, reference: b.reference, fromContent: true, ...data },
      });
    }
  }

  // --- Proyectos fijos de la asignatura: emparejar por (subjectId, title), solo isManual=false ---
  const projects = content.projects ?? [];
  for (let i = 0; i < projects.length; i++) {
    const p = projects[i];
    // Empareja por título actual o por alguno anterior (renombrado sin perder avance).
    const existing = await prisma.project.findFirst({
      where: { subjectId: subject.id, isManual: false, title: { in: [p.title, ...(p.formerTitles ?? [])] } },
      select: { id: true },
    });
    const data = { category: p.category ?? null, order: i, description: p.description ?? null };
    if (existing) {
      await prisma.project.update({ where: { id: existing.id }, data: { ...data, title: p.title } });
    } else {
      await prisma.project.create({
        data: { subjectId: subject.id, title: p.title, isManual: false, ...data },
      });
    }
  }

  // --- Podar filas de content que ya no están en el archivo, SOLO si no tienen
  //     avance de la persona (nota, fecha, bitácora…). Esto limpia cuando se
  //     renombra o reemplaza contenido (p. ej. un esqueleto por el syllabus real).
  const glossaryKeep = (content.glossary ?? []).map((g) => g.term);
  await prisma.glossaryTerm.deleteMany({
    where: { subjectId: subject.id, fromContent: true, term: { notIn: glossaryKeep.length ? glossaryKeep : ["__none__"] } },
  });

  const formulaKeep = (content.formulas ?? []).map((f) => f.name);
  await prisma.formula.deleteMany({
    where: { subjectId: subject.id, fromContent: true, name: { notIn: formulaKeep.length ? formulaKeep : ["__none__"] } },
  });

  const bibKeep = (content.bibliography ?? []).map((b) => b.reference);
  await prisma.bibliographyItem.deleteMany({
    where: { subjectId: subject.id, fromContent: true, reference: { notIn: bibKeep.length ? bibKeep : ["__none__"] } },
  });

  const evalKeep = (content.evaluation ?? []).map((e) => e.name);
  await prisma.evaluationItem.deleteMany({
    where: {
      subjectId: subject.id,
      grade: null,
      quizzes: { none: {} },
      name: { notIn: evalKeep.length ? evalKeep : ["__none__"] },
    },
  });

  const dateKeep = (content.keyDates ?? []).map((d) => d.name);
  await prisma.keyDate.deleteMany({
    where: { subjectId: subject.id, fromContent: true, date: null, name: { notIn: dateKeep.length ? dateKeep : ["__none__"] } },
  });

  const projKeep = (content.projects ?? []).map((p) => p.title);
  await prisma.project.deleteMany({
    where: {
      subjectId: subject.id,
      isManual: false,
      title: { notIn: projKeep.length ? projKeep : ["__none__"] },
      notes: { none: {} },
      checklistItems: { none: {} },
    },
  });

  // Módulos: emparejados arriba por slug, pero nunca se podaban — un módulo
  // renombrado/quitado del content se quedaba huérfano para siempre. Se poda
  // SOLO si no tiene ningún rastro de avance (más estricto que los demás: un
  // módulo puede acumular sesiones, checklist, recursos, laboratorio y ejercicios).
  const modKeep = modules.map((m) => m.slug);
  await prisma.module.deleteMany({
    where: {
      subjectId: subject.id,
      fromContent: true,
      slug: { notIn: modKeep.length ? modKeep : ["__none__"] },
      status: "NO_VISTO",
      driveUrl: null,
      notesUrl: null,
      labReportStatus: null,
      sessions: { none: {} },
      checklistItems: { none: {} },
      resources: { none: {} },
      labMaterials: { none: {} },
      exercises: { none: {} },
    },
  });

  const modCount = modules.length;
  console.log(`  ${content.code.padEnd(4)} ${content.name} — ${modCount} módulo(s)`);
}

async function main() {
  // SEED_ONLY="fe,tx" sincroniza solo esas asignaturas (por slug); sin la variable, todas.
  const only = (process.env.SEED_ONLY ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  console.log(only.length ? `Sincronizando solo: ${only.join(", ")} …` : "Sincronizando temario desde content/ …");
  for (let i = 0; i < ALL_SUBJECTS.length; i++) {
    if (only.length && !only.includes(ALL_SUBJECTS[i].slug)) continue;
    await seedSubject(ALL_SUBJECTS[i], i);
  }

  await prisma.semesterMeta.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {},
  });

  console.log("Listo.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

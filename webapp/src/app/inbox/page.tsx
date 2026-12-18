import { prisma } from "@/lib/prisma";
import { listSubjects } from "@/lib/subjects";
import { InboxList, type InboxItemView, type SubjectRef } from "@/components/inbox-list";
import { HelpHint } from "@/components/help-hint";
import { SemesterTabs } from "@/components/semester-tabs";
import { inboxActiveWhere, pickSemester, semesterLabel, semestersOf } from "@/lib/semester";

export const dynamic = "force-dynamic";

export default async function InboxPage({ searchParams }: { searchParams: { s?: string } }) {
  const allSubjects = await listSubjects();
  const semesters = semestersOf(allSubjects);
  const semester = pickSemester(searchParams.s, semesters);
  const subjects = allSubjects.filter((s) => s.semester === semester);
  // Semestre activo: notas sin asignatura + las de sus asignaturas. Otro semestre: solo las de sus asignaturas.
  const rows = await prisma.inboxItem.findMany({
    where:
      semester === pickSemester(undefined, semesters)
        ? inboxActiveWhere(allSubjects)
        : { subjectId: { in: subjects.map((s) => s.id) } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const modulesBySubject = await prisma.module.findMany({
    orderBy: { order: "asc" },
    select: { id: true, title: true, subjectId: true },
  });

  const items: InboxItemView[] = rows.map((r) => ({
    id: r.id,
    text: r.text,
    url: r.url,
    subjectId: r.subjectId,
    triagedAt: r.triagedAt ? r.triagedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));

  const subjectRefs: SubjectRef[] = subjects.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    modules: modulesBySubject.filter((m) => m.subjectId === s.id).map((m) => ({ id: m.id, title: m.title })),
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-1.5 text-2xl font-bold">
            Bandeja de captura
            <HelpHint k="inbox" />
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vaciar la bandeja = nada se te pierde y nada te distrae mientras estudias. · Semestre {semesterLabel(semester)}
          </p>
        </div>
        <SemesterTabs current={semester} semesters={semesters} basePath="/inbox" />
      </div>
      <InboxList items={items} subjects={subjectRefs} />
    </div>
  );
}

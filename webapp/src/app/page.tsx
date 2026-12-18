import { SectionRail } from "@/components/section-rail";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { getSession, canEdit } from "@/lib/session";
import { canViewHome } from "@/lib/auth";
import { Greeting } from "@/components/greeting";
import { RestrictedHome } from "@/components/restricted-home";
import { GuestAccessCard } from "@/components/guest-access-card";
import { getGuestActivity } from "@/lib/activity";
import { listSubjects } from "@/lib/subjects";
import { getSubjectProgress } from "@/lib/queries";
import { buildFeed } from "@/lib/feed";
import { CALENDAR_SINCE, FEED_SINCE, bogotaTodayIso, semesterWeeksState } from "@/lib/semester";
import { TasksPanel, type TaskView, type TaskSubjectRef } from "@/components/tasks-panel";
import { tickStreak } from "@/lib/actions/semester";
import { pct, semesterProgress, nextStreakMilestone } from "@/lib/progress";
import { relativeDays, urgencyOf, daysFromToday } from "@/lib/relative-time";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressRing } from "@/components/progress-ring";
import { SemesterWeeks } from "@/components/semester-weeks";
import { UpdatesFeed } from "@/components/updates-feed";
import { ResumeBanner } from "@/components/resume-banner";
import { QuickNoteBox, type QuickNoteView } from "@/components/quick-note-box";
import { HelpHint } from "@/components/help-hint";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SemesterPage() {
  const [session, subjects, canManageTasks] = await Promise.all([getSession(), listSubjects(), canEdit()]);

  // Sesión acotada con vista de portada (Profe): solo las asignaturas de su alcance, sin
  // tareas, racha, actividad ni notas. Sale antes de leer nada más y de tocar la racha.
  if (session.authed && session.scope && canViewHome(session.name)) {
    return (
      <RestrictedHome
        name={session.name}
        // Las asignaturas de semestres nuevos que la cuenta no tiene asignadas no se listan
        // (antes salían todas, y las no asignadas deshabilitadas).
        subjects={subjects
          .map((s) => ({
            id: s.id,
            code: s.code,
            name: s.name,
            semester: s.semester,
            allowed: session.scope!.some((sc) => sc.subject === s.id),
          }))
          .filter((s) => s.allowed || s.semester === "2026-2")
          .map(({ semester: _semester, ...row }) => row)}
      />
    );
  }

  // Solo Cesar (acceso total, sin "Ver como") ve cuándo entraron las cuentas invitadas.
  const guests = canManageTasks && session.authed && !session.viewingAs && !session.scope ? await getGuestActivity() : [];

  const [progressBySubject, meta, feed, allDates, streakDays, taskRows, taskModules, pendingNotes, pendingNotesCount] = await Promise.all([
    Promise.all(subjects.map((s) => getSubjectProgress(s.id))),
    prisma.semesterMeta.findUnique({ where: { id: "singleton" } }),
    buildFeed({ limit: 18, since: FEED_SINCE }),
    prisma.keyDate.findMany({
      where: { date: { gte: CALENDAR_SINCE } },
      orderBy: { date: "asc" },
      select: { id: true, name: true, date: true, subject: { select: { id: true, code: true } } },
    }),
    tickStreak().catch(() => 0),
    prisma.assignedTask.findMany({ orderBy: [{ status: "asc" }, { createdAt: "desc" }] }),
    prisma.module.findMany({ orderBy: { order: "asc" }, select: { id: true, title: true, subjectId: true } }),
    prisma.inboxItem.findMany({ where: { triagedAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.inboxItem.count({ where: { triagedAt: null } }),
  ]);

  const tasks: TaskView[] = taskRows.map((t) => ({
    id: t.id,
    title: t.title,
    detail: t.detail,
    status: t.status,
    subjectId: t.subjectId,
    moduleId: t.moduleId,
  }));
  const taskSubjects: TaskSubjectRef[] = subjects.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    modules: taskModules.filter((m) => m.subjectId === s.id).map((m) => ({ id: m.id, title: m.title })),
  }));
  const quickNotes: QuickNoteView[] = pendingNotes.map((n) => ({
    id: n.id,
    text: n.text,
    subjectId: n.subjectId,
    subjectCode: subjects.find((s) => s.id === n.subjectId)?.code ?? null,
    createdAt: n.createdAt.toISOString(),
  }));
  const showTasks = canManageTasks || tasks.some((t) => t.status !== "HECHA");

  const weeks = semesterWeeksState(bogotaTodayIso());
  const semPct = pct(semesterProgress(progressBySubject));
  const showStreak = meta?.showStreak ?? true;
  const milestone = nextStreakMilestone(streakDays);

  const ahora = allDates
    .filter((d) => {
      const n = daysFromToday(d.date);
      return n !== null && n >= -3 && n <= 21;
    })
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-6 lg:pr-14">
      <SectionRail
        items={[
          ...(showTasks ? [{ id: "tareas", label: "Tareas", icon: "checks" as const }] : []),
          { id: "resumen", label: "Resumen y lo que sigue", icon: "gauge" },
          { id: "asignaturas", label: "Asignaturas", icon: "grid" },
          { id: "actividad", label: "Últimas actualizaciones", icon: "history" },
          ...(session.authed ? [{ id: "notas", label: "Notas rápidas", icon: "note" as const }] : []),
        ]}
      />
      {session.authed && (
        <Greeting name={session.name} />
      )}

      <GuestAccessCard guests={guests} />

      <ResumeBanner route={meta?.resumeRoute ?? null} label={meta?.resumeLabel ?? null} note={meta?.resumeNote ?? null} />

      {showTasks && (
        <section id="tareas" className="scroll-mt-24">
          <TasksPanel tasks={tasks} canManage={canManageTasks} subjects={taskSubjects} />
        </section>
      )}

      <div id="resumen" className="flex scroll-mt-24 flex-col gap-4">
      <SemesterWeeks state={weeks} />
      <div className="grid gap-4 md:grid-cols-[auto_1fr]">
        <Card>
          <CardContent className="flex items-center gap-4 py-5">
            <ProgressRing value={semPct} size={84} stroke={7} sublabel="semestre" />
            {showStreak && (
              <div className="text-sm">
                <p className="text-2xl font-bold tabular-nums">{streakDays}</p>
                <p className="text-xs text-muted-foreground">
                  día{streakDays === 1 ? "" : "s"} de racha
                  <br />
                  próximo hito: {milestone}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              Ahora
              <HelpHint k="ahora" />
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {ahora.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nada urgente a la vista. Buen momento para adelantar apuntes.</p>
            ) : (
              ahora.map((d) => (
                <Link
                  key={d.id}
                  href={`/${d.subject.id}/fechas`}
                  className="flex items-center justify-between rounded-md p-2 text-sm hover:bg-muted/50"
                >
                  <span>
                    <span className="font-semibold text-primary">{d.subject.code}</span> · {d.name}
                  </span>
                  <span className={cn(["past", "today"].includes(urgencyOf(d.date)) ? "font-semibold text-warning" : "text-muted-foreground")}>
                    {formatDate(d.date)} ({relativeDays(d.date)})
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      </div>

      <section id="asignaturas" className="flex scroll-mt-24 flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Asignaturas</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s, i) => (
            <Link key={s.id} href={`/${s.id}`} className="press-card block">
              <Card className="flex h-full items-center gap-4 p-4 transition-shadow hover:shadow-card-hover">
                <ProgressRing value={pct(progressBySubject[i])} size={52} stroke={5} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary">{s.code}</p>
                  <p className="text-sm font-medium leading-snug">{s.name}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section id="actividad" className="scroll-mt-24">
        <UpdatesFeed items={feed} />
      </section>

      {session.authed && (
        <section id="notas" className="scroll-mt-24">
          <QuickNoteBox
            subjects={subjects.map((s) => ({ id: s.id, code: s.code, name: s.name }))}
            notes={quickNotes}
            pendingCount={pendingNotesCount}
          />
        </section>
      )}
    </div>
  );
}

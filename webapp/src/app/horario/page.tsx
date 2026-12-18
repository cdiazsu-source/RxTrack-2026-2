import { redirect } from "next/navigation";
import { CalendarClock } from "lucide-react";

import { getSession } from "@/lib/session";
import { canUseHorario } from "@/lib/horario";
import { HORARIO_SEMESTER } from "@/lib/horario-2027-1";
import { HorarioView } from "@/components/horario/horario-view";

export const dynamic = "force-dynamic";

export default async function HorarioPage() {
  const session = await getSession();
  if (!canUseHorario(session)) redirect("/");

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <CalendarClock className="h-6 w-6 text-primary" aria-hidden />
          Horario de clase · {HORARIO_SEMESTER}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Química Farmacéutica · Universidad Nacional de Colombia, sede Bogotá. Qué clase tienes ahora y cuál sigue, tu semana completa y las horas que te faltan.
        </p>
      </div>
      <HorarioView />
    </div>
  );
}

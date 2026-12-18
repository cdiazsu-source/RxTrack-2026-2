-- AlterTable
-- Semestre al que pertenece cada asignatura. Las existentes (2026-2S) quedan en '2026-2' por el valor por defecto.
ALTER TABLE "Subject" ADD COLUMN "semester" TEXT NOT NULL DEFAULT '2026-2';

-- CreateIndex
CREATE INDEX "Subject_semester_idx" ON "Subject"("semester");

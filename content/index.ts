import type { SubjectContent } from "./_schema";
import { aif } from "./aif";
import { ft2 } from "./ft2";
import { fg } from "./fg";
import { af } from "./af";
import { spf } from "./spf";
import { bfc } from "./bfc";
import { fe } from "./fe";
import { tx } from "./tx";
import { lf } from "./lf";
import { gs } from "./gs";

/**
 * Todas las asignaturas del semestre, EN EL ORDEN en que aparecen en el selector
 * y en la vista "Semestre". El seed usa este arreglo como única entrada.
 *
 * Nota: quitar una asignatura de aquí NO la borra de la base (el seed solo
 * agrega/actualiza). Para eliminarla hay que borrar la fila `Subject` a mano.
 * FQ2 (Farmacia Química 2) se retiró en 2026-2 — no se cursa.
 * Las seis primeras son de 2026-2S (ya terminado, se conservan); fe, tx, lf y gs son de 2027-1S.
 * Una asignatura nueva se AGREGA AL FINAL: `Subject.order` es único y sale del índice de este arreglo.
 */
export const ALL_SUBJECTS: SubjectContent[] = [aif, ft2, fg, af, spf, bfc, fe, tx, lf, gs];

export type { SubjectContent } from "./_schema";

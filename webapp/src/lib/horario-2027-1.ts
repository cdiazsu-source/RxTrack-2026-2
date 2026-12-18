import type { HorarioCourse } from "@/lib/horario";

/**
 * Horario oficial del semestre 2027-1S (Química Farmacéutica, UNAL Bogotá).
 * Fuente: SIA, semestre 2026-2S, grupo 1 de cada asignatura; se asume que se repite en 2027-1S.
 * POR CONFIRMAR: el horario de cada grupo; verificar en el SIA cuando se publique la oferta del 2027-1S.
 * (Las fechas del período ya son las del calendario académico oficial.)
 *
 * Los colores son datos de cada asignatura en la cuadrícula (texto blanco encima); no son tokens del tema.
 */
export const HORARIO_SEMESTER = "2027-1S";

/**
 * Calendario académico oficial del primer período de 2027 (imagen del calendario compartida por Cesar, 18-dic-2026):
 * inscripción hasta el 31 de enero · inicio de clases 1 de febrero · Semana Santa del 22 al 26 de marzo ·
 * fin de clases 29 de mayo · reporte del 100 % de calificaciones al SIA hasta las 5 p. m. del 4 de junio.
 */
export const SEMESTER_START = "2027-02-01";
export const SEMESTER_END = "2027-05-29";
/** Semana Santa: sin clases (inclusive). */
export const HORARIO_BREAKS: { name: string; start: string; end: string }[] = [{ name: "Semana Santa", start: "2027-03-22", end: "2027-03-26" }];

/** Fechas clave del período, para la tarjeta «Calendario académico». `at` = hora local (Bogotá). */
export const HORARIO_KEY_DATES: { label: string; date: string; until?: boolean; detail?: string }[] = [
  { label: "Inscripción de asignaturas", date: "2027-01-31", until: true },
  { label: "Inicio de clases", date: SEMESTER_START },
  { label: "Semana Santa (sin clases)", date: "2027-03-22", detail: "22 al 26 de marzo" },
  { label: "Fin de clases", date: SEMESTER_END },
  { label: "Reporte del 100 % de notas al SIA", date: "2027-06-04", until: true, detail: "hasta las 5 p. m." },
];

const B564 = "Edif. 564 · Gloria Amparo Galeano Garcés";
const B476 = "Edif. 476 · Juan Herkrath Müller";

export const HORARIO_OFICIAL: HorarioCourse[] = [
  {
    id: "2015682",
    code: "2015682",
    name: "Farmacología especial",
    short: "Farmacología esp.",
    color: "#2b6aa8",
    credits: 3,
    type: "Disciplinar obligatoria",
    kind: "Clase magistral",
    group: "Grupo 1",
    profs: ["Mario Francisco Guerrero Pabón", "Giovanny Garavito Cárdenas", "María Del Pilar Olaya Osorio"],
    sessions: [
      { day: 1, start: "11:00", end: "13:00", room: "Auditorio Juan Herkrath Müller", roomCode: "476-109", building: B476 },
      { day: 5, start: "09:00", end: "11:00", room: "Salón 307", roomCode: "564-307", building: B564 },
    ],
  },
  {
    id: "2015693",
    code: "2015693",
    name: "Toxicología",
    short: "Toxicología",
    color: "#a8323f",
    credits: 3,
    type: "Disciplinar obligatoria",
    kind: "Clase teórica",
    group: "Grupo 1",
    profs: ["María Constanza Lozano Álvarez", "María Del Pilar Olaya Osorio", "Jorge Ariel Martínez Ramírez"],
    sessions: [
      { day: 1, start: "07:00", end: "09:00", room: "Salón 307", roomCode: "564-307", building: B564 },
      { day: 5, start: "11:00", end: "13:00", room: "Salón 307", roomCode: "564-307", building: B564 },
    ],
  },
  {
    id: "2015676",
    code: "2015676",
    name: "Legislación farmacéutica",
    short: "Legislación farm.",
    color: "#277a52",
    credits: 2,
    type: "Disciplinar obligatoria",
    kind: "Clase magistral",
    group: "Grupo 1",
    profs: ["Carolina Gómez Muñoz"],
    sessions: [
      { day: 1, start: "14:00", end: "16:00", room: "Salón 307", roomCode: "564-307", building: B564 },
      { day: 4, start: "13:00", end: "14:00", room: "Salón 107", roomCode: "564-107", building: B564 },
    ],
  },
  {
    id: "2015674",
    code: "2015674",
    name: "Gestión en servicios farmacéuticos",
    short: "Gestión serv. farm.",
    color: "#80521a",
    credits: 2,
    type: "Disciplinar obligatoria",
    kind: "Clase teórica",
    group: "Grupo 1",
    profs: ["Claudia Marcela Vargas Peláez", "Gloria Soraya Camelo Barreto", "Máximo Augusto Rodríguez Marceles"],
    sessions: [
      { day: 2, start: "16:00", end: "18:00", room: "Salón 307", roomCode: "564-307", building: B564 },
      { day: 4, start: "16:00", end: "18:00", room: "Salón 307", roomCode: "564-307", building: B564 },
    ],
  },
  {
    id: "2015690",
    code: "2015690",
    name: "Clase teórica 2015690",
    short: "Clase teórica 2015690",
    color: "#1b6f80",
    credits: 3,
    type: "Por confirmar", // el SIA no informa el nombre ni el salón de esta asignatura
    kind: "Clase teórica",
    group: "Grupo 1",
    profs: ["Angela Patricia Rojas Rojas"],
    sessions: [
      { day: 2, start: "07:00", end: "09:00", room: "No informado", roomCode: "", building: "" },
      { day: 4, start: "07:00", end: "09:00", room: "No informado", roomCode: "", building: "" },
    ],
  },
  {
    // Actividad sin código ni créditos en el SIA: no suma créditos, sí suma horas.
    id: "UIFCE",
    code: null,
    name: "UIFCE",
    short: "UIFCE",
    color: "#63448a",
    credits: null,
    type: "Actividad",
    kind: "Actividad",
    group: "",
    profs: [],
    sessions: [
      { day: 1, start: "09:00", end: "11:00", room: "", roomCode: "", building: "" },
      { day: 5, start: "07:00", end: "09:00", room: "", roomCode: "", building: "" },
      { day: 5, start: "13:00", end: "19:00", room: "", roomCode: "", building: "" },
      { day: 6, start: "07:00", end: "13:00", room: "", roomCode: "", building: "" },
    ],
  },
];

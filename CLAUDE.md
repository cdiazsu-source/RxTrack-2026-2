# Contexto del proyecto — leer antes de trabajar en este repositorio

RxTrack 2026-2s es un tracker web de las **7 asignaturas** del semestre 2026-2 del
pregrado de Química Farmacéutica (UNAL). Nace de dos proyectos previos:

- **Farmacotecnia2** (`github.com/cdiazsu-source/Farmacotecnia2`) — borrador
  estático de una sola asignatura. De ahí viene el **modelo de dominio**
  (módulos → sesiones Cornell, checklist, recursos, laboratorio; glosario,
  fórmulas con markup propio, fechas, bibliografía, insumos; racha, asistencia)
  y el **patrón de prompts de IA**: la app nunca llama a ninguna API, arma un
  texto para que la persona lo pegue en su asistente.
- **ET en Marcha** (`webapp/` de `cdiazsu-source/UIFCE-2026-2-...`) — de ahí
  viene la **plataforma**: Next.js 14 App Router + TS + Tailwind + Prisma sobre
  Postgres (Neon) en Vercel, Server Actions, auth por cookie firmada + middleware,
  seed idempotente, y el modelo `Project` + `ProjectNote` + feed
  "Últimas actualizaciones".

## Principios rectores (no romper sin razón)

1. **Diseño para uso intensivo con TDAH.** Es prioridad de producto. Prueba:
   *si una pantalla obliga a recordar algo, a elegir entre muchas cosas o a
   empezar de cero, está mal diseñada.* De aquí salen: "Continuar donde ibas"
   (`SemesterMeta.resume*`), autosave de borradores en `localStorage`, panel
   "Ahora" (≤3 ítems), fechas en relativo, racha indulgente, captura rápida,
   copia nunca punitiva.
2. **Progreso siempre visible.** Cada cosa con un "cuánto llevas" muestra una
   barra o un anillo que se llena, con el número crudo al lado. Un solo sistema:
   `lib/progress.ts` + `components/progress-ring.tsx` + `ui/progress.tsx`.
3. **El temario es fuente de verdad editada por personas.** Vive en
   `content/[code].ts`, no en la app. `npm run db:seed` lo sincroniza y **nunca**
   sobrescribe avance: `Module.status`, `ChecklistItem.done`, `Session`,
   `KeyDate.date`, `EvaluationItem.grade`/`QuizGrade`, notas, ni filas con
   `fromContent=false`.
4. **La IA no se llama desde el backend.** `lib/prompts.ts` arma prompts; la
   persona los copia. Cada ⓘ dice explícitamente qué NO hace la app.
5. **Seguridad de texto.** El contenido rico (apuntes Cornell, fórmulas) se
   renderiza con `lib/markdown-lite.ts` / `lib/formula-markup.ts`: se escapa
   todo y luego un safelist reconvierte `**negrita**`, tablas, `_{sub}`, etc.

## Identidad visual

Paleta y tipografía de la **Facultad de Ciencias UNAL** (pregrado en Farmacia): magenta
`#A8009C` como primario, ciruela `#3B0136` para texto sobre tintes, verde `#337561`
para éxito, fondos planos (sin degradados). Los tokens HSL viven en `globals.css`
(`--primary`, `--background`, `--card`…) y se consumen con `hsl(var(--token))`; no uses
hex sueltos en componentes. Fuentes **Ancizar Sans** (cuerpo) y **Ancizar Serif** (títulos),
servidas desde `src/app/fonts` con `next/font/local`. La navegación es un menú lateral
fijo en pantallas `lg+` (`components/site-nav.tsx`; el ítem activo es una pestaña que se
funde con el contenido, clase `.sidebar-tab`) y la barra superior en móvil. Si cambias el
color de marca, actualiza también `icon.svg`, los PNG de `public/`, `manifest.webmanifest`
y `themeColor` en `layout.tsx`.
Los íconos de asignatura del menú lateral están en `lib/subject-icons.ts` (Lucide, por `id`); una
asignatura nueva sin entrada usa el libro abierto, así que añade su fila al crearla.

### Menú rápido de secciones

`components/section-rail.tsx` (`<SectionRail items={[{ id, label, icon }]} />`): botones con ícono
fijos al costado derecho para saltar en un clic a cada sección de la página larga (inicio,
panel de asignatura, módulo, proyecto), sin desplazarse. Marca la sección actual, abre los
`<details>` plegados al llegar y trae «Arriba»; en móvil se recoge en un botón flotante. Para
usarlo en otra página: pon `id` + `scroll-mt-24` a cada sección, añade `lg:pr-14` al
contenedor y pasa los `items` (`icon` es un nombre de la lista `ICONS` del componente). Se
dibuja en un portal en `<body>` a propósito: la animación `.page-enter` aplica un transform
que volvería "fixed" relativo al contenido.

## Acceso

Una cuenta por persona, sin base de datos: la lista `ACCOUNTS` vive en
`lib/auth.ts` (edge-safe). La cookie firmada con HMAC lleva `{ name, level, scope }`.

- `cesar` / `SITE_PASSWORD` — `level: "full"`, edita todo.
- `diana` / `SITE_PASSWORD_READ` — `level: "read"`: ve todo, y además puede
  editar checklist, enlaces de Drive, sesiones/transcripciones y **su propia
  nota de evaluación** (`canContribute()`, ver abajo). El resto queda solo para
  `cesar` (`canEdit()`).
  **Bloqueada (2026-11-05):** `blocked: true` en su fila de `ACCOUNTS` → inicia sesión pero solo ve
  `/error/402` (`BLOCKED_PATH`; página en inglés «User limit exceeded… Upgrade to a higher plan», sin logo
  ni nombre del proyecto, favicon neutro, estado HTTP 402 vía `NextResponse.rewrite`; el mensaje es
  ficticio, no hay plan real). El middleware lo comprueba **por nombre en cada
  petición** (`isBlocked()`; corta también cookies ya emitidas, páginas y server actions), el layout raíz
  no pinta menú ni consulta datos para ella, `canContribute()` devuelve false y `listViewProfiles()` la
  excluye de «Ver como» (Cesar quedaría atrapado). Para reactivarla: quitar la línea `blocked: true`.
- `jose` / `SITE_PASSWORD_JOSE` — `level: "full"` **acotado** por
  `scope: { subject: "aif", section: "laboratorio" }`: solo ve y edita
  `/aif/laboratorio`; el `middleware.ts` reenvía cualquier otra ruta ahí.

- `karen` / `SITE_PASSWORD_KAREN` — `level: "full"` acotado a **toda** la asignatura
  `scope: { subject: "aif" }` (sin `section`); pareja de Cesar en el laboratorio
  del Módulo II de AIF (subgrupo J5).

- `profe` / `SITE_PASSWORD_PROFE` (por defecto `123`) — `level: "read"` acotado a **todas** las
  asignaturas (`ALL_SUBJECT_SLUGS` en `lib/auth.ts`; una asignatura nueva hay que añadirla ahí) más la
  **portada en vista reducida** (`homeView: true`, `canViewHome()`; aterriza en `/`). La portada del profe
  es `RestrictedHome`: solo saludo y la lista de asignaturas (una fuera de su alcance saldría deshabilitada
  con «Pídele a Cesar Diaz que te brinde acceso a esta asignatura.»); no lee avance, tareas, actividad ni
  notas de la portada, ni toca la racha. **`hidePastExams: true`**: no ve nada de parciales, talleres ni
  simulacros anteriores — se oculta la pestaña Insumos (`hiddenSectionsFor()` → `SubjectSubnav`), el
  middleware redirige `/{asignatura}/insumos` al panel y la página da 404, «Preparar parcial» no consulta
  ni muestra la tarjeta de insumos, y el laboratorio quita `examExercises` («Simulacros de examen»). Si se
  añade otro lugar que muestre material de semestres anteriores, hay que filtrarlo con `hidesPastExams()`.
  Su token lleva el alcance de cuando inició sesión: un cambio de alcance solo le llega al volver a entrar.
  Su menú lateral es `RestrictedSidebar` (en `site-nav.tsx`): Semestre, sus asignaturas y Salir; sin
  Calendario, Repaso, Bandeja, búsqueda, captura rápida ni «Ver como».
  Saludos propios que se alternan «escribiéndose» (`greetings` en la cuenta, `greetingsFor()`,
  componente `typewriter-greeting.tsx`; sale en la portada y, por `greetingSubject: "af"`, solo en el
  panel de `/af`: son los profesores de esa asignatura) y
  `mentionable: false` (no aparece en las @menciones de la bitácora). El usuario no distingue
  mayúsculas (`checkCredentials` normaliza a minúsculas). Tiene `trackAccess: true`: `AccountActivity`
  (por usuario: `lastLoginAt`, `lastSeenAt`, `loginCount`) se escribe al iniciar sesión (`login`) y, con
  la sesión ya abierta, en el layout raíz como mucho cada 5 min (`lib/activity.ts`); no cuenta cuando
  Cesar la ve con «Ver como». El registro sigue activo, pero desde el 18-dic-2026 la portada ya no lo muestra (se quitó `guest-access-card.tsx` y `getGuestActivity`; los datos quedan en `AccountActivity`); para otra cuenta basta ponerle `trackAccess: true`.

`getSession()` devuelve `{ authed, level, name, viewingAs, scope }`; `canEdit()`
sigue siendo `level === "full"`. El alcance acotado lo aplica **el middleware**
(no hay authz por recurso en las server actions). La portada saluda con
`Hola, <name>.`. Añadir personas = otra fila en `ACCOUNTS` (con `scope` si su
acceso es parcial). `SiteNav`/`SubjectSubnav` se recortan cuando la sesión tiene
`scope`. `middleware.ts` protege todo salvo `/login`.

**Ver como.** Cesar (acceso total sin alcance) puede ver la app como cualquier otra cuenta
desde el ícono del ojo del menú lateral (`components/view-as-menu.tsx`). La lista sale de
`listViewProfiles()` en `lib/auth.ts` (todas las cuentas salvo las de acceso total sin
alcance), así que una cuenta nueva aparece sola. La cookie `rxtrack_view_as` guarda el
usuario elegido; `getSession()` y `middleware.ts` aplican su nivel, nombre y **alcance**
(Cesar rebota igual que esa persona), y `startViewAs(key)` lo lleva a su `landingPath`.
Mientras se ve como otro perfil aparece «Viendo como X — volver» (también en la barra mínima
de los perfiles acotados). Por cómo funciona, Cesar actúa con los permisos de ese perfil.

**Evaluación, por persona.** `EvaluationItem` tiene `owner: "Cesar" | "Diana"`:
cada quien tiene su propia fila por componente (mismo `name`/`weight`/`order`,
nota aparte) — son dos seguimientos independientes del mismo curso. Estructura
(agregar/borrar componente, `addEvaluationItem`/`deleteEvaluationItem`) sigue
siendo solo de Cesar y crea/borra la fila de ambos a la vez para no
desincronizarlas; la nota (`setEvaluationGrade`) la pone cada quien en la suya,
gateado por dueño (`item.owner === session.name`), no por `canEdit`. Un
componente puede además tener varios `QuizGrade` (nota + fecha, botón «+
Quiz»): si los tiene, su nota es el promedio simple de todos y la `grade`
manual se ignora. `db:seed` empareja por `(subjectId, name, owner)` y nunca
toca notas ni quizzes existentes. Cada nota manual (`EvaluationItem.gradeNote`) y cada quiz
(`QuizGrade.description`) lleva una descripción libre opcional (≤300 car.) y se puede modificar
(`setEvaluationGrade`/`updateQuizGrade`) y eliminar (`clearEvaluationGrade`/`deleteQuizGrade`),
siempre solo por el dueño de la fila.

**Nota rápida (portada).** Caja al final de `/` (`quick-note-box.tsx`): texto + asignatura
opcional. Escribe en `InboxItem` (misma bandeja que el botón «+»), con `subjectId` blando.

**Modo Enfoque (por proyecto).** `focus-mode.tsx` en `/[subject]/proyectos/[id]` (también
`?enfoque=1` lo abre solo): overlay a pantalla completa con un paso a la vez, bloques de
2/10/15/25/45 min, pausas, «Se me complicó» (dividir / prompt de IA / dejar para después),
estacionamiento de ideas (→ bandeja) y nota «para retomar». El temporizador vive en
`localStorage` (`rxtrack:focus:<projectId>`); en BD solo `Project.focusNote` y
`Project.focusMinutes`. **Regla de producto: la interfaz nunca menciona el diagnóstico
(TDAH) ni lo describe como tal** — es solo «Modo Enfoque».

**Proyectos: contexto y enlaces.** Cada proyecto puede llevar `description` (Markdown de `renderCornell`; en los sembrados la escribe `projects[].description` de `content/<code>.ts` y el seed la mantiene) y varios enlaces `ProjectLink` (nombre + URL http/https; anexar/modificar/eliminar con `canContribute`). Cada `ChecklistItem` admite `description` (texto breve opcional, máx. 600 caracteres; se muestra bajo el título y entra en «Copiar contexto para IA»). Equipo del proyecto: `ProjectMember` (nombre + rol opcional, sin usuario; solo control del equipo; CRUD con `canContribute`). La bitácora exige autor y solo acepta integrantes del proyecto (validado en `addProjectNote`); `ProjectNote.links` (Json `[{name,url}]`) guarda enlaces con nombre por nota. Renombrar un proyecto sembrado: dejar el título viejo en `formerTitles` para que el seed conserve su checklist y bitácora.

**Proyectos: talleres y ejercicios.** Sección «Talleres y ejercicios» de `/[subject]/proyectos/[id]` (`project-exercises.tsx`, ancla `#ejercicios`, ícono `lab`): modelo `ProjectExercise` (`workshop` opcional que agrupa los ejercicios de un taller, `title`, `question`, `solution` en Markdown de `renderCornell`, `order`; dato manual, el seed no lo toca; migración `20261109000000_project_exercises`, aditiva). Cada ejercicio se despliega con su enunciado y la solución «paso a paso: qué se hace y por qué» (Qué está pasando · Interpretación · Factor de conversión · cálculo con unidades · Conclusión). Agregar/editar/borrar y pegar respuestas: `canContribute` (`lib/actions/project-exercises.ts`). **Intercambio con otra IA:** «Prompt para IA» (`projectExercisePrompt`, `lib/prompts.ts`; comparte `SOLVE_RULES`/`MARKDOWN_RULES` con `exerciseSolutionPrompt`) se pega en la IA donde ya se trabaja el proyecto y le exige UN bloque de texto con marcadores `@@TALLER: …` / `@@EJERCICIO: título` / `@@ENUNCIADO` / `@@SOLUCION` / `@@FIN` (`lib/project-exercise-format.ts`: `parseProjectExercises`, módulo puro; se usa para la vista previa y de nuevo en el servidor). «Pegar respuesta de la IA» (`importProjectExercises`) agrega todo; los de la respuesta con problemas (sin enunciado o solución) se avisan y no se guardan. También se puede pegar esa misma respuesta en el chat de desarrollo. «Copiar contexto para IA» incluye los títulos de los ejercicios. Si cambias los marcadores, cambia el parser y el prompt a la vez.

**Bitácora de prácticas de laboratorio.** Cada práctica (sembrada desde `labPractices` del content, no está en BD) tiene su bitácora en `LabPracticeNote`, identificada por `practiceKey` = `"<labModule>|<número>"` (`lib/lab-log.ts`; si cambias `labModule` o `number` de una práctica, sus entradas quedan huérfanas). Tipos: OBSERVACION, DATO, INCIDENTE, PENDIENTE. Cada entrada se liga a un paso del procedimiento (`step` = `"<grupo>.<n>"`, de `parsePracticeSteps` sobre `procedure`: encabezados `####` + lista numerada) y tiene cuatro bloques: `body` (qué hice, obligatorio), `data`, `why` (por qué se hace así) y `meaning`; la UI trae línea de tiempo, «Hoja de estudio» por paso, `labStepPrompt` (explicar un paso) y copiar la bitácora como texto. El autor es la sesión (`session.name`); escriben todos menos el perfil `read` con alcance (profe), que solo lee (`canWriteLabLog`). UI en `components/lab-practice-log.tsx`, acciones en `lib/actions/lab-notes.ts`. Bajo la bitácora, cada práctica ofrece «Copiar prompt: ¿en qué paso voy…?» (`labLogPrompt` en `lib/prompts.ts`, comparte `labPracticeContext` con `labPracticePrompt`): contexto + entradas cronológicas; pide a la IA ubicar el paso actual, qué sigue y el fundamento interpretado de cada paso.

**Contexto de proyecto para IA.** En `/[subject]/proyectos/[id]`, el botón «Copiar contexto para IA»
(`project-context-button.tsx`; el texto lo arma el servidor con `projectContextPrompt` en
`lib/prompts.ts`) copia asignatura, descripción completa, subtareas con su avance, enlaces,
«dónde me quedé» y las últimas 10 notas, más reglas para la IA. «Ver y personalizar» deja añadir
qué se le va a pedir (reemplaza el marcador `[escribe aquí lo que quieres pedirle a la IA]`; si
cambias ese texto en el prompt, cámbialo también en el componente). No menciona TDAH.

**Prompt rápido: foto de diapositiva o tablero.** Cada módulo (`/[subject]/modulos/[id]`) tiene una
tarjeta plegable «Prompt rápido» (`photo-quick-prompt.tsx`, ancla `#foto-rapida`, ícono `camera` del
`SectionRail`): se agrega una foto (cámara, galería, pegar o arrastrar; hasta 6), se elige si es
diapositiva o tablero y se escribe una nota opcional. `photoExtractPrompt` (`lib/prompts.ts`) arma el
prompt con el contexto del módulo (descripción, glosario, fórmulas) y pide cuatro bloques —
transcripción fiel, qué significa, relación con el módulo, control de calidad— en un solo bloque
Markdown listo para pegar en «Diapositivas / notas» de los apuntes. **La foto nunca se sube ni la app
llama a una IA** (las imágenes viven como `URL.createObjectURL` en el navegador). Para llevarla a la IA:
«Copiar prompt» (y adjuntar la foto a mano), «Copiar imagen + prompt» (`ClipboardItem`, solo con una
imagen y si el navegador lo permite) o «Compartir con mi IA» (`navigator.share` con archivos, en el
teléfono). Las dos últimas se detectan en el cliente: si no aparecen, el navegador no las soporta.

**Prompt de investigación del módulo.** Segunda tarjeta plegable de cada módulo (`module-research-prompt.tsx`,
ancla `#investigacion`, ícono `sparkles`). `moduleResearchPrompt` (`lib/prompts.ts`) junta descripción,
desarrollo (`chapter`), glosario con definiciones, fórmulas, enunciados de ejercicios y los apuntes de
clase (apuntes Cornell, diapositivas y, opcionalmente, transcripciones; todo recortado por longitud) y
le pide a la IA que investigue los términos y escriba un texto científico amplio de 8 secciones
(panorama, conceptos, ecuaciones con cálculos, casos reales, contraste con los apuntes, errores,
resumen, fuentes) más secciones de insumos según lo marcado: podcast, tarjetas, guía, quiz. Exige no
inventar referencias ni DOI (marcar [verificar]) y permite entregarlo por partes («sigue»). Los toggles
de material y de usos viven en el cliente; la página del módulo pasa los datos como props.

**Enlaces por sesión de apuntes.** Cada sesión (`session-notes.tsx`) admite varios enlaces `SessionLink` con nombre propio (OneNote, Gemini, diapositivas, fotos, Drive, video, otro): el tipo (`kind`, `lib/session-links.ts`) solo elige el ícono y el nombre sugerido, y se adivina por el dominio al pegar la URL. Solo http(s) (`cleanHttpUrl`); anexar/modificar/eliminar con `canContribute` (`addSessionLink`/`updateSessionLink`/`deleteSessionLink` en `lib/actions/sessions.ts`, UI en `components/session-links.tsx`). Convive con el antiguo `slidesUrl` («Diapositivas (enlace)»), que no se migró.

**Cursos personales (solo Cesar).** Sección «Cursos» del menú lateral (`/cursos`, `/cursos/[courseId]`) para llevar cursos virtuales o presenciales fuera de la carrera (hoy SAP y Power BI Avanzado). Modelos `Course` (título, institución, modalidad VIRTUAL|PRESENCIAL|HIBRIDO, estado POR_INICIAR|EN_CURSO|PAUSADO|COMPLETADO, meta, docente, horario, lugar/enlace, fechas, `totalSessions`), `CourseSession` (clase con apuntes en Markdown de `renderCornell`, fecha, asistencia), `CourseTask` (tarea con fecha de entrega), `CourseLink` (enlace con nombre propio, del curso o de una clase; mismo vocabulario de tipos que `SessionLink`, más PLATAFORMA y ARCHIVO) y `CourseKeep` («Para el futuro»: título + cuerpo + etiqueta TIP|CODIGO|FORMULA|ATAJO|IDEA|ENLACE_UTIL|OTRO, fijable, buscable, copiable). **Acceso:** `canUseCourses` (`lib/courses.ts`) = sesión `full` sin alcance; lo exigen las páginas (redirigen a `/`) y todas las acciones de `lib/actions/courses.ts`; el ítem del menú solo sale con `canEdit`; Diana, las cuentas acotadas y «Ver como» otra cuenta no lo ven. Avance (`courseProgress`) = promedio de clases asistidas / `totalSessions` (si se definió) y tareas hechas. El borrador de una clase nueva se autoguarda en `localStorage` (`rxtrack:course:<id>:draft`). «Copiar contexto del curso para una IA» (`courseContextPrompt`, `lib/course-prompt.ts`) junta apuntes, tareas, lo guardado y enlaces; la app no llama a ninguna IA. `NamedLinks` (`components/session-links.tsx`) es el editor de enlaces genérico que usan sesiones de apuntes y cursos. Los cursos no pertenecen al seed ni a `content/*.ts`: son datos manuales.

**Repaso espaciado (FSRS) y gráficas.** Las tarjetas (`Flashcard`) se programan con el paquete `ts-fsrs` v6 a través de `lib/srs.ts` (funciones puras; `review`, `previewInterval`, `srsFromRow`; retención objetivo 90 %, intervalo máximo 365 días, **sin fuzz** para que el intervalo del botón sea el guardado). Estado en la tarjeta: `stability`, `difficulty`, `fsrsState` (0 nueva · 1 aprendiendo · 2 repaso · 3 reaprendiendo), `learningSteps`, `reps`, `lapses`, `intervalDays` (= días programados), `dueDate`, `lastReviewedAt`; `easeFactor` es herencia del SM-2 y ya no se usa. Cada respuesta deja una fila en `FlashcardReviewLog` (rating 1–4, estado previo; `reviewFlashcard` lo hace en una transacción). La cola de la sesión toma vencidas con `fsrsState > 0` y nuevas con `fsrsState = 0`; si el nuevo vencimiento cae en menos de 20 min (`SAME_SESSION_MS`) la tarjeta vuelve al final de la sesión. Migración `20261103000000_fsrs` (aditiva; convierte lo ya repasado: estabilidad ≈ intervalo, dificultad desde la facilidad SM-2). **Gráficas** con `recharts` (todas "use client", colores de los tokens vía `components/chart-theme.ts`, animación apagada): `/repaso` muestra pronóstico a 14 días, respuestas por día + retención a 30 días y madurez de las tarjetas (`lib/review-stats.ts` + `components/review-charts.tsx`; los días se cuentan en hora de Bogotá, UTC-5).

**Malla académica (solo Cesar).** Ítem «Malla académica» del menú lateral (`/malla`; «Malla» en la barra móvil): la carrera completa semestre a semestre, con lo visto, lo que se cursa y lo que falta. Modelo `MallaSubject` (semestre, nombre, créditos, `area`, `status` PENDIENTE|EN_CURSO|APROBADA, `grade` 0–5 solo si está vista, `subjectSlug` = enlace blando a `Subject.id`). **Acceso:** `canUseMalla` (`lib/malla.ts`, igual que `canUseCourses`): lo exigen la página (redirige a `/`) y todas las acciones de `lib/actions/malla.ts`; el ítem sale solo con `canEdit`. El plan oficial (Pregrado en Farmacia, UNAL Bogotá, Acuerdo 511 de 2023 modificado por el 656 de 2026; 185 créditos, 10 semestres) vive en `lib/malla-plan.ts` (`MALLA_PLAN`: la malla sugerida, con optativas y libre elección como filas genéricas que se renombran al elegir materia; el semestre VI marca con `slug` las asignaturas que la app ya sigue — fg, spf, ft2, aif, bfc, af); «Cargar el plan de estudios» (`loadMallaPlan`) lo inserta sin duplicar y deja «en curso» esas filas. El avance (`mallaTotals`) es créditos vistos / créditos totales, promedio ponderado por créditos de las vistas con nota, y una barra hacia los 148 créditos (80 %) que pide el trabajo de grado. Cada tarjeta cambia de estado con un clic (por ver → en curso → vista); «Todo visto» marca un semestre completo (`markSemesterPassed`, no toca lo que está en curso); «Pegar una lista» (`parseMallaList`, `importMallaList`) añade asignaturas de otro plan. No está en el seed ni en `content/*.ts`: son datos manuales. `webapp/scripts/load-malla-historia.ts` (`npx tsx scripts/load-malla-historia.ts [--dry]`) volcó la historia académica del SIA (plan 2515): marca como vistas las aprobadas con su nota; las optativas y la libre elección ocupan las filas genéricas del plan y toman el nombre y los créditos reales; solo toca filas «por ver» y es idempotente (la historia a 2026-1S cuadra con el SIA: 119 cr vistos, 17 en curso, promedio 4.0). Su bloque `CURSANDO` cierra el semestre en curso (2026-2S): pasa «en curso» → «vista» con la definitiva ya publicada y nunca toca una «vista». Cargado el 18-dic-2026: FG 4.0, SPF 4.5, FT2 3.7, BFC 3.5, AF 4.5 y AIF 3.6 (las seis definitivas del semestre VI) → 136 cr vistos, 0 en curso, 49 por ver, promedio ponderado 3.99. Ojo: el script nunca toca una fila ya «vista», así que si una nota cambia después, corrígela desde la tarjeta de `/malla`, no en `CURSANDO`. Migración `20261102000000_malla` (aditiva). **Tablero (`components/malla-board.tsx`):** cada semestre se contrae (encabezado-botón; «Contraer todo», «Contraer los ya vistos»; lo contraído se recuerda en `localStorage` `rxtrack:malla:collapsed`; ojo: se oculta con la clase `hidden`, no con el atributo, porque `flex` lo anula). **Requisitos:** `MALLA_PREREQ` (`lib/malla-plan.ts`, por nombre de obligatoria; el trabajo de grado pide `minCredits` 148) alimenta `requirementsOf`/`missingFor`/`isAvailable`/`relatedRows` (`lib/malla.ts`); tocar el nombre de una materia marca lo que necesita (anillo ámbar) y lo que desbloquea (verde) y abre un panel; las «por ver» muestran «Disponible» o «Falta: …». Las filas sin requisitos conocidos (optativas, libre elección, materias renombradas) no se evalúan. **Filtros:** Todas / Solo lo pendiente / Disponibles ahora. **Avance por componente** (`componentProgress`, `MALLA_COMPONENTS`: fundamentación obligatoria 38, optativa 9, disciplinar obligatoria 81, optativa 12, libre elección 37, trabajo de grado 8) sale del campo `area` de cada fila: si cambias el `area` de una fila, cambia de componente. **Gráficas** (`components/malla-charts.tsx`, recharts): créditos por semestre apilados (vistos/en curso/por ver) y promedio ponderado por semestre (`semesterStats` en `lib/malla.ts`). Aún sin ficha en el modo desarrollador (`dev-context.ts`). **Mapa de casillas (vista por defecto, 18-dic-2026):** `components/malla-views.tsx` es un interruptor Mapa / Tablero (recuerda la elección en `localStorage` `rxtrack:malla:view`) y `components/malla-map.tsx` dibuja la malla en casillas sin nombre, solo iniciales: una columna por semestre, alto proporcional a los créditos, color por componente (`--malla-fund|farm|bio|soc|otro` en `globals.css`, vía `GROUP_OF_AREA`; el verde y el ámbar quedan reservados para «desbloquea» y «necesita»), relleno por estado (vista con su nota, en curso con borde grueso y punto, disponible con borde sólido, por ver punteado). Las filas de `area` OF/OD/LE van en una franja aparte («Optativas y libre elección») porque en la base ocupan el hueco del plan y no el semestre en que se cursaron. Pasar el cursor o tocar una casilla muestra nombre, créditos, lo que necesita y lo que desbloquea (mismos `buildGraph`/`relatedRows` del tablero); al fijarla (clic) aparece «Pasar a …» (`setMallaStatus`). **Las iniciales son solo de presentación** (no hay columna en la base): `lib/malla-iniciales.ts`, tabla `INICIALES` por nombre de materia; una materia nueva sin entrada recibe iniciales automáticas únicas. Para cambiar una, edita su renglón. La app no tiene modo oscuro, así que los tokens `--malla-*` no llevan variante.

**Horario de clase (solo Cesar, semestre 2027-1S).** Ítem «Horario de clase» del menú lateral (`/horario`; «Horario» en la barra móvil), basado en el proyecto «QF Horario Interactivo» (`github.com/cdiazsu-source/QF-Horario-Interactivo`, mismos horarios; 13 créditos y 35 h/semana en total, pero la página ya no muestra esas tres tarjetas de resumen). **Acceso:** `canUseHorario` (`lib/horario.ts`, = `canUseCourses`): lo exigen la página (redirige a `/`) y el ítem solo sale con `canEdit`. **Datos:** `lib/horario-2027-1.ts` (`HORARIO_OFICIAL`; `SEMESTER_START/END`, `HORARIO_BREAKS` y `HORARIO_KEY_DATES` = **calendario académico oficial** del primer período de 2027: inscripción hasta el 31-ene, clases del 1-feb al 29-may, Semana Santa del 22 al 26-mar sin clases, notas al SIA hasta el 4-jun a las 5 p. m.). Los horarios de cada asignatura son los del SIA de 2026-2S, grupo 1, **por confirmar** cuando se publique la oferta 2027-1S (cambiar horario = editar ese archivo; los `color` son datos de cada asignatura, no tokens). Con ese calendario el semestre suma 552 h de clase (Semana Santa y festivos descontados); **por confirmar** si el sábado 27-mar (después de Semana Santa) hay clase: hoy se cuenta como clase. **Lógica pura** en `lib/horario.ts` (festivos de Colombia por Ley Emiliani + Pascua, periodos sin clases `Break`, carriles para solapes, «ahora/siguiente», contador de horas, generador de `.ics` con RRULE/EXDATE/VALARM). **Interfaz** en `components/horario/` (`horario-view.tsx`: barra «Hoy · Ahora · Siguiente» (en Semana Santa o festivo avisa «sin clases»), vista Semana/Lista por día —por defecto Lista en pantallas ≤ 760 px—, filtro por asignatura, tarjeta «Calendario académico» con fechas clave en relativo, contador de horas con barra de avance, imprimir; `horario-dialogs.tsx`: detalle con notas propias, bloque personal, exportar a calendario). **Persistencia: solo `localStorage`** (`rxtrack:horario:2027-1:v1`: asignaturas ocultas, notas, bloques personales, vista, fechas) — no hay modelo Prisma ni migración, así que no se sincroniza entre dispositivos; si se quiere, migrar a una tabla. Todavía **no** incluye el planificador de horarios tentativos del proyecto original (materias de interés con varios grupos, generador de combinaciones sin choques) ni editar las asignaturas del horario oficial. Sin ficha en el modo desarrollador. La impresión oculta los menús (`.site-nav` y `.print-flush` en `globals.css`).

**Corte de semestre (2026-2S → 2027-1S, 18-dic-2026).** `lib/semester.ts` define `FEED_SINCE` (19-dic-2026, hora de Bogotá) y `CALENDAR_SINCE` (1-ene-2027): la portada arranca con «Últimas actualizaciones» vacío (`buildFeed({ since })`, solo la portada; el feed de cada asignatura no se recorta), y las fechas clave de la portada y el calendario (fechas clave, clases con fecha y eventos personales) solo se muestran desde `CALENDAR_SINCE`; un mes anterior muestra el aviso «semestre ya terminado». **No se borró nada**: notas, subtareas, proyectos, apuntes y fechas siguen en la base y en las páginas de cada asignatura (p. ej. `/[subject]/fechas`). Para volver a verlos, mueve esas dos fechas. Sigue vigente para la portada y los eventos personales sueltos; el calendario, la bandeja y el repaso ya se filtran por `Subject.semester` (ver «Vistas por semestre»). **Semestre de cada asignatura (18-dic-2026).** `Subject.semester` (texto, por defecto `"2026-2"`; migración `20261218000000_subject_semester`, aditiva, aplicada con `apply-sql.mjs`) separa lo de 2026-2S de lo de 2027-1S sin borrar nada: `SubjectContent.semester` lo fija en `content/<code>.ts` y el seed lo escribe. Las 6 de 2026-2S (aif, ft2, fg, af, spf, bfc) se conservan; las 4 de 2027-1S son `content/fe.ts` (Farmacología especial, SIA 2015682), `tx.ts` (Toxicología, 2015693), `lf.ts` (Legislación farmacéutica, 2015676) y `gs.ts` (Gestión en servicios farmacéuticos, 2015674): por ahora **esqueletos sin programa** (sin módulos, fechas ni evaluación; horario y profesores del SIA 2026-2S, por confirmar) hasta cargar el programa oficial. Una asignatura nueva se **agrega al final** de `ALL_SUBJECTS` (`order` es único y sale del índice) y se añade su ícono en `lib/subject-icons.ts`. `SEED_ONLY=fe,tx npm run db:seed` sincroniza solo esas (por slug). **No** están en `ALL_SUBJECT_SLUGS` de `lib/auth.ts`: la cuenta `profe` no las ve (la portada reducida oculta las de otro semestre que no le asignaron). El selector de semestre ya existe en el menú lateral, el calendario, la bandeja y el repaso (ver «Portada» y «Vistas por semestre»).

**Portada (18-dic-2026).** Sin el panel «Tareas de Diana» (`tasks-panel.tsx` y `actions/tasks.ts` borrados; la tabla `AssignedTask` y su fila se conservan, sin uso) y sin la tarjeta de ingresos de cuentas invitadas. La sección «Asignaturas» y el anillo «semestre» usan solo las de `ACTIVE_SUBJECT_SEMESTER` (`"2027-1"`, `lib/semester.ts`); las de 2026-2 siguen en el menú lateral y en sus URL. La portada reducida del `profe` no cambia. **Selector de semestre del menú lateral:** `SidebarSubjects` (en `components/site-nav.tsx`) lista las asignaturas del semestre activo (`ACTIVE_SUBJECT_SEMESTER`) y un selector junto a «Asignaturas» pasa a las de semestres anteriores (aparece solo si hay más de un semestre); siempre abre en el activo (no recuerda la última elección) y, estando dentro de una asignatura de otro semestre, el menú se pasa solo a ese. En móvil, `SubjectSwitcher` agrupa las opciones por semestre (`<optgroup>`). `SwitcherSubject` lleva `semester`. El menú de las cuentas acotadas (`RestrictedSidebar`) no cambia. **Vistas por semestre (calendario, bandeja, repaso):** las tres páginas aceptan `?s=2026-2` (`pickSemester` en `lib/semester.ts`: el pedido si existe, si no el activo) y dibujan `components/semester-tabs.tsx` (enlaces «2027-1S | 2026-2S», sin estado en el cliente; no se dibuja si solo hay un semestre). **Calendario:** fechas clave y clases de las asignaturas de ese semestre; eventos personales con asignatura siguen a su asignatura y los sueltos van al semestre activo desde `CALENDAR_SINCE` o al anterior antes de esa fecha; «Agregar evento» ofrece solo las asignaturas del semestre elegido; el mes se conserva al cambiar de semestre. **Bandeja:** en el semestre activo muestra las notas sin asignatura más las de sus asignaturas (`inboxActiveWhere`); en el anterior, solo las ligadas a sus asignaturas; la insignia del menú y la tarjeta de la portada cuentan con el mismo criterio. **Repaso:** tarjetas y gráficas (`getReviewStats(now, subjectIds)`) de las asignaturas del semestre elegido. Los semestres salen de `semestersOf(subjects)` (el más reciente primero), así que uno nuevo aparece solo al sembrar asignaturas con otro `semester`.

**Barra de las 16 semanas (portada):** `components/semester-weeks.tsx` encabeza el bloque «Resumen» de `/` con una casilla por semana de clase (llena = pasó, con borde = hoy, vacía = falta) y una casilla rayada angosta para Semana Santa, que no cuenta (17 semanas de calendario del 1-feb al 29-may − 1 = 16). La lógica pura es `semesterWeeksState(todayIso)` en `lib/semester.ts` (usa `SEMESTER_START/END` y `HORARIO_BREAKS` de `horario-2027-1.ts`; hoy en hora de Bogotá con `bogotaTodayIso()`); antes del 1-feb dice «Empieza en N días» y después del 29-may «Semestre terminado». Es independiente de `lib/academic-week.ts`, que sigue numerando las sesiones de apuntes de 2026-2S. Por confirmar: el sábado 27-mar se cuenta dentro de Semana Santa para la barra.

**Diagramas propios y material del 2.º corte de FT2.** `webapp/scripts/ft2-diagramas/` (`node scripts/ft2-diagramas/index.mjs`, desde `webapp/`) genera 15 SVG en `webapp/public/diagramas/ft2-*.svg` **calculados desde las ecuaciones de la clase** (DLVO, Debye, Stokes, reogramas, F/β…), no copiados de libros; `lib/markdown-lite.ts` los acepta con `![alt](/diagramas/nombre.svg)` (lista blanca estricta, ancho de figura). El contenido vive en `content/ft2-corte2-m3.ts`, `-m4.ts` y `-ref.ts` (capítulo del Módulo 3 ampliado, capítulo y ejercicios del Módulo 4, glosario y fórmulas; se mezclan en `ft2.ts` y los sincroniza el seed). **F = V_u/V₀ y β = F/F∞** (como en clase; la fórmula vieja «índice de floculación» se reemplazó). Las **sesiones de apuntes** (que el seed no toca) las carga `webapp/scripts/load-ft2-corte2.ts` desde `content/ft2-corte2-sesiones-m3.ts` y `-m4.ts`: solo rellena apuntes vacíos y crea sesiones de refuerzo (autor «Refuerzo didáctico») si no existen; también agrega checklist de estudio a los Módulos 3 y 4 y asigna esos módulos al «2do Parcial» si no tenía ninguno. Es idempotente (`--dry` simula).

**Material del Módulo III de AIF (HPLC y GC).** Fuentes originales del profesor Martínez en `docs/aif-modulo3-fuentes/` (con `README.md`: qué es cada archivo, dónde se integró y los puntos por confirmar). Las Prácticas 1–9 ya vivían en `content/aif-modulo3*.ts`; se añadieron `content/aif-modulo3-ms.ts` (Práctica 10 demostrativa de GC-MS/EI y Práctica 11 de índices de Kováts y Van den Dool & Kratz) y `content/aif-modulo3-talleres.ts` (ejercicios resueltos de los módulos `cromatografia-fundamentos` y `hplc-gc`, dos capítulos con las pautas de seminario, la estructura de los informes y resúmenes de la USP ⟨621⟩ y ⟨467⟩, glosario y fórmulas), todo cableado en `content/aif.ts`. Lo que no viene en las fuentes está marcado «complemento»; los números de los ejemplos de Kováts son ilustrativos. Los capítulos y ejercicios llegan a la app con `db:seed` (no ejecutado en esa carga).

**Clase de espectrometría de masas (AIF, Módulo III).** Fotos de las diapositivas en `docs/aif-modulo3-fuentes/clase-espectrometria-masas/`; el contenido vive en `content/aif-modulo3-ms-clase.ts` (`aifM3ChapterMs`, `aifM3ExMs`, `aifM3GlossaryMs`, `aifM3FormulasMs`), cableado en el módulo `tecnicas-acopladas-ms` de `aif.ts`; llega a la app con `db:seed` (no ejecutado). Incluye la sección 7 (qué entrega cada técnica: tablero con HPLC-UV/DAD, GC-FID, GC-MS/LC-MS, TIC y barrido completo) y la sección 8 (reglas básicas de interpretación 0–5: series de iones, ion molecular y pérdidas, M+1/M+2, regla del nitrógeno, regla del 13, R + DB), con 12 ejercicios resueltos, 23 términos de glosario y 8 fórmulas (41 fotos en total); la sección 9 y el ejercicio 12 salen de los apuntes manuscritos de Cesar (mapa de ionización, EI/CI/ESI, espectros de metabolitos de amitriptilina, isótopos). La receta de lectura de un espectro EI también está en la Práctica 10. Por confirmar con el profesor: la sigla «EAM», isograma/topograma y la identificación del espectro sin estructura (bromometano, lectura mía).

**Diapositivas de la Práctica 9 de AIF (HPLC-DAD).** `content/aif-modulo3-practica-hplc-slides.ts` (`aifM3ChapterPracticaHplc`, `aifM3ExPracticaHplc`, `aifM3GlossaryPracticaHplc`, `aifM3FormulasPracticaHplc`) explica las 40 diapositivas del informe del grupo del jueves, una por una (qué dicen, fundamento, preguntas orales), y está cableado en el módulo `hplc-gc` de `aif.ts`; llega a la app con `db:seed` (no ejecutado). Imágenes locales en `docs/aif-modulo3-fuentes/practica-hplc-slides/` (no se suben). Los valores de las diapositivas se recalcularon; las discrepancias van como «por confirmar» y no se nombran compañeros de grupo.

**Diapositivas del Ensayo III de AIF (GC-FID, benceno con estándar interno).** `content/aif-modulo3-practica-gc-slides.ts` (`aifM3ChapterPracticaGc`, `aifM3ExPracticaGc`, `aifM3GlossaryPracticaGc`, `aifM3FormulasPracticaGc`) explica las 27 diapositivas del informe del grupo del jueves (archivo de PowerPoint «Cromatografía de gases · Benceno con estándar interno (Ensayo III)»): contexto, fundamento de cada diapositiva con cálculos rehechos y 16 preguntas orales transversales (retención, polaridad, tailing, factores del cromatograma, idoneidad, estándar interno, curva, comparación con HPLC). Está cableado en el módulo `hplc-gc` de `content/aif.ts`. Hallazgos por confirmar: M21 sale 2 279,62 ppm (+65,15 %) con la pendiente redondeada a 0,0006 pero 2 348,8 ppm (+70,2 %) con los coeficientes exactos; el estándar interno del lote 2 dio −16 % de área; el factor de respuesta benceno/tolueno (0,16–0,26) no coincide con lo esperado en un FID (≈ 1). **No se nombran los compañeros de grupo** (repo público; las diapositivas 1, 26 y 27 traen nombres). Se sincroniza con `db:seed`, que no se ha corrido para este archivo.

**Informe del Índice de Kováts de AIF (GC-MS/EI).** `content/aif-modulo3-informe-kovats.ts` (`aifM3ChapterInformeKovats`, `aifM3ExInformeKovats`, `aifM3GlossaryInformeKovats`, `aifM3FormulasInformeKovats`) explica las 31 diapositivas del informe del grupo del jueves («Informe Índice de Kovats_Jueves.pdf»): índice de Kováts (isotérmico, 200 °C) y de Van den Dool & Kratz (rampa 100→300 °C), columna ZB-5, materiales de referencia cafeína, levamisol y fenacetina, muestras M19 y M20. Incluye un **texto propuesto para el Resumen** (la diapositiva 3 del archivo está vacía) y **conclusiones propuestas** (la 29 también), 12 preguntas orales y los puntos por confirmar (M19 y M20 sin identificar; errata 1979,1859 → 1879,19; t_M de 3,150 min en los índices frente a 5,0 min en los k′ de idoneidad). Cableado en el módulo `hplc-gc` de `content/aif.ts`. **No se nombran los compañeros de grupo** (repo público; las diapositivas 1 y 30 traen nombres). Se sincroniza con `db:seed`, que no se ha corrido para este archivo.

**Idoneidad del sistema y factores del cromatograma (AIF, Módulo III).** `content/aif-modulo3-idoneidad-factores.ts` (`aifM3ChapterIdoneidad`, `aifM3ExIdoneidad`, `aifM3GlossaryIdoneidad`, `aifM3FormulasIdoneidad`) está cableado en el módulo `cromatografia-fundamentos` de `aif.ts`; llega a la app con `db:seed` (no ejecutado). Preguntas y respuestas orales de diagnóstico con los datos de la Práctica 9; los criterios del SST son los de la clase del 25-11/26 y los supuestos de cálculo (S, dimensiones de columna, pKa) están marcados como míos.

**Parciales anteriores del Módulo III de AIF.** `docs/aif-modulo3-fuentes/parciales-anteriores/` guarda tres parciales de Ariel (7 de diciembre de 2020) y un compilado de estudio; `ESTRUCTURA-PARCIALES.md` describe el formato del profesor (V/F con justificación a 0,2 y «dos incorrectas anulan una correcta», emparejamiento en inglés, problemas de cuantificación con crítica del método, reglas de calificación, banco de enunciados). **Las respuestas de esos archivos son de estudiantes y no son claves**: se revisan con Cesar antes de usarlas. No van a `content/*.ts` ni a capítulos/ejercicios de módulo porque la cuenta `profe` los vería (`hidePastExams`); si se llevan a la app, que sea por «Insumos».

**Parcial de Cromatografía de AIF del 14 de julio de 2026.** Dos fotos del examen y su solución completa están en `docs/aif-modulo3-fuentes/parciales-anteriores/parcial-2026-07-14/` y `PARCIAL-2026-07-14-ibuprofeno-pseudoefedrina.md` (pregunta 1: Advil Cold & Sinus por HPLC con estándar interno y docusato como par iónico — TRR, mecanismo, modo isocrático y cantidad por tableta: ibuprofeno 98,42 % y pseudoefedrina 96,19 %, ambos dentro de 90–110 %; pregunta 2: emparejamiento en inglés; pregunta 3: esquema del inyector). La guía interactiva es `docs/aif-modulo3-fuentes/parcial-2026-07-14-guia.html` (archivo único, se abre con doble clic; la genera un script de la carpeta temporal de la sesión, no está en el repositorio). Como es material de parcial anterior, **no va a `content/*.ts`** (`hidePastExams`). Por confirmar: cuarto calibrador de ibuprofeno (1000 frente a 1500 µL), qué es «E.I_CC», pureza de la pseudoefedrina (supuesta 100 %), criterio Er < 3 % del TRR y filas 8 y 17 del emparejamiento. Sin nombres de compañeros.

**Material del 4.º parcial de FT2 (Módulos 5 y 6).** `content/ft2-corte4-m5.ts` (capítulo de emulsiones + 16 ejercicios resueltos, incluido el banco «PARCIAL 4» con sus claves), `ft2-corte4-m6.ts` (semisólidos y geles, 7 ejercicios) y `ft2-corte4-ref.ts` (glosario y fórmulas nuevos) se mezclan en `ft2.ts` (`chapter`/`exercises` de los módulos `emulsiones` y `semisolidos-geles`); el seed los sincroniza. Fuente: fotos de diapositivas y apuntes de Cesar (6 de diciembre de 2026). Las claves que el PDF del parcial no marcaba están señaladas en el propio texto («clave no marcada»); no hay sesiones de apuntes cargadas para estos módulos.

**Prompt de ejercicios.** El panel «Ejercicios» de cada módulo tiene el botón «Prompt para IA»
(`exerciseSolutionPrompt` en `lib/prompts.ts`): arma un texto con el contexto del módulo
(glosario, fórmulas, descripción) + el enunciado que pegues, y exige que la IA devuelva dos
bloques ya en el Markdown de `renderCornell` (enunciado y solución con Interpretación / Factor de
conversión / Conclusión), listos para pegar en «Agregar». Si cambia `markdown-lite.ts`, actualizar
las reglas de formato dentro de ese prompt (p. ej. `_{ }` solo funciona dentro de ```formula).

**Modo desarrollador (solo Cesar).** Interruptor «Modo desarrollador» en el menú lateral (barra superior en
móvil; `components/dev-mode-toggle.tsx`). Es una preferencia del navegador: la cookie `rxtrack_dev=1`
(`DEV_MODE_COOKIE`, `setDevMode` en `lib/actions/dev-mode.ts`); la autoridad es el token firmado
(`canUseDevMode` en `lib/auth.ts`: nombre Cesar, nivel full, sin alcance), así que ninguna otra cuenta lo
ve ni lo activa, y se apaga solo mientras se usa «Ver como» (`developerModeOn()` en `lib/session.ts`).
Encendido, `[subject]/layout.tsx` pinta bajo las pestañas el `DevPromptPanel` (`components/dev-prompt-panel.tsx`,
plegado por defecto): según la URL (`devSectionFromPath`, `lib/dev-section.ts`, 14 secciones: panel, módulos,
módulo, laboratorio, proyectos, proyecto, fechas, preparar parcial, repaso, glosario, fórmulas, bibliografía,
insumos, prompt IA; más 2 de «Cursos», que no cuelga de ninguna asignatura: `cursos` y `curso-detalle`, resueltas por
`devCourseSectionFromPath` y con el panel en `app/cursos/layout.tsx` con `slug={null}`; `buildDevPrompt` acepta `subject: null`; el prompt de `curso-detalle` es específico de ese curso — id, temas de clase, tareas, títulos de lo guardado y nombres de enlaces, nunca el texto — y trae un bloque `scopeNote` que obliga a clasificar la idea en A datos / B mejora general / C código solo de ese curso; su idea se guarda por curso en `localStorage`) pide al servidor `getDevPrompt` (`lib/actions/dev-prompt.ts`), que añade datos reales de la
asignatura (solo conteos y títulos) a la ficha de la sección. El panel reemplaza `DEV_IDEA_PLACEHOLDER` por la
idea de Cesar (guardada en `localStorage` por sección) y la copia. Es un prompt IA → IA: describe el proyecto,
la sección (rutas y archivos reales, datos, permisos, límites) y le exige a la otra IA responder con preguntas,
consejos de adaptación, impacto por capa, riesgos, plan y un «BRIEF PARA LA IA DEL PROYECTO» que se pega de
vuelta aquí. **Mantenimiento: `lib/dev-context.ts` describe el código a mano** (contexto común + una ficha por
sección). Si cambias archivos, modelos, permisos o comportamiento de una sección, actualiza su ficha; si cambias
`schema.prisma`, el «mapa de datos» común. No menciona el diagnóstico (el texto se muestra en la interfaz).

## Estado

Fase 0 (andamiaje) y Fase 1 (una asignatura de punta a punta) implementadas.
Temario cargado en `content/*.ts` desde el programa oficial, las **7 asignaturas**:
FT2, AIF, FG, AF, SPF, BFC (sin laboratorio). FQ2 se retiró en 2026-2 (no se cursa).

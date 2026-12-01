# Plan de desarrollo — App Alumnos Xarxatec Activa

Documento que gobierna el trabajo **autónomo** del agente Desarrollador y del
agente Revisor. El Desarrollador trabaja sobre la rama `develop`.

## Protocolo del Desarrollador (cada ejecución, 06:00–22:00 cada hora)

En cada conexión, de forma autónoma:

1. **Sincroniza:** sitúate en `develop` y haz `git pull` (si no existe en remoto,
   créala desde `master`).
2. **Prioriza el trabajo de esta ejecución, en este orden:**
   1. **Cambios propuestos por el Revisor** aún abiertos: lee el informe abierto
      más reciente en `docs/revisiones/` (los marcados `ESTADO: ABIERTO`) y
      resuelve sus hallazgos **bloqueantes** primero.
   2. Si no hay hallazgos abiertos, coge la **siguiente tarea pendiente** (primera
      `[ ]` sin terminar) del Backlog de abajo, respetando el orden.
3. **Desarrolla con TDD:** rojo → verde → refactor. Nada de código de producción
   sin un test que lo pida (ver `CLAUDE.md`).
4. **Alcance por ejecución:** avanza en incrementos pequeños y dejables. Si una
   tarea no cabe en una hora, haz un commit con progreso coherente y tests en
   verde; continúa en la siguiente conexión.
5. **Al terminar una tarea o sub-tarea:**
   - Ejecuta toda la suite de tests y `node scripts/check-locked-tests.mjs check`.
   - **Bloquea** los tests de lo acabado:
     `node scripts/check-locked-tests.mjs lock <rutas...>`.
   - Marca la tarea como `[x]` en este documento.
   - Si resolviste hallazgos de un informe de revisión y no quedan abiertos en él,
     cambia su cabecera a `ESTADO: RESUELTO`.
6. **Commit y push a `develop`** (ver convención). No hagas merge a `master`.
7. **Nunca** modifiques un test bloqueado. Si crees que es imprescindible, **no lo
   toques**: déjalo anotado en el commit/resumen y en el informe de revisión para
   que un humano dé el OK.

### Definición de "hecho" (Definition of Done)

- Tests que cubren el comportamiento, escritos antes del código, en verde.
- `check-locked-tests` en verde y tests de la tarea **bloqueados**.
- Cumple los invariantes de seguridad y la arquitectura MVC de `CLAUDE.md`.
- Commit(s) en `develop` con mensaje según convención.

### Convención de commits

`tipo(ámbito): descripción` — tipos: `feat`, `fix`, `test`, `refactor`, `chore`,
`docs`. Ejemplos: `feat(auth): login con anti-enumeración`,
`test(session): expiración y renovación deslizante`.

## Protocolo del Revisor (una vez al día, 00:00)

1. Sitúate en `develop` y haz `git pull`.
2. Revisa **todo el código generado ese día** (commits de `develop` con fecha de
   hoy: `git log --since=midnight`).
3. Audita según `revisor.md` (seguridad, TDD y tests bloqueados, corrección, MVC,
   convenciones, simplicidad). Ejecuta tests y `check-locked-tests`.
4. **Escribe el informe** en `docs/revisiones/AAAA-MM-DD.md` con esta cabecera:

   ```
   # Revisión AAAA-MM-DD
   ESTADO: ABIERTO            # ABIERTO mientras haya hallazgos sin resolver
   VEREDICTO: CAMBIOS NECESARIOS | APROBADO
   ```

   Debajo, los hallazgos ordenados por severidad, cada uno con: fichero:línea,
   qué está mal, por qué, y la corrección sugerida (describir, no aplicar).
5. El Revisor **no modifica código**; solo deja el informe para el Desarrollador.

---

## Backlog de tareas (Fase 1 — Núcleo)

> Orden por dependencias. El Desarrollador coge la primera `[ ]` no terminada.

### Bootstrap
- [x] **T00 · Andamiaje del proyecto:** `package.json` (TS), runner de tests
  (vitest), `tsconfig`, estructura de carpetas MVC (`src/model`, `src/controller`,
  `src/view`, `tests/`), scripts `test`/`build`. Primer test trivial en verde.
- [x] **T01 · Cliente de datos:** conexión a Supabase/Postgres desde el backend
  (service role / conexión directa). Test de conectividad/consulta básica.
- [x] **T02 · Capa de auditoría:** helper que escribe en `Audit_log` desde la capa
  de aplicación (nunca hash ni token). Test de inserción y de exclusiones.

### Autenticación
- [x] **T03 · Hashing de contraseñas:** Argon2id `m=19456,t=2,p=1`; validación de
  longitud 12–256 → error de datos no válidos. Tests de hash/verify y límites.
- [x] **T04 · Modelo User:** alta por invitación (rol, `email_verified=false`),
  email único sobre `lower(email)`. Tests.
- [x] **T05 · Sesiones:** token opaco 32 bytes base64url; guardar solo SHA-256;
  resolver sesión (null + borrado si no existe/caduca/usuario inexistente) y
  devolver `Actor {id, rol}`; renovación deslizante (<15 días → 30). Tests.
- [x] **T06 · Cookie de sesión:** helpers para `sesion` (`HttpOnly`, `SameSite=Lax`,
  `Path=/`, `Secure` en prod, `Expires` absoluto). Tests.
- [x] **T07 · Login:** `POST /api/auth/login` crea sesión nueva e invalida la
  previa de la cookie; anti-enumeración con `HASH_SEÑUELO` (mismo error y mismo
  coste temporal). Tests incl. tiempos.
- [x] **T08 · Logout y /me:** `POST /api/auth/logout` (idempotente, limpia cookie)
  y `GET /api/me` (proyección pública sin hash). Tests.
- [x] **T09 · Middleware de autorización:** resuelve sesión y exige rol por ruta.
  Tests de acceso por rol.
- [x] **T10 · Registro restringido:** `POST /api/auth/register` solo ADMIN (alta por
  invitación). Tests.
- [x] **T11 · Verificación de email:** token de un solo uso con caducidad + envío;
  bloquear acceso hasta verificar. Tests.

### Administración
- [x] **T12 · Ediciones:** CRUD de `Edition` (crear, cerrar). Tests.
- [x] **T13 · Alta de alumnos finalizados:** crear `Student` (usuario ALUMNO) y
  asociar a una edición. Tests.
- [x] **T14 · Alta de empresas:** crear `Company` por invitación y marcar `es_socia`.
  Tests.

### Alumno
- [x] **T15 · Ficha de alumno:** modelo `Student` + endpoints de lectura/edición de
  su ficha; `privacy` por campo. Tests.
- [x] **T16 · Estado activo/inactivo:** el alumno (y el admin) cambian `estado`;
  un `inactivo` no es consultable por empresas. Tests de enforcement.
- [x] **T17 · Derecho al olvido:** borrado en cascada de datos del alumno. Tests.
- [x] **T18 · Proyectos:** CRUD de `Project` vinculado al alumno; validar URL;
  miniatura por subida manual. Tests.
- [x] **T19 · Skills e idiomas:** catálogo + asociación N:M con nivel
  (`Skill_student_rel`, `Language_student_rel`). Tests.

---

## Backlog de tareas (Fase 2 — Escaparate y empresas)

> Detallada el 2026-12-01. **Decisiones de producto de la responsable:**
> 1. **Frontend y backend a la vez:** cada tarea entrega el endpoint **y** su
>    pantalla, cada parte con sus tests.
> 2. **Escaparate mixto:** los **proyectos** (con miniatura) son públicos en
>    internet, sin sesión. Las **fichas de alumnos**, las ediciones, la búsqueda
>    y los bookmarks son solo para empresas con sesión (rol `SOCIO`).
> 3. **Contacto solo por email:** la empresa ve el email del alumno si el alumno
>    lo permite en su `privacy` (`privacy.email === true`). **No** hay formulario
>    de contacto a través de la plataforma.
> 4. **Diseño:** el frontend sigue `docs/diseno-frontend.md` (paleta y tipografía
>    de Xarxatec, con contraste AA comprobado). Ha de ser funcional y bien
>    organizado.
>
> Se mantienen: privacidad **privada por defecto** (un campo solo se muestra si
> `privacy[campo] === true`); solo los alumnos **activos y con consentimiento**
> son visibles para empresas; TDD y tests bloqueados también en el frontend
> (vitest + jsdom).

### Arranque y base del frontend
- [x] **T20 · Arranque del servidor y entornos:** entrypoint HTTP
  (`@hono/node-server`) que compone `createApp` con sus dependencias reales;
  `GET /api/health`; configuración por entorno (`.env` en producción,
  `.env.local` en desarrollo, ambos fuera de git, más un `.env.example` sin
  secretos); script `crear-admin` que genera el hash Argon2id desde el backend y
  crea el ADMIN inicial ya verificado. Tests.
- [x] **T21 · Andamiaje del frontend:** Vite + TypeScript en `src/view/`, servido
  por el mismo servidor Hono (mismo origen, así la cookie `sesion` funciona sin
  CORS). Tokens de `docs/diseno-frontend.md` como variables CSS, Raleway, layout
  base (cabecera marino con navegación según el rol, pie) y un cliente común
  para `/api` que trate 401/403/404. Tests con vitest + jsdom.
- [x] **T22 · Pantallas de acceso:** login, logout, página de verificación de
  email (`/verificar-email?token=…`) y estado de sesión con `GET /api/me`;
  redirección según el rol. El token de sesión nunca se lee desde JS (solo viaja
  en la cookie HttpOnly). Tests.

### Pantallas sobre lo que ya existe (Fase 1)
- [x] **T23 · Panel de administración:** ediciones (crear, editar, cerrar), alta
  de alumnos y de empresas, marcar socia, activar/inactivar y borrar alumno (con
  confirmación). Añade los listados que faltan en el backend: `GET /api/students`
  y `GET /api/companies`, solo ADMIN. Tests.
- [ ] **T24 · Área del alumno:** ficha y privacidad por campo (interruptores que
  dejen claro qué ve la empresa), consentimiento, estado activo/inactivo,
  proyectos, skills e idiomas, y "Borrar mis datos" con confirmación. Tests.
  > AVANCE: hecho ficha, privacidad por campo, consentimiento, estado y "Borrar mis datos"
  > (`src/view/alumno.ts`, ruta `/mi-ficha`). Pendiente: proyectos, skills e idiomas.

### Servicios externos
- [ ] **T25 · Almacenamiento (Supabase Storage):** abstracción `Storage` (como
  `Mailer`) + implementación Supabase; buckets para foto, CV y miniatura; subida
  y borrado; la URL se guarda en la ficha o en el proyecto. El **olvido borra
  también los ficheros** del alumno. Pantallas de subida en la ficha y en
  proyectos. Tests con un doble de almacenamiento.
- [ ] **T26 · Email real (Resend):** implementación de `Mailer` con Resend,
  configurada por entorno; en test y desarrollo se usa el doble. Tests.

### Escaparate
- [ ] **T27 · Escaparate público de proyectos:** `GET /api/public/projects`, sin
  sesión, solo proyectos de alumnos activos y con consentimiento. Muestra título,
  descripción, URL, miniatura y edición, **sin ningún dato personal del alumno**.
  Pantalla pública con filtro por edición. Tests de que no sale ningún dato
  personal. *(Que no se vea el nombre del alumno está pendiente de confirmar con
  el profesor; de momento, sin nombre.)*
- [ ] **T28 · Ediciones con cards de alumnos (empresa):**
  `GET /api/showcase/editions` y `GET /api/showcase/editions/:id` con las cards
  de los alumnos visibles y `privacy` aplicada. Pantallas de ediciones y cards.
  Tests.
- [ ] **T29 · Búsqueda y filtros (empresa):** `GET /api/showcase/students` con
  filtros combinables (skill, edición, modalidad, disponibilidad de traslado,
  estado laboral). Un filtro sobre un campo privado no puede revelar su valor
  por inferencia. Pantalla de búsqueda. Tests de combinaciones.
- [ ] **T30 · Ficha completa para empresa + email visible:** amplía la vista de
  empresa (`GET /api/students/:id`) con proyectos, skills e idiomas, y con el
  **email** si `privacy.email === true` (nuevo campo de privacidad, privado por
  defecto como los demás). Pantalla de ficha. Tests.
- [ ] **T31 · Bookmarks:** guardar, quitar y listar alumnos de interés
  (`Company_student_rel`), solo alumnos visibles y aislados por empresa. Botón en
  cards y ficha, y pantalla "Guardados". Tests.
- [ ] **T32 · Alumnos en empresas socias:** el admin asigna y quita
  `Student.current_company_id` (solo empresas socias) y una sección para
  empresas con los alumnos visibles que trabajan en socias. Tests.

> Fases 3 (automatizaciones/emails) y 4 (chatbot) se detallarán cuando la Fase 2
> esté cerrada y revisada.

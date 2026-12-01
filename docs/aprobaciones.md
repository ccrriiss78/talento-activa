# Aprobaciones del responsable

Registro de los **OK explícitos** que exige `CLAUDE.md` para modificar tests
bloqueados (y de otras decisiones que requieren intervención humana). Cada
entrada indica fecha, qué se autoriza, su alcance y referencias verificables
(commits y SHA-256 en `tests.lock.json`).

Un OK cubre **solo** los cambios descritos en su entrada. Cualquier otra
modificación de un test bloqueado necesita un OK nuevo registrado aquí.

---

## 2026-11-30 · Modificación de dos tests bloqueados (olvido y alta de alumno)

- **Responsable:** Cristina Martín
- **Fecha del OK:** 2026-11-30
- **Registrado:** 2026-12-01, a petición del informe de revisión
  `docs/revisiones/2026-11-30.md` (hallazgo 2).

Confirmo que di el OK explícito para desbloquear, modificar y volver a bloquear
estos dos tests:

### 1. `tests/model/student-forget.test.ts`

- **Motivo:** hallazgo 1 de las revisiones 2026-11-26 y 2026-11-27. El olvido no
  auditaba el DELETE de `User` ni el de las tablas hijas.
- **Opción elegida (a):** el olvido audita **cada DELETE** (tablas hijas,
  `Student` y `User`) **solo con identificadores**. El test pasa a esperar N
  registros de auditoría, uno por DELETE.
- **Commit:** `b2b81b4`
- **SHA-256:** `f967353c…dbb5aa` → `fcb01f80517a3f508c2a5b49294c7acc450659eff75a69731b4d2594d1393ce1`

### 2. `tests/model/student.test.ts`

- **Motivo:** hallazgo 2 de la revisión 2026-11-27. El `edition_id` se valida
  como uuid en el modelo.
- **Cambio autorizado:** el fixture `edition_id: 'e1'` pasa a ser un uuid válido
  y se añade un caso nuevo (uuid no válido → `DatosNoValidosError` sin tocar la BD).
- **Commit:** `2e425ee`
- **SHA-256:** `b6528d99…40f5aa` → `d43f757e5768d8f1b8b1fa5fb073cc216da6265cfaa77ae095f53f6459c3ee03`

En ningún caso se relajó una expectativa para tapar un fallo (lo verificó el
Revisor en el informe 2026-11-30).

**Decisión de producto asociada:** el olvido audita cada DELETE solo con
identificadores, nunca con datos personales. Pendiente de recogerla en
`docs/especificacion.md` (segunda parte del hallazgo 2).

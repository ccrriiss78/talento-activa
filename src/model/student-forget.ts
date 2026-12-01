import type { Db, Queryable } from './db';
import type { Actor } from './actor';
import type { AuditLike } from './audit';
import { FichaNoEncontradaError } from './student-profile';

/** Tablas hijas del alumno que se borran explícitamente (además del ON DELETE CASCADE). */
const HIJAS: { tabla: string; claves: string[] }[] = [
  { tabla: 'Project', claves: ['id'] },
  { tabla: 'Skill_student_rel', claves: ['skill_id'] },
  { tabla: 'Language_student_rel', claves: ['language_id'] },
  { tabla: 'Company_student_rel', claves: ['company_id'] },
  { tabla: 'Reminder_state', claves: [] },
];

export function createStudentForgetModel(db: Db, audit: AuditLike) {
  return {
    /**
     * Derecho al olvido: borra al alumno (ALUMNO el suyo, ADMIN el indicado) y su usuario.
     * Es un borrado, no un estado. Se purgan los datos personales del Audit_log previo y se
     * audita el DELETE solo con ids (sin PII). Todo en una transacción.
     */
    async forget(actor: Actor, studentId?: string): Promise<void> {
      if (actor.rol === 'SOCIO' || (actor.rol === 'ADMIN' && !studentId)) throw new FichaNoEncontradaError();
      const propio = actor.rol === 'ALUMNO';
      await db.transaction(async (tx) => {
        const s = (
          await tx.query<{ id: string; user_id: string }>(
            `select id, user_id from "Student" where ${propio ? 'user_id' : 'id'} = $1`,
            [propio ? actor.id : studentId],
          )
        )[0];
        if (!s) throw new FichaNoEncontradaError();
        const borradas: { tabla: string; ids: Record<string, string> }[] = [];
        for (const h of HIJAS) {
          const cols = h.claves.length ? h.claves.join(', ') : 'student_id';
          const filas = await tx.query<Record<string, string>>(
            `delete from "${h.tabla}" where student_id = $1 returning ${cols}`,
            [s.id],
          );
          for (const f of filas ?? []) borradas.push({ tabla: h.tabla, ids: f });
        }
        await tx.query(
          `update "Audit_log" set datos_anteriores = null, datos_nuevos = null
           where (tabla = 'Student' and id_registro = $1) or (tabla = 'User' and id_registro = $2)`,
          [s.id, s.user_id],
        );
        // Datos hijos (título, URLs, niveles...) auditados antes: referencian al alumno en datos_* (student_id).
        await tx.query(
          `update "Audit_log" set datos_anteriores = null, datos_nuevos = null
           where tabla in ('Project', 'Skill_student_rel', 'Language_student_rel', 'Company_student_rel', 'Reminder_state')
           and (datos_nuevos->>'student_id' = $1 or datos_anteriores->>'student_id' = $1)`,
          [s.id],
        );
        // Auditoría de cada DELETE solo con ids (sin PII), tras la purga del Audit_log previo.
        for (const b of borradas) {
          const datos = b.tabla === 'Project' ? b.ids : { ...b.ids, student_id: s.id };
          await audit.record(
            { actor, tabla: b.tabla, idRegistro: b.tabla === 'Reminder_state' ? s.id : (b.ids.id ?? null), operacion: 'DELETE', datosAnteriores: datos },
            tx,
          );
        }
        await audit.record(
          { actor, tabla: 'Student', idRegistro: s.id, operacion: 'DELETE', datosAnteriores: { id: s.id, user_id: s.user_id } },
          tx,
        );
        await tx.query(`delete from "Student" where id = $1`, [s.id]);
        await audit.record(
          { actor, tabla: 'User', idRegistro: s.user_id, operacion: 'DELETE', datosAnteriores: { id: s.user_id } },
          tx,
        );
        // Filas que caerían por ON DELETE CASCADE de User: se borran y auditan de forma explícita (solo ids).
        for (const tabla of ['Session', 'Email_verification_token']) {
          const filas = await tx.query<{ id: string }>(`delete from "${tabla}" where user_id = $1 returning id`, [s.user_id]);
          for (const f of filas ?? []) {
            await audit.record(
              { actor, tabla, idRegistro: f.id, operacion: 'DELETE', datosAnteriores: { id: f.id, user_id: s.user_id } },
              tx,
            );
          }
        }
        await tx.query(`delete from "User" where id = $1`, [s.user_id]);
      });
    },
  };
}

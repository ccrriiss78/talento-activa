import type { Db } from './db';
import type { Actor } from './actor';
import { BUCKETS, type Storage } from './storage';

/**
 * Envuelve el olvido para que, tras borrar los datos en BD, se borren también los ficheros
 * del alumno (foto, CV y miniaturas, siempre bajo el prefijo `<studentId>/`).
 */
export function withFileCleanup(
  inner: { forget(actor: Actor, studentId?: string): Promise<void> },
  db: Db,
  storage: Storage,
) {
  return {
    async forget(actor: Actor, studentId?: string): Promise<void> {
      let sid = studentId;
      if (actor.rol === 'ALUMNO') {
        // El ALUMNO solo olvida lo suyo: se ignora cualquier studentId recibido.
        const fila = (await db.query<{ id: string }>('select id from "Student" where user_id = $1', [actor.id]))[0];
        sid = fila?.id;
      }
      await inner.forget(actor, studentId);
      if (!sid) return;
      for (const b of BUCKETS) await storage.removePrefix(b, `${sid}/`);
    },
  };
}

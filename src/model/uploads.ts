import type { Db, Queryable } from './db';
import type { Actor } from './actor';
import type { AuditLike } from './audit';
import { ProyectoNoEncontradoError } from './project';
import { validarArchivo, type Bucket, type Storage } from './storage';
import { studentId } from './student-profile';

/**
 * Subida de ficheros del alumno autenticado (foto, CV, miniatura de proyecto).
 * Los ficheros viven bajo `<studentId>/…` para que el olvido pueda borrarlos por prefijo.
 */
export function createUploadModel(db: Db, audit: AuditLike, storage: Storage) {
  const propio = async (q: Queryable, id: string, sid: string) => {
    const p = (
      await q.query<Record<string, unknown>>('select id, student_id, thumbnail_url from "Project" where id = $1 and student_id = $2', [id, sid])
    )[0];
    if (!p) throw new ProyectoNoEncontradoError();
    return p;
  };

  const subirFicha = (columna: 'foto_url' | 'cv_url', bucket: Bucket, clave: string) =>
    async (actor: Actor, bytes: Uint8Array, contentType: string): Promise<string> => {
      validarArchivo(bucket, contentType, bytes.length);
      return db.transaction(async (tx) => {
        const sid = await studentId(tx, actor);
        const url = await storage.put(bucket, `${sid}/${clave}`, bytes, contentType);
        await tx.query(`update "Student" set ${columna} = $1 where id = $2`, [url, sid]);
        await audit.record(
          { actor, tabla: 'Student', idRegistro: sid, operacion: 'UPDATE', datosNuevos: { [columna]: url } },
          tx,
        );
        return url;
      });
    };

  return {
    uploadFoto: subirFicha('foto_url', 'foto', 'foto'),
    uploadCv: subirFicha('cv_url', 'cv', 'cv'),

    async uploadMiniatura(actor: Actor, projectId: string, bytes: Uint8Array, contentType: string): Promise<string> {
      validarArchivo('miniatura', contentType, bytes.length);
      return db.transaction(async (tx) => {
        const sid = await studentId(tx, actor);
        const antes = await propio(tx, projectId, sid);
        const url = await storage.put('miniatura', `${sid}/${projectId}`, bytes, contentType);
        await tx.query('update "Project" set thumbnail_url = $1 where id = $2 and student_id = $3', [url, projectId, sid]);
        await audit.record(
          {
            actor, tabla: 'Project', idRegistro: projectId, operacion: 'UPDATE',
            datosAnteriores: { thumbnail_url: antes.thumbnail_url }, datosNuevos: { thumbnail_url: url },
          },
          tx,
        );
        return url;
      });
    },

    async removeMiniatura(actor: Actor, projectId: string): Promise<void> {
      // El fichero se borra tras confirmar la BD: si la transacción revierte, no se pierde.
      const clave = await db.transaction(async (tx) => {
        const sid = await studentId(tx, actor);
        const antes = await propio(tx, projectId, sid);
        await tx.query('update "Project" set thumbnail_url = null where id = $1 and student_id = $2', [projectId, sid]);
        await audit.record(
          {
            actor, tabla: 'Project', idRegistro: projectId, operacion: 'UPDATE',
            datosAnteriores: { thumbnail_url: antes.thumbnail_url }, datosNuevos: { thumbnail_url: null },
          },
          tx,
        );
        return `${sid}/${projectId}`;
      });
      await storage.remove('miniatura', clave);
    },
  };
}

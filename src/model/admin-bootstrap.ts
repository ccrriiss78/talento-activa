import type { Db } from './db';
import { createAudit } from './audit';
import { DatosNoValidosError, hashPassword } from './password';
import { EmailYaRegistradoError, type UserPublic } from './user';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Crea el ADMIN inicial ya verificado (el resto de cuentas se crean por invitación).
 * El hash Argon2id se genera aquí; la auditoría no incluye el hash.
 */
export async function crearAdmin(db: Db, email: string, password: string): Promise<UserPublic> {
  if (!EMAIL_RE.test(email)) throw new DatosNoValidosError();
  const passwordHash = await hashPassword(password);
  const audit = createAudit(db);
  return db.transaction(async (tx) => {
    let rows: UserPublic[];
    try {
      rows = await tx.query<UserPublic>(
        `insert into "User" (email, password_hash, rol, email_verified)
         values ($1, $2, 'ADMIN', true)
         returning id, email, rol, email_verified, created_at`,
        [email, passwordHash],
      );
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new EmailYaRegistradoError();
      throw e;
    }
    const u = rows[0]!;
    await audit.record(
      {
        actor: null,
        tabla: 'User',
        idRegistro: u.id,
        operacion: 'INSERT',
        datosNuevos: { email: u.email, rol: u.rol, email_verified: u.email_verified },
      },
      tx,
    );
    return u;
  });
}

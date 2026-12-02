import { createMemoryMailer, createResendMailer } from '../model/mailer-resend';
import type { Mailer } from '../model/verification-mailer';

/** Resend si hay configuración; si no, el doble en memoria (desarrollo/test); en producción la configuración es obligatoria. */
export function mailerFromEnv(env: Record<string, string | undefined>, production = false): Mailer {
  const apiKey = env.RESEND_API_KEY;
  const from = env.MAIL_FROM;
  if (!apiKey && !from && !production) return createMemoryMailer();
  if (!apiKey) throw new Error('Falta la variable de entorno RESEND_API_KEY');
  if (!from) throw new Error('Falta la variable de entorno MAIL_FROM');
  return createResendMailer({ apiKey, from });
}

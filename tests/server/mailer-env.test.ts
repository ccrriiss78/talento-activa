import { describe, it, expect } from 'vitest';
import { mailerFromEnv } from '../../src/server/mailer-env';

describe('mailerFromEnv', () => {
  it('sin configuración usa el doble en memoria', () => {
    const m = mailerFromEnv({}) as { sent?: unknown[] };
    expect(Array.isArray(m.sent)).toBe(true);
  });
  it('con clave y remitente usa Resend (sin doble)', () => {
    const m = mailerFromEnv({ RESEND_API_KEY: 'k', MAIL_FROM: 'a@b.org' }) as { sent?: unknown[] };
    expect(m.sent).toBeUndefined();
  });
  it('configuración incompleta falla con el nombre de la variable', () => {
    expect(() => mailerFromEnv({ RESEND_API_KEY: 'k' })).toThrow('MAIL_FROM');
    expect(() => mailerFromEnv({ MAIL_FROM: 'a@b.org' })).toThrow('RESEND_API_KEY');
  });
});

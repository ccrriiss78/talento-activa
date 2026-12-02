import { describe, it, expect } from 'vitest';
import { mailerFromEnv } from '../../src/server/mailer-env';
import { storageFromEnv } from '../../src/server/storage-env';

describe('producción: sin configuración no se arranca con dobles en memoria', () => {
  it('mailer: sin variables y producción → error con los nombres', () => {
    expect(() => mailerFromEnv({}, true)).toThrow(/RESEND_API_KEY/);
  });
  it('mailer: configurado en producción usa Resend', () => {
    const m = mailerFromEnv({ RESEND_API_KEY: 'k', MAIL_FROM: 'a@b.org' }, true) as { sent?: unknown[] };
    expect(m.sent).toBeUndefined();
  });
  it('mailer: sin producción sigue usando el doble', () => {
    expect(() => mailerFromEnv({}, false)).not.toThrow();
  });
  it('storage: sin variables y producción → error con los nombres', () => {
    expect(() => storageFromEnv({}, true)).toThrow(/SUPABASE_URL/);
  });
  it('storage: configurado en producción usa Supabase', () => {
    const s = storageFromEnv({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' }, true);
    expect('files' in s).toBe(false);
  });
  it('storage: sin producción sigue usando el doble', () => {
    expect('files' in storageFromEnv({}, false)).toBe(true);
  });
});

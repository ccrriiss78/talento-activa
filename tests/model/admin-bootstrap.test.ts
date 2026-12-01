import { describe, it, expect, vi } from 'vitest';
import { crearAdmin } from '../../src/model/admin-bootstrap';
import { verifyPassword, DatosNoValidosError } from '../../src/model/password';
import { EmailYaRegistradoError } from '../../src/model/user';

function fakeDb(fail?: unknown) {
  const calls: { text: string; params: unknown[] }[] = [];
  const db = {
    query: vi.fn(async (text: string, params: unknown[] = []) => {
      calls.push({ text, params });
      if (fail && text.includes('insert into "User"')) throw fail;
      return text.includes('insert into "User"') ? [{ id: 'u1', email: params[0], rol: 'ADMIN', email_verified: true }] : [];
    }),
  };
  return { calls, db: { ...db, transaction: async (fn: (tx: typeof db) => unknown) => fn(db), ping: async () => true, close: async () => undefined } };
}

describe('crearAdmin', () => {
  it('crea un ADMIN ya verificado con hash Argon2id y lo audita sin el hash', async () => {
    const { db, calls } = fakeDb();
    const u = await crearAdmin(db as never, 'admin@xarxatec.org', 'una-clave-larga-123');
    expect(u).toMatchObject({ id: 'u1', rol: 'ADMIN', email_verified: true });
    const ins = calls.find((c) => c.text.includes('insert into "User"'))!;
    const hash = ins.params[1] as string;
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword('una-clave-larga-123', hash)).toBe(true);
    expect(ins.text).toMatch(/'ADMIN'/);
    const aud = calls.find((c) => c.text.includes('"Audit_log"'))!;
    expect(JSON.stringify(aud.params)).not.toContain('argon2');
    expect(aud.params[1]).toBe('User');
    expect(aud.params[3]).toBe('INSERT');
  });
  it('rechaza contraseñas fuera de 12–256 y emails mal formados', async () => {
    const { db } = fakeDb();
    await expect(crearAdmin(db as never, 'a@b.co', 'corta')).rejects.toBeInstanceOf(DatosNoValidosError);
    await expect(crearAdmin(db as never, 'no-es-email', 'una-clave-larga-123')).rejects.toBeInstanceOf(DatosNoValidosError);
  });
  it('traduce el email duplicado a EmailYaRegistradoError', async () => {
    const { db } = fakeDb({ code: '23505' });
    await expect(crearAdmin(db as never, 'a@b.co', 'una-clave-larga-123')).rejects.toBeInstanceOf(EmailYaRegistradoError);
  });
});

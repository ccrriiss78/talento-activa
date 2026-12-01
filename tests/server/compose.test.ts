import { describe, it, expect, vi } from 'vitest';
import { composeApp } from '../../src/server/compose';

function setup(ping: () => Promise<boolean> = async () => true) {
  const db = { query: vi.fn(async () => []), transaction: vi.fn(), ping, close: vi.fn() };
  const mailer = { send: vi.fn(async () => undefined) };
  const app = composeApp({ db: db as never, mailer, config: { production: false, baseUrl: 'http://localhost:3000' } });
  return { app, db };
}

describe('composeApp', () => {
  it('GET /api/health responde 200 si la BD contesta', async () => {
    const { app } = setup();
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
  it('GET /api/health responde 503 genérico si la BD falla (sin filtrar el error)', async () => {
    const { app } = setup(async () => {
      throw new Error('password authentication failed for user secreto');
    });
    const res = await app.request('/api/health');
    expect(res.status).toBe(503);
    expect(await res.text()).not.toContain('secreto');
  });
  it('monta las rutas reales de la API: sin cookie /api/me da 401', async () => {
    const { app } = setup();
    expect((await app.request('/api/me')).status).toBe(401);
  });
  it('el registro público sigue restringido: POST /api/auth/register sin sesión da 401', async () => {
    const { app } = setup();
    const res = await app.request('/api/auth/register', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
    expect(res.status).toBe(401);
  });
});

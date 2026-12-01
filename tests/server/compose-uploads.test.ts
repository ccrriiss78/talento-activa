import { describe, it, expect, vi } from 'vitest';
import { composeApp } from '../../src/server/compose';
import { createMemoryStorage } from '../../src/model/storage';

const mk = (storage?: ReturnType<typeof createMemoryStorage>) =>
  composeApp({
    db: { query: vi.fn(async () => []), transaction: vi.fn(), ping: async () => true, close: vi.fn() } as never,
    mailer: { send: vi.fn(async () => undefined) },
    storage,
    config: { production: false, baseUrl: 'http://localhost:3000' },
  });
const put = (app: ReturnType<typeof mk>, path: string) =>
  app.request(`/api/students/me${path}`, { method: 'PUT', body: new Uint8Array([1]), headers: { 'content-type': 'image/png' } });

describe('composeApp: subidas', () => {
  it('con storage monta las subidas (sin sesión => 401)', async () => {
    const app = mk(createMemoryStorage());
    expect((await put(app, '/foto')).status).toBe(401);
    expect((await put(app, '/cv')).status).toBe(401);
    expect((await put(app, '/projects/p1/thumbnail')).status).toBe(401);
  });
  it('sin storage la composición sigue funcionando', async () => {
    expect((await mk().request('/api/me')).status).toBe(401);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { composeApp } from '../../src/server/compose';
import { createMemoryStorage } from '../../src/model/storage';
import { storageFromEnv } from '../../src/server/storage-env';

describe('composeApp con storage', () => {
  it('acepta un Storage opcional y sigue montando la API', async () => {
    const db = { query: vi.fn(async () => []), transaction: vi.fn(), ping: async () => true, close: vi.fn() };
    const app = composeApp({
      db: db as never,
      mailer: { send: vi.fn(async () => undefined) },
      storage: createMemoryStorage(),
      config: { production: false, baseUrl: 'http://localhost:3000' },
    });
    expect((await app.request('/api/me')).status).toBe(401);
  });
});

describe('storageFromEnv', () => {
  it('con SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY usa Supabase', () => {
    const s = storageFromEnv({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'k' });
    expect(typeof s.put).toBe('function');
    expect('files' in s).toBe(false);
  });
  it('sin configuración usa el doble en memoria', () => {
    expect('files' in storageFromEnv({})).toBe(true);
  });
  it('configuración a medias es un error claro, sin mostrar valores', () => {
    expect(() => storageFromEnv({ SUPABASE_URL: 'https://x.supabase.co' })).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });
});

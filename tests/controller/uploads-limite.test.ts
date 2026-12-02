import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';
import { createUploadRoutes } from '../../src/controller/uploads';

const sesiones = { resolve: vi.fn(async () => ({ actor: { id: 'u1', rol: 'ALUMNO' as const }, renewed: false, expiresAt: new Date('2030-01-01T00:00:00Z') })) };

function app(uploadFoto = vi.fn(async () => 'u')) {
  const rutas = createUploadRoutes({
    sessions: sesiones as never,
    cookie: { production: false },
    uploads: { uploadFoto, uploadCv: vi.fn(), uploadMiniatura: vi.fn(), removeMiniatura: vi.fn() },
  } as never);
  return { a: new Hono().route('/', rutas), uploadFoto };
}

describe('subidas: límite de cuerpo en streaming', () => {
  it('rechaza con 413 un cuerpo grande sin Content-Length (chunked) sin llamar al modelo', async () => {
    const { a, uploadFoto } = app();
    const grande = new Uint8Array(11 * 1024 * 1024);
    const stream = new ReadableStream({ start(c) { c.enqueue(grande); c.close(); } });
    const r = await a.request('/foto', {
      method: 'PUT', body: stream, duplex: 'half',
      headers: { 'content-type': 'image/png', cookie: 'sesion=t' },
    } as never);
    expect(r.status).toBe(413);
    expect(uploadFoto).not.toHaveBeenCalled();
  });
});

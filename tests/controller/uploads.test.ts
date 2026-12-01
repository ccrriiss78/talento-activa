import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';
import { createUploadRoutes } from '../../src/controller/uploads';
import { ArchivoNoValidoError } from '../../src/model/storage';
import { ProyectoNoEncontradoError } from '../../src/model/project';
import { FichaNoEncontradaError } from '../../src/model/student-profile';

const EXPIRES = new Date('2030-01-01T00:00:00Z');
const sesion = (rol: string) => ({ actor: { id: 'u1', rol }, renewed: false, expiresAt: EXPIRES });
const ACTOR = { id: 'u1', rol: 'ALUMNO' };

function setup(rol: string | null, over: Record<string, unknown> = {}) {
  const sessions = { resolve: vi.fn(async () => (rol ? sesion(rol) : null) as never) };
  const uploads = {
    uploadFoto: vi.fn(async () => 'https://s/foto'),
    uploadCv: vi.fn(async () => 'https://s/cv'),
    uploadMiniatura: vi.fn(async () => 'https://s/min'),
    removeMiniatura: vi.fn(async () => {}),
    ...over,
  };
  const app = new Hono();
  app.route('/api/students/me', createUploadRoutes({ sessions, uploads: uploads as never, cookie: { production: false } }));
  const req = (method: string, path: string, type = 'image/png', headers: Record<string, string> = { cookie: 'sesion=tok' }) =>
    app.request(`/api/students/me${path}`, {
      method,
      headers: { 'content-type': type, ...headers },
      body: method === 'DELETE' ? undefined : new Uint8Array([1, 2, 3]),
    });
  return { req, uploads };
}

describe('subidas del alumno', () => {
  it('sin sesión 401; ADMIN y SOCIO 403 sin llamar al modelo', async () => {
    expect((await setup(null).req('PUT', '/foto', 'image/png', {})).status).toBe(401);
    for (const rol of ['ADMIN', 'SOCIO']) {
      const { req, uploads } = setup(rol);
      expect((await req('PUT', '/foto')).status).toBe(403);
      expect((await req('PUT', '/cv', 'application/pdf')).status).toBe(403);
      expect((await req('PUT', '/projects/p1/thumbnail')).status).toBe(403);
      expect((await req('DELETE', '/projects/p1/thumbnail')).status).toBe(403);
      for (const f of Object.values(uploads)) expect(f).not.toHaveBeenCalled();
    }
  });

  it('PUT /foto y /cv pasan actor, bytes y content-type (sin parámetros) y devuelven la URL', async () => {
    const { req, uploads } = setup('ALUMNO');
    const r = await req('PUT', '/foto', 'image/png; charset=binary');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ url: 'https://s/foto' });
    expect(uploads.uploadFoto).toHaveBeenCalledWith(ACTOR, new Uint8Array([1, 2, 3]), 'image/png');
    const c = await req('PUT', '/cv', 'application/pdf');
    expect(await c.json()).toEqual({ url: 'https://s/cv' });
    expect(uploads.uploadCv).toHaveBeenCalledWith(ACTOR, new Uint8Array([1, 2, 3]), 'application/pdf');
  });

  it('PUT/DELETE /projects/:id/thumbnail', async () => {
    const { req, uploads } = setup('ALUMNO');
    const r = await req('PUT', '/projects/p1/thumbnail');
    expect(await r.json()).toEqual({ url: 'https://s/min' });
    expect(uploads.uploadMiniatura).toHaveBeenCalledWith(ACTOR, 'p1', new Uint8Array([1, 2, 3]), 'image/png');
    expect((await req('DELETE', '/projects/p1/thumbnail')).status).toBe(204);
    expect(uploads.removeMiniatura).toHaveBeenCalledWith(ACTOR, 'p1');
  });

  it('errores: archivo no válido 400, proyecto/ficha inexistente 404', async () => {
    const a = setup('ALUMNO', { uploadFoto: vi.fn(async () => { throw new ArchivoNoValidoError(); }) });
    const r = await a.req('PUT', '/foto', 'image/svg+xml');
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: 'Archivo no válido' });
    const b = setup('ALUMNO', { uploadMiniatura: vi.fn(async () => { throw new ProyectoNoEncontradoError(); }) });
    expect((await b.req('PUT', '/projects/x/thumbnail')).status).toBe(404);
    const c = setup('ALUMNO', { uploadCv: vi.fn(async () => { throw new FichaNoEncontradaError(); }) });
    expect((await c.req('PUT', '/cv', 'application/pdf')).status).toBe(404);
  });

  it('cuerpo demasiado grande (content-length > 10 MB) => 413 sin leer ni llamar al modelo', async () => {
    const { req, uploads } = setup('ALUMNO');
    const r = await req('PUT', '/foto', 'image/png', { cookie: 'sesion=tok', 'content-length': String(11 * 1024 * 1024) });
    expect(r.status).toBe(413);
    expect(uploads.uploadFoto).not.toHaveBeenCalled();
  });
});

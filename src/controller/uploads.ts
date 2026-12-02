import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { Actor } from '../model/actor';
import { ProyectoNoEncontradoError } from '../model/project';
import { ArchivoNoValidoError } from '../model/storage';
import { FichaNoEncontradaError } from '../model/student-profile';
import { createAuthMiddleware, getActor, type AuthMiddlewareDeps } from './authorization';

const MAX_CUERPO = 10 * 1024 * 1024;

export interface UploadRoutesDeps extends AuthMiddlewareDeps {
  uploads: {
    uploadFoto(actor: Actor, bytes: Uint8Array, contentType: string): Promise<string>;
    uploadCv(actor: Actor, bytes: Uint8Array, contentType: string): Promise<string>;
    uploadMiniatura(actor: Actor, projectId: string, bytes: Uint8Array, contentType: string): Promise<string>;
    removeMiniatura(actor: Actor, projectId: string): Promise<void>;
  };
}

/** Subidas del alumno (montar bajo /api/students/me). Cuerpo binario crudo; solo ALUMNO. */
export function createUploadRoutes(deps: UploadRoutesDeps) {
  const app = new Hono();
  const solo = createAuthMiddleware(deps, ['ALUMNO']);
  const limite = bodyLimit({
    maxSize: MAX_CUERPO,
    onError: (c) => c.json({ error: 'Archivo demasiado grande' }, 413),
  });
  for (const p of ['/foto', '/cv', '/projects/:id/thumbnail']) app.use(p, solo, limite);

  const manejar = async (c: Context, fn: (bytes: Uint8Array, tipo: string) => Promise<string>) => {
    if (Number(c.req.header('content-length') ?? 0) > MAX_CUERPO) return c.json({ error: 'Archivo demasiado grande' }, 413);
    const tipo = (c.req.header('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    try {
      return c.json({ url: await fn(bytes, tipo) });
    } catch (e) {
      return errores(e, c);
    }
  };
  const errores = (e: unknown, c: Context) => {
    if (e instanceof ArchivoNoValidoError) return c.json({ error: e.message }, 400);
    if (e instanceof ProyectoNoEncontradoError || e instanceof FichaNoEncontradaError) {
      return c.json({ error: e.message }, 404);
    }
    throw e;
  };

  app.put('/foto', (c) => manejar(c, (b, t) => deps.uploads.uploadFoto(getActor(c), b, t)));
  app.put('/cv', (c) => manejar(c, (b, t) => deps.uploads.uploadCv(getActor(c), b, t)));
  app.put('/projects/:id/thumbnail', (c) =>
    manejar(c, (b, t) => deps.uploads.uploadMiniatura(getActor(c), c.req.param('id'), b, t)),
  );
  app.delete('/projects/:id/thumbnail', async (c) => {
    try {
      await deps.uploads.removeMiniatura(getActor(c), c.req.param('id'));
      return c.body(null, 204);
    } catch (e) {
      return errores(e, c);
    }
  });

  return app;
}

import { Hono } from 'hono';
import type { Actor } from '../model/actor';
import type { Company, NuevaEmpresa } from '../model/company';
import { EmpresaNoEncontradaError } from '../model/company';
import { DatosNoValidosError } from '../model/password';
import { EmailYaRegistradoError } from '../model/user';
import { notificarVerificacion, type VerificationNotifyDeps } from './verification-notify';
import { createAuthMiddleware, getActor, type AuthMiddlewareDeps } from './authorization';

export interface CompanyRoutesDeps extends AuthMiddlewareDeps, VerificationNotifyDeps {
  users?: { findByEmail(email: string): Promise<{ id: string; email: string } | null> };
  companies: {
    list(): Promise<Company[]>;
    create(actor: Actor, input: NuevaEmpresa): Promise<Company>;
    setSocia(actor: Actor, id: string, esSocia: boolean): Promise<Company>;
  };
}

/** Rutas de empresas (montar bajo /api/companies). Solo ADMIN. */
export function createCompanyRoutes(deps: CompanyRoutesDeps) {
  const app = new Hono();
  app.use('*', createAuthMiddleware(deps, ['ADMIN']));

  app.get('/', async (c) => c.json(await deps.companies.list()));

  app.post('/', async (c) => {
    const b = await c.req.json().catch(() => null);
    if (
      !b ||
      typeof b !== 'object' ||
      typeof b.email !== 'string' ||
      typeof b.password !== 'string' ||
      typeof b.nombre !== 'string'
    ) {
      return c.json({ error: 'Datos no válidos' }, 400);
    }
    const input: NuevaEmpresa = { email: b.email, password: b.password, nombre: b.nombre };
    if (b.es_socia !== undefined) input.es_socia = b.es_socia;
    if (b.contacto !== undefined) input.contacto = b.contacto;
    try {
      const empresa = await deps.companies.create(getActor(c), input);
      // Company no expone el id del usuario SOCIO: se resuelve por email.
      let usuario: { id: string; email: string } | null = null;
      if (deps.verificationSender) {
        try {
          usuario = (await deps.users?.findByEmail(input.email)) ?? null;
        } catch {
          // Log genérico: sin email ni detalles del error. El alta ya se hizo; solo falla el aviso.
          console.warn('No se pudo localizar al usuario SOCIO para enviar la verificación (empresa_id=' + empresa.id + ')');
        }
      }
      await notificarVerificacion(deps, usuario);
      return c.json(empresa, 201);
    } catch (e) {
      if (e instanceof DatosNoValidosError) return c.json({ error: 'Datos no válidos' }, 400);
      if (e instanceof EmailYaRegistradoError) return c.json({ error: e.message }, 409);
      throw e;
    }
  });

  app.patch('/:id/socia', async (c) => {
    const b = await c.req.json().catch(() => null);
    if (!b || typeof b !== 'object' || typeof b.es_socia !== 'boolean') {
      return c.json({ error: 'Datos no válidos' }, 400);
    }
    try {
      return c.json(await deps.companies.setSocia(getActor(c), c.req.param('id'), b.es_socia));
    } catch (e) {
      if (e instanceof EmpresaNoEncontradaError) return c.json({ error: e.message }, 404);
      if (e instanceof DatosNoValidosError) return c.json({ error: 'Datos no válidos' }, 400);
      throw e;
    }
  });

  return app;
}

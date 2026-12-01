import { Hono } from 'hono';

export interface HealthDeps {
  db: { ping(): Promise<boolean> };
}

/** GET /health (montar bajo /api): comprueba la BD sin revelar detalles del fallo. */
export function createHealthRoutes(deps: HealthDeps) {
  const app = new Hono();
  app.get('/health', async (c) => {
    const ok = await deps.db.ping().catch(() => false);
    return ok ? c.json({ status: 'ok' }) : c.json({ error: 'Servicio no disponible' }, 503);
  });
  return app;
}

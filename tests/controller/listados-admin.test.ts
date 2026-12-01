import { describe, it, expect, vi } from 'vitest';
import { Hono } from 'hono';
import { createCompanyRoutes } from '../../src/controller/companies';
import { createStudentRoutes } from '../../src/controller/students';

const EXPIRES = new Date('2030-01-01T00:00:00Z');
const sesion = (rol: string) => ({ actor: { id: 'u1', rol }, renewed: false, expiresAt: EXPIRES });

function setup(rol: string | null) {
  const sessions = { resolve: vi.fn(async () => (rol ? sesion(rol) : null) as never) };
  const companiesList = vi.fn(async () => [{ id: 'c1', nombre: 'Acme' }]);
  const studentsList = vi.fn(async () => [{ id: 's1', nombre: 'Ana' }]);
  const app = new Hono();
  app.route('/api/companies', createCompanyRoutes({ sessions, companies: { list: companiesList } as never, cookie: { production: false } }));
  app.route('/api/students', createStudentRoutes({ sessions, students: { list: studentsList } as never, cookie: { production: false } }));
  const get = (path: string, headers: Record<string, string> = { cookie: 'sesion=tok' }) => app.request(path, { headers });
  return { get, companiesList, studentsList };
}

describe.each([
  ['/api/companies', 'companiesList'],
  ['/api/students', 'studentsList'],
] as const)('GET %s (solo ADMIN)', (ruta, mock) => {
  it('sin sesión 401; SOCIO y ALUMNO 403 sin llamar al modelo', async () => {
    const s0 = setup(null);
    expect((await s0.get(ruta, {})).status).toBe(401);
    for (const rol of ['SOCIO', 'ALUMNO']) {
      const s = setup(rol);
      expect((await s.get(ruta)).status).toBe(403);
      expect(s[mock]).not.toHaveBeenCalled();
    }
  });

  it('ADMIN => 200 con el listado', async () => {
    const s = setup('ADMIN');
    const r = await s.get(ruta);
    expect(r.status).toBe(200);
    expect(Array.isArray(await r.json())).toBe(true);
    expect(s[mock]).toHaveBeenCalledOnce();
  });
});

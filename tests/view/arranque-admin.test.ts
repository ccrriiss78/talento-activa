// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { arrancar } from '../../src/view/arranque';

const api = (rol: string | null) => ({
  get: vi.fn(async (p: string) => {
    if (p === '/me') {
      if (!rol) throw Object.assign(new Error('x'), {});
      return { rol };
    }
    return [];
  }),
  post: vi.fn(),
});

describe('ruta /admin en arrancar', () => {
  it('ADMIN ve el panel de administración', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: api('ADMIN') as never, ruta: '/admin', navegar: vi.fn() });
    expect(raiz.querySelector('main h1')?.textContent).toBe('Administración');
    expect(raiz.querySelectorAll('main table')).toHaveLength(3);
  });

  it.each(['SOCIO', 'ALUMNO'])('%s no carga el panel ni sus datos', async (rol) => {
    const raiz = document.createElement('div');
    const a = api(rol);
    await arrancar(raiz, { api: a as never, ruta: '/admin', navegar: vi.fn() });
    expect(raiz.querySelectorAll('main table')).toHaveLength(0);
    expect(a.get).not.toHaveBeenCalledWith('/students');
  });
});

// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { arrancar } from '../../src/view/arranque';
import { enlacesPorRol } from '../../src/view/layout';

const api = (rol: string) => ({ get: vi.fn(async (p: string) => (p === '/me' ? { rol } : [])), post: vi.fn() });

describe('ruta /mis-proyectos', () => {
  it('ALUMNO ve sus proyectos, skills e idiomas', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: api('ALUMNO') as never, ruta: '/mis-proyectos', navegar: vi.fn() });
    expect(raiz.querySelector('main h1')?.textContent).toBe('Mis proyectos');
    expect(raiz.querySelector('form[data-form="proyecto"]')).not.toBeNull();
  });

  it.each(['ADMIN', 'SOCIO'])('%s no la carga', async (rol) => {
    const raiz = document.createElement('div');
    const a = api(rol);
    await arrancar(raiz, { api: a as never, ruta: '/mis-proyectos', navegar: vi.fn() });
    expect(raiz.querySelector('form[data-form="proyecto"]')).toBeNull();
    expect(a.get).not.toHaveBeenCalledWith('/students/me/projects');
  });

  it('el menú del ALUMNO enlaza a Mis proyectos', () => {
    expect(enlacesPorRol('ALUMNO').map((e) => e.href)).toContain('/mis-proyectos');
  });
});

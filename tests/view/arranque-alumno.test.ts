// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { arrancar } from '../../src/view/arranque';

const FICHA = { nombre: 'Ana', estado: 'activo', privacy: {} };
const api = (rol: string) => ({
  get: vi.fn(async (p: string) => (p === '/me' ? { rol } : FICHA)),
  post: vi.fn(),
});

describe('ruta /mi-ficha en arrancar', () => {
  it('ALUMNO ve su ficha', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: api('ALUMNO') as never, ruta: '/mi-ficha', navegar: vi.fn() });
    expect(raiz.querySelector('main h1')?.textContent).toBe('Mi ficha');
    expect(raiz.querySelector('form[data-form="ficha"]')).not.toBeNull();
  });

  it.each(['ADMIN', 'SOCIO'])('%s no carga la ficha de alumno', async (rol) => {
    const raiz = document.createElement('div');
    const a = api(rol);
    await arrancar(raiz, { api: a as never, ruta: '/mi-ficha', navegar: vi.fn() });
    expect(raiz.querySelector('form[data-form="ficha"]')).toBeNull();
    expect(a.get).not.toHaveBeenCalledWith('/students/me');
  });
});

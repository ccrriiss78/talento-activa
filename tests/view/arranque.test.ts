// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { arrancar } from '../../src/view/arranque';

const api = (resp: () => Promise<unknown>) => ({ get: resp }) as never;

describe('arranque de la SPA', () => {
  it('con sesión pinta el layout con el rol de GET /api/me', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: api(async () => ({ id: 'u1', rol: 'ALUMNO' })), ruta: '/mi-ficha' });
    expect(raiz.querySelector('nav a[href="/mi-ficha"][aria-current="page"]')).not.toBeNull();
  });
  it('sin sesión (401) pinta el layout de visitante', async () => {
    const raiz = document.createElement('div');
    const { ApiError } = await import('../../src/view/api-client');
    await arrancar(raiz, {
      api: api(async () => {
        throw new ApiError(401, 'No autenticado');
      }),
      ruta: '/',
    });
    expect(raiz.querySelector('nav a[href="/login"]')).not.toBeNull();
  });
  it('un fallo distinto de 401 muestra un mensaje de error accesible', async () => {
    const raiz = document.createElement('div');
    const { ApiError } = await import('../../src/view/api-client');
    await arrancar(raiz, {
      api: api(async () => {
        throw new ApiError(0, 'No se ha podido conectar con el servidor');
      }),
      ruta: '/',
    });
    expect(raiz.querySelector('main [role="alert"]')?.textContent).toContain('No se ha podido conectar');
  });
});

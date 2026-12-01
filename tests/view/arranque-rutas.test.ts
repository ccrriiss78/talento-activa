// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../../src/view/api-client';
import { arrancar } from '../../src/view/arranque';

const sinSesion = () => ({
  get: vi.fn().mockRejectedValue(new ApiError(401, 'No autenticado')),
  post: vi.fn().mockResolvedValue(undefined),
});
const conRol = (rol: string) => ({ get: vi.fn().mockResolvedValue({ id: 'u', rol }), post: vi.fn().mockResolvedValue(undefined) });

describe('rutas de acceso en arrancar', () => {
  it('/login sin sesión pinta el formulario', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: sinSesion() as never, ruta: '/login', navegar: vi.fn() });
    expect(raiz.querySelector('main form input[name="email"]')).not.toBeNull();
  });
  it('/login con sesión redirige al destino del rol', async () => {
    const raiz = document.createElement('div');
    const navegar = vi.fn();
    await arrancar(raiz, { api: conRol('ADMIN') as never, ruta: '/login', navegar });
    expect(navegar).toHaveBeenCalledWith('/admin');
  });
  it('/verificar-email lee el token de la query y lo envía', async () => {
    const raiz = document.createElement('div');
    const api = sinSesion();
    await arrancar(raiz, { api: api as never, ruta: '/verificar-email', busqueda: '?token=t0k', navegar: vi.fn() });
    expect(api.post).toHaveBeenCalledWith('/auth/verify-email', { token: 't0k' });
  });
  it('con sesión el menú incluye "Salir"', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: conRol('ALUMNO') as never, ruta: '/mi-ficha', navegar: vi.fn() });
    expect(raiz.querySelector('header nav button')?.textContent).toBe('Salir');
  });
  it('sin sesión el menú no incluye "Salir"', async () => {
    const raiz = document.createElement('div');
    await arrancar(raiz, { api: sinSesion() as never, ruta: '/', navegar: vi.fn() });
    expect(raiz.querySelector('header nav button')).toBeNull();
  });
});

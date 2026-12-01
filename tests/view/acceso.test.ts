// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../../src/view/api-client';
import { destinoPorRol, renderLogin, renderVerificarEmail, renderLogout } from '../../src/view/acceso';

const nuevo = () => document.createElement('main');
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('destinoPorRol', () => {
  it('redirige según el rol', () => {
    expect(destinoPorRol('ADMIN')).toBe('/admin');
    expect(destinoPorRol('SOCIO')).toBe('/ediciones');
    expect(destinoPorRol('ALUMNO')).toBe('/mi-ficha');
  });
});

describe('renderLogin', () => {
  function rellenar(main: HTMLElement, email: string, password: string) {
    (main.querySelector('input[name="email"]') as HTMLInputElement).value = email;
    (main.querySelector('input[name="password"]') as HTMLInputElement).value = password;
    main.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  }
  it('pinta un formulario con etiquetas y campos email/password', () => {
    const main = nuevo();
    renderLogin(main, { api: { post: vi.fn() } as never, navegar: vi.fn() });
    expect(main.querySelector('label[for="login-email"]')).not.toBeNull();
    expect(main.querySelector('input#login-email[type="email"][autocomplete="username"]')).not.toBeNull();
    expect(main.querySelector('input#login-password[type="password"][autocomplete="current-password"]')).not.toBeNull();
  });
  it('envía credenciales a /auth/login y navega al destino del rol', async () => {
    const main = nuevo();
    const post = vi.fn().mockResolvedValue({ id: 'u', rol: 'SOCIO' });
    const navegar = vi.fn();
    renderLogin(main, { api: { post } as never, navegar });
    rellenar(main, 'a@b.com', 'contraseña-larga-1');
    await tick();
    expect(post).toHaveBeenCalledWith('/auth/login', { email: 'a@b.com', password: 'contraseña-larga-1' });
    expect(navegar).toHaveBeenCalledWith('/ediciones');
  });
  it('un error muestra un mensaje accesible, limpia la contraseña y no navega', async () => {
    const main = nuevo();
    const post = vi.fn().mockRejectedValue(new ApiError(401, 'Credenciales no válidas'));
    const navegar = vi.fn();
    renderLogin(main, { api: { post } as never, navegar });
    rellenar(main, 'a@b.com', 'x');
    await tick();
    expect(main.querySelector('[role="alert"]')?.textContent).toBe('Credenciales no válidas');
    expect((main.querySelector('input[name="password"]') as HTMLInputElement).value).toBe('');
    expect(navegar).not.toHaveBeenCalled();
  });
  it('no guarda nada de la sesión en el almacenamiento del navegador', async () => {
    const main = nuevo();
    const post = vi.fn().mockResolvedValue({ id: 'u', rol: 'ALUMNO' });
    renderLogin(main, { api: { post } as never, navegar: vi.fn() });
    rellenar(main, 'a@b.com', 'contraseña-larga-1');
    await tick();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});

describe('renderVerificarEmail', () => {
  it('sin token muestra error y no llama a la API', async () => {
    const main = nuevo();
    const post = vi.fn();
    await renderVerificarEmail(main, { api: { post } as never, token: null });
    expect(main.querySelector('[role="alert"]')).not.toBeNull();
    expect(post).not.toHaveBeenCalled();
  });
  it('con token lo envía a /auth/verify-email y confirma con enlace a acceder', async () => {
    const main = nuevo();
    const post = vi.fn().mockResolvedValue(undefined);
    await renderVerificarEmail(main, { api: { post } as never, token: 'abc' });
    expect(post).toHaveBeenCalledWith('/auth/verify-email', { token: 'abc' });
    expect(main.querySelector('.mensaje.exito')).not.toBeNull();
    expect(main.querySelector('a[href="/login"]')).not.toBeNull();
  });
  it('token no válido muestra el mensaje del servidor', async () => {
    const main = nuevo();
    const post = vi.fn().mockRejectedValue(new ApiError(400, 'Enlace no válido o caducado'));
    await renderVerificarEmail(main, { api: { post } as never, token: 'abc' });
    expect(main.querySelector('[role="alert"]')?.textContent).toBe('Enlace no válido o caducado');
  });
});

describe('renderLogout', () => {
  it('añade un botón que hace POST /auth/logout y navega a /login', async () => {
    const nav = document.createElement('nav');
    const post = vi.fn().mockResolvedValue(undefined);
    const navegar = vi.fn();
    renderLogout(nav, { api: { post } as never, navegar });
    nav.querySelector('button')!.click();
    await tick();
    expect(post).toHaveBeenCalledWith('/auth/logout');
    expect(navegar).toHaveBeenCalledWith('/login');
  });
});

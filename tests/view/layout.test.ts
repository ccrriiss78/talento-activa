// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderLayout, enlacesPorRol } from '../../src/view/layout';

describe('enlaces de navegación por rol', () => {
  it('sin sesión solo ofrece escaparate público y acceso', () => {
    const rutas = enlacesPorRol(null).map((e) => e.href);
    expect(rutas).toEqual(['/escaparate', '/login']);
  });
  it('ADMIN ve el panel de administración', () => {
    const rutas = enlacesPorRol('ADMIN').map((e) => e.href);
    expect(rutas).toContain('/admin');
    expect(rutas).not.toContain('/mi-ficha');
  });
  it('SOCIO ve ediciones y búsqueda', () => {
    const rutas = enlacesPorRol('SOCIO').map((e) => e.href);
    expect(rutas).toEqual(expect.arrayContaining(['/ediciones', '/buscar']));
    expect(rutas).not.toContain('/admin');
  });
  it('ALUMNO ve su ficha y no el panel', () => {
    const rutas = enlacesPorRol('ALUMNO').map((e) => e.href);
    expect(rutas).toContain('/mi-ficha');
    expect(rutas).not.toContain('/admin');
  });
});

describe('renderLayout', () => {
  it('pinta cabecera con navegación, contenido principal y pie', () => {
    const raiz = document.createElement('div');
    renderLayout(raiz, { rol: 'ADMIN', ruta: '/admin' });
    expect(raiz.querySelector('header.cabecera nav')).not.toBeNull();
    expect(raiz.querySelector('main#contenido')).not.toBeNull();
    expect(raiz.querySelector('footer.pie')).not.toBeNull();
  });
  it('marca la opción activa con aria-current="page"', () => {
    const raiz = document.createElement('div');
    renderLayout(raiz, { rol: 'ADMIN', ruta: '/admin' });
    const activo = raiz.querySelectorAll('nav a[aria-current="page"]');
    expect(activo).toHaveLength(1);
    expect(activo[0]?.getAttribute('href')).toBe('/admin');
  });
  it('incluye enlace para saltar al contenido', () => {
    const raiz = document.createElement('div');
    renderLayout(raiz, { rol: null, ruta: '/' });
    expect(raiz.querySelector('a.saltar[href="#contenido"]')).not.toBeNull();
  });
  it('devuelve el <main> donde montar la pantalla', () => {
    const raiz = document.createElement('div');
    const main = renderLayout(raiz, { rol: null, ruta: '/' });
    expect(main).toBe(raiz.querySelector('main#contenido'));
  });
});

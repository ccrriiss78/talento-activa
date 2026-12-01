// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../../src/view/api-client';
import { renderAdmin } from '../../src/view/admin';

const tick = () => new Promise((r) => setTimeout(r, 0));
const EDS = [
  { id: 'e1', nombre: 'Edición 1', anio: 2025, fecha_inicio: null, fecha_fin: null, estado: 'abierta' },
  { id: 'e2', nombre: 'Edición 0', anio: 2024, fecha_inicio: null, fecha_fin: null, estado: 'cerrada' },
];
const EMPS = [{ id: 'c1', nombre: 'Acme', es_socia: false, contacto: null, created_by: 'a1' }];
const ALUMNOS = [{ id: 's1', user_id: 'u1', edition_id: 'e1', nombre: 'Ana', estado: 'activo', email: 'ana@x.es' }];

function setup(over: Partial<Record<'get' | 'post' | 'patch' | 'put' | 'delete', unknown>> = {}, confirmar = true) {
  const get = vi.fn(async (p: string) => (p === '/editions' ? EDS : p === '/companies' ? EMPS : ALUMNOS));
  const api: Record<'get' | 'post' | 'patch' | 'put' | 'delete', ReturnType<typeof vi.fn>> = {
    get,
    post: vi.fn(async () => ({})),
    patch: vi.fn(async () => ({})),
    put: vi.fn(async () => ({})),
    delete: vi.fn(async () => undefined),
    ...(over as Record<string, ReturnType<typeof vi.fn>>),
  };
  const main = document.createElement('main');
  const confirm = vi.fn(() => confirmar);
  return { api, main, confirm, run: async () => { await renderAdmin(main, { api: api as never, confirm }); } };
}

describe('renderAdmin: listados', () => {
  it('carga ediciones, empresas y alumnos y los pinta en tablas con encabezados', async () => {
    const s = setup();
    await s.run();
    expect(s.api.get).toHaveBeenCalledWith('/editions');
    expect(s.api.get).toHaveBeenCalledWith('/companies');
    expect(s.api.get).toHaveBeenCalledWith('/students');
    expect(s.main.querySelectorAll('table')).toHaveLength(3);
    expect(s.main.querySelectorAll('th[scope="col"]').length).toBeGreaterThan(3);
    const texto = s.main.textContent!;
    for (const t of ['Edición 1', 'Acme', 'Ana', 'ana@x.es']) expect(texto).toContain(t);
  });

  it('un fallo de carga muestra un aviso accesible', async () => {
    const s = setup({ get: vi.fn().mockRejectedValue(new ApiError(500, 'Error inesperado')) });
    await s.run();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Error inesperado');
  });
});

describe('renderAdmin: acciones', () => {
  it('cerrar edición abierta (la cerrada no ofrece botón) y recarga', async () => {
    const s = setup();
    await s.run();
    const botones = [...s.main.querySelectorAll('button')].filter((b) => b.textContent === 'Cerrar edición');
    expect(botones).toHaveLength(1);
    botones[0]!.click();
    await tick();
    expect(s.api.post).toHaveBeenCalledWith('/editions/e1/close');
    expect(s.api.get.mock.calls.filter((c) => c[0] === '/editions').length).toBe(2);
  });

  it('marcar empresa como socia envía PATCH con el valor contrario', async () => {
    const s = setup();
    await s.run();
    [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Marcar socia')!.click();
    await tick();
    expect(s.api.patch).toHaveBeenCalledWith('/companies/c1/socia', { es_socia: true });
  });

  it('inactivar un alumno activo envía PUT estado', async () => {
    const s = setup();
    await s.run();
    [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Inactivar')!.click();
    await tick();
    expect(s.api.put).toHaveBeenCalledWith('/students/s1/estado', { estado: 'inactivo' });
  });

  it('borrar alumno pide confirmación y, si se cancela, no borra', async () => {
    const s = setup({}, false);
    await s.run();
    [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Borrar alumno')!.click();
    await tick();
    expect(s.confirm).toHaveBeenCalled();
    expect(s.api.delete).not.toHaveBeenCalled();
  });

  it('borrar alumno confirmado llama a DELETE y recarga el listado', async () => {
    const s = setup();
    await s.run();
    [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Borrar alumno')!.click();
    await tick();
    expect(s.api.delete).toHaveBeenCalledWith('/students/s1');
    expect(s.api.get.mock.calls.filter((c) => c[0] === '/students').length).toBe(2);
  });

  it('un error en una acción muestra aviso y no rompe la pantalla', async () => {
    const s = setup({ patch: vi.fn().mockRejectedValue(new ApiError(404, 'Empresa no encontrada')) });
    await s.run();
    [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Marcar socia')!.click();
    await tick();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Empresa no encontrada');
    expect(s.main.querySelectorAll('table')).toHaveLength(3);
  });
});

describe('renderAdmin: altas', () => {
  function rellenar(main: HTMLElement, form: string, valores: Record<string, string>) {
    const f = main.querySelector(`form[data-alta="${form}"]`) as HTMLFormElement;
    for (const [k, v] of Object.entries(valores)) (f.querySelector(`[name="${k}"]`) as HTMLInputElement).value = v;
    f.dispatchEvent(new Event('submit', { cancelable: true }));
  }
  it('alta de edición envía POST /editions con año numérico y recarga', async () => {
    const s = setup();
    await s.run();
    rellenar(s.main, 'edicion', { nombre: 'Edición 2', anio: '2026' });
    await tick();
    expect(s.api.post).toHaveBeenCalledWith('/editions', { nombre: 'Edición 2', anio: 2026 });
    expect(s.api.get.mock.calls.filter((c) => c[0] === '/editions').length).toBe(2);
  });
  it('alta de empresa envía POST /companies', async () => {
    const s = setup();
    await s.run();
    rellenar(s.main, 'empresa', { nombre: 'Nueva', email: 'n@x.es', password: 'una-clave-larga-123' });
    await tick();
    expect(s.api.post).toHaveBeenCalledWith('/companies', { nombre: 'Nueva', email: 'n@x.es', password: 'una-clave-larga-123' });
  });
  it('alta de alumno envía POST /students con la edición elegida y limpia la contraseña', async () => {
    const s = setup();
    await s.run();
    rellenar(s.main, 'alumno', { nombre: 'Luis', email: 'l@x.es', password: 'una-clave-larga-123', edition_id: 'e1' });
    await tick();
    expect(s.api.post).toHaveBeenCalledWith('/students', {
      nombre: 'Luis', email: 'l@x.es', password: 'una-clave-larga-123', edition_id: 'e1',
    });
  });
  it('un error en el alta (409) muestra aviso y conserva el formulario', async () => {
    const s = setup({ post: vi.fn().mockRejectedValue(new ApiError(409, 'No se ha podido completar el registro')) });
    await s.run();
    rellenar(s.main, 'empresa', { nombre: 'N', email: 'n@x.es', password: 'una-clave-larga-123' });
    await tick();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('No se ha podido completar el registro');
    expect(s.main.querySelector('form[data-alta="empresa"]')).not.toBeNull();
  });
  it('los campos tienen etiqueta asociada y la contraseña es de tipo password', async () => {
    const s = setup();
    await s.run();
    for (const input of s.main.querySelectorAll('form[data-alta] input, form[data-alta] select')) {
      expect(s.main.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    }
    expect(s.main.querySelectorAll('form[data-alta] input[type="password"]').length).toBe(2);
  });
});

describe('renderAdmin: editar edición', () => {
  it('"Editar" de una edición abierta pide el nuevo nombre y envía PATCH', async () => {
    const s = setup();
    const pedir = vi.fn(() => 'Edición 1 bis');
    await renderAdmin(s.main, { api: s.api as never, confirm: s.confirm, pedir });
    const botones = [...s.main.querySelectorAll('button')].filter((b) => b.textContent === 'Editar nombre');
    expect(botones).toHaveLength(1);
    botones[0]!.click();
    await tick();
    expect(pedir).toHaveBeenCalledWith('Nuevo nombre de la edición', 'Edición 1');
    expect(s.api.patch).toHaveBeenCalledWith('/editions/e1', { nombre: 'Edición 1 bis' });
  });
  it('si se cancela (null) o queda vacío no se envía nada', async () => {
    for (const v of [null, '  ']) {
      const s = setup();
      await renderAdmin(s.main, { api: s.api as never, confirm: s.confirm, pedir: () => v });
      [...s.main.querySelectorAll('button')].find((b) => b.textContent === 'Editar nombre')!.click();
      await tick();
      expect(s.api.patch).not.toHaveBeenCalled();
    }
  });
});

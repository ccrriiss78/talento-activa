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

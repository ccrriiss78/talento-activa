// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../../src/view/api-client';
import { renderAlumno } from '../../src/view/alumno';

const tick = () => new Promise((r) => setTimeout(r, 0));
const FICHA = {
  id: 's1', user_id: 'u1', edition_id: 'e1', nombre: 'Ana', foto_url: null, bio: 'Hola', ubicacion: 'Valencia',
  disponibilidad_traslado: false, modalidad: 'remoto', estado_laboral: 'buscando', cv_url: null,
  linkedin: null, github: null, estado: 'activo', privacy: { bio: true, ubicacion: false }, filled_at: null,
};

function setup(ficha = FICHA, confirmar = true) {
  const api = {
    get: vi.fn(async () => ficha),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(async (_p: string, body?: unknown) => ({ ...ficha, ...(body as object) })),
    delete: vi.fn(async () => undefined),
  };
  const main = document.createElement('main');
  const confirm = vi.fn(() => confirmar);
  const navegar = vi.fn();
  return { api, main, confirm, navegar, run: () => renderAlumno(main, { api: api as never, confirm, navegar }) };
}
const boton = (m: HTMLElement, t: string) => [...m.querySelectorAll('button')].find((b) => b.textContent === t)!;

describe('renderAlumno: ficha y privacidad', () => {
  it('carga la ficha propia y la pinta con título y datos', async () => {
    const s = setup();
    await s.run();
    expect(s.api.get).toHaveBeenCalledWith('/students/me');
    expect(s.main.querySelector('h1')?.textContent).toBe('Mi ficha');
    expect((s.main.querySelector('[name="nombre"]') as HTMLInputElement).value).toBe('Ana');
    expect((s.main.querySelector('[name="bio"]') as HTMLTextAreaElement).value).toBe('Hola');
  });

  it('cada campo con privacidad tiene un interruptor etiquetado con el estado actual', async () => {
    const s = setup();
    await s.run();
    const bio = s.main.querySelector('[name="privacy-bio"]') as HTMLInputElement;
    const ubi = s.main.querySelector('[name="privacy-ubicacion"]') as HTMLInputElement;
    const git = s.main.querySelector('[name="privacy-github"]') as HTMLInputElement;
    expect(bio.checked).toBe(true);
    expect(ubi.checked).toBe(false);
    expect(git.checked).toBe(false);
    expect(s.main.querySelector(`label[for="${bio.id}"]`)?.textContent).toContain('empresas');
    expect(s.main.querySelector('[name="privacy-nombre"]')).toBeNull();
  });

  it('guardar envía los campos (vacíos como null) y la privacidad con PUT', async () => {
    const s = setup();
    await s.run();
    (s.main.querySelector('[name="ubicacion"]') as HTMLInputElement).value = '';
    (s.main.querySelector('[name="privacy-ubicacion"]') as HTMLInputElement).checked = true;
    (s.main.querySelector('form[data-form="ficha"]') as HTMLFormElement).requestSubmit();
    await tick();
    const [ruta, cuerpo] = s.api.put.mock.calls[0]!;
    expect(ruta).toBe('/students/me');
    expect(cuerpo).toMatchObject({ nombre: 'Ana', bio: 'Hola', ubicacion: null, modalidad: 'remoto' });
    expect((cuerpo as { privacy: Record<string, boolean> }).privacy).toMatchObject({ bio: true, ubicacion: true, github: false });
    expect(s.main.querySelector('.mensaje.exito')?.textContent).toContain('guardado');
  });

  it('un error al guardar muestra un aviso accesible', async () => {
    const s = setup();
    s.api.put.mockRejectedValueOnce(new ApiError(400, 'Datos no válidos'));
    await s.run();
    (s.main.querySelector('form[data-form="ficha"]') as HTMLFormElement).requestSubmit();
    await tick();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Datos no válidos');
  });

  it('un fallo de carga muestra un aviso accesible', async () => {
    const s = setup();
    s.api.get.mockRejectedValueOnce(new ApiError(404, 'Ficha no encontrada'));
    await s.run();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Ficha no encontrada');
  });
});

describe('renderAlumno: consentimiento, estado y borrado', () => {
  it('dar consentimiento hace PUT /students/me/consent y lo confirma', async () => {
    const s = setup();
    await s.run();
    boton(s.main, 'Dar mi consentimiento').click();
    await tick();
    expect(s.api.put).toHaveBeenCalledWith('/students/me/consent');
    expect(s.main.textContent).toContain('consentimiento registrado');
  });

  it('un alumno activo puede pasarse a inactivo (y viceversa) con PUT /students/me/estado', async () => {
    const s = setup();
    await s.run();
    expect(s.main.textContent).toContain('visible para las empresas');
    boton(s.main, 'Ocultar mi perfil').click();
    await tick();
    expect(s.api.put).toHaveBeenCalledWith('/students/me/estado', { estado: 'inactivo' });

    const i = setup({ ...FICHA, estado: 'inactivo' });
    await i.run();
    boton(i.main, 'Hacer visible mi perfil').click();
    await tick();
    expect(i.api.put).toHaveBeenCalledWith('/students/me/estado', { estado: 'activo' });
  });

  it('"Borrar mis datos" pide confirmación y, al aceptar, borra y vuelve al login', async () => {
    const s = setup();
    await s.run();
    const b = boton(s.main, 'Borrar mis datos');
    expect(b.className).toContain('destructivo');
    b.click();
    await tick();
    expect(s.confirm).toHaveBeenCalled();
    expect(s.api.delete).toHaveBeenCalledWith('/students/me');
    expect(s.navegar).toHaveBeenCalledWith('/login');
  });

  it('si se cancela la confirmación no se borra nada', async () => {
    const s = setup(FICHA, false);
    await s.run();
    boton(s.main, 'Borrar mis datos').click();
    await tick();
    expect(s.api.delete).not.toHaveBeenCalled();
    expect(s.navegar).not.toHaveBeenCalled();
  });
});

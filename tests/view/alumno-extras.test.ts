// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { ApiError } from '../../src/view/api-client';
import { renderMisProyectos } from '../../src/view/alumno-extras';

const tick = () => new Promise((r) => setTimeout(r, 0));
const PROYECTOS = [{ id: 'p1', titulo: 'Web', descripcion: 'Una web', url: 'https://x.es', thumbnail_url: null }];
const SKILLS_ALUMNO = [{ id: 's1', nombre: 'TypeScript', nivel: 'medio' }];
const IDIOMAS_ALUMNO = [{ id: 'l1', nombre: 'Inglés', nivel: 'B2' }];
const CAT_SKILLS = [{ id: 's1', nombre: 'TypeScript' }, { id: 's2', nombre: 'SQL' }];
const CAT_IDIOMAS = [{ id: 'l1', nombre: 'Inglés' }, { id: 'l2', nombre: 'Catalán' }];

function setup(confirmar = true) {
  const datos: Record<string, unknown> = {
    '/students/me/projects': PROYECTOS,
    '/students/me/skills': SKILLS_ALUMNO,
    '/students/me/languages': IDIOMAS_ALUMNO,
    '/catalog/skills': CAT_SKILLS,
    '/catalog/languages': CAT_IDIOMAS,
  };
  const api = {
    get: vi.fn(async (p: string) => datos[p]),
    post: vi.fn(async (_p: string, b?: unknown) => ({ id: 'p2', ...(b as object) })),
    patch: vi.fn(),
    put: vi.fn(async () => ({})),
    delete: vi.fn(async () => undefined),
  };
  const main = document.createElement('main');
  const confirm = vi.fn(() => confirmar);
  return { api, main, confirm, run: () => renderMisProyectos(main, { api: api as never, confirm }) };
}
const boton = (m: ParentNode, t: string) => [...m.querySelectorAll('button')].find((b) => b.textContent === t)!;

describe('renderMisProyectos: proyectos', () => {
  it('lista los proyectos propios', async () => {
    const s = setup();
    await s.run();
    expect(s.main.querySelector('h1')?.textContent).toBe('Mis proyectos');
    expect(s.main.querySelector('[data-proyecto="p1"]')?.textContent).toContain('Web');
  });

  it('crea un proyecto con POST y refresca', async () => {
    const s = setup();
    await s.run();
    (s.main.querySelector('form[data-form="proyecto"] [name="titulo"]') as HTMLInputElement).value = 'Nuevo';
    (s.main.querySelector('form[data-form="proyecto"] [name="url"]') as HTMLInputElement).value = 'https://n.es';
    (s.main.querySelector('form[data-form="proyecto"]') as HTMLFormElement).requestSubmit();
    await tick();
    expect(s.api.post).toHaveBeenCalledWith('/students/me/projects', expect.objectContaining({ titulo: 'Nuevo', url: 'https://n.es', descripcion: null }));
    expect(s.main.querySelector('[role="status"]')).not.toBeNull();
  });

  it('editar rellena el formulario y guarda con PUT', async () => {
    const s = setup();
    await s.run();
    boton(s.main.querySelector('[data-proyecto="p1"]')!, 'Editar').click();
    await tick();
    const t = s.main.querySelector('form[data-form="proyecto"] [name="titulo"]') as HTMLInputElement;
    expect(t.value).toBe('Web');
    t.value = 'Web 2';
    (s.main.querySelector('form[data-form="proyecto"]') as HTMLFormElement).requestSubmit();
    await tick();
    expect(s.api.put).toHaveBeenCalledWith('/students/me/projects/p1', expect.objectContaining({ titulo: 'Web 2' }));
  });

  it('borrar pide confirmación y usa DELETE', async () => {
    const s = setup();
    await s.run();
    boton(s.main.querySelector('[data-proyecto="p1"]')!, 'Borrar').click();
    await tick();
    expect(s.confirm).toHaveBeenCalled();
    expect(s.api.delete).toHaveBeenCalledWith('/students/me/projects/p1');
  });

  it('si no confirma, no borra', async () => {
    const s = setup(false);
    await s.run();
    boton(s.main.querySelector('[data-proyecto="p1"]')!, 'Borrar').click();
    await tick();
    expect(s.api.delete).not.toHaveBeenCalled();
  });

  it('muestra el error de la API al crear', async () => {
    const s = setup();
    s.api.post.mockRejectedValueOnce(new ApiError(400, 'Datos no válidos'));
    await s.run();
    (s.main.querySelector('form[data-form="proyecto"]') as HTMLFormElement).requestSubmit();
    await tick();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Datos no válidos');
  });
});

describe.each([
  ['skills', 'skill', 'TypeScript', 'SQL', 's2', 'avanzado'],
  ['languages', 'idioma', 'Inglés', 'Catalán', 'l2', 'C1'],
] as const)('renderMisProyectos: %s', (ruta, data, propio, otro, otroId, nivel) => {
  it('lista los propios con su nivel', async () => {
    const s = setup();
    await s.run();
    const sec = s.main.querySelector(`section[data-seccion="${data}"]`)!;
    expect(sec.textContent).toContain(propio);
  });

  it('añade uno del catálogo con PUT y nivel', async () => {
    const s = setup();
    await s.run();
    const sec = s.main.querySelector(`section[data-seccion="${data}"]`)!;
    const sel = sec.querySelector('select[name="elemento"]') as HTMLSelectElement;
    expect([...sel.options].map((o) => o.textContent)).toEqual([otro]);
    (sec.querySelector('select[name="nivel"]') as HTMLSelectElement).value = nivel;
    (sec.querySelector('form') as HTMLFormElement).requestSubmit();
    await tick();
    expect(s.api.put).toHaveBeenCalledWith(`/students/me/${ruta}/${otroId}`, { nivel });
  });

  it('quita uno con DELETE', async () => {
    const s = setup();
    await s.run();
    const sec = s.main.querySelector(`section[data-seccion="${data}"]`)!;
    boton(sec, 'Quitar').click();
    await tick();
    expect(s.api.delete).toHaveBeenCalledWith(expect.stringContaining(`/students/me/${ruta}/`));
  });
});

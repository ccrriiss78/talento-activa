// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createApiClient, ApiError } from '../../src/view/api-client';
import { renderAlumno } from '../../src/view/alumno';
import { renderMisProyectos } from '../../src/view/alumno-extras';

const tick = () => new Promise((r) => setTimeout(r, 0));
const png = () => new File([new Uint8Array([1, 2])], 'a.png', { type: 'image/png' });
const elegir = (input: HTMLInputElement, f: File) => {
  Object.defineProperty(input, 'files', { value: [f], configurable: true });
  input.dispatchEvent(new Event('change'));
};

describe('api.upload', () => {
  it('PUT con el fichero crudo, su content-type y la cookie; devuelve el JSON', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ url: 'u' }), { status: 200 }));
    const api = createApiClient({ fetch: fetchMock as never });
    const f = png();
    expect(await api.upload('/students/me/foto', f)).toEqual({ url: 'u' });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/students/me/foto');
    expect(init.method).toBe('PUT');
    expect(init.body).toBe(f);
    expect(init.credentials).toBe('same-origin');
    expect((init.headers as Record<string, string>)['content-type']).toBe('image/png');
  });
  it('error de la API => ApiError con su mensaje', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: 'Archivo no válido' }), { status: 400 }));
    const api = createApiClient({ fetch: fetchMock as never });
    await expect(api.upload('/x', png())).rejects.toMatchObject({ status: 400, message: 'Archivo no válido' });
    expect(ApiError).toBeDefined();
  });
});

const FICHA = {
  nombre: 'Ana', foto_url: null, bio: null, ubicacion: null, disponibilidad_traslado: false, modalidad: null,
  estado_laboral: null, cv_url: null, linkedin: null, github: null, estado: 'activo', privacy: {},
};

describe('ficha: subir foto y CV', () => {
  const setup = (withUpload = true) => {
    const api = {
      get: vi.fn(async () => FICHA), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn(),
      ...(withUpload ? { upload: vi.fn(async () => ({ url: 'u' })) } : {}),
    };
    const main = document.createElement('main');
    return { api, main, run: () => renderAlumno(main, { api: api as never }) };
  };
  it('foto y CV se suben a sus rutas y se refresca la ficha con aviso', async () => {
    const s = setup();
    await s.run();
    elegir(s.main.querySelector('input[type="file"][name="foto"]') as HTMLInputElement, png());
    await tick();
    expect(s.api.upload).toHaveBeenCalledWith('/students/me/foto', expect.any(File));
    expect(s.main.querySelector('[role="status"]')).not.toBeNull();
    const pdf = new File([new Uint8Array([1])], 'cv.pdf', { type: 'application/pdf' });
    elegir(s.main.querySelector('input[type="file"][name="cv"]') as HTMLInputElement, pdf);
    await tick();
    expect(s.api.upload).toHaveBeenCalledWith('/students/me/cv', pdf);
  });
  it('un fallo de subida se muestra como alerta', async () => {
    const s = setup();
    s.api.upload!.mockRejectedValueOnce(new ApiError(400, 'Archivo no válido'));
    await s.run();
    elegir(s.main.querySelector('input[type="file"][name="foto"]') as HTMLInputElement, png());
    await tick();
    expect(s.main.querySelector('[role="alert"]')?.textContent).toBe('Archivo no válido');
  });
  it('los inputs aceptan solo los tipos permitidos', async () => {
    const s = setup();
    await s.run();
    expect((s.main.querySelector('[name="foto"]') as HTMLInputElement).accept).toBe('image/png,image/jpeg,image/webp');
    expect((s.main.querySelector('[name="cv"]') as HTMLInputElement).accept).toBe('application/pdf');
  });
  it('sin upload en el cliente no se pintan las subidas', async () => {
    const s = setup(false);
    await s.run();
    expect(s.main.querySelector('input[type="file"]')).toBeNull();
  });
});

describe('proyectos: subir y quitar miniatura', () => {
  const setup = (thumb: string | null = null) => {
    const datos: Record<string, unknown> = {
      '/students/me/projects': [{ id: 'p1', titulo: 'Web', descripcion: null, url: 'https://x.es', thumbnail_url: thumb }],
      '/students/me/skills': [], '/students/me/languages': [], '/catalog/skills': [], '/catalog/languages': [],
    };
    const api = {
      get: vi.fn(async (p: string) => datos[p]), post: vi.fn(), patch: vi.fn(), put: vi.fn(),
      delete: vi.fn(async () => undefined), upload: vi.fn(async () => ({ url: 'u' })),
    };
    const main = document.createElement('main');
    return { api, main, run: () => renderMisProyectos(main, { api: api as never }) };
  };
  it('sube la miniatura a /projects/:id/thumbnail', async () => {
    const s = setup();
    await s.run();
    elegir(s.main.querySelector('[data-proyecto="p1"] input[type="file"]') as HTMLInputElement, png());
    await tick();
    expect(s.api.upload).toHaveBeenCalledWith('/students/me/projects/p1/thumbnail', expect.any(File));
  });
  it('con miniatura se ve la imagen con alt y hay botón «Quitar miniatura»', async () => {
    const s = setup('https://s.test/m.png');
    await s.run();
    const img = s.main.querySelector('[data-proyecto="p1"] img') as HTMLImageElement;
    expect(img.src).toBe('https://s.test/m.png');
    expect(img.alt).not.toBe('');
    const b = [...s.main.querySelectorAll('button')].find((x) => x.textContent === 'Quitar miniatura')!;
    b.click();
    await tick();
    expect(s.api.delete).toHaveBeenCalledWith('/students/me/projects/p1/thumbnail');
  });
  it('sin miniatura no hay botón de quitar', async () => {
    const s = setup();
    await s.run();
    expect([...s.main.querySelectorAll('button')].some((x) => x.textContent === 'Quitar miniatura')).toBe(false);
  });
});

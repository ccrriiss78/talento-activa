import { describe, it, expect, vi } from 'vitest';
import { createMemoryStorage, BUCKETS, ArchivoNoValidoError, validarArchivo } from '../../src/model/storage';
import { createSupabaseStorage } from '../../src/model/storage-supabase';

describe('Storage en memoria (doble)', () => {
  it('put devuelve una URL y guarda el contenido; remove lo borra', async () => {
    const s = createMemoryStorage();
    const url = await s.put('foto', 's1/a.png', new Uint8Array([1, 2]), 'image/png');
    expect(url).toContain('s1/a.png');
    expect(s.files.has('foto/s1/a.png')).toBe(true);
    await s.remove('foto', 's1/a.png');
    expect(s.files.size).toBe(0);
  });

  it('removePrefix borra solo los ficheros del prefijo en ese bucket', async () => {
    const s = createMemoryStorage();
    await s.put('foto', 's1/a.png', new Uint8Array([1]), 'image/png');
    await s.put('cv', 's1/b.pdf', new Uint8Array([1]), 'application/pdf');
    await s.put('foto', 's2/c.png', new Uint8Array([1]), 'image/png');
    await s.removePrefix('foto', 's1/');
    expect([...s.files.keys()].sort()).toEqual(['cv/s1/b.pdf', 'foto/s2/c.png']);
  });

  it('los buckets son foto, cv y miniatura', () => {
    expect([...BUCKETS].sort()).toEqual(['cv', 'foto', 'miniatura']);
  });
});

describe('validarArchivo', () => {
  it('acepta imagen en foto y miniatura, y pdf en cv', () => {
    expect(() => validarArchivo('foto', 'image/png', 10)).not.toThrow();
    expect(() => validarArchivo('miniatura', 'image/jpeg', 10)).not.toThrow();
    expect(() => validarArchivo('cv', 'application/pdf', 10)).not.toThrow();
  });
  it('rechaza tipos no permitidos, vacíos, demasiado grandes y buckets desconocidos', () => {
    expect(() => validarArchivo('foto', 'text/html', 10)).toThrow(ArchivoNoValidoError);
    expect(() => validarArchivo('foto', 'image/svg+xml', 10)).toThrow(ArchivoNoValidoError);
    expect(() => validarArchivo('cv', 'image/png', 10)).toThrow(ArchivoNoValidoError);
    expect(() => validarArchivo('foto', 'image/png', 0)).toThrow(ArchivoNoValidoError);
    expect(() => validarArchivo('foto', 'image/png', 5 * 1024 * 1024 + 1)).toThrow(ArchivoNoValidoError);
    expect(() => validarArchivo('otro' as never, 'image/png', 10)).toThrow(ArchivoNoValidoError);
  });
});

describe('Storage Supabase (fetch inyectado)', () => {
  const cfg = { url: 'https://x.supabase.co/', serviceKey: 'clave-secreta' };
  const mk = (respond: (url: string, init: RequestInit) => unknown) => {
    const fetchFn = vi.fn(async (url: string, init: RequestInit) => {
      const r = respond(url, init) as { ok?: boolean; status?: number; json?: unknown } | undefined;
      return { ok: r?.ok ?? true, status: r?.status ?? 200, json: async () => r?.json ?? {}, text: async () => '' } as Response;
    });
    return { fetchFn, s: createSupabaseStorage({ ...cfg, fetch: fetchFn as unknown as typeof fetch }) };
  };

  it('put sube con service key y devuelve la URL pública', async () => {
    const { fetchFn, s } = mk(() => ({}));
    const url = await s.put('foto', 's1/a.png', new Uint8Array([1]), 'image/png');
    const [u, init] = fetchFn.mock.calls[0]!;
    expect(u).toBe('https://x.supabase.co/storage/v1/object/foto/s1/a.png');
    expect(init.method).toBe('POST');
    const h = init.headers as Record<string, string>;
    expect(h.Authorization).toBe('Bearer clave-secreta');
    expect(h['Content-Type']).toBe('image/png');
    expect(h['x-upsert']).toBe('true');
    expect(url).toBe('https://x.supabase.co/storage/v1/object/public/foto/s1/a.png');
  });

  it('put codifica cada segmento de la ruta', async () => {
    const { fetchFn, s } = mk(() => ({}));
    await s.put('cv', 's1/mi cv.pdf', new Uint8Array([1]), 'application/pdf');
    expect(fetchFn.mock.calls[0]![0]).toBe('https://x.supabase.co/storage/v1/object/cv/s1/mi%20cv.pdf');
  });

  it('put lanza error sin filtrar la clave si Supabase responde error', async () => {
    const { s } = mk(() => ({ ok: false, status: 500 }));
    const err = await s.put('foto', 'a.png', new Uint8Array([1]), 'image/png').catch((e: unknown) => e as Error) as Error;
    expect(err).toBeInstanceOf(Error);
    expect(String(err.message)).not.toContain('clave-secreta');
  });

  it('remove borra por DELETE del objeto', async () => {
    const { fetchFn, s } = mk(() => ({}));
    await s.remove('foto', 's1/a.png');
    const [u, init] = fetchFn.mock.calls[0]!;
    expect(u).toBe('https://x.supabase.co/storage/v1/object/foto');
    expect(init.method).toBe('DELETE');
    expect(JSON.parse(init.body as string)).toEqual({ prefixes: ['s1/a.png'] });
  });

  it('removePrefix lista el prefijo y borra todo lo listado', async () => {
    const { fetchFn, s } = mk((url) =>
      url.includes('/object/list/') ? { json: [{ name: 'a.png' }, { name: 'b.png' }] } : {},
    );
    await s.removePrefix('foto', 's1/');
    const lista = fetchFn.mock.calls[0]!;
    expect(lista[0]).toBe('https://x.supabase.co/storage/v1/object/list/foto');
    expect(JSON.parse(lista[1].body as string).prefix).toBe('s1/');
    const del = fetchFn.mock.calls[1]!;
    expect(JSON.parse(del[1].body as string)).toEqual({ prefixes: ['s1/a.png', 's1/b.png'] });
  });

  it('removePrefix sin ficheros no llama a borrar', async () => {
    const { fetchFn, s } = mk(() => ({ json: [] }));
    await s.removePrefix('foto', 's1/');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});

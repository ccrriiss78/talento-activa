// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createApiClient, ApiError } from '../../src/view/api-client';

function respuesta(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
  });
}

describe('cliente de /api', () => {
  it('GET usa mismo origen, envía credenciales y devuelve el JSON', async () => {
    const fetchFn = vi.fn(async () => respuesta(200, { id: 'u1' }));
    const api = createApiClient({ fetch: fetchFn as never });
    expect(await api.get('/me')).toEqual({ id: 'u1' });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/me');
    expect(init.credentials).toBe('same-origin');
    expect(init.method).toBe('GET');
  });

  it('POST serializa el cuerpo como JSON', async () => {
    const fetchFn = vi.fn(async () => respuesta(200, { ok: true }));
    const api = createApiClient({ fetch: fetchFn as never });
    await api.post('/auth/login', { email: 'a@b.c', password: 'x' });
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ email: 'a@b.c', password: 'x' }));
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
  });

  it('204 devuelve undefined', async () => {
    const api = createApiClient({ fetch: (async () => respuesta(204)) as never });
    expect(await api.post('/auth/logout')).toBeUndefined();
  });

  it('401 lanza ApiError y avisa a onNoAutenticado', async () => {
    const onNoAutenticado = vi.fn();
    const api = createApiClient({ fetch: (async () => respuesta(401, { error: 'No autenticado' })) as never, onNoAutenticado });
    await expect(api.get('/me')).rejects.toMatchObject({ status: 401, message: 'No autenticado' });
    expect(onNoAutenticado).toHaveBeenCalledOnce();
  });

  it('403 lanza ApiError y avisa a onProhibido', async () => {
    const onProhibido = vi.fn();
    const api = createApiClient({ fetch: (async () => respuesta(403, { error: 'Prohibido' })) as never, onProhibido });
    await expect(api.get('/students')).rejects.toBeInstanceOf(ApiError);
    expect(onProhibido).toHaveBeenCalledOnce();
  });

  it('404 lanza ApiError con status 404 sin llamar a los avisos', async () => {
    const onNoAutenticado = vi.fn();
    const onProhibido = vi.fn();
    const api = createApiClient({ fetch: (async () => respuesta(404, { error: 'No encontrado' })) as never, onNoAutenticado, onProhibido });
    await expect(api.get('/x')).rejects.toMatchObject({ status: 404 });
    expect(onNoAutenticado).not.toHaveBeenCalled();
    expect(onProhibido).not.toHaveBeenCalled();
  });

  it('un error sin JSON da un mensaje genérico', async () => {
    const api = createApiClient({ fetch: (async () => respuesta(502)) as never });
    await expect(api.get('/x')).rejects.toMatchObject({ status: 502, message: 'Error inesperado' });
  });

  it('un fallo de red lanza ApiError con status 0', async () => {
    const api = createApiClient({
      fetch: (async () => {
        throw new TypeError('network');
      }) as never,
    });
    await expect(api.get('/x')).rejects.toMatchObject({ status: 0 });
  });

  it('nunca toca localStorage/sessionStorage (el token solo viaja en la cookie)', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const api = createApiClient({ fetch: (async () => respuesta(200, {})) as never });
    await api.get('/me');
    expect(setItem).not.toHaveBeenCalled();
  });
});

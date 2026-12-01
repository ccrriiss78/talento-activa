import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Hono } from 'hono';
import { montarEstaticos } from '../../src/server/estaticos';

let dir: string;
let app: Hono;

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'estaticos-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><div id="app"></div>');
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)');
  app = new Hono();
  app.get('/api/x', (c) => c.json({ ok: true }));
  montarEstaticos(app, dir);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('servidor de la SPA (mismo origen)', () => {
  it('sirve index.html en /', async () => {
    const res = await app.request('/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(await res.text()).toContain('id="app"');
  });
  it('sirve los ficheros de assets con su tipo', async () => {
    const res = await app.request('/assets/app.js');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('javascript');
  });
  it('una ruta de la SPA sin fichero cae en index.html', async () => {
    const res = await app.request('/verificar-email?token=abc');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('id="app"');
  });
  it('no pisa /api: una ruta de la API desconocida da 404 JSON, no HTML', async () => {
    const res = await app.request('/api/no-existe');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type') ?? '').not.toContain('text/html');
  });
  it('las rutas reales de /api siguen funcionando', async () => {
    expect(await (await app.request('/api/x')).json()).toEqual({ ok: true });
  });
  it('no permite salir del directorio (path traversal)', async () => {
    const res = await app.request('/..%2f..%2fetc/passwd');
    expect(await res.text()).not.toContain('root:');
  });
  it('sin directorio de build no monta nada y no rompe', async () => {
    const vacia = new Hono();
    montarEstaticos(vacia, join(dir, 'no-existe'));
    expect((await vacia.request('/')).status).toBe(404);
  });
});

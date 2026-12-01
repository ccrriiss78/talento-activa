import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import type { Hono } from 'hono';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

/**
 * Sirve la SPA compilada desde `dir` en el mismo origen que la API (la cookie `sesion`
 * funciona sin CORS). Debe montarse DESPUÉS de `/api`: lo que no sea fichero cae en
 * `index.html` (rutas de la SPA), salvo `/api/*`, que sigue dando 404 y no HTML.
 */
export function montarEstaticos(app: Hono, dir: string): void {
  const raiz = normalize(dir);
  if (!existsSync(join(raiz, 'index.html'))) return;
  const index = readFileSync(join(raiz, 'index.html'));
  const html = (c: { body: (b: Uint8Array, s: 200, h: Record<string, string>) => Response }) =>
    c.body(index, 200, { 'content-type': TIPOS['.html']! });

  app.get('*', (c) => {
    const ruta = c.req.path;
    if (ruta === '/api' || ruta.startsWith('/api/')) return c.json({ error: 'No encontrado' }, 404);
    let rel: string;
    try {
      rel = decodeURIComponent(ruta);
    } catch {
      return c.json({ error: 'No encontrado' }, 404);
    }
    const fichero = normalize(join(raiz, rel));
    if (fichero.startsWith(raiz + sep) && existsSync(fichero) && statSync(fichero).isFile()) {
      const tipo = TIPOS[extname(fichero)] ?? 'application/octet-stream';
      return c.body(readFileSync(fichero), 200, { 'content-type': tipo });
    }
    return html(c);
  });
}

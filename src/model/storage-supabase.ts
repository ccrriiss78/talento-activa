import type { Bucket, Storage } from './storage';

export interface SupabaseStorageOptions {
  /** URL del proyecto Supabase (de entorno). */
  url: string;
  /** Clave service_role (de entorno; nunca en el repo ni en mensajes de error). */
  serviceKey: string;
  fetch?: typeof fetch;
}

const codificar = (ruta: string) => ruta.split('/').map(encodeURIComponent).join('/');

/** Implementación de `Storage` sobre la API REST de Supabase Storage (service role, solo backend). */
export function createSupabaseStorage(opts: SupabaseStorageOptions): Storage {
  const base = `${opts.url.replace(/\/+$/, '')}/storage/v1`;
  const doFetch = opts.fetch ?? fetch;
  const auth = { Authorization: `Bearer ${opts.serviceKey}` };

  const llamar = async (url: string, init: RequestInit, accion: string): Promise<Response> => {
    const r = await doFetch(url, init);
    if (!r.ok) throw new Error(`Supabase Storage: fallo al ${accion} (HTTP ${r.status})`);
    return r;
  };
  const borrar = (bucket: Bucket, prefixes: string[]) =>
    llamar(
      `${base}/object/${bucket}`,
      { method: 'DELETE', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes }) },
      'borrar',
    );

  return {
    async put(bucket, key, bytes, contentType) {
      await llamar(
        `${base}/object/${bucket}/${codificar(key)}`,
        { method: 'POST', headers: { ...auth, 'Content-Type': contentType, 'x-upsert': 'true' }, body: bytes as unknown as BodyInit },
        'subir',
      );
      return `${base}/object/public/${bucket}/${codificar(key)}`;
    },
    async remove(bucket, key) {
      await borrar(bucket, [key]);
    },
    async removePrefix(bucket, prefix) {
      const r = await llamar(
        `${base}/object/list/${bucket}`,
        { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit: 1000 }) },
        'listar',
      );
      const items = (await r.json()) as { name: string }[];
      if (items.length) await borrar(bucket, items.map((i) => `${prefix}${i.name}`));
    },
  };
}

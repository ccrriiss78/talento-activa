export const BUCKETS = ['foto', 'cv', 'miniatura'] as const;
export type Bucket = (typeof BUCKETS)[number];

/** Abstracción de almacenamiento de ficheros (como `Mailer`): Supabase Storage en real, doble en test. */
export interface Storage {
  /** Sube (o reemplaza) el fichero y devuelve su URL pública. */
  put(bucket: Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<string>;
  remove(bucket: Bucket, key: string): Promise<void>;
  /** Borra todos los ficheros bajo un prefijo (p. ej. `<studentId>/`). */
  removePrefix(bucket: Bucket, prefix: string): Promise<void>;
}

export class ArchivoNoValidoError extends Error {
  constructor() {
    super('Archivo no válido');
    this.name = 'ArchivoNoValidoError';
  }
}

const IMAGENES = ['image/png', 'image/jpeg', 'image/webp'];
const TIPOS: Record<Bucket, string[]> = { foto: IMAGENES, miniatura: IMAGENES, cv: ['application/pdf'] };
const MAX_BYTES: Record<Bucket, number> = { foto: 5 * 1024 * 1024, miniatura: 5 * 1024 * 1024, cv: 10 * 1024 * 1024 };

/** Valida bucket, tipo MIME (sin SVG/HTML) y tamaño (1 byte … máximo del bucket). */
export function validarArchivo(bucket: Bucket, contentType: string, size: number): void {
  const tipos = TIPOS[bucket];
  if (!tipos || !tipos.includes(contentType) || !(size > 0) || size > MAX_BYTES[bucket]) throw new ArchivoNoValidoError();
}

/** Doble en memoria para tests y desarrollo. `files` usa claves `bucket/key`. */
export function createMemoryStorage() {
  const files = new Map<string, { bytes: Uint8Array; contentType: string }>();
  const storage: Storage & { files: typeof files } = {
    files,
    async put(bucket, key, bytes, contentType) {
      files.set(`${bucket}/${key}`, { bytes, contentType });
      return `memory://${bucket}/${key}`;
    },
    async remove(bucket, key) {
      files.delete(`${bucket}/${key}`);
    },
    async removePrefix(bucket, prefix) {
      for (const k of [...files.keys()]) if (k.startsWith(`${bucket}/${prefix}`)) files.delete(k);
    },
  };
  return storage;
}

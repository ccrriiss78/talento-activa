import { ArchivoNoValidoError } from './storage';

const empieza = (b: Uint8Array, firma: number[], desde = 0) => firma.every((v, i) => b[desde + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

const FIRMAS: Record<string, (b: Uint8Array) => boolean> = {
  'image/png': (b) => empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': (b) => empieza(b, [0xff, 0xd8, 0xff]),
  'image/webp': (b) => empieza(b, ascii('RIFF')) && empieza(b, ascii('WEBP'), 8),
  'application/pdf': (b) => empieza(b, ascii('%PDF-')),
};

/** Comprueba que los primeros bytes (magic bytes) coinciden con el tipo declarado. */
export function validarFirma(contentType: string, bytes: Uint8Array): void {
  const ok = FIRMAS[contentType];
  if (!ok || !ok(bytes)) throw new ArchivoNoValidoError();
}

interface Subidas {
  uploadFoto(actor: never, bytes: Uint8Array, contentType: string): Promise<string>;
  uploadCv(actor: never, bytes: Uint8Array, contentType: string): Promise<string>;
  uploadMiniatura(actor: never, projectId: string, bytes: Uint8Array, contentType: string): Promise<string>;
  removeMiniatura(actor: never, projectId: string): Promise<void>;
}

/** Decorador del modelo de subidas: valida la firma del contenido antes de delegar. */
export function conFirmaValidada<T extends Subidas>(m: T): T {
  return {
    ...m,
    uploadFoto: async (a, b, t) => (validarFirma(t, b), m.uploadFoto(a, b, t)),
    uploadCv: async (a, b, t) => (validarFirma(t, b), m.uploadCv(a, b, t)),
    uploadMiniatura: async (a, p, b, t) => (validarFirma(t, b), m.uploadMiniatura(a, p, b, t)),
  };
}

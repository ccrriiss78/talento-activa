import { describe, expect, it, vi } from 'vitest';
import { ArchivoNoValidoError } from '../../src/model/storage';
import { validarFirma, conFirmaValidada } from '../../src/model/firma-archivo';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);
const PDF = new TextEncoder().encode('%PDF-1.7\n');
const WEBP = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');

describe('validarFirma (magic bytes)', () => {
  it('acepta PNG, JPEG, WEBP y PDF con su firma', () => {
    expect(() => validarFirma('image/png', PNG)).not.toThrow();
    expect(() => validarFirma('image/jpeg', JPG)).not.toThrow();
    expect(() => validarFirma('image/webp', WEBP)).not.toThrow();
    expect(() => validarFirma('application/pdf', PDF)).not.toThrow();
  });
  it('rechaza contenido que no coincide con el tipo declarado', () => {
    expect(() => validarFirma('image/png', new Uint8Array([1, 2, 3]))).toThrow(ArchivoNoValidoError);
    expect(() => validarFirma('image/png', JPG)).toThrow(ArchivoNoValidoError);
    expect(() => validarFirma('application/pdf', PNG)).toThrow(ArchivoNoValidoError);
    expect(() => validarFirma('image/webp', new TextEncoder().encode('RIFF\0\0\0\0WAVE'))).toThrow(ArchivoNoValidoError);
    expect(() => validarFirma('image/gif', PNG)).toThrow(ArchivoNoValidoError);
  });
});

describe('conFirmaValidada', () => {
  const mk = () => ({
    uploadFoto: vi.fn(async (..._a: unknown[]) => 'u'), uploadCv: vi.fn(async (..._a: unknown[]) => 'u'),
    uploadMiniatura: vi.fn(async (..._a: unknown[]) => 'u'), removeMiniatura: vi.fn(async (..._a: unknown[]) => {}),
  });
  const A = { id: 'u1', rol: 'ALUMNO' } as never;
  it('delega si la firma es válida', async () => {
    const m = mk();
    const w = conFirmaValidada(m);
    await w.uploadFoto(A, PNG, 'image/png');
    await w.uploadCv(A, PDF, 'application/pdf');
    await w.uploadMiniatura(A, 'p1', JPG, 'image/jpeg');
    expect(m.uploadFoto).toHaveBeenCalled();
    expect(m.uploadCv).toHaveBeenCalled();
    expect(m.uploadMiniatura).toHaveBeenCalled();
  });
  it('rechaza sin delegar si la firma no coincide', async () => {
    const m = mk();
    const w = conFirmaValidada(m);
    await expect(w.uploadFoto(A, new Uint8Array([1]), 'image/png')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    await expect(w.uploadCv(A, PNG, 'application/pdf')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    await expect(w.uploadMiniatura(A, 'p1', PDF, 'image/png')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    expect(m.uploadFoto).not.toHaveBeenCalled();
    expect(m.uploadCv).not.toHaveBeenCalled();
    expect(m.uploadMiniatura).not.toHaveBeenCalled();
  });
  it('removeMiniatura se delega tal cual', async () => {
    const m = mk();
    await conFirmaValidada(m).removeMiniatura(A, 'p1');
    expect(m.removeMiniatura).toHaveBeenCalledWith(A, 'p1');
  });
});

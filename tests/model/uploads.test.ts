import { describe, it, expect, vi } from 'vitest';
import { createUploadModel } from '../../src/model/uploads';
import { createMemoryStorage, ArchivoNoValidoError } from '../../src/model/storage';
import { FichaNoEncontradaError } from '../../src/model/student-profile';
import { ProyectoNoEncontradoError } from '../../src/model/project';
import type { Db } from '../../src/model/db';

const ALUMNO = { id: 'u1', rol: 'ALUMNO' as const };
const BYTES = new Uint8Array([1, 2, 3]);

function setup(opts: { student?: unknown[]; proyecto?: unknown[] } = {}) {
  const student = opts.student ?? [{ id: 's1' }];
  const proyecto = opts.proyecto ?? [{ id: 'p1', student_id: 's1', thumbnail_url: null }];
  const query = vi.fn(async (sql: string, _p?: unknown[]) => {
    if (/from "Student"/i.test(sql)) return student;
    if (/from "Project"/i.test(sql)) return proyecto;
    return [{ id: 'x', url: 'ok' }];
  });
  const tx = { query };
  const db = { query, transaction: async (fn: (t: unknown) => unknown) => fn(tx) } as unknown as Db;
  const record = vi.fn(async () => {});
  const storage = createMemoryStorage();
  return { model: createUploadModel(db, { record }, storage), query, record, storage };
}

describe('Uploads.foto y cv (ficha)', () => {
  it('foto: sube bajo <studentId>/foto, guarda la URL en foto_url y audita UPDATE', async () => {
    const { model, query, record, storage } = setup();
    await model.uploadFoto(ALUMNO, BYTES, 'image/png');
    expect(storage.files.get('foto/s1/foto')?.contentType).toBe('image/png');
    const upd = query.mock.calls.find((c) => /update "Student"/i.test(c[0]))!;
    expect(upd[0]).toMatch(/foto_url/);
    expect(upd[1]).toEqual(['memory://foto/s1/foto', 's1']);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ tabla: 'Student', idRegistro: 's1', operacion: 'UPDATE' }),
      expect.anything(),
    );
  });
  it('cv: PDF bajo <studentId>/cv y actualiza cv_url', async () => {
    const { model, query, storage } = setup();
    await model.uploadCv(ALUMNO, BYTES, 'application/pdf');
    expect(storage.files.has('cv/s1/cv')).toBe(true);
    expect(query.mock.calls.find((c) => /update "Student"/i.test(c[0]))![0]).toMatch(/cv_url/);
  });
  it('tipo no permitido (SVG, PDF como foto) o tamaño inválido => ArchivoNoValidoError sin tocar nada', async () => {
    const { model, query, storage } = setup();
    await expect(model.uploadFoto(ALUMNO, BYTES, 'image/svg+xml')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    await expect(model.uploadFoto(ALUMNO, BYTES, 'application/pdf')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    await expect(model.uploadCv(ALUMNO, new Uint8Array(), 'application/pdf')).rejects.toBeInstanceOf(ArchivoNoValidoError);
    expect(query).not.toHaveBeenCalled();
    expect(storage.files.size).toBe(0);
  });
  it('ADMIN/SOCIO o sin ficha => FichaNoEncontradaError y no se sube nada', async () => {
    const a = setup();
    await expect(a.model.uploadFoto({ id: 'x', rol: 'ADMIN' }, BYTES, 'image/png')).rejects.toBeInstanceOf(FichaNoEncontradaError);
    const b = setup({ student: [] });
    await expect(b.model.uploadCv(ALUMNO, BYTES, 'application/pdf')).rejects.toBeInstanceOf(FichaNoEncontradaError);
    expect(a.storage.files.size + b.storage.files.size).toBe(0);
  });
});

describe('Uploads.miniatura (proyecto)', () => {
  it('sube bajo <studentId>/<projectId>, actualiza thumbnail_url del proyecto propio y audita', async () => {
    const { model, query, record, storage } = setup();
    await model.uploadMiniatura(ALUMNO, 'p1', BYTES, 'image/webp');
    expect(storage.files.has('miniatura/s1/p1')).toBe(true);
    const upd = query.mock.calls.find((c) => /update "Project"/i.test(c[0]))!;
    expect(upd[1]).toEqual(['memory://miniatura/s1/p1', 'p1', 's1']);
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ tabla: 'Project', idRegistro: 'p1', operacion: 'UPDATE' }),
      expect.anything(),
    );
  });
  it('proyecto ajeno o inexistente => ProyectoNoEncontradoError y no se sube', async () => {
    const { model, storage } = setup({ proyecto: [] });
    await expect(model.uploadMiniatura(ALUMNO, 'p9', BYTES, 'image/png')).rejects.toBeInstanceOf(ProyectoNoEncontradoError);
    expect(storage.files.size).toBe(0);
  });
  it('tipo no válido => ArchivoNoValidoError', async () => {
    const { model } = setup();
    await expect(model.uploadMiniatura(ALUMNO, 'p1', BYTES, 'application/pdf')).rejects.toBeInstanceOf(ArchivoNoValidoError);
  });
  it('quitar miniatura: borra el fichero y pone thumbnail_url a null', async () => {
    const { model, query, storage } = setup();
    await model.uploadMiniatura(ALUMNO, 'p1', BYTES, 'image/png');
    await model.removeMiniatura(ALUMNO, 'p1');
    expect(storage.files.size).toBe(0);
    const ult = query.mock.calls.filter((c) => /update "Project"/i.test(c[0])).at(-1)!;
    expect(ult[0]).toMatch(/thumbnail_url = null/i);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { createUploadModel } from '../../src/model/uploads';
import { createMemoryStorage } from '../../src/model/storage';
import type { Db } from '../../src/model/db';

const ALUMNO = { id: 'u1', rol: 'ALUMNO' as const };

function setup(auditaFalla: boolean) {
  const query = vi.fn(async (sql: string) => {
    if (/from "Student"/i.test(sql)) return [{ id: 's1' }];
    if (/from "Project"/i.test(sql)) return [{ id: 'p1', student_id: 's1', thumbnail_url: 'memory://miniatura/s1/p1' }];
    return [];
  });
  const tx = { query };
  const db = { query, transaction: async (fn: (t: unknown) => unknown) => fn(tx) } as unknown as Db;
  const record = vi.fn(async () => {
    if (auditaFalla) throw new Error('fallo de auditoría');
  });
  const storage = createMemoryStorage();
  storage.files.set('miniatura/s1/p1', { bytes: new Uint8Array([1]), contentType: 'image/png' });
  return { model: createUploadModel(db, { record }, storage), storage };
}

describe('removeMiniatura: el fichero se borra después de confirmar la BD', () => {
  it('si falla la auditoría (rollback), el fichero sigue existiendo', async () => {
    const { model, storage } = setup(true);
    await expect(model.removeMiniatura(ALUMNO, 'p1')).rejects.toThrow('fallo de auditoría');
    expect(storage.files.has('miniatura/s1/p1')).toBe(true);
  });
  it('si todo va bien, el fichero se borra', async () => {
    const { model, storage } = setup(false);
    await model.removeMiniatura(ALUMNO, 'p1');
    expect(storage.files.size).toBe(0);
  });
});

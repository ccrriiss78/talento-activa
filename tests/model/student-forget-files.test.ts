import { describe, it, expect, vi } from 'vitest';
import { withFileCleanup } from '../../src/model/student-forget-files';
import { createMemoryStorage } from '../../src/model/storage';
import type { Db } from '../../src/model/db';

const ALUMNO = { id: 'u1', rol: 'ALUMNO' as const };
const ADMIN = { id: 'a1', rol: 'ADMIN' as const };

async function setup() {
  const storage = createMemoryStorage();
  await storage.put('foto', 's1/f.png', new Uint8Array([1]), 'image/png');
  await storage.put('cv', 's1/c.pdf', new Uint8Array([1]), 'application/pdf');
  await storage.put('miniatura', 's1/p1.png', new Uint8Array([1]), 'image/png');
  await storage.put('foto', 's2/f.png', new Uint8Array([1]), 'image/png');
  const query = vi.fn(async () => [{ id: 's1' }]);
  const db = { query } as unknown as Db;
  const inner = { forget: vi.fn(async () => {}) };
  return { storage, query, inner, forgetter: withFileCleanup(inner, db, storage) };
}

describe('withFileCleanup: el olvido borra también los ficheros', () => {
  it('el alumno: resuelve su Student por user_id, olvida y borra sus ficheros de los 3 buckets', async () => {
    const { storage, query, inner, forgetter } = await setup();
    await forgetter.forget(ALUMNO);
    expect((query.mock.calls[0] as unknown as [string, unknown[]])[1]).toEqual(['u1']);
    expect(inner.forget).toHaveBeenCalledWith(ALUMNO, undefined);
    expect([...storage.files.keys()]).toEqual(['foto/s2/f.png']);
  });

  it('el admin: usa el id indicado sin consultar la BD', async () => {
    const { storage, query, forgetter } = await setup();
    await forgetter.forget(ADMIN, 's1');
    expect(query).not.toHaveBeenCalled();
    expect([...storage.files.keys()]).toEqual(['foto/s2/f.png']);
  });

  it('si el olvido en BD falla, no se borra ningún fichero', async () => {
    const { storage, inner, forgetter } = await setup();
    inner.forget.mockRejectedValueOnce(new Error('boom'));
    await expect(forgetter.forget(ADMIN, 's1')).rejects.toThrow('boom');
    expect(storage.files.size).toBe(4);
  });

  it('si no existe la ficha, propaga el error del modelo y no toca ficheros', async () => {
    const { storage, query, inner, forgetter } = await setup();
    query.mockResolvedValueOnce([] as never);
    inner.forget.mockRejectedValueOnce(new Error('Ficha no encontrada'));
    await expect(forgetter.forget(ALUMNO)).rejects.toThrow('Ficha no encontrada');
    expect(storage.files.size).toBe(4);
  });
});

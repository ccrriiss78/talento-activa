import { describe, it, expect, vi } from 'vitest';
import { createCompanyModel } from '../../src/model/company';
import { createStudentModel } from '../../src/model/student';
import type { Db } from '../../src/model/db';

function setup(rows: unknown[]) {
  const query = vi.fn(async (..._a: unknown[]) => rows);
  const db = { query, transaction: async (fn: (t: unknown) => unknown) => fn({ query }) } as unknown as Db;
  const audit = { record: vi.fn(async () => {}) };
  return { db, query, audit };
}

describe('modelo Company.list (listado para el admin)', () => {
  it('devuelve las empresas ordenadas por nombre, sin auditar (lectura)', async () => {
    const rows = [{ id: 'c1', nombre: 'Acme', es_socia: true, contacto: null, created_by: 'a1' }];
    const { db, query, audit } = setup(rows);
    const model = createCompanyModel(db, audit, { createUser: vi.fn() } as never);
    expect(await model.list()).toEqual(rows);
    expect(query.mock.calls[0]![0]).toMatch(/from "Company"\s+order by nombre/i);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('modelo Student.list (listado para el admin)', () => {
  it('une con "User" para el email, sin exponer hash, y ordena por nombre', async () => {
    const rows = [{ id: 's1', user_id: 'u1', edition_id: 'e1', nombre: 'Ana', estado: 'activo', email: 'a@x.es' }];
    const { db, query, audit } = setup(rows);
    const model = createStudentModel(db, audit, { createUser: vi.fn() } as never);
    expect(await model.list()).toEqual(rows);
    const sql = query.mock.calls[0]![0] as string;
    expect(sql).toMatch(/join "User"/i);
    expect(sql).not.toMatch(/password|hash/i);
    expect(sql).toMatch(/order by .*nombre/i);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

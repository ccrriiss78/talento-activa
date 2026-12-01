import { describe, it, expect, vi } from 'vitest';
import { createStudentForgetModel } from '../../src/model/student-forget';
import type { Db } from '../../src/model/db';

const ADMIN = { id: 'a1', rol: 'ADMIN' as const };
const ST = { id: 's1', user_id: 'u1' };

function setup() {
  const query = vi.fn(async (sql: string, _p?: unknown[]) => {
    if (/^\s*select/i.test(sql)) return [ST];
    if (/^\s*delete from "Session" where user_id/i.test(sql)) return [{ id: 'ses1' }];
    if (/^\s*delete from "Email_verification_token" where user_id/i.test(sql)) return [{ id: 'tok1' }];
    if (/^\s*delete from "Reminder_state" where student_id/i.test(sql)) return [{ student_id: 's1' }];
    return [];
  });
  const db = { query, transaction: async (fn: (t: unknown) => unknown) => fn({ query }) } as unknown as Db;
  const record = vi.fn(async () => {});
  return { query, record, model: createStudentForgetModel(db, { record }) };
}
const entries = (r: ReturnType<typeof setup>['record']) => r.mock.calls.map((c) => (c as unknown as [Record<string, unknown>])[0]);

describe('StudentForget.forget: filas de User que caerían por cascada', () => {
  it('borra y audita Session y Email_verification_token solo con ids, antes de borrar el User', async () => {
    const { model, query, record } = setup();
    await model.forget(ADMIN, 's1');
    const e = entries(record);
    expect(e.find((x) => x.tabla === 'Session')).toMatchObject({
      operacion: 'DELETE', idRegistro: 'ses1', datosAnteriores: { id: 'ses1', user_id: 'u1' },
    });
    expect(e.find((x) => x.tabla === 'Email_verification_token')).toMatchObject({
      operacion: 'DELETE', idRegistro: 'tok1', datosAnteriores: { id: 'tok1', user_id: 'u1' },
    });
    for (const x of e) expect(JSON.stringify(x)).not.toMatch(/sha256/i);
    const sqlOrder = (re: RegExp) => query.mock.invocationCallOrder[query.mock.calls.findIndex((c) => re.test(c[0]))]!;
    const delUser = sqlOrder(/delete from "User"/i);
    expect(sqlOrder(/delete from "Session"/i)).toBeLessThan(delUser);
    expect(sqlOrder(/delete from "Email_verification_token"/i)).toBeLessThan(delUser);
    for (const o of record.mock.invocationCallOrder) expect(o).toBeLessThan(delUser);
  });

  it('audita Reminder_state con id_registro = student_id', async () => {
    const { model, record } = setup();
    await model.forget(ADMIN, 's1');
    expect(entries(record).find((x) => x.tabla === 'Reminder_state')).toMatchObject({ idRegistro: 's1' });
  });
});

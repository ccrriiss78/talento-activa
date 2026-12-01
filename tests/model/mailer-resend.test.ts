import { describe, it, expect, vi } from 'vitest';
import { createResendMailer, createMemoryMailer } from '../../src/model/mailer-resend';

const okFetch = () => vi.fn(async () => new Response('{"id":"1"}', { status: 200 }));

describe('Mailer Resend', () => {
  it('envía POST a la API de Resend con Bearer, from, to, subject y text', async () => {
    const f = okFetch();
    const m = createResendMailer({ apiKey: 'clave-secreta', from: 'App <no-reply@x.org>', fetch: f as unknown as typeof fetch });
    await m.send({ to: 'a@b.com', subject: 'Hola', text: 'cuerpo' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    const h = init.headers as Record<string, string>;
    expect(h.Authorization).toBe('Bearer clave-secreta');
    expect(h['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body as string)).toEqual({ from: 'App <no-reply@x.org>', to: ['a@b.com'], subject: 'Hola', text: 'cuerpo' });
  });

  it('lanza error sin filtrar la clave ni el cuerpo del mensaje si Resend falla', async () => {
    const f = vi.fn(async () => new Response('{"message":"clave-secreta inválida"}', { status: 403 }));
    const m = createResendMailer({ apiKey: 'clave-secreta', from: 'x@y.org', fetch: f as unknown as typeof fetch });
    const err = await m.send({ to: 'a@b.com', subject: 's', text: 't' }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain('403');
    expect((err as Error).message).not.toContain('clave-secreta');
  });
});

describe('Mailer en memoria (doble)', () => {
  it('guarda los mensajes enviados', async () => {
    const m = createMemoryMailer();
    await m.send({ to: 'a@b.com', subject: 's', text: 't' });
    expect(m.sent).toEqual([{ to: 'a@b.com', subject: 's', text: 't' }]);
  });
});

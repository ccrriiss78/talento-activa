import type { Mailer } from './verification-mailer';

export interface ResendMailerOptions {
  /** Clave de API de Resend (de entorno; nunca en el repo ni en mensajes de error). */
  apiKey: string;
  /** Remitente verificado en Resend (de entorno). */
  from: string;
  fetch?: typeof fetch;
}

/** Implementación de `Mailer` sobre la API REST de Resend. */
export function createResendMailer(opts: ResendMailerOptions): Mailer {
  const doFetch = opts.fetch ?? fetch;
  return {
    async send(msg) {
      const r = await doFetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: opts.from, to: [msg.to], subject: msg.subject, text: msg.text }),
      });
      if (!r.ok) throw new Error(`Resend: fallo al enviar el email (HTTP ${r.status})`);
    },
  };
}

export interface MemoryMailer extends Mailer {
  sent: { to: string; subject: string; text: string }[];
}

/** Doble en memoria para test y desarrollo. */
export function createMemoryMailer(): MemoryMailer {
  const sent: MemoryMailer['sent'] = [];
  return {
    sent,
    async send(msg) {
      sent.push({ ...msg });
    },
  };
}

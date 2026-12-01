import { existsSync } from 'node:fs';
import { envFileFor } from '../model/config';

/** Carga `.env` (producción) o `.env.local` (desarrollo) si existe; las variables ya definidas mandan. */
export function cargarEntorno(): void {
  const file = envFileFor(process.env.NODE_ENV);
  if (existsSync(file)) process.loadEnvFile(file);
}

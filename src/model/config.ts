export interface Config {
  databaseUrl: string;
  port: number;
  production: boolean;
  /** URL pública de la app, sin barra final (para enlaces de los emails). */
  baseUrl: string;
}

/** Fichero de entorno: `.env` en producción y `.env.local` en desarrollo (ambos fuera de git). */
export function envFileFor(nodeEnv: string | undefined): string {
  return nodeEnv === 'production' ? '.env' : '.env.local';
}

/** Configuración desde variables de entorno; nunca se incrusta ningún secreto. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Falta la variable de entorno DATABASE_URL');
  const port = env.PORT === undefined || env.PORT === '' ? 3000 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT no es un puerto válido');
  const baseUrl = (env.APP_BASE_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  return { databaseUrl, port, production: env.NODE_ENV === 'production', baseUrl };
}

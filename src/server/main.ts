import { serve } from '@hono/node-server';
import { loadConfig } from '../model/config';
import { createDb } from '../model/db';
import { composeApp } from './compose';
import { cargarEntorno } from './env';
import { montarEstaticos } from './estaticos';
import { mailerFromEnv } from './mailer-env';
import { storageFromEnv } from './storage-env';

cargarEntorno();
const config = loadConfig(process.env);
const db = createDb({ env: process.env });

const mailer = mailerFromEnv(process.env, config.production);

const app = composeApp({ db, mailer, storage: storageFromEnv(process.env, config.production), config });
// SPA compilada (`npm run build:view`) en el mismo origen que la API.
montarEstaticos(app, process.env.VIEW_DIR ?? 'dist/view');
const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Servidor escuchando en el puerto ${info.port}`);
});

const parar = () => server.close(() => void db.close().finally(() => process.exit(0)));
process.on('SIGINT', parar);
process.on('SIGTERM', parar);

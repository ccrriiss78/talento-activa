// Uso: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run crear-admin
import { crearAdmin } from '../src/model/admin-bootstrap';
import { createDb } from '../src/model/db';
import { cargarEntorno } from '../src/server/env';

cargarEntorno();
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (!email || !password) {
  console.error('Faltan ADMIN_EMAIL y/o ADMIN_PASSWORD (la contraseña no se acepta por argumentos).');
  process.exit(1);
}
const db = createDb({ env: process.env });
try {
  const u = await crearAdmin(db, email, password);
  console.log(`ADMIN creado (id=${u.id})`);
} catch (e) {
  console.error(e instanceof Error ? e.message : 'Error al crear el admin');
  process.exitCode = 1;
} finally {
  await db.close();
}

import { createMemoryStorage, type Storage } from '../model/storage';
import { createSupabaseStorage } from '../model/storage-supabase';

/** Supabase Storage si hay configuración; si no, el doble en memoria (desarrollo/test); en producción la configuración es obligatoria. */
export function storageFromEnv(env: Record<string, string | undefined>, production = false): Storage {
  const url = env.SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url && !serviceKey && !production) return createMemoryStorage();
  if (!url) throw new Error('Falta la variable de entorno SUPABASE_URL');
  if (!serviceKey) throw new Error('Falta la variable de entorno SUPABASE_SERVICE_ROLE_KEY');
  return createSupabaseStorage({ url, serviceKey });
}

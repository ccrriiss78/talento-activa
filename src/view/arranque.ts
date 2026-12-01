import { ApiError, type ApiClient } from './api-client';
import { renderLayout, type Rol } from './layout';

/** Resuelve la sesión con `GET /api/me` y pinta el layout según el rol. */
export async function arrancar(raiz: HTMLElement, { api, ruta }: { api: Pick<ApiClient, 'get'>; ruta: string }) {
  let rol: Rol | null = null;
  let fallo: string | null = null;
  try {
    rol = (await api.get<{ rol: Rol }>('/me')).rol;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) fallo = e instanceof ApiError ? e.message : 'Error inesperado';
  }
  const main = renderLayout(raiz, { rol, ruta });
  if (fallo) {
    const aviso = raiz.ownerDocument.createElement('p');
    aviso.className = 'mensaje error';
    aviso.setAttribute('role', 'alert');
    aviso.textContent = fallo;
    main.append(aviso);
  }
}

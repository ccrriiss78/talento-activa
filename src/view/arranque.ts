import { ApiError, type ApiClient } from './api-client';
import { renderLayout, type Rol } from './layout';
import { renderAdmin } from './admin';
import { renderAlumno } from './alumno';
import { renderMisProyectos } from './alumno-extras';
import { destinoPorRol, renderLogin, renderLogout, renderVerificarEmail, type Navegar } from './acceso';

/** Resuelve la sesión con `GET /api/me` y pinta el layout según el rol. */
export async function arrancar(
  raiz: HTMLElement,
  {
    api,
    ruta,
    busqueda = '',
    navegar = (url) => window.location.assign(url),
  }: { api: Pick<ApiClient, 'get' | 'post' | 'patch' | 'put' | 'delete'>; ruta: string; busqueda?: string; navegar?: Navegar },
) {
  let rol: Rol | null = null;
  let fallo: string | null = null;
  try {
    rol = (await api.get<{ rol: Rol }>('/me')).rol;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) fallo = e instanceof ApiError ? e.message : 'Error inesperado';
  }
  if (rol && ruta === '/login') return navegar(destinoPorRol(rol));
  const main = renderLayout(raiz, { rol, ruta });
  if (rol) renderLogout(raiz.querySelector('header nav') as HTMLElement, { api, navegar });
  if (fallo) {
    const aviso = raiz.ownerDocument.createElement('p');
    aviso.className = 'mensaje error';
    aviso.setAttribute('role', 'alert');
    aviso.textContent = fallo;
    main.append(aviso);
  }
  if (ruta === '/login') renderLogin(main, { api, navegar });
  else if (ruta === '/verificar-email') {
    await renderVerificarEmail(main, { api, token: new URLSearchParams(busqueda).get('token') });
  }
  else if (ruta === '/admin' && rol === 'ADMIN') await renderAdmin(main, { api });
  else if (ruta === '/mi-ficha' && rol === 'ALUMNO') await renderAlumno(main, { api, navegar });
  else if (ruta === '/mis-proyectos' && rol === 'ALUMNO') await renderMisProyectos(main, { api });
}

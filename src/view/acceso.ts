import { ApiError, type ApiClient } from './api-client';
import type { Rol } from './layout';

export type Navegar = (url: string) => void;

export function destinoPorRol(rol: Rol): string {
  return rol === 'ADMIN' ? '/admin' : rol === 'SOCIO' ? '/ediciones' : '/mi-ficha';
}

const mensajeDe = (e: unknown) => (e instanceof ApiError ? e.message : 'Error inesperado');

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, clase?: string, texto?: string) {
  const e = doc.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function aviso(doc: Document, clase: 'error' | 'exito', texto: string) {
  const p = el(doc, 'p', `mensaje ${clase}`, texto);
  if (clase === 'error') p.setAttribute('role', 'alert');
  else p.setAttribute('role', 'status');
  return p;
}

function campo(doc: Document, id: string, name: string, tipo: string, etiqueta: string, auto: string) {
  const label = el(doc, 'label', undefined, etiqueta);
  label.setAttribute('for', id);
  const input = el(doc, 'input');
  input.id = id;
  input.name = name;
  input.type = tipo;
  input.required = true;
  input.setAttribute('autocomplete', auto);
  return [label, input];
}

/** Formulario de acceso. El token de sesión solo viaja en la cookie HttpOnly: aquí no se lee ni se guarda. */
export function renderLogin(main: HTMLElement, { api, navegar }: { api: Pick<ApiClient, 'post'>; navegar: Navegar }) {
  const doc = main.ownerDocument;
  const form = el(doc, 'form', 'formulario');
  const [le, ie] = campo(doc, 'login-email', 'email', 'email', 'Correo electrónico', 'username');
  const [lp, ip] = campo(doc, 'login-password', 'password', 'password', 'Contraseña', 'current-password');
  const boton = el(doc, 'button', undefined, 'Acceder');
  boton.type = 'submit';
  const zona = el(doc, 'div');
  form.append(le!, ie!, lp!, ip!, boton);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    zona.replaceChildren();
    boton.disabled = true;
    try {
      const user = await api.post<{ rol: Rol }>('/auth/login', {
        email: (ie as HTMLInputElement).value,
        password: (ip as HTMLInputElement).value,
      });
      navegar(destinoPorRol(user.rol));
    } catch (e) {
      (ip as HTMLInputElement).value = '';
      zona.append(aviso(doc, 'error', mensajeDe(e)));
    } finally {
      boton.disabled = false;
    }
  });

  main.replaceChildren(el(doc, 'h1', undefined, 'Acceder'), zona, form);
}

/** Consume el token de un solo uso del enlace del email. */
export async function renderVerificarEmail(
  main: HTMLElement,
  { api, token }: { api: Pick<ApiClient, 'post'>; token: string | null },
) {
  const doc = main.ownerDocument;
  const titulo = el(doc, 'h1', undefined, 'Verificación de email');
  main.replaceChildren(titulo);
  if (!token) {
    main.append(aviso(doc, 'error', 'Falta el enlace de verificación'));
    return;
  }
  try {
    await api.post('/auth/verify-email', { token });
    const enlace = el(doc, 'a', undefined, 'Acceder');
    enlace.setAttribute('href', '/login');
    main.append(aviso(doc, 'exito', 'Email verificado. Ya puedes acceder.'), enlace);
  } catch (e) {
    main.append(aviso(doc, 'error', mensajeDe(e)));
  }
}

/** Botón "Salir" en la navegación. */
export function renderLogout(nav: HTMLElement, { api, navegar }: { api: Pick<ApiClient, 'post'>; navegar: Navegar }) {
  const boton = el(nav.ownerDocument, 'button', 'enlace', 'Salir');
  boton.type = 'button';
  boton.addEventListener('click', async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      navegar('/login');
    }
  });
  nav.append(boton);
}

import { ApiError, type ApiClient } from './api-client';

type Api = Pick<ApiClient, 'get' | 'post' | 'patch' | 'put' | 'delete'>;

interface Edicion { id: string; nombre: string; anio: number; estado: 'abierta' | 'cerrada' }
interface Empresa { id: string; nombre: string; es_socia: boolean; contacto: string | null }
interface Alumno { id: string; nombre: string; email: string; edition_id: string; estado: 'activo' | 'inactivo' }

const mensajeDe = (e: unknown) => (e instanceof ApiError ? e.message : 'Error inesperado');

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, clase?: string, texto?: string) {
  const e = doc.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function tabla(doc: Document, titulo: string, columnas: string[], filas: (HTMLElement | string)[][]) {
  const sec = el(doc, 'section');
  sec.append(el(doc, 'h2', undefined, titulo));
  const t = el(doc, 'table');
  const cab = el(doc, 'tr');
  for (const c of columnas) {
    const th = el(doc, 'th', undefined, c);
    th.setAttribute('scope', 'col');
    cab.append(th);
  }
  const thead = el(doc, 'thead');
  thead.append(cab);
  t.append(thead);
  const cuerpo = el(doc, 'tbody');
  for (const fila of filas) {
    const tr = el(doc, 'tr');
    for (const celda of fila) tr.append(typeof celda === 'string' ? el(doc, 'td', undefined, celda) : celda);
    cuerpo.append(tr);
  }
  t.append(cuerpo);
  sec.append(t);
  return sec;
}

/** Panel de administración: listados de ediciones, empresas y alumnos con sus acciones. */
export async function renderAdmin(
  main: HTMLElement,
  { api, confirm = (m) => window.confirm(m) }: { api: Api; confirm?: (mensaje: string) => boolean },
) {
  const doc = main.ownerDocument;

  async function pintar(error?: string) {
    let datos: [Edicion[], Empresa[], Alumno[]];
    try {
      datos = await Promise.all([
        api.get<Edicion[]>('/editions'),
        api.get<Empresa[]>('/companies'),
        api.get<Alumno[]>('/students'),
      ]);
    } catch (e) {
      main.replaceChildren(el(doc, 'h1', undefined, 'Administración'), aviso(mensajeDe(e)));
      return;
    }
    const [ediciones, empresas, alumnos] = datos;
    const boton = (texto: string, accion: () => Promise<unknown>) => {
      const td = el(doc, 'td');
      const b = el(doc, 'button', undefined, texto);
      b.type = 'button';
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await accion();
          await pintar();
        } catch (e) {
          b.disabled = false;
          await pintar(mensajeDe(e));
        }
      });
      td.append(b);
      return td;
    };
    const nombreEdicion = new Map(ediciones.map((e) => [e.id, e.nombre]));
    main.replaceChildren(
      el(doc, 'h1', undefined, 'Administración'),
      ...(error ? [aviso(error)] : []),
      tabla(doc, 'Ediciones', ['Nombre', 'Año', 'Estado', 'Acciones'], ediciones.map((e) => [
        e.nombre,
        String(e.anio),
        e.estado,
        e.estado === 'abierta' ? boton('Cerrar edición', () => api.post(`/editions/${e.id}/close`)) : el(doc, 'td'),
      ])),
      tabla(doc, 'Empresas', ['Nombre', 'Contacto', 'Socia', 'Acciones'], empresas.map((c) => [
        c.nombre,
        c.contacto ?? '—',
        c.es_socia ? 'Sí' : 'No',
        boton(c.es_socia ? 'Quitar socia' : 'Marcar socia', () =>
          api.patch(`/companies/${c.id}/socia`, { es_socia: !c.es_socia })),
      ])),
      tabla(doc, 'Alumnos', ['Nombre', 'Email', 'Edición', 'Estado', 'Acciones'], alumnos.map((a) => [
        a.nombre,
        a.email,
        nombreEdicion.get(a.edition_id) ?? '—',
        a.estado,
        boton(a.estado === 'activo' ? 'Inactivar' : 'Activar', () =>
          api.put(`/students/${a.id}/estado`, { estado: a.estado === 'activo' ? 'inactivo' : 'activo' })),
        boton('Borrar alumno', async () => {
          if (!confirm(`¿Borrar definitivamente los datos de ${a.nombre}? Esta acción no se puede deshacer.`)) return;
          await api.delete(`/students/${a.id}`);
        }),
      ])),
    );
  }

  function aviso(texto: string) {
    const p = el(doc, 'p', 'mensaje error', texto);
    p.setAttribute('role', 'alert');
    return p;
  }

  await pintar();
}

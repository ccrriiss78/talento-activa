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

interface CampoForm { name: string; etiqueta: string; tipo: string; opciones?: [string, string][] }

function formularioAlta(
  doc: Document,
  alta: string,
  titulo: string,
  campos: CampoForm[],
  enviar: (valores: Record<string, string>) => Promise<unknown>,
  recargar: (error?: string) => Promise<void>,
) {
  const form = el(doc, 'form', 'formulario');
  form.dataset.alta = alta;
  form.append(el(doc, 'h3', undefined, titulo));
  for (const c of campos) {
    const id = `alta-${alta}-${c.name}`;
    const label = el(doc, 'label', undefined, c.etiqueta);
    label.setAttribute('for', id);
    let campo: HTMLInputElement | HTMLSelectElement;
    if (c.opciones) {
      campo = el(doc, 'select');
      for (const [v, t] of c.opciones) {
        const o = el(doc, 'option', undefined, t);
        o.value = v;
        campo.append(o);
      }
    } else {
      campo = el(doc, 'input');
      campo.type = c.tipo;
      if (c.tipo === 'password') campo.setAttribute('autocomplete', 'new-password');
    }
    campo.id = id;
    campo.name = c.name;
    campo.required = true;
    form.append(label, campo);
  }
  const b = el(doc, 'button', undefined, 'Crear');
  b.type = 'submit';
  form.append(b);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const valores: Record<string, string> = {};
    for (const c of campos) valores[c.name] = (form.elements.namedItem(c.name) as HTMLInputElement).value;
    b.disabled = true;
    try {
      await enviar(valores);
      await recargar();
    } catch (e) {
      await recargar(mensajeDe(e));
    }
  });
  return form;
}

/** Panel de administración: listados de ediciones, empresas y alumnos con sus acciones. */
export async function renderAdmin(
  main: HTMLElement,
  {
    api,
    confirm = (m) => window.confirm(m),
    pedir = (m, valor) => window.prompt(m, valor),
  }: { api: Api; confirm?: (mensaje: string) => boolean; pedir?: (mensaje: string, valor: string) => string | null },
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
    const accionesEdicion = (e: Edicion) => {
      const td = el(doc, 'td');
      if (e.estado !== 'abierta') return td;
      const cerrar = boton('Cerrar edición', () => api.post(`/editions/${e.id}/close`));
      const editar = boton('Editar nombre', async () => {
        const nombre = pedir('Nuevo nombre de la edición', e.nombre)?.trim();
        if (nombre) await api.patch(`/editions/${e.id}`, { nombre });
      });
      td.append(...editar.childNodes, ...cerrar.childNodes);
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
        accionesEdicion(e),
      ])),
      formularioAlta(doc, 'edicion', 'Nueva edición', [
        { name: 'nombre', etiqueta: 'Nombre', tipo: 'text' },
        { name: 'anio', etiqueta: 'Año', tipo: 'number' },
      ], (v) => api.post('/editions', { nombre: v.nombre, anio: Number(v.anio) }), pintar),
      tabla(doc, 'Empresas', ['Nombre', 'Contacto', 'Socia', 'Acciones'], empresas.map((c) => [
        c.nombre,
        c.contacto ?? '—',
        c.es_socia ? 'Sí' : 'No',
        boton(c.es_socia ? 'Quitar socia' : 'Marcar socia', () =>
          api.patch(`/companies/${c.id}/socia`, { es_socia: !c.es_socia })),
      ])),
      formularioAlta(doc, 'empresa', 'Nueva empresa', [
        { name: 'nombre', etiqueta: 'Nombre de la empresa', tipo: 'text' },
        { name: 'email', etiqueta: 'Correo electrónico', tipo: 'email' },
        { name: 'password', etiqueta: 'Contraseña inicial (12–256 caracteres)', tipo: 'password' },
      ], (v) => api.post('/companies', v), pintar),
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
      formularioAlta(doc, 'alumno', 'Nuevo alumno', [
        { name: 'nombre', etiqueta: 'Nombre', tipo: 'text' },
        { name: 'email', etiqueta: 'Correo electrónico', tipo: 'email' },
        { name: 'password', etiqueta: 'Contraseña inicial (12–256 caracteres)', tipo: 'password' },
        { name: 'edition_id', etiqueta: 'Edición', tipo: 'select', opciones: ediciones.map((e) => [e.id, e.nombre]) },
      ], (v) => api.post('/students', v), pintar),
    );
  }

  function aviso(texto: string) {
    const p = el(doc, 'p', 'mensaje error', texto);
    p.setAttribute('role', 'alert');
    return p;
  }

  await pintar();
}

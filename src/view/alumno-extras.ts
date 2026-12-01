import { ApiError, type ApiClient } from './api-client';

type Api = Pick<ApiClient, 'get' | 'post' | 'patch' | 'put' | 'delete'> & Partial<Pick<ApiClient, 'upload'>>;

interface Proyecto {
  id: string;
  titulo: string;
  descripcion: string | null;
  url: string;
  thumbnail_url: string | null;
}
interface Elemento {
  id: string;
  nombre: string;
  nivel?: string | null;
}

const mensajeDe = (e: unknown) => (e instanceof ApiError ? e.message : 'Error inesperado');

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, clase?: string, texto?: string) {
  const e = doc.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

const NIVELES_SKILL = ['basico', 'medio', 'avanzado'];
const NIVELES_IDIOMA = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'nativo'];
const TAXONOMIAS = [
  { ruta: 'skills', data: 'skill', titulo: 'Mis skills', niveles: NIVELES_SKILL },
  { ruta: 'languages', data: 'idioma', titulo: 'Mis idiomas', niveles: NIVELES_IDIOMA },
] as const;

const lista = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Proyectos, skills e idiomas propios del alumno. */
export async function renderMisProyectos(
  main: HTMLElement,
  { api, confirm = (m) => window.confirm(m) }: { api: Api; confirm?: (mensaje: string) => boolean },
) {
  const doc = main.ownerDocument;
  let editando: string | null = null;

  const mensaje = (clase: 'error' | 'exito', texto: string) => {
    const p = el(doc, 'p', `mensaje ${clase}`, texto);
    p.setAttribute('role', clase === 'error' ? 'alert' : 'status');
    return p;
  };

  const boton = (texto: string, clase: string | undefined, fn: () => Promise<string | void>) => {
    const b = el(doc, 'button', clase, texto);
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const ok = await fn();
        if (ok) await pintar(mensaje('exito', ok));
      } catch (e) {
        await pintar(mensaje('error', mensajeDe(e)));
      }
    });
    return b;
  };

  async function pintar(aviso?: HTMLElement) {
    let proyectos: Proyecto[];
    let datos: { propios: Elemento[]; catalogo: Elemento[] }[];
    try {
      proyectos = lista<Proyecto>(await api.get('/students/me/projects'));
      datos = await Promise.all(
        TAXONOMIAS.map(async (t) => ({
          propios: lista<Elemento>(await api.get(`/students/me/${t.ruta}`)),
          catalogo: lista<Elemento>(await api.get(`/catalog/${t.ruta}`)),
        })),
      );
    } catch (e) {
      main.replaceChildren(el(doc, 'h1', undefined, 'Mis proyectos'), mensaje('error', mensajeDe(e)));
      return;
    }

    const actual = proyectos.find((p) => p.id === editando);
    const form = el(doc, 'form', 'formulario');
    form.dataset.form = 'proyecto';
    form.append(el(doc, 'h2', undefined, actual ? 'Editar proyecto' : 'Añadir proyecto'));
    const campos = [
      ['titulo', 'Título', 'text'],
      ['descripcion', 'Descripción', 'text'],
      ['url', 'Enlace al proyecto (https://…)', 'url'],
      ['thumbnail_url', 'Enlace a la miniatura', 'url'],
    ] as const;
    for (const [name, etiqueta, tipo] of campos) {
      const input = el(doc, 'input');
      input.type = tipo;
      input.id = `proyecto-${name}`;
      input.name = name;
      input.value = actual?.[name] ?? '';
      const l = el(doc, 'label', undefined, etiqueta);
      l.setAttribute('for', input.id);
      form.append(l, input);
    }
    const guardar = el(doc, 'button', undefined, actual ? 'Guardar proyecto' : 'Añadir proyecto');
    guardar.type = 'submit';
    form.append(guardar);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const cuerpo: Record<string, string | null> = {};
      for (const [name] of campos) {
        const v = (form.elements.namedItem(name) as HTMLInputElement).value.trim();
        cuerpo[name] = v === '' ? null : v;
      }
      guardar.disabled = true;
      try {
        if (actual) await api.put(`/students/me/projects/${actual.id}`, cuerpo);
        else await api.post('/students/me/projects', cuerpo);
        editando = null;
        await pintar(mensaje('exito', 'Proyecto guardado'));
      } catch (e) {
        await pintar(mensaje('error', mensajeDe(e)));
      }
    });

    const seccionProyectos = el(doc, 'section');
    seccionProyectos.append(el(doc, 'h2', undefined, 'Proyectos'));
    if (proyectos.length === 0) seccionProyectos.append(el(doc, 'p', 'ayuda', 'Aún no has añadido proyectos.'));
    for (const p of proyectos) {
      const item = el(doc, 'article', 'tarjeta');
      item.dataset.proyecto = p.id;
      item.append(el(doc, 'h3', undefined, p.titulo));
      if (p.descripcion) item.append(el(doc, 'p', undefined, p.descripcion));
      const enlace = el(doc, 'a', undefined, p.url);
      enlace.href = p.url;
      enlace.rel = 'noopener noreferrer';
      item.append(enlace);
      if (p.thumbnail_url) {
        const img = el(doc, 'img');
        img.src = p.thumbnail_url;
        img.alt = `Miniatura de ${p.titulo}`;
        item.append(img);
      }
      const subida = api.upload;
      if (subida) {
        const input = el(doc, 'input');
        input.type = 'file';
        input.id = `miniatura-${p.id}`;
        input.accept = 'image/png,image/jpeg,image/webp';
        input.addEventListener('change', async () => {
          const f = input.files?.[0];
          if (!f) return;
          input.disabled = true;
          try {
            await subida(`/students/me/projects/${p.id}/thumbnail`, f);
            await pintar(mensaje('exito', 'Miniatura subida'));
          } catch (e) {
            await pintar(mensaje('error', mensajeDe(e)));
          }
        });
        const l = el(doc, 'label', undefined, 'Subir miniatura (PNG, JPG o WebP)');
        l.setAttribute('for', input.id);
        item.append(l, input);
        if (p.thumbnail_url) {
          item.append(
            boton('Quitar miniatura', undefined, async () => {
              await api.delete(`/students/me/projects/${p.id}/thumbnail`);
              return 'Miniatura quitada';
            }),
          );
        }
      }
      const editar = el(doc, 'button', undefined, 'Editar');
      editar.type = 'button';
      editar.addEventListener('click', () => {
        editando = p.id;
        void pintar();
      });
      item.append(
        editar,
        boton('Borrar', 'destructivo', async () => {
          if (!confirm(`¿Borrar el proyecto «${p.titulo}»?`)) return;
          await api.delete(`/students/me/projects/${p.id}`);
          return 'Proyecto borrado';
        }),
      );
      seccionProyectos.append(item);
    }

    const secciones = TAXONOMIAS.map((t, i) => {
      const { propios, catalogo } = datos[i]!;
      const sec = el(doc, 'section');
      sec.dataset.seccion = t.data;
      sec.append(el(doc, 'h2', undefined, t.titulo));
      const ul = el(doc, 'ul');
      for (const e of propios) {
        const li = el(doc, 'li', undefined, `${e.nombre}${e.nivel ? ` (${e.nivel})` : ''} `);
        li.append(
          boton('Quitar', 'destructivo', async () => {
            await api.delete(`/students/me/${t.ruta}/${e.id}`);
            return `${e.nombre} eliminado`;
          }),
        );
        ul.append(li);
      }
      sec.append(ul);
      const ya = new Set(propios.map((e) => e.id));
      const disponibles = catalogo.filter((e) => !ya.has(e.id));
      if (disponibles.length > 0) {
        const f = el(doc, 'form', 'formulario');
        const sel = el(doc, 'select');
        sel.name = 'elemento';
        sel.setAttribute('aria-label', `Elegir de ${t.titulo.toLowerCase()}`);
        for (const e of disponibles) {
          const o = el(doc, 'option', undefined, e.nombre);
          o.value = e.id;
          sel.append(o);
        }
        const niv = el(doc, 'select');
        niv.name = 'nivel';
        niv.setAttribute('aria-label', 'Nivel');
        for (const n of t.niveles) {
          const o = el(doc, 'option', undefined, n);
          o.value = n;
          niv.append(o);
        }
        const add = el(doc, 'button', undefined, 'Añadir');
        add.type = 'submit';
        f.append(sel, niv, add);
        f.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          add.disabled = true;
          try {
            await api.put(`/students/me/${t.ruta}/${sel.value}`, { nivel: niv.value });
            await pintar(mensaje('exito', 'Añadido'));
          } catch (e) {
            await pintar(mensaje('error', mensajeDe(e)));
          }
        });
        sec.append(f);
      }
      return sec;
    });

    main.replaceChildren(el(doc, 'h1', undefined, 'Mis proyectos'), ...(aviso ? [aviso] : []), seccionProyectos, form, ...secciones);
  }

  await pintar();
}

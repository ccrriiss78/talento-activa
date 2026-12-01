import { ApiError, type ApiClient } from './api-client';
import type { Navegar } from './acceso';

type Api = Pick<ApiClient, 'get' | 'post' | 'patch' | 'put' | 'delete'> & Partial<Pick<ApiClient, 'upload'>>;

interface Ficha {
  nombre: string;
  foto_url: string | null;
  bio: string | null;
  ubicacion: string | null;
  disponibilidad_traslado: boolean;
  modalidad: string | null;
  estado_laboral: string | null;
  cv_url: string | null;
  linkedin: string | null;
  github: string | null;
  estado: 'activo' | 'inactivo';
  privacy: Record<string, boolean>;
}

const mensajeDe = (e: unknown) => (e instanceof ApiError ? e.message : 'Error inesperado');

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, clase?: string, texto?: string) {
  const e = doc.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

type Tipo = 'texto' | 'area' | 'url' | 'bool' | { opciones: [string, string][] };
/** Campos de la ficha; `privado` = su visibilidad la controla el alumno (todos menos el nombre). */
const CAMPOS: { name: keyof Ficha; etiqueta: string; tipo: Tipo; privado: boolean }[] = [
  { name: 'nombre', etiqueta: 'Nombre', tipo: 'texto', privado: false },
  { name: 'bio', etiqueta: 'Sobre mí', tipo: 'area', privado: true },
  { name: 'ubicacion', etiqueta: 'Ubicación', tipo: 'texto', privado: true },
  { name: 'disponibilidad_traslado', etiqueta: 'Disponible para trasladarme', tipo: 'bool', privado: true },
  { name: 'modalidad', etiqueta: 'Modalidad de trabajo', tipo: { opciones: [['', 'Sin indicar'], ['remoto', 'Remoto'], ['presencial', 'Presencial'], ['hibrido', 'Híbrido']] }, privado: true },
  { name: 'estado_laboral', etiqueta: 'Situación laboral', tipo: { opciones: [['', 'Sin indicar'], ['buscando', 'Buscando empleo'], ['trabajando', 'Trabajando']] }, privado: true },
  { name: 'foto_url', etiqueta: 'Enlace a mi foto', tipo: 'url', privado: true },
  { name: 'cv_url', etiqueta: 'Enlace a mi CV', tipo: 'url', privado: true },
  { name: 'linkedin', etiqueta: 'LinkedIn', tipo: 'url', privado: true },
  { name: 'github', etiqueta: 'GitHub', tipo: 'url', privado: true },
];

/** Área del alumno: ficha con privacidad por campo, consentimiento, estado y borrado de datos. */
export async function renderAlumno(
  main: HTMLElement,
  {
    api,
    confirm = (m) => window.confirm(m),
    navegar = (url) => window.location.assign(url),
  }: { api: Api; confirm?: (mensaje: string) => boolean; navegar?: Navegar },
) {
  const doc = main.ownerDocument;

  const mensaje = (clase: 'error' | 'exito', texto: string) => {
    const p = el(doc, 'p', `mensaje ${clase}`, texto);
    p.setAttribute('role', clase === 'error' ? 'alert' : 'status');
    return p;
  };

  async function pintar(aviso?: HTMLElement) {
    let ficha: Ficha;
    try {
      ficha = await api.get<Ficha>('/students/me');
    } catch (e) {
      main.replaceChildren(el(doc, 'h1', undefined, 'Mi ficha'), mensaje('error', mensajeDe(e)));
      return;
    }

    const accion = (texto: string, clase: string | undefined, fn: () => Promise<string | void>) => {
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

    const form = el(doc, 'form', 'formulario');
    form.dataset.form = 'ficha';
    form.append(el(doc, 'h2', undefined, 'Mis datos'));
    form.append(el(doc, 'p', 'ayuda', 'Marca «Visible para empresas» solo en lo que quieras que vean. El nombre siempre es visible.'));
    for (const c of CAMPOS) {
      const id = `ficha-${c.name}`;
      const label = el(doc, 'label', undefined, c.etiqueta);
      label.setAttribute('for', id);
      let campo: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      const valor = ficha[c.name];
      if (c.tipo === 'area') {
        campo = el(doc, 'textarea');
        campo.value = (valor as string | null) ?? '';
      } else if (c.tipo === 'bool') {
        campo = el(doc, 'input');
        campo.type = 'checkbox';
        campo.checked = Boolean(valor);
      } else if (typeof c.tipo === 'object') {
        campo = el(doc, 'select');
        for (const [v, t] of c.tipo.opciones) {
          const o = el(doc, 'option', undefined, t);
          o.value = v;
          campo.append(o);
        }
        campo.value = (valor as string | null) ?? '';
      } else {
        campo = el(doc, 'input');
        campo.type = c.tipo === 'url' ? 'url' : 'text';
        campo.value = (valor as string | null) ?? '';
      }
      campo.id = id;
      campo.name = c.name;
      form.append(label, campo);
      if (c.privado) {
        const pid = `privacy-${c.name}`;
        const sw = el(doc, 'input');
        sw.type = 'checkbox';
        sw.id = pid;
        sw.name = pid;
        sw.checked = ficha.privacy?.[c.name] === true;
        const l = el(doc, 'label', 'privacidad', `Visible para empresas: ${c.etiqueta}`);
        l.setAttribute('for', pid);
        form.append(sw, l);
      }
    }
    const guardar = el(doc, 'button', undefined, 'Guardar cambios');
    guardar.type = 'submit';
    form.append(guardar);
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const cuerpo: Record<string, unknown> = {};
      const privacy: Record<string, boolean> = {};
      for (const c of CAMPOS) {
        const campo = form.elements.namedItem(c.name) as HTMLInputElement;
        cuerpo[c.name] = c.tipo === 'bool' ? campo.checked : campo.value.trim() === '' ? null : campo.value.trim();
        if (c.privado) privacy[c.name] = (form.elements.namedItem(`privacy-${c.name}`) as HTMLInputElement).checked;
      }
      cuerpo.nombre = (cuerpo.nombre as string | null) ?? ficha.nombre;
      cuerpo.privacy = privacy;
      guardar.disabled = true;
      try {
        await api.put('/students/me', cuerpo);
        await pintar(mensaje('exito', 'Cambios guardados'));
      } catch (e) {
        await pintar(mensaje('error', mensajeDe(e)));
      }
    });

    const activo = ficha.estado === 'activo';
    const estado = el(doc, 'section');
    estado.append(
      el(doc, 'h2', undefined, 'Visibilidad de mi perfil'),
      el(doc, 'p', undefined, activo
        ? 'Tu perfil está activo y visible para las empresas (según los campos que hayas marcado).'
        : 'Tu perfil está inactivo: tus datos se conservan, pero las empresas no lo ven.'),
      accion(activo ? 'Ocultar mi perfil' : 'Hacer visible mi perfil', undefined, async () => {
        await api.put('/students/me/estado', { estado: activo ? 'inactivo' : 'activo' });
        return activo ? 'Tu perfil ya no es visible' : 'Tu perfil vuelve a ser visible';
      }),
    );

    const consentimiento = el(doc, 'section');
    consentimiento.append(
      el(doc, 'h2', undefined, 'Consentimiento'),
      el(doc, 'p', undefined, 'Para que las empresas puedan ver tu perfil necesitamos tu consentimiento explícito.'),
      accion('Dar mi consentimiento', undefined, async () => {
        await api.put('/students/me/consent');
        return 'Gracias: consentimiento registrado';
      }),
    );

    const borrado = el(doc, 'section');
    borrado.append(
      el(doc, 'h2', undefined, 'Borrar mis datos'),
      el(doc, 'p', undefined, 'Elimina de forma definitiva tu ficha, proyectos, skills e idiomas. No se puede deshacer.'),
      accion('Borrar mis datos', 'destructivo', async () => {
        if (!confirm('¿Seguro que quieres borrar todos tus datos? Esta acción no se puede deshacer.')) return;
        await api.delete('/students/me');
        navegar('/login');
      }),
    );

    const archivos = el(doc, 'section');
    const subida = api.upload;
    if (subida) {
      archivos.append(el(doc, 'h2', undefined, 'Foto y CV'));
      for (const [name, etiqueta, accept, ruta] of [
        ['foto', 'Subir foto (PNG, JPG o WebP, máx. 5 MB)', 'image/png,image/jpeg,image/webp', '/students/me/foto'],
        ['cv', 'Subir CV (PDF, máx. 10 MB)', 'application/pdf', '/students/me/cv'],
      ] as const) {
        const input = el(doc, 'input');
        input.type = 'file';
        input.id = `subida-${name}`;
        input.name = name;
        input.accept = accept;
        input.addEventListener('change', async () => {
          const f = input.files?.[0];
          if (!f) return;
          input.disabled = true;
          try {
            await subida(ruta, f);
            await pintar(mensaje('exito', 'Archivo subido'));
          } catch (e) {
            await pintar(mensaje('error', mensajeDe(e)));
          }
        });
        const l = el(doc, 'label', undefined, etiqueta);
        l.setAttribute('for', input.id);
        archivos.append(l, input);
      }
    }

    main.replaceChildren(el(doc, 'h1', undefined, 'Mi ficha'), ...(aviso ? [aviso] : []), form, ...(subida ? [archivos] : []), estado, consentimiento, borrado);
  }

  await pintar();
}

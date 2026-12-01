export type Rol = 'ADMIN' | 'SOCIO' | 'ALUMNO';
export interface Enlace {
  href: string;
  texto: string;
}

/** Navegación de la cabecera según el rol (null = visitante sin sesión). */
export function enlacesPorRol(rol: Rol | null): Enlace[] {
  switch (rol) {
    case 'ADMIN':
      return [
        { href: '/admin', texto: 'Administración' },
        { href: '/escaparate', texto: 'Escaparate' },
      ];
    case 'SOCIO':
      return [
        { href: '/ediciones', texto: 'Ediciones' },
        { href: '/buscar', texto: 'Buscar' },
        { href: '/escaparate', texto: 'Escaparate' },
      ];
    case 'ALUMNO':
      return [
        { href: '/mi-ficha', texto: 'Mi ficha' },
        { href: '/mis-proyectos', texto: 'Mis proyectos' },
        { href: '/escaparate', texto: 'Escaparate' },
      ];
    default:
      return [
        { href: '/escaparate', texto: 'Escaparate' },
        { href: '/login', texto: 'Acceder' },
      ];
  }
}

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, clase?: string, texto?: string) {
  const e = doc.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** Pinta cabecera + `<main id="contenido">` + pie en `raiz` y devuelve el `<main>`. */
export function renderLayout(raiz: HTMLElement, { rol, ruta }: { rol: Rol | null; ruta: string }): HTMLElement {
  const doc = raiz.ownerDocument;
  raiz.replaceChildren();

  const saltar = el(doc, 'a', 'saltar', 'Saltar al contenido');
  saltar.setAttribute('href', '#contenido');

  const cabecera = el(doc, 'header', 'cabecera');
  const marca = el(doc, 'a', 'marca', 'Talento Activa');
  marca.setAttribute('href', '/');
  const nav = el(doc, 'nav');
  nav.setAttribute('aria-label', 'Principal');
  for (const e of enlacesPorRol(rol)) {
    const a = el(doc, 'a', undefined, e.texto);
    a.setAttribute('href', e.href);
    if (e.href === ruta) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  cabecera.append(marca, nav);

  const main = el(doc, 'main');
  main.id = 'contenido';
  const pie = el(doc, 'footer', 'pie', 'Xarxatec Activa · Talento Activa');

  raiz.append(saltar, cabecera, main, pie);
  return main;
}

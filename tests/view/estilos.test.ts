import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/view/styles.css', 'utf8');
const html = readFileSync('src/view/index.html', 'utf8');

describe('tokens de diseño (docs/diseno-frontend.md)', () => {
  const tokens: Record<string, string> = {
    '--navy': '#1a203c',
    '--ink': '#303133',
    '--muted': '#4e4b66',
    '--teal': '#3dafa8',
    '--teal-hover': '#30a29b',
    '--link': '#1f7a75',
    '--glow': '#00e3cb',
    '--accent': '#e7034b',
    '--error': '#c40040',
    '--success': '#1a7f45',
    '--warning': '#ffc42e',
    '--bg': '#ffffff',
    '--bg-alt': '#f4f4f4',
    '--border': '#eaeaea',
  };
  for (const [nombre, valor] of Object.entries(tokens)) {
    it(`define ${nombre}: ${valor}`, () => {
      expect(css).toMatch(new RegExp(`${nombre}:\\s*${valor}\\s*;`, 'i'));
    });
  }
  it('usa Raleway con alternativa del sistema y números alineados', () => {
    expect(css).toMatch(/font-family:[^;]*Raleway[^;]*"Segoe UI"[^;]*system-ui[^;]*sans-serif/);
    expect(css).toMatch(/font-variant-numeric:\s*lining-nums/);
  });
  it('foco visible de 3px en --link con separación de 2px', () => {
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline:\s*3px solid var\(--link\)[^}]*outline-offset:\s*2px/);
  });
  it('cabecera marino y opción activa con subrayado --glow', () => {
    expect(css).toMatch(/\.cabecera\s*{[^}]*background:\s*var\(--navy\)/);
    expect(css).toMatch(/\[aria-current="page"\][^}]*var\(--glow\)/);
  });
  it('nunca usa #777777 para texto', () => {
    expect(css.toLowerCase()).not.toContain('#777');
  });
});

describe('index.html', () => {
  it('declara idioma, viewport, Raleway y monta el módulo principal', () => {
    expect(html).toContain('lang="es"');
    expect(html).toContain('name="viewport"');
    expect(html).toContain('fonts.googleapis.com');
    expect(html).toContain('Raleway');
    expect(html).toMatch(/<div id="app"><\/div>/);
    expect(html).toMatch(/<script type="module" src="\/main\.ts"><\/script>/);
  });
});

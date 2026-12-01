import { defineConfig } from 'vite';

// El frontend vive en src/view y se compila a dist/view; el servidor Hono lo sirve
// en el mismo origen. En desarrollo, Vite hace proxy de /api al servidor.
export default defineConfig({
  root: 'src/view',
  build: { outDir: '../../dist/view', emptyOutDir: true },
  server: { proxy: { '/api': 'http://localhost:3000' } },
});

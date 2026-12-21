import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const DEV_CONNECT_SRC = "connect-src 'self'";

// En production, l'application ne fait aucune requête réseau : `connect-src 'self'` ne sert qu'au
// WebSocket HMR de Vite en développement. Les `import()` dynamiques relèvent de `script-src`.
function productionCsp(): Plugin {
  return {
    name: 'kenshi-map:production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      if (!html.includes(DEV_CONNECT_SRC)) {
        throw new Error(`index.html : directive « ${DEV_CONNECT_SRC} » introuvable dans la CSP.`);
      }
      return html.replace(DEV_CONNECT_SRC, "connect-src 'none'");
    },
  };
}

export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0 },
  plugins: [react(), tailwindcss(), productionCsp()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: { port: 5173, strictPort: true },
});

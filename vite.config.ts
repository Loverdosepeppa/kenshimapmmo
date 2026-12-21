import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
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

const NOMENCLATURE_FILE = path.resolve(import.meta.dirname, 'src/data/game/nomenclature.json');

type NomenclatureSource = {
  gameVersion: string;
  officialLocales: string[];
  locations: Record<string, { sourceName: string; readableEn?: string; official?: object }>;
  factions: Record<string, { sourceName: string; official?: object }>;
};

function nomenclaturePart(data: NomenclatureSource, part: 'base' | 'official'): unknown {
  if (part === 'official') {
    const pick = (entries: Record<string, { official?: object }>) =>
      Object.fromEntries(Object.entries(entries).map(([id, entry]) => [id, entry.official ?? {}]));
    return { locations: pick(data.locations), factions: pick(data.factions) };
  }
  const translatedLocations: Record<string, number> = {};
  for (const entry of Object.values(data.locations)) {
    for (const [locale, name] of Object.entries(entry.official ?? {})) {
      if (name) translatedLocations[locale] = (translatedLocations[locale] ?? 0) + 1;
    }
  }
  return {
    gameVersion: data.gameVersion,
    officialLocales: data.officialLocales,
    translatedLocations,
    locations: Object.fromEntries(
      Object.entries(data.locations).map(([id, { sourceName, readableEn }]) => [
        id,
        readableEn === undefined ? { sourceName } : { sourceName, readableEn },
      ]),
    ),
    factions: Object.fromEntries(
      Object.entries(data.factions).map(([id, { sourceName }]) => [id, { sourceName }]),
    ),
  };
}

// `nomenclature.json` reste l'unique source : les noms anglais (`?base`) restent dans le JS initial,
// les traductions officielles (`?official`) forment un module chargé seulement en mode « noms traduits ».
const NOMENCLATURE_VIRTUAL = '\0kenshi-map-nomenclature:';

function nomenclatureSplit(): Plugin {
  return {
    name: 'kenshi-map:nomenclature-split',
    enforce: 'pre',
    async resolveId(source, importer) {
      const [file = '', part] = source.split('?', 2);
      if (part !== 'base' && part !== 'official') return null;
      if (!file.endsWith('nomenclature.json')) return null;
      const resolved = await this.resolve(file, importer, { skipSelf: true });
      if (!resolved || path.resolve(resolved.id) !== NOMENCLATURE_FILE) return null;
      return `${NOMENCLATURE_VIRTUAL}${part}`;
    },
    async load(id) {
      if (!id.startsWith(NOMENCLATURE_VIRTUAL)) return null;
      const part = id.slice(NOMENCLATURE_VIRTUAL.length) as 'base' | 'official';
      this.addWatchFile(NOMENCLATURE_FILE);
      const data = JSON.parse(await readFile(NOMENCLATURE_FILE, 'utf8')) as NomenclatureSource;
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(nomenclaturePart(data, part)))});`;
    },
  };
}

const vendor = (name: string, packages: readonly string[], priority: number) => ({
  name,
  test: new RegExp(`[\\\\/]node_modules[\\\\/](?:${packages.join('|')})[\\\\/]`),
  tags: ['$initial' as const],
  priority,
});

export default defineConfig({
  base: './',
  build: {
    assetsInlineLimit: 0,
    // Le polyfill de `modulepreload` passe par `fetch`, interdit par `connect-src 'none'`.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        // Bibliothèques du chargement initial isolées du code de l'application : elles changent
        // rarement et restent en cache entre deux déploiements.
        codeSplitting: {
          groups: [
            vendor('react', ['react', 'react-dom', 'scheduler'], 6),
            vendor(
              'radix',
              [
                'radix-ui',
                '@radix-ui',
                '@floating-ui',
                'react-remove-scroll[^\\\\/]*',
                'aria-hidden',
              ],
              5,
            ),
            vendor('dexie', ['dexie'], 4),
            vendor('zod', ['zod'], 3),
            vendor('zoom', ['react-zoom-pan-pinch'], 2),
            vendor('vendor', ['[^\\\\/]+'], 1),
            // Code de l'application partagé entre le démarrage et les dialogues chargés à la demande :
            // un seul fichier plutôt qu'une dizaine de fragments nommés au hasard des modules.
            // `main.tsx` reste hors du groupe : il demeure l'unique point d'entrée de index.html.
            {
              name: 'app',
              test: /[\\/]src[\\/](?!main\.tsx$)/,
              tags: ['$initial' as const],
              priority: 0,
            },
          ],
        },
      },
    },
  },
  plugins: [nomenclatureSplit(), react(), tailwindcss(), productionCsp()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: { port: 5173, strictPort: true },
});

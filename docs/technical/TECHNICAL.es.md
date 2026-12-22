[Français](../TECHNICAL.md) | [English](./TECHNICAL.en.md) | **Español** | [Italiano](./TECHNICAL.it.md) | [Português](./TECHNICAL.pt.md) | [Türkçe](./TECHNICAL.tr.md) | [Українська](./TECHNICAL.uk.md) | [Русский](./TECHNICAL.ru.md)

[← Volver a la presentación](../readme/README.es.md)

# Kenshi Map MMO — Documentación técnica

**Sitio web:** https://loverdosepeppa.github.io/kenshimapmmo/

Mapa interactivo autónomo del universo de **Kenshi**, para jugar en solitario y compartir bases en partidas multijugador / MMO. La aplicación se ejecuta íntegramente en el navegador, sin cuenta, sin servidor y sin solicitudes externas.

## Funcionalidades

- **304 ubicaciones oficiales de Kenshi** (repartidas en 8 categorías activas y 1 categoría «Comercios y vendedores» reservada para datos futuros; 9 ubicaciones verificadas individualmente y 295 obtenidas a partir de coordenadas extraídas del juego), con búsqueda, filtros, puntos que se adaptan al zoom, cambio automático de posición de los rótulos cerca de los bordes y **seguimiento personal** (estados por colores, etiquetas personalizadas, atenuación y transparencia por ubicación, y jugadores y facciones asociados).
- **Marcadores personalizados** (mi base, base aliada, recursos, comercio, peligro, reclutamiento, botín, punto de interés, etc.):
  - 3 formas geométricas, 12 iconos opcionales, paletas de colores específicas (con contorno claro automático para los colores oscuros y una opción transparente) y tamaño ajustable;
  - **rótulos en el mapa** (encima, debajo u ocultos; tamaño, color y fuente ajustables tanto de forma global como para cada marcador);
  - colocación con un clic en el mapa, con una vista previa que se puede arrastrar o recolocar con otro clic; resaltado desde la lista o el mapa;
  - **categorías personalizadas**, **estados personalizados**, **filtros personalizados**, colores a elegir (paleta, selector nativo o código hexadecimal), asignación a **jugadores** y **facciones** y ordenación por varios criterios.
- **Modo «Conectar»:** permite trazar segmentos punteados entre ubicaciones y marcadores (clic o Ctrl+clic) para visualizar rutas o alianzas.
- **Facciones oficiales del juego:** filtro de ubicaciones por cualquiera de las **58 facciones de Kenshi** (principales, menores y ambientales, con claves `game:<stringId>`), cada una con su **composición racial en porcentajes** (según la wiki o estimada) y sus **hostilidades hacia determinadas razas**.
- **Razas:** 7 subrazas de base (`greenlander`, `scorchlander`, `shek`, `skeleton`, `hive_prince`, `hive_worker`, `hive_soldier`, con nombres localizados según la nomenclatura seleccionada) y **razas personalizables** (nombre y color). Se puede asignar una raza a cada jugador (`raceId`) y razas hostiles a cada facción (`hostileRaceIds`).
- **Diplomacia unilateral:** postura de una facción hacia otra (`ally`, `peace`, `neutral`, `war`), con **cambios locales** que sustituyen las relaciones canónicas del juego. Al resaltar una facción, aparecen **halos de guerra, alianza o paz** alrededor de las ubicaciones de las facciones relacionadas. Su visibilidad y sus colores se configuran en **Ajustes → «Razas y diplomacia»**.
- **Jugadores, facciones y copias de seguridad locales:** gestión específica en el registro y puntos de restauración locales en IndexedDB (con confirmación antes de eliminar y copia automática antes de reemplazar datos mediante una importación).
- **Guardado local y uso compartido en multijugador:**
  - persistencia automática en IndexedDB (`kenshi-map-user`, esquema Dexie **v6** con las tablas `customRaces` y `diplomacyRelations`), con sincronización entre pestañas (`BroadcastChannel`), resolución de conflictos y reescritura completa si se elimina la base de datos durante el uso;
  - **exportación e importación en JSON con control de versiones (`schemaVersion: 7`, compatible con las versiones 1 a 6)**, disponibles desde que existe algún dato personal (marcadores, seguimiento de ubicaciones, categorías, estados o filtros personalizados, jugadores, facciones, razas personalizadas o relaciones diplomáticas).
- **Personalización completa e independiente** (se guarda localmente sin afectar a tus datos):
  1. **Idioma de la interfaz** (11 variantes de idioma que se cargan bajo demanda, con detección en el navegador y `en-GB` como alternativa): `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR`, con una **guía de uso («Ayuda»)** integrada.
  2. **Nomenclatura de Kenshi:** nombres originales en inglés o traducciones oficiales del juego (cargadas bajo demanda).
  3. **Tema visual:** 8 temas CSS completos y un **creador de temas personalizados** (colores, opacidad, redondeo de esquinas, fuente y vista previa del contraste).
  4. **Fuentes por zona:** 6 fuentes libres alojadas en el propio sitio y configurables de forma independiente en 6 zonas.
  5. **Aspecto del mapa:** 5 fondos cartográficos alineados (WebP 4096×4096).
  6. **Paquetes de iconos:** 5 paquetes integrados (Kenshi por defecto, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG), un **creador de paquetes personalizados** y colores por categoría.
  7. **Rótulos y colores:** estilo predeterminado de los rótulos, colores de los estados y filtros personalizados y opacidad de las ubicaciones atenuadas.
  8. **Atajos de teclado:** personalizables desde una lista de combinaciones permitidas compatibles con los navegadores; se pueden desactivar y restablecer.

## Tecnologías y arquitectura

- **Tecnologías:** React 19, TypeScript en modo estricto (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (fijado en `4.4.0`), Dexie (IndexedDB), Zustand, Zod (`jitless`, compatible con una CSP estricta), Vitest, `fake-indexeddb`, ESLint y Prettier.
- **Organización de `src/`:**
  - `src/app/` — estructura principal (`AppLayout`), coordinación de las fichas y atajos globales;
  - `src/data/game/` — datos oficiales del juego de solo lectura (`locations.json`, `nomenclature.json`, categorías), **estrictamente separados** de los marcadores personales (separación verificada por ESLint);
  - `src/map/` — conversiones de coordenadas normalizadas `{ u, v } ∈ [0, 1]` (`coords.ts`) y motor de visualización aislado (`viewport/`: escala inversa, tamaño de los puntos y cambio de posición de los rótulos aplicados directamente al DOM sin renderizado de React);
  - `src/layers/` — capas declaradas en `registry.ts` (fondo, ubicaciones del juego, líneas de conexión, marcadores personales);
  - `src/features/` — módulos funcionales (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`);
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## Formato de exportación JSON (`schemaVersion: 7`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 7,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "customFilters": ["Escouade Nord"],
  "customCategories": ["Mine de fer"],
  "customStatuses": ["Active"],
  "locationAnnotations": [
    {
      "locationId": "loc-18919-newwworld-mod--510_29",
      "status": "visited",
      "tags": ["Escouade Nord"],
      "dimmed": false,
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "players": [
    {
      "id": "player-1",
      "name": "Bip",
      "factionId": "faction-1",
      "raceId": "shek",
      "locationRefs": [],
      "notes": "",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "factions": [
    {
      "id": "faction-1",
      "name": "Guilde libre",
      "color": "#b4532a",
      "description": "",
      "hostileRaceIds": ["skeleton", "race-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "customRaces": [
    {
      "id": "race-1",
      "name": "Nomade des dunes",
      "color": "#6a9e5f",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "diplomacyRelations": [
    {
      "id": "faction-1->game:defaultEmpireFactionSID",
      "fromFactionId": "faction-1",
      "toFactionId": "game:defaultEmpireFactionSID",
      "stance": "war",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "markers": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "Avant-poste",
      "description": "",
      "position": { "u": 0.5, "v": 0.5 },
      "shape": "circle",
      "color": "#d94b3d",
      "size": 18,
      "category": "base",
      "status": "none",
      "icon": "home",
      "iconColor": "#f5f5f5",
      "tags": ["Escouade Nord"],
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ]
}
```

Las posiciones `u` y `v` son coordenadas normalizadas en `[0, 1]`, independientes del fondo del mapa. Los archivos con `schemaVersion` de 1 a 6 migran automáticamente a la versión 7 al importarse. `customRaces` y `diplomacyRelations` se omiten si están vacíos. `raceId` y `hostileRaceIds` admiten identificadores de razas de base o personalizadas. Una relación diplomática es **direccional** (`fromFactionId` → `toFactionId`, identificador `from->to`) y puede tener como destino una facción personal u oficial (`game:<stringId>`). `customFilters` y `customCategories` se omiten si están vacíos. `category` contiene un identificador integrado (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) o el nombre de una categoría personalizada, que se añade automáticamente a `customCategories` al importar.

## Requisitos e instalación

- **Node.js ≥ 22.12** (consulta `.nvmrc`) y npm.
- Se requiere un servidor HTTP local: los módulos ES de los navegadores no permiten abrir la aplicación directamente mediante `file://`.

```bash
npm ci
npm run dev
```

## Comandos verificados

| Comando                | Función                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo local (`http://localhost:5173`)      |
| `npm run build`        | Verificación de TypeScript (`tsc -b`) y build de producción |
| `npm run preview`      | Vista previa local del directorio `dist/`                   |
| `npm run typecheck`    | Verificación de tipos (`tsc -b`)                            |
| `npm run lint`         | Análisis estático con ESLint (`--max-warnings 0`)           |
| `npm test`             | Conjunto de pruebas unitarias de Vitest                     |
| `npm run format:check` | Comprobación del formato con Prettier                       |
| `npm run check`        | Ejecuta `typecheck`, `lint` y `test` en ese orden           |

## Publicación en GitHub Pages

El repositorio incluye dos flujos de trabajo de GitHub Actions:

- `.github/workflows/ci.yml` — comprueba los tipos y ejecuta el análisis estático, las pruebas unitarias y el build en cada push y pull request;
- `.github/workflows/deploy-pages.yml` — verifica y publica automáticamente `dist/` en GitHub Pages con cada push a `main` (activa _Settings → Pages → Source: GitHub Actions_).

La aplicación se compila con `base: './'` y rutas estrictamente relativas: funciona tanto en la raíz de un dominio como en una subruta del tipo `https://<utilisateur>.github.io/<depot>/`.

> **Nota sobre los datos locales:** en GitHub Pages (`<utilisateur>.github.io`), los proyectos publicados bajo la misma cuenta comparten un origen en el navegador. Usa periódicamente la exportación JSON para conservar una copia fuera del navegador.

## Compatibilidad

Probado en **Chromium** (Chrome, Edge, Opera, Brave) y **Firefox**, tanto en tamaños de escritorio (de 1024×600 a 1920×1080) como en tamaños compactos (panel móvil en anchos inferiores a 768 px). Safari e iOS no están cubiertos por pruebas automatizadas.

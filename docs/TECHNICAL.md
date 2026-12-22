**Français** | [English](technical/TECHNICAL.en.md) | [Español](technical/TECHNICAL.es.md) | [Italiano](technical/TECHNICAL.it.md) | [Português](technical/TECHNICAL.pt.md) | [Türkçe](technical/TECHNICAL.tr.md) | [Українська](technical/TECHNICAL.uk.md) | [Русский](technical/TECHNICAL.ru.md)

[← Retour à la présentation](../README.md)

# Kenshi Map MMO — Documentation technique

**Site en ligne :** https://loverdosepeppa.github.io/kenshimapmmo/

Carte interactive autonome côté client pour l’univers de **Kenshi** (solo et partage de bases en multijoueur / MMO). L’application tourne entièrement dans le navigateur, sans compte, sans serveur et sans requête externe.

## Fonctionnalités

- **304 lieux officiels de Kenshi** (répartis dans 8 catégories actives + 1 catégorie « Commerces et vendeurs » réservée aux données futures ; 9 lieux vérifiés individuellement, 295 issus des coordonnées extraites du jeu), avec recherche, filtres, pastilles adaptatives au zoom, bascule automatique des libellés près des bords et **suivi personnel** (statuts colorés, étiquettes personnalisées, atténuation/transparence individuelle, joueurs et factions associés).
- **Marqueurs personnalisés** (ma base, base alliée, ressources, commerce, danger, recrutement, butin, point d’intérêt…) :
  - 3 formes géométriques, 12 icônes optionnelles, palettes de couleurs dédiées (avec contour clair automatique sur les couleurs sombres et option transparente) et taille réglable ;
  - **libellés sur la carte** (au-dessus, en dessous ou masqués ; taille, couleur et police réglables globalement et marqueur par marqueur) ;
  - placement par clic sur la carte avec aperçu déplaçable (ou repositionné d’un nouveau clic), surlignage depuis la liste ou la carte ;
  - **catégories personnalisées**, **statuts personnalisés**, **filtres personnalisés**, couleurs au choix (palette, sélecteur natif ou code hexadécimal), attribution à des **joueurs** et **factions**, et tri multi-critères.
- **Mode « Relier » :** tracé de segments en pointillés entre lieux et marqueurs (clic ou Ctrl+Clic) pour visualiser des itinéraires ou alliances.
- **Factions officielles du jeu :** filtre des lieux parmi les **58 factions de Kenshi** (majeures, mineures et environnementales, clés `game:<stringId>`), chacune avec sa **composition raciale en %** (source wiki ou estimée) et ses **hostilités raciales**.
- **Races :** 7 sous-races de base (`greenlander`, `scorchlander`, `shek`, `skeleton`, `hive_prince`, `hive_worker`, `hive_soldier`, noms localisés selon la nomenclature) + **races personnalisables** (nom, couleur) ; attribution d’une race à chaque joueur (`raceId`) et de races hostiles à chaque faction (`hostileRaceIds`).
- **Diplomatie unilatérale :** relation orientée d’une faction envers une autre (`ally`, `peace`, `neutral`, `war`), avec **surcharges locales** des relations canoniques du jeu et **halo Guerre/Allié** (et Paix) sur la carte autour des lieux des factions liées lorsqu’une faction est surlignée ; affichage et couleurs paramétrables dans **Paramètres → « Races et diplomatie »**.
- **Joueurs, factions et sauvegardes locales :** gestion dédiée dans le registre et points de restauration locaux dans IndexedDB (avec confirmation avant suppression et sauvegarde automatique avant un remplacement d’import).
- **Sauvegarde locale et partage multijoueur :**
  - persistance automatique dans IndexedDB (`kenshi-map-user`, schéma Dexie **v6** avec les tables `customRaces` et `diplomacyRelations`) avec synchronisation multi-onglets (`BroadcastChannel`), résolution de conflits et réécriture complète si la base est supprimée en cours d’usage ;
  - exportation et importation **JSON versionnées (`schemaVersion: 7`, rétrocompatible v1 à v6)**, disponibles dès qu’une donnée personnelle existe (marqueurs, suivi de lieux, catégories/statuts/filtres personnalisés, joueurs, factions, races personnalisées ou relations diplomatiques).
- **Personnalisation complète et indépendante** (mémorisée localement sans affecter vos données) :
  1. **Langue de l’interface** (11 langues chargées à la demande, détection navigateur, repli `en-GB`) : `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR`, avec **guide d’utilisation (« Aide »)** intégré.
  2. **Nomenclature Kenshi :** noms originaux anglais ou traductions officielles du jeu (chargées à la demande).
  3. **Thème graphique :** 8 thèmes CSS complets + **créateur de thème personnalisé** (couleurs, opacité, arrondis, police, aperçu du contraste).
  4. **Polices par zone :** 6 polices libres auto-hébergées réglables indépendamment sur 6 zones.
  5. **Apparence de la carte :** 5 fonds cartographiques alignés (WebP 4096×4096).
  6. **Lots d’icônes :** 5 lots intégrés (Kenshi par défaut, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG) + **créateur de lot personnalisé** et couleurs par catégorie.
  7. **Libellés et couleurs :** style par défaut des libellés, couleurs des statuts et filtres personnalisés, opacité des lieux atténués.
  8. **Raccourcis clavier :** personnalisables depuis une liste blanche compatible navigateurs, désactivables et réinitialisables.

## Technologies et architecture

- **Stack :** React 19, TypeScript strict (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (épinglé en `4.4.0`), Dexie (IndexedDB), Zustand, Zod (`jitless`, compatible CSP stricte), Vitest, `fake-indexeddb`, ESLint et Prettier.
- **Organisation de `src/` :**
  - `src/app/` — mise en page principale (`AppLayout`), coordination des fiches et raccourcis globaux ;
  - `src/data/game/` — données officielles du jeu en lecture seule (`locations.json`, `nomenclature.json`, catégories), **strictement séparées** des marqueurs personnels (contrôlé par ESLint) ;
  - `src/map/` — conversions de coordonnées normalisées `{ u, v } ∈ [0, 1]` (`coords.ts`) et moteur de vue isolé (`viewport/` : contre-échelle, taille des pastilles et bascule des libellés écrits par DOM direct sans rendu React) ;
  - `src/layers/` — couches déclarées dans `registry.ts` (fond, lieux du jeu, traits de liaison, marqueurs personnels) ;
  - `src/features/` — modules fonctionnels (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`) ;
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## Format d’export JSON (`schemaVersion: 7`)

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

Les positions `u` et `v` sont des coordonnées normalisées dans `[0, 1]` indépendantes du fond de carte. Les fichiers `schemaVersion` 1 à 6 sont automatiquement migrés vers la version 7 à l’importation. `customRaces` et `diplomacyRelations` sont omis s’ils sont vides ; `raceId` et `hostileRaceIds` acceptent un identifiant de race de base ou de race personnalisée ; une relation diplomatique est **orientée** (`fromFactionId` → `toFactionId`, identifiant `from->to`) et peut viser une faction personnelle ou officielle (`game:<stringId>`). `customFilters` et `customCategories` sont omis s’ils sont vides ; `category` vaut un identifiant intégré (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) ou le nom d’une catégorie personnalisée, ajoutée automatiquement à `customCategories` à l’importation.

## Prérequis et installation

- **Node.js ≥ 22.12** (voir `.nvmrc`) et npm.
- Un serveur HTTP local est requis : l’ouverture directe en `file://` n’est pas prise en charge par les modules ES des navigateurs.

```bash
npm ci
npm run dev
```

## Commandes vérifiées

| Commande               | Rôle                                                      |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Serveur de développement local (`http://localhost:5173`)  |
| `npm run build`        | Vérification TypeScript (`tsc -b`) et build de production |
| `npm run preview`      | Aperçu local du dossier `dist/`                           |
| `npm run typecheck`    | Vérification des types (`tsc -b`)                         |
| `npm run lint`         | Analyse statique ESLint (`--max-warnings 0`)              |
| `npm test`             | Suite de tests unitaires Vitest                           |
| `npm run format:check` | Contrôle du formatage Prettier                            |
| `npm run check`        | Enchaîne `typecheck`, `lint` et `test`                    |

## Publication sur GitHub Pages

Le dépôt inclut deux workflows GitHub Actions :

- `.github/workflows/ci.yml` — vérifie formatage, typage, lint, tests unitaires et build sur chaque pull request ;
- `.github/workflows/deploy-pages.yml` — vérifie et publie automatiquement `dist/` sur GitHub Pages à chaque push sur `main` (activer _Settings → Pages → Source: GitHub Actions_).

L’application est compilée avec `base: './'` et des chemins strictement relatifs : elle fonctionne aussi bien à la racine d’un domaine que sous un sous-chemin `https://<utilisateur>.github.io/<depot>/`.

> **Note sur les données locales :** sur GitHub Pages (`<utilisateur>.github.io`), l’origine du navigateur est partagée entre les projets publiés sous le même compte. Utilisez régulièrement l’export JSON pour conserver une copie hors navigateur.

## Compatibilité

Testé sur **Chromium** (Chrome, Edge, Opera, Brave) et **Firefox** sur bureau (1024×600 à 1920×1080) et formats compacts (tiroir mobile sous 768 px). Safari et iOS ne font pas l’objet de tests automatisés.

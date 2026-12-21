# Attributions et licences

## Polices auto-hébergées

- **Figtree** — SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
- **Noto Sans** — SIL Open Font License 1.1 (`public/fonts/OFL-NotoSans.txt`).
- **Exo 2** — SIL Open Font License 1.1 (`public/fonts/OFL-Exo2.txt`).
- **Noto Serif** — SIL Open Font License 1.1 (`public/fonts/OFL-NotoSerif.txt`).
- **PT Sans Narrow** — SIL Open Font License 1.1 (`public/fonts/OFL-PTSansNarrow.txt`).
- **JetBrains Mono** — SIL Open Font License 1.1 (`public/fonts/OFL-JetBrainsMono.txt`).

## Données géographiques et nomenclature Kenshi

- **Kenshi** — © Lo-Fi Games Ltd. Les noms officiels localisés (`src/data/game/nomenclature.json`) proviennent des fichiers de localisation officiels de Kenshi v1.0.65 (noms de lieux et factions uniquement).
- **Kenshi Mapping Resources** — BigTedK (Steam Workshop `2671537888`), utilisé pour les positions des 304 lieux.

## Fonds cartographiques (`public/assets/maps/`)

| Identifiant | Nom                                   | Auteur          | Steam Workshop                                                                  |
| ----------- | ------------------------------------- | --------------- | ------------------------------------------------------------------------------- |
| `map-0`     | Relief (Vanilla)                      | Lo-Fi Games Ltd | — (carte du jeu d'origine)                                                      |
| `map-1`     | Map Boarder                           | PlushBanshee    | [2941832638](https://steamcommunity.com/sharedfiles/filedetails/?id=2941832638) |
| `map-2`     | Nice Map [Zones + Zone names + Roads] | Djeeshka        | [1613829988](https://steamcommunity.com/sharedfiles/filedetails/?id=1613829988) |
| `map-3`     | In-Game Biome Map                     | Shidan          | [1329419583](https://steamcommunity.com/sharedfiles/filedetails/?id=1329419583) |
| `map-4`     | Satellite map                         | Genik           | [3459330161](https://steamcommunity.com/sharedfiles/filedetails/?id=3459330161) |

## Thèmes CSS (`src/themes/catalog.json`)

Les 8 thèmes sont des créations CSS originales (design tokens et motifs CSS purs, sans aucune image, texture ni sprite redistribué des mods) inspirées par l'esthétique des interfaces communautaires suivantes :

- `theme-0` — Carnet de géomètre (thème d'origine du projet)
- `theme-1` — Compact Dark UI (inspiration : mife, Workshop `3142884217`)
- `theme-2` — Complexy UI (inspiration : Statwise, Workshop `3503445776`)
- `theme-3` — Dark UI (inspiration : Eldryn, Workshop `1200632417`)
- `theme-4` — Dark Vanilla UI (inspiration : _ikarian, Workshop `1423253598`)
- `theme-7` — Minimal UI (inspiration : Trist, Workshop `1331442016`)
- `theme-8` — Clean Grey UI (inspiration : Seelenschwarz, Workshop `1686585724`)
- `theme-9` — Transparent UI (inspiration : serene / Bayrock, Workshop `1681013987`)

## Lots d'icônes (`public/assets/icons/`)

- `icons-s1-0` — **Kenshi (Défaut)** : icônes cartographiques originales de Kenshi (© Lo-Fi Games Ltd).
- `icons-s1-1` — **Transparent Map Icons** : Steam Workshop [3433395382](https://steamcommunity.com/sharedfiles/filedetails/?id=3433395382).
- `icons-s1-3` — **Simple Map Markers** : Steam Workshop [1640096531](https://steamcommunity.com/sharedfiles/filedetails/?id=1640096531).
- `icons-s1-4` — **Pictographic Map Symbols** : Steam Workshop [3380758937](https://steamcommunity.com/sharedfiles/filedetails/?id=3380758937).
- `icons-lucide` — **Lucide (SVG)** : icônes vectorielles Lucide (licence ISC).

## Bibliothèques tierces

React, Tailwind CSS, Radix UI, Lucide React (ISC), react-zoom-pan-pinch, Dexie, Zustand et Zod (licences MIT / Apache-2.0 via npm), ainsi que `class-variance-authority`, `clsx`, `tailwind-merge` et `tw-animate-css` (MIT).

## Feuille de style shadcn/ui

- `src/styles/shadcn-tailwind.css` est une copie de `shadcn/tailwind.css` (`shadcn` 4.24.1), Copyright (c) 2023 shadcn, licence MIT. Le paquet `shadcn` n’est plus une dépendance du projet.

## Note sur les ressources tierces

Les données du jeu, cartes, polices et lots d’icônes listés ci-dessus restent soumis aux droits et licences de leurs auteurs respectifs (les auteurs exacts des lots Steam Workshop `3433395382`, `1640096531` et `3380758937` pourront être précisés dans `public/assets/icons/catalog.json` dès vérification). Ils ne sont pas couverts par la licence choisie pour le code source de l’application.

# Inventaire et organisation finale des fichiers (`FILE_INVENTORY.md`)

- **Dépôt :** `F:\OpenCode\Pour Kenshi MMo\github-test\wormsgithubfinal`
- **Date :** 21 décembre 2026
- **Total des fichiers de travail (hors `.git/`, `node_modules/`, `dist/`) :** **416 fichiers** (≈ 14,35 Mo), dont les 6 rapports dans `docs/audit/`.
- **Exclusions volontaires du dépôt Git (reproductibles / locales) :** `node_modules/` (réinstallable par `npm ci`), `dist/` (reproductible par `npm run build`), `coverage/`, `.vite/`, `*.tsbuildinfo`, `playwright-report/`, `test-results/`, `.env*`. Aucun secret exclu (aucun `.env` présent dans la source).
- **Taille maximale d’un fichier :** `3,07 Mo` (`public/assets/maps/map-4/map.webp`), très largement sous les seuils GitHub (avertissement 50 Mo, limite 100 Mo).

---

## 1. Répartition par extension (hors `.git/`, `node_modules/`, `dist/`)

| Extension | Nombre | Poids approx. | Rôle principal |
|---|---:|---:|---|
| `.ts` | 162 | 845 ko | Logique métier, stores Zustand, persistance IndexedDB, i18n, tests Vitest (25 fichiers) |
| `.webp` | 98 | 11 919 ko | 5 cartes 4096×4096 + 5 aperçus 256×256 + 88 icônes 64×64 (4 lots) |
| `.tsx` | 59 | 367 ko | Composants React UI, couches cartographiques, fiches et dialogues |
| `.woff2` | 47 | 983 ko | 6 familles de polices libres auto-hébergées (Figtree, Noto Sans, Exo 2, Noto Serif, PT Sans Narrow, JetBrains Mono) |
| `.md` | 13 | ~65 ko | `README.md`, `ATTRIBUTIONS.md`, `CONTRIBUTING.md`, `SECURITY.md`, modèles GitHub, 6 rapports `docs/audit/` |
| `.json` | 10 | 421 ko | `locations.json` (163 ko), `nomenclature.json` (58 ko), `package-lock.json` (262 ko), catalogues cartes/icônes/thèmes, `package.json`, `tsconfig*.json` |
| `.txt` | 7 | 26 ko | 6 licences OFL (`public/fonts/OFL*.txt`) + `public/robots.txt` |
| `.css` | 4 | 38 ko | `tokens.css`, `index.css`, `shadcn-tailwind.css`, `gameLocations.css` |
| `.yml` | 4 | 2,4 ko | `.github/workflows/{ci,deploy-pages}.yml`, `.github/dependabot.yml`, `.github/ISSUE_TEMPLATE/config.yml` |
| `.svg` | 2 | 1,1 ko | `public/favicon.svg` (466 o), `public/map/placeholder.svg` (650 o) |
| Configs diverses | 10 | 6 ko | `index.html`, `eslint.config.js`, `manifest.webmanifest`, `.gitignore`, `.gitattributes`, `.editorconfig`, `.prettierrc`, `.prettierignore`, `.nvmrc`, `public/.nojekyll` |

---

## 2. Arborescence logique

```text
wormsgithubfinal/
├── .github/
│   ├── ISSUE_TEMPLATE/          # Modèles de rapport de bug, suggestion et config.yml
│   ├── PULL_REQUEST_TEMPLATE.md # Gabarit de pull request
│   ├── dependabot.yml           # Surveillance hebdomadaire npm + GitHub Actions
│   └── workflows/
│       ├── ci.yml               # CI PR & main (format:check, typecheck, lint, test, build)
│       └── deploy-pages.yml     # Build vérifié + déploiement officiel GitHub Pages
├── docs/
│   └── audit/                   # 6 rapports de la mission d'audit et professionnalisation
├── public/
│   ├── .nojekyll                # Désactive Jekyll sur GitHub Pages
│   ├── favicon.svg              # Favicon vectoriel sobre aux couleurs du thème
│   ├── manifest.webmanifest     # Manifeste web relatif
│   ├── robots.txt               # Autorisation d'indexation standard
│   ├── assets/
│   │   ├── icons/               # 4 lots WebP (88 fichiers) + catalog.json
│   │   └── maps/                # 5 fonds WebP 4096×4096 + aperçus + catalog.json
│   ├── fonts/                   # 6 textes de licence SIL OFL 1.1
│   └── map/placeholder.svg      # Image de repli 4096×4096 valide XML
├── src/
│   ├── app/                     # AppLayout (tiroir mobile + landmark main), coordination des fiches, raccourcis globaux
│   ├── assets/fonts/            # 47 fichiers .woff2 référencés par tokens.css
│   ├── components/              # ErrorBoundary, cadre de fiche, composants UI Radix/Tailwind
│   ├── data/game/               # 304 lieux officiels et nomenclature (lecture seule, isolés des marqueurs)
│   ├── features/
│   │   ├── game-locations/      # Panneau et fiche des lieux officiels
│   │   ├── help/                # Boîte d'aide (défilable au clavier)
│   │   ├── markers/             # Données IndexedDB, persistance principale & secondaire, export/import v5, stores, UI
│   │   ├── multiplayer/         # Joueurs, factions et sauvegardes locales
│   │   ├── registry-panel/      # Registre à onglets
│   │   ├── settings/            # Paramètres, créateurs de thème et de lot d'icônes, raccourcis
│   │   ├── status-bar/          # Barre d'état (zoom, coordonnées, statut sauvegarde, annonces)
│   │   ├── toolbar/             # Barre d'outils (navigation aux flèches, aria-disabled)
│   │   └── user-annotations/    # Suivi personnel des lieux et statuts personnalisés
│   ├── i18n/                    # 10 catalogues de langues (chargés à la demande) + moteur pluriel/formatage
│   ├── icons/                   # Catalogue et rendu des lots d'icônes
│   ├── layers/                  # Registre et couches (fond, lieux, traits de liaison, marqueurs)
│   ├── lib/                     # Utilitaires neutres (couleurs WCAG, roving, focus, raccourcis, clés interdites…)
│   ├── map/                     # coords.ts (point unique de conversion) et viewport/ (react-zoom-pan-pinch isolé)
│   ├── styles/                  # tokens.css, index.css, shadcn-tailwind.css
│   └── themes/                  # 8 thèmes CSS + validation et application sans fuite de jetons
├── ATTRIBUTIONS.md              # Crédits des polices, données, cartes, thèmes, icônes et bibliothèques
├── CONTRIBUTING.md              # Guide de contribution
├── README.md                    # Documentation complète (export schemaVersion: 5, commandes, GitHub Pages)
├── SECURITY.md                  # Politique de sécurité et modèle local / origine github.io
└── package.json, tsconfig*.json, vite.config.ts, vitest.config.ts, eslint.config.js, .editorconfig, .gitattributes, .gitignore, .nvmrc, .prettierrc
```

---

## 3. Contrôles de propreté des fichiers

- **0 fichier source orphelin**, **0 dossier vide**, **0 secret**, **0 cycle entre fichiers**.
- **Fins de ligne :** 100 % normalisées en LF via `.gitattributes` (binaires explicitement déclarés).
- **Doublons notés (conservés intentionnellement) :** 29 groupes de doublons visuels entre icônes des lots `pack-0` à `pack-4` (136 ko au total) — conservés pour ne pas casser la correspondance nom de fichier ↔ catégorie dans les catalogues ni altérer les lots communautaires.

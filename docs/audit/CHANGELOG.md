# Journal des modifications de la mission (`CHANGELOG.md`)

Toutes les modifications ont été réalisées exclusivement dans `F:\OpenCode\Pour Kenshi MMo\github-test\wormsgithubfinal` sur la branche locale `main` (à partir du commit `6d8dcbe`), sans aucune opération Git distante.

---

## Lot 1 — Outillage, tests unitaires, CI/CD & gouvernance GitHub

- `738ee03` — Ajout de `.gitattributes` (LF normalisé, binaires déclarés), `.editorconfig`, `.nvmrc` (Node 22), enrichissement de `.gitignore` et normalisation des 6 fichiers aux fins de ligne mixtes.
- `f0fa890` — Retrait de la CLI `shadcn` (feuille `src/styles/shadcn-tailwind.css` intégrée localement), déplacement de `tw-animate-css` en `devDependencies`, ajout de `vitest`, `fake-indexeddb`, `prettier`, champ `engines` (`>=22.12`) et scripts `test`, `format:check`, `check` ; nettoyage de `tsconfig.node.json`.
- `190c216` — Ajout de `.prettierrc`/`.prettierignore` et formatage uniforme avec Prettier (sans modification des empreintes de build).
- `881b58d` — Règle ESLint interdisant tout import de `react-zoom-pan-pinch` hors `src/map/viewport/**`.
- `248cbc7` — Création de la suite initiale de tests unitaires Vitest (357 tests sur 7 fichiers : coordonnées, géométrie vue/pastilles/libellés, contraste des contours, clés interdites, export/import v1→v5, thèmes, parité des 10 langues).
- `716741e` — Durcissement de `.github/workflows/deploy-pages.yml` (permissions minimales par job, `persist-credentials: false`, `npm ci --ignore-scripts`, `cancel-in-progress: false`, timeouts, actions épinglées par SHA vérifiés, exécution des contrôles qualité avant déploiement), création de `.github/workflows/ci.yml` et `.github/dependabot.yml`.
- `4fe60c9` — Ajout de `CONTRIBUTING.md`, `SECURITY.md`, `.github/ISSUE_TEMPLATE/` et `.github/PULL_REQUEST_TEMPLATE.md`.
- `31052e4` — Exclusion des fichiers `*.test.ts` du balayage Tailwind (`@source not`).

## Lot 2 — Corrections de bugs, persistance, résilience & propreté du code

- `1ce899c` — Déblocage de l’export et de l’import JSON lorsqu’il n’y a aucun marqueur mais des données personnelles (suivi des lieux, statuts/filtres personnalisés, joueurs ou factions).
- `0321772` — Moteur unifié de persistance secondaire (`secondaryPersistence.ts`) : erreurs visibles et relançables, vidage `pagehide`, synchronisation multi-onglets `BroadcastChannel`, réécriture après `deleteDatabase` externe (correction du répartiteur d’écouteurs Dexie dans `db.ts`), et `beforeunload` si un brouillon est modifié.
- `580f623` — Remplacement effectif des filtres personnalisés lors d’un import « Remplacer », avertissement et confirmation explicite en cas d’échec de la sauvegarde auto ou d’« Exporter d’abord », confirmation `AlertDialog` avant suppression d’une sauvegarde locale, et protection des sauvegardes manuelles lors de la limite à 25.
- `fd0ca59` — Purge des jetons CSS entre thèmes (`--route-dash`), garde `Number.isFinite` contre `NaNpx`, validation du catalogue de thèmes sans `as unknown as`, IDs `crypto.randomUUID()`, message d’erreur visible à la limite des 20 thèmes/lots, repli propre sur police inconnue.
- `9658b1b` — Notification lors du premier échec d’écriture `localStorage` et synchronisation inter-onglets des préférences via `storage`.
- `234f4bd` — Raccourcis globaux actifs depuis les boutons de barre d’outils, zoom et pastilles (toujours bloqués dans les champs, fiches et dialogues) ; priorité aux liaisons utilisateur sur les valeurs par défaut.
- `d19da26` — Ajout d’un `<ErrorBoundary>` autour de `<App />` avec rechargement et réinitialisation ciblée des préférences d’affichage (`kenshi-map.pref.*` uniquement).
- `3b5e1d7` — Unification des coordonnées de `ConnectionLinesLayer.tsx` via `normalizedToContent`, suppression de `--inv-scale` mort, de `anchors-debug` et du compteur de rendu en production, durcissement de `forbiddenKeys.ts`, fuseaux horaires acceptés dans `exportedAt`, déduplication de `relativeLuminance`, suppression du commentaire redondant, traduction en français des 4 commentaires anglais et nettoyage des exports morts.

## Lot 3 — Accessibilité (WCAG 2.2 AA), mobile, SEO & sécurité navigateur

- `fbad073` — Navigation aux flèches dans la barre d’outils et les groupes radio des Paramètres (avec noms accessibles), bouton « Fermer » visible dans les dialogues, Aide défilable au clavier, `aria-disabled` natif sur Exporter, `aria-live="off"` sur le zoom, suppression des `aria-label` redondants sur les lignes de liste, `lang` sur les noms de langues, `focus-visible`, retour à la ligne des libellés `ColorField`, transitions désactivées sous `prefers-reduced-motion`.
- `75e8c56` — Registre en tiroir superposé sous 768 px (mobile), landmark `<main id="map-main">`, `<header>` sur la barre d’outils, lien d’évitement « Aller à la carte » et `<h1>` unique garanti dans tous les états.
- `fc21337` — Favicon SVG (`public/favicon.svg`), `manifest.webmanifest`, `robots.txt`, `meta description`, `referrer: no-referrer`, Open Graph / Twitter Card, préchargement de la carte par défaut, `<noscript>`, `placeholder.svg` mis à jour en 4096², et CSP resserrée (`connect-src 'none'` en production, `img-src 'self'`, `object-src 'none'`, `manifest-src 'self'`).

## Lot 4 — Internationalisation complète & fractionnement du bundle

- `3e19d27` — Localisation dans les 10 langues de tous les messages français en dur (persistance, import, validation Zod, raccourcis, nom de fichier exporté), 15 améliorations du français de référence, harmonisation `pt-PT`, chargement à la demande des 9 langues inactives, de la nomenclature officielle et des 5 dialogues lourds, découpage vendor compatible Vite 8 / Rolldown et désactivation du polyfill `modulepreload` incompatible avec `connect-src 'none'`.

## Lot 5 & Phase 9 — Documentation et finitions de ré-audit

- `b3040f5` — Mise à jour complète de `README.md` (`schemaVersion: 5`, fonctionnalités réelles, architecture, commandes vérifiées, GitHub Pages), correction de `ATTRIBUTIONS.md` et ajout de `public/.nojekyll`.
- Commit final de Phase 9 — Ajout de `npm run format:check` dans `ci.yml` et `deploy-pages.yml`, permissions déplacées au niveau job et suppression du double lancement CI sur PR dans `ci.yml`, identifiant réel de The Hub dans l’exemple JSON du `README.md`, et ajout des 6 rapports dans `docs/audit/`.

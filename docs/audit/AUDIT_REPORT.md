# Rapport d’audit général — Kenshi Map

- **Dossier de travail autonome :** `F:\OpenCode\Pour Kenshi MMo\github-test\wormsgithubfinal`
- **Dépôt source (intact, lecture seule) :** `F:\OpenCode\Pour Kenshi MMo\github-test` (HEAD `6d8dcbe`)
- **Date :** 21 décembre 2026
- **Cible :** dépôt GitHub public + publication sur GitHub Pages (`https://<utilisateur>.github.io/<depot>/`)
- **Cadrage :** aucune nouvelle fonctionnalité ajoutée ; préservation intégrale des fonctionnalités, des règles d’architecture et des acquis techniques existants.

---

## 1. État initial constaté (Phase 3)

- **Stack détectée :** React 19.3.1, TypeScript 6.0.3 (`tsc -b`), Vite 8.4.5, Tailwind CSS 4.3.5, Radix UI, Lucide React, `react-zoom-pan-pinch` 4.4.0, Dexie 4.4.7, Zustand 5.1.0, Zod 4.6.7.
- **Volume initial :** 349 fichiers suivis (14,08 Mo), 5 fonds WebP 4096×4096 (1,7 à 3,07 Mo chacun), 47 polices `.woff2` auto-hébergées, 88 icônes WebP, 10 langues (451 clés chacune), 8 thèmes CSS + créateur personnalisé.
- **Points forts initiaux conservés :** 0 vulnérabilité `npm audit`, 0 `any` / `@ts-ignore` / `eslint-disable`, moteur de carte sans rendu React au pan/zoom (`inverseScale`, `pinScale`, `labelFlip`), défilement natif compatible Firefox, séparation stricte `src/data/game/` ↔ `src/features/markers/`, compatibilité `base: './'` sous sous-chemin GitHub Pages.
- **Défauts initiaux recensés (0 CRITIQUE) :**
  - **ÉLEVÉE :**
    1. Permissions du workflow `deploy-pages.yml` définies globalement (le job `build` disposait de `pages: write` et `id-token: write` pendant `npm ci`).
    2. Absence de fichier `LICENSE` (décision juridique laissée au propriétaire).
    3. Bundle JS monolithique de 1,38 Mo (10 langues + dialogues + nomenclature chargés d’un bloc).
    4. Export désactivé et import refusé lorsqu’il n’y a aucun marqueur, même en présence d’annotations de lieux, joueurs, factions ou filtres personnalisés.
    5. Persistance secondaire (annotations, statuts, joueurs, factions, sauvegardes, filtres perso) avalant les erreurs IndexedDB, sans vidage à la fermeture ni synchro multi-onglets.
    6. Une vingtaine de messages français codés en dur affichés dans les 9 autres langues.
    7. Contenu de la boîte d’Aide impossible à faire défiler au clavier sur écran compact (`1024×600`, WCAG 2.1.1).
    8. Mise en page mobile cassée quand le registre est ouvert (carte réduite à 102 px, barre d’outils coupée).
    9. `README.md` obsolète (`schemaVersion: 3` annoncé au lieu de `5`, fonctions manquantes) et auteurs des lots d’icônes Workshop non nommés.
  - **MOYENNE / FAIBLE :** absence totale de tests et de CI sur les PR, actions GitHub non épinglées par SHA et sans Dependabot, « Remplacer » ne remplaçant pas les filtres perso, pas de confirmation à la suppression d’une sauvegarde locale, fuite de jeton `--route-dash` entre thèmes, raccourcis globaux inactifs sur boutons/pastilles, 6 règles `axe-core` en échec (landmarks, `h1` mobile, boutons radio/barre d’outils, bouton Fermer absent, `span` focalisable autour d’Exporter), favicon vide (`data:,`), absence d’`ErrorBoundary`, de métadonnées SEO/Open Graph, de `.gitattributes`/`.editorconfig`/`.nvmrc`, duplication de formule de coordonnées dans `ConnectionLinesLayer.tsx`, CLI `shadcn` embarquée pour un seul fichier CSS, `--inv-scale` et `anchors-debug` résiduels.

---

## 2. Corrections et améliorations réalisées (Phases 5 à 9)

### Lot 1 — Tests unitaires, CI/CD, Git & gouvernance GitHub
- Ajout de Vitest 5.1.2, `fake-indexeddb` 6.2.9, Prettier 3.10.3 et d’une suite de tests unitaires (passée de 0 à **472 tests** sur 25 fichiers).
- Durcissement de `.github/workflows/deploy-pages.yml` (`permissions: {}` au niveau workflow, droits minimaux par job, `persist-credentials: false`, `npm ci --ignore-scripts`, `cancel-in-progress: false`, `timeout-minutes`, actions épinglées par SHA 40 caractères vérifiés, exécution de `format:check`, `typecheck`, `lint`, `test` et `build` avant déploiement).
- Ajout de `.github/workflows/ci.yml` (PR et `main`), `.github/dependabot.yml`, `.gitattributes` (fins de ligne LF normalisées), `.editorconfig`, `.nvmrc`, `.gitignore` complété, `CONTRIBUTING.md`, `SECURITY.md`, modèles d’issues et de PR.
- Retrait de la CLI `shadcn` (feuille `src/styles/shadcn-tailwind.css` conservée avec crédit MIT), déplacement de `tw-animate-css` en `devDependencies`, règle ESLint interdisant `react-zoom-pan-pinch` hors `src/map/viewport/`.

### Lot 2 — Bugs de données, persistance, thèmes, raccourcis, `<ErrorBoundary>` & propreté
- **Export / import sans marqueur** débloqué via `hasPersonalData`.
- **Moteur unifié de persistance secondaire** (`src/features/markers/data/secondaryPersistence.ts`) : erreurs remontées dans la barre d’état, relance, vidage `pagehide`, synchro multi-onglets `BroadcastChannel`, réécriture complète après `deleteDatabase` externe (avec correction d’un bug Dexie de répartiteur d’écouteurs dans `db.ts`), et `beforeunload` sur brouillon modifié.
- **Import « Remplacer » et sauvegardes locales :** remplacement effectif des filtres perso, avertissement et confirmation explicite si la sauvegarde auto ou « Exporter d’abord » échoue, confirmation `AlertDialog` avant suppression d’une sauvegarde, priorité d’éviction sur les sauvegardes automatiques.
- **Thèmes, préférences, raccourcis :** purge des jetons CSS entre thèmes (plus de fuite `--route-dash`), garde `Number.isFinite` contre `NaNpx`, IDs `crypto.randomUUID()`, repli propre en cas de police absente, retour d’erreur et synchro `storage` des préférences, raccourcis globaux actifs depuis les boutons et pastilles avec priorité aux liaisons utilisateur.
- **Résilience & nettoyage :** `<ErrorBoundary>` autour de `<App />`, unification des coordonnées dans `ConnectionLinesLayer.tsx` via `normalizedToContent`, suppression de `--inv-scale` mort et d’`anchors-debug`/compteurs de rendu en production, durcissement de `forbiddenKeys.ts`, déduplication de `relativeLuminance`, suppression du commentaire redondant et traduction en français des 4 commentaires anglais.

### Lot 3 — Accessibilité (WCAG 2.2 AA), mobile, SEO & sécurité navigateur
- **Zéro violation `axe-core`** sur 23 à 24 états dans Chromium et Firefox (contre 6 règles en échec) : Aide défilable au clavier (`1024×600`), bouton « Fermer » visible dans toutes les boîtes de dialogue, flèches dans la barre d’outils et les groupes radio des Paramètres, landmark `<main>`, lien d’évitement « Aller à la carte », `<h1>` unique présent même registre fermé, `aria-disabled` natif sur Exporter, `aria-live="off"` sur le zoom, `lang` sur les noms de langues, `prefers-reduced-motion` appliqué aux transitions CSS.
- **Tiroir mobile (< 768 px) :** le registre s’affiche en superposition avec fond cliquable et fermeture par Échap ou ouverture de fiche ; la carte garde sa pleine largeur et la barre d’outils reste complète.
- **SEO, ressources & CSP :** favicon SVG sobre (`public/favicon.svg`, 466 o), `manifest.webmanifest`, `robots.txt`, `public/.nojekyll`, `meta description`, `referrer: no-referrer`, balises Open Graph / Twitter, préchargement de la carte par défaut, `<noscript>`, `placeholder.svg` corrigé en 4096², CSP resserrée (`connect-src 'none'` en production via plugin Vite, `img-src 'self'`, `object-src 'none'`, `manifest-src 'self'`).

### Lot 4 — Internationalisation & découpage du bundle
- **0 chaîne française en dur** dans les 9 autres langues (persistance, import, validation Zod, raccourcis, nom du fichier exporté), plus 15 améliorations du français de référence et harmonisation du portugais `pt-PT`.
- **Bundle fractionné :** JS initial réduit de **1,38 Mo (361 ko gzip, 1 fichier + avertissement > 500 ko)** à **1,06 Mo (303 ko gzip, 9 fichiers cachables, 0 avertissement)** ; 9 langues inactives, traductions officielles de nomenclature et 5 dialogues lourds chargés uniquement à la demande. Polyfill `modulepreload` désactivé (utilisait `fetch`, bloqué par `connect-src 'none'`).

### Lot 5 & Phase 9 — Documentation et finitions de ré-audit
- `README.md` mis à jour (`schemaVersion: 5`, exemple JSON avec vrai identifiant de lieu, commandes vérifiées, architecture, guide GitHub Pages) et `ATTRIBUTIONS.md` complété.
- `ci.yml` et `deploy-pages.yml` enrichis avec `npm run format:check`, permissions déplacées au niveau job et double exécution sur PR supprimée.

---

## 3. Points restants, limites et actions propriétaire

- **Actions nécessitant l’intervention du propriétaire :**
  1. **Licence (`LICENSE`) :** choisir une licence pour le code (ou indiquer explicitement l’absence de licence) et renseigner `"license"` dans `package.json`.
  2. **Auteurs des 3 lots d’icônes Steam Workshop** (`3433395382`, `1640096531`, `3380758937`) : remplacer « Steam Workshop » dans `public/assets/icons/catalog.json` et `ATTRIBUTIONS.md` par leurs pseudos exacts si souhaité.
  3. **Publication GitHub :** vérifier l’historique local, configurer le dépôt distant si nécessaire, exécuter `git push`, activer *Settings → Pages → Source: GitHub Actions* et les protections recommandées (*Dependabot alerts*, *Secret scanning*, protection de `main`).
- **Points mineurs / cosmétiques laissés en l’état (documentés, non bloquants) :**
  - L’aperçu d’import mentionne le nombre de marqueurs (« 0 marqueur ») même lorsqu’un fichier importe uniquement des annotations/joueurs/factions (les données sont bien importées).
  - `og:image` utilise un chemin relatif (`./assets/maps/map-0/preview.webp`) pour rester indépendant de l’URL finale du dépôt ; passer en URL absolue une fois l’URL GitHub Pages figée améliorera les aperçus sur Discord/Steam.
  - Quelques à-coups résiduels au zoom molette dans Firefox avec 500 marqueurs (p95 passé de 48,6 ms à 33–35 ms en headless ; Chromium tient 60 i/s).
  - Les traductions ajoutées dans 8 des 10 langues gagnent à être relues par des locuteurs natifs.
  - Safari/iOS et Firefox avec fenêtre visible (APZ complet) n’ont pas été testés dans cet environnement.

## 4. Verdict final

**Prêt pour GitHub et GitHub Pages** (sous réserve du choix de `LICENSE` par le propriétaire). Tous les contrôles statiques, unitaires, sécurité, accessibilité (`axe-core` = 0 violation) et navigateur (Chromium + Firefox, `/` et `/kenshimapmmo/`) sont verts.

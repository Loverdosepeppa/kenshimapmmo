# Contribuer à Kenshi Map

Merci de votre intérêt. Kenshi Map est une application 100 % locale (React, TypeScript, Vite) : aucun serveur, aucun compte, aucune requête réseau externe.

## Prérequis

- **Node.js 22.12 ou plus récent** (la version de référence est dans [`.nvmrc`](./.nvmrc)).
- npm (fourni avec Node.js).

## Installation

```bash
git clone <url-du-dépôt>
cd <dossier>
npm ci
```

## Commandes

| Commande               | Rôle                                                               |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run dev`          | Serveur de développement (http://localhost:5173)                   |
| `npm run typecheck`    | Vérification des types (`tsc -b`)                                  |
| `npm run lint`         | ESLint, zéro avertissement toléré                                  |
| `npm test`             | Tests unitaires (Vitest)                                           |
| `npm run check`        | `typecheck` + `lint` + `test` : à lancer avant chaque pull request |
| `npm run format:check` | Vérifie le formatage Prettier                                      |
| `npm run build`        | Build de production dans `dist/`                                   |
| `npm run preview`      | Aperçu local du build                                              |

La CI (`.github/workflows/ci.yml`) exécute `typecheck`, `lint`, `test` et `build` sur chaque pull request et chaque push.

## Règles d'architecture

Ces règles protègent les données des utilisateurs. Plusieurs sont vérifiées par ESLint.

1. **Séparation des données.** Les lieux du jeu (`src/data/game/`, `src/features/game-locations/`) et les marqueurs personnels (`src/features/markers/`) ne s'importent jamais entre eux, ni statiquement ni par `import()`. Un marqueur peut référencer un lieu par son identifiant, jamais l'inverse.
2. **Coordonnées.** Toute position sur la carte est normalisée `{ u, v }` dans `[0, 1]`, relative à l'image, jamais en pixels. Toutes les conversions passent par `src/map/coords.ts`. Ne recopiez pas ces formules ailleurs.
3. **Moteur de carte isolé.** `react-zoom-pan-pinch` ne s'importe que depuis `src/map/viewport/`.
4. **Persistance versionnée.** Les données personnelles vivent dans IndexedDB (Dexie) et le format d'export JSON porte un `schemaVersion`. Ne modifiez jamais une migration déjà publiée : ajoutez-en une nouvelle, avec ses tests.
5. **Aucune ressource tierce sans autorisation.** N'ajoutez pas d'image, de police, d'icône ou de donnée sans en documenter l'auteur et la licence ou l'autorisation dans [`ATTRIBUTIONS.md`](./ATTRIBUTIONS.md).
6. **Pas de requête réseau.** L'application doit continuer à fonctionner hors ligne, avec la politique de sécurité du contenu (CSP) de `index.html`.

## Conventions

- **Langue** : interface, documentation et messages de commit en **français**. Identifiants du code, types et noms de fichiers en **anglais**.
- **Textes de l'interface** : toujours via `src/i18n/` ; chaque clé doit exister dans les 10 langues (les tests le vérifient).
- **Style** : Prettier (`.prettierrc`) et `.editorconfig` ; fins de ligne LF.
- **Tests** : toute logique pure (coordonnées, import/export, migrations, schémas, filtres) s'accompagne de tests Vitest placés à côté du code (`*.test.ts`).
- **Commits** : messages courts à l'impératif, par exemple « Ajoute les lignes de liaison entre lieux ». Un commit par changement cohérent.
- **Dépendances** : justifiez toute nouvelle dépendance, et préférez ce qui est déjà présent.

## Pull requests

1. Créez une branche à partir de `main`.
2. Gardez les changements ciblés et ne mélangez pas refonte et nouvelle fonctionnalité.
3. Lancez `npm run check` et `npm run build` : tout doit passer.
4. Remplissez le modèle de pull request et décrivez ce que vous avez testé dans le navigateur, le cas échéant.
5. Ne joignez jamais un export JSON personnel à une issue ou à une pull request sans l'avoir relu : il contient vos marqueurs.

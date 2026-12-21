# Kenshi Map

Carte interactive autonome côté client pour l'univers de **Kenshi** (solo et partage de bases en multijoueur). Fonctionne intégralement dans le navigateur, sans compte, sans serveur et sans clé API.

## Fonctionnalités

- **304 lieux officiels de Kenshi** répartis en 9 catégories, avec recherche, filtres et pastilles adaptatives au zoom.
- **Marqueurs personnalisés** (ma base, base alliée, ressources, commerce, danger, recrutement, butin, point d'intérêt…) :
  - 3 formes géométriques, 12 icônes Lucide optionnelles, palettes de couleurs dédiées (dont transparence) et taille réglable.
  - Placement avec aperçu déplaçable à la souris ou ajustement directionnel au clavier.
  - Filtres personnalisés créables par l'utilisateur et tri multi-critères (nom, catégorie, statut, date, filtre personnalisé).
- **Sauvegarde locale et partage multijoueur** :
  - Persistance automatique dans IndexedDB avec synchronisation multi-onglets et résolution de conflits.
  - Exportation et importation **JSON versionnées** (`schemaVersion: 2`, rétrocompatible `v1`), avec fusion intelligente, détection de doublons géographiques potentiels et confirmation avant remplacement.
- **6 réglages indépendants** mémorisés localement (sans affecter vos marqueurs) :
  1. **Langue de l'interface** : `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`.
  2. **Nomenclature Kenshi** : noms originaux anglais ou traductions officielles vérifiées du jeu.
  3. **Thème graphique** : 8 thèmes CSS complets conformes WCAG AA.
  4. **Apparence de la carte** : 5 fonds cartographiques alignés (WebP optimisés).
  5. **Lot d'icônes** : icônes Lucide (défaut) ou icônes cartographiques originales de Kenshi.
  6. **Raccourcis clavier** : personnalisables depuis une liste blanche compatible navigateurs, désactivables et réinitialisables.

## Format d'export JSON (`schemaVersion: 2`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 2,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "customFilters": ["Escouade Nord"],
  "markers": [
    {
      "id": "uuid",
      "name": "Avant-poste",
      "description": "",
      "position": { "u": 0.5, "v": 0.5 },
      "shape": "circle",
      "color": "#d94b3d",
      "icon": "home",
      "iconColor": "#f5f5f5",
      "size": 18,
      "category": "base",
      "status": "in_progress",
      "tags": ["Escouade Nord"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ]
}
```

Les positions `u` et `v` sont des coordonnées normalisées dans `[0, 1]` indépendantes du fond de carte. Les fichiers `schemaVersion: 1` sont automatiquement migrés à l'import.

## Développement et publication sur GitHub Pages

Le dépôt inclut un workflow GitHub Actions (`.github/workflows/deploy-pages.yml`) qui compile et publie automatiquement le site sur GitHub Pages à chaque push sur `main` (activer *Settings → Pages → Source: GitHub Actions*).

Pour lancer en local (un serveur HTTP est nécessaire ; l'ouverture directe en `file://` n'est pas prise en charge par les modules ES des navigateurs) :

```bash
npm ci
npm run dev
```

Build de production :

```bash
npm run build
npm run preview
```

## Compatibilité

Navigateurs modernes (Chromium, Chrome, Firefox, Edge, Opera, Brave) sur Windows, Linux et macOS.

Voir [`ATTRIBUTIONS.md`](./ATTRIBUTIONS.md) pour les crédits et licences des ressources utilisées.

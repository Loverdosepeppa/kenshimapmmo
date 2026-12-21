# Kenshi Map

Carte interactive autonome côté client pour l'univers de **Kenshi** (solo et partage de bases en multijoueur). Fonctionne intégralement dans le navigateur, sans compte, sans serveur et sans clé API.

## Fonctionnalités

- **304 lieux officiels de Kenshi** répartis en 9 catégories, avec recherche, filtres, pastilles adaptatives au zoom et **suivi personnel** (statuts colorés comme _Visité_, filtres personnalisés, atténuation/transparence individuelle).
- **Marqueurs personnalisés** (ma base, base alliée, ressources, commerce, danger, recrutement, butin, point d'intérêt…) :
  - 3 formes géométriques, 12 icônes optionnelles (Kenshi originales par défaut ou Lucide), palettes de couleurs dédiées (dont transparence) et taille réglable.
  - **Libellés de nom sur la carte** (au-dessus, en dessous ou masqué ; taille, couleur et police réglables globalement et marqueur par marqueur).
  - Placement avec aperçu déplaçable à la souris ou ajustement directionnel au clavier, surlignage net depuis la liste comme depuis la carte.
  - **Statuts optionnels et personnalisés**, **filtres personnalisés** créables par l'utilisateur et tri multi-critères.
- **Sauvegarde locale et partage multijoueur** :
  - Persistance automatique dans IndexedDB avec synchronisation multi-onglets et résolution de conflits.
  - Exportation et importation **JSON versionnées** (`schemaVersion: 3`, rétrocompatible `v1` et `v2`), incluant marqueurs, filtres personnalisés, statuts personnalisés et suivi personnel des lieux.
- **Personnalisation complète et indépendante** (mémorisée localement sans affecter vos marqueurs) :
  1. **Langue de l'interface** (détection navigateur, repli `en-GB`) : `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, avec **guide d'utilisation (« Aide »)** intégré.
  2. **Nomenclature Kenshi** : noms originaux anglais ou traductions officielles vérifiées du jeu.
  3. **Thème graphique** : 8 thèmes CSS complets + **créateur de thème personnalisé** (couleurs, opacité, arrondis, police).
  4. **Polices par zone** : 6 polices libres auto-hébergées (dont _Exo 2_) réglables indépendamment sur 6 zones de l'interface.
  5. **Apparence de la carte** : 5 fonds cartographiques alignés (WebP optimisés).
  6. **Lot d'icônes** : icônes cartographiques originales de Kenshi (défaut) ou icônes Lucide.
  7. **Libellés & couleurs** : style par défaut des libellés de marqueurs, couleurs configurables pour chaque statut et filtre personnalisé, opacité des lieux atténués.
  8. **Raccourcis clavier** : personnalisables depuis une liste blanche compatible navigateurs, désactivables et réinitialisables.

## Format d'export JSON (`schemaVersion: 3`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 3,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "customFilters": ["Escouade Nord"],
  "customStatuses": ["Active"],
  "locationAnnotations": [
    {
      "locationId": "loc-the-hub-0_0",
      "status": "visited",
      "tags": ["Escouade Nord"],
      "dimmed": false,
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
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
      "status": "none",
      "tags": ["Escouade Nord"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ]
}
```

Les positions `u` et `v` sont des coordonnées normalisées dans `[0, 1]` indépendantes du fond de carte. Les fichiers `schemaVersion: 1` et `2` sont automatiquement migrés à l'import.

## Développement et publication sur GitHub Pages

Le dépôt inclut un workflow GitHub Actions (`.github/workflows/deploy-pages.yml`) qui compile et publie automatiquement le site sur GitHub Pages à chaque push sur `main` (activer _Settings → Pages → Source: GitHub Actions_).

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

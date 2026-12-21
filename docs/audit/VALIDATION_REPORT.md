# Rapport de validation (`VALIDATION_REPORT.md`)

- **Dépôt validé :** `F:\OpenCode\Pour Kenshi MMo\github-test\wormsgithubfinal`
- **Date :** 21 décembre 2026
- **Méthode :** chaque lot a été validé avant passage au suivant ; l’ensemble a fait l’objet d’un **deuxième audit indépendant** (Phase 8) sur la version de production compilée (`dist/`), servi à `/` et sous le sous-chemin GitHub Pages simulé `/kenshimapmmo/`, dans **Chromium** et **Firefox** (Playwright 1.66.1 + `axe-core` 4.14.1).

---

## 1. Comparaison des contrôles statiques et unitaires (avant → après)

| Contrôle | État initial (`6d8dcbe`) | État final | Verdict |
|---|---|---|---|
| `npm run typecheck` (`tsc -b`) | 0 erreur | 0 erreur | **OK** |
| `npm run lint` (`eslint . --max-warnings 0`) | 0 erreur, 0 avertissement | 0 erreur, 0 avertissement (+ règle `react-zoom-pan-pinch`) | **OK** |
| `npm run format:check` (`prettier --check .`) | Non configuré | 100 % conforme | **OK** |
| `npm test` (Vitest) | Absent (0 test) | **25 fichiers, 472 tests passés (0 échec)** | **OK** |
| `npm run build` | OK (avertissement chunk > 500 ko) | **OK, 0 avertissement** | **OK** |
| `npm ci --ignore-scripts` (clone propre) | Non testé | **OK** (typecheck + lint + test + build verts) | **OK** |
| `npm audit` | 0 vulnérabilité | **0 vulnérabilité** | **OK** |
| Intégrité du projet source (`github-test`) | Référence `6d8dcbe` | **Strictement intact** (`git status` ne montre que `?? wormsgithubfinal/`) | **OK** |

---

## 2. Comparaison navigateur, accessibilité et performances (Audit 4 → Phase 8)

Toutes les mesures ci-dessous ont été relevées sur le build de production (`dist/`), avec la vraie carte WebP 4096×4096.

| Mesure / contrôle | Avant (Audit 4) | Après (Phase 8, ré-audit indépendant) |
|---|---|---|
| Requêtes en erreur / 404 (`/` et `/kenshimapmmo/`, Chrome + Firefox) | 0 | **0** |
| Erreurs & avertissements console applicatifs (Chrome + Firefox) | 0 | **0** (plus erreur `FaviconLoader` Firefox éliminée) |
| Violations CSP (`connect-src 'none'`, `img-src 'self'`, `manifest-src 'self'`) | — | **0** |
| Violations `axe-core` (WCAG 2.2 AA + bonnes pratiques) | **6 règles en échec** (2 serious, 4 moderate) | **0 violation** sur 23 états, dans Chromium **et** Firefox |
| Aide défilable au clavier (`1024×600`) | Échec (`scrollTop` bloqué à 0) | **OK** (`0 → 80 → 416` via Flèche Bas / Page Bas) |
| Mobile `390×844` avec registre ouvert | Cassé (carte 102 px, barre coupée) | **OK** (tiroir superposé 288 px, carte 390×772, barre complète) |
| Messages français en dur en `en-GB` (import invalide / erreur IDB) | ≈ 20 chaînes françaises visibles | **0 chaîne française** |
| Export & import sans marqueur (annotations/joueurs/factions) | Bloqué | **OK** (testé en Chrome + Firefox) |
| Synchro 2 onglets (marqueurs + annotations/données secondaires) | Marqueurs seuls | **OK** (vérifié sur 2 pages dans le même contexte) |
| Transfert initial total | 3,78 Mo | **3,46 Mo** (−320 ko) |
| JavaScript chargé au démarrage | 1,38 Mo en 1 fichier (361 ko gzip) | **1,06 Mo en 9 fichiers (303 ko gzip)**, max 405 ko |
| LCP Chromium | 676–704 ms | **528–564 ms** (−20 %) |
| LCP Firefox | 854–1 526 ms | **720–763 ms** (1,2 s à froid) |
| CLS Chromium | 0,00001 | **≈ 0** |
| Zoom molette Chromium (304 lieux + 500 marqueurs) | 58,4 i/s | **60,0 i/s** |
| Zoom molette Firefox p95 (304 lieux + 500 marqueurs) | 48,6 ms | **33–35 ms** |

---

## 3. Découpage final du build (`dist/assets/`)

- **Chargement initial (9 fichiers JS cachables séparément) :** `app` (404,8 ko / 101,3 ko gz), `react` (217,8 ko), `radix` (145,2 ko), `dexie` (97,4 ko), `zod` (94,6 ko), `zoom` (49,3 ko), `vendor` (48,2 ko), `index` (1,3 ko), `rolldown-runtime` (0,6 ko) + `app.css` (64,6 ko / 11,7 ko gz).
- **Chargés uniquement à la demande :** 9 catalogues de langue (29,8 à 47,1 ko chacun), traductions officielles de nomenclature (32,0 ko), `SettingsDialog` (32,4 ko), `ImportDialog` (11,6 ko), `LocalBackupsDialog` (4,2 ko), `ResetLocationsTrackingDialog` (3,7 ko), `HelpDialog` (2,6 ko).

---

## 4. Limites de test explicites (non testé dans cet environnement)

- **Safari et iOS :** aucun moteur WebKit macOS/iOS disponible sur ce poste Windows.
- **Firefox avec fenêtre visible (APZ complet) :** les essais Playwright headless n’ont montré aucun avertissement `scroll-linked positioning`, et `ScrollArea` n’utilise plus Radix (simple `div` natif) ; une vérification rapide dans un Firefox de bureau reste bonne pratique.
- **Déploiement réel sur GitHub Actions / GitHub Pages :** aucune opération Git distante n’étant autorisée, les workflows ont été vérifiés par lecture, validation YAML et reproduction locale des mêmes étapes (`npm ci --ignore-scripts`, `format:check`, `typecheck`, `lint`, `test`, `build` + serveur sous `/kenshimapmmo/`).

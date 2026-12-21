# Rapport de sécurité DevSecOps (`SECURITY_REPORT.md`)

- **Dépôt audité :** `F:\OpenCode\Pour Kenshi MMo\github-test\wormsgithubfinal`
- **Date :** 21 décembre 2026
- **Périmètre :** code source, historique Git, dépendances npm, sécurité navigateur (CSP/en-têtes), stockage local, import JSON, workflows GitHub Actions et publication sur GitHub Pages (dépôt public).

---

## 1. Synthèse

- **Vulnérabilités CRITIQUES :** 0
- **Vulnérabilités ÉLEVÉES corrigées :** 1 (permissions trop larges du workflow `deploy-pages.yml`)
- **Point juridique ÉLEVÉ en attente du propriétaire :** absence de fichier `LICENSE` (non choisi à la place du propriétaire)
- **Vulnérabilités `npm audit` :** 0 (en production comme en développement)
- **Secrets exposés :** 0 (fichiers suivis et historique Git vérifiés ; l’auteur des commits utilise une adresse `users.noreply.github.com`)

---

## 2. Contrôles applicatifs (OWASP)

| Domaine | État vérifié |
|---|---|
| **Secrets & données sensibles** | Aucune clé API, mot de passe, jeton (`ghp_`, `github_pat_`, `AKIA`, `sk-`, `AIza`), fichier `.env` ou chemin local personnel dans les fichiers ni dans l’historique Git. `.gitignore` bloque désormais `.env` et `.env.*` (sauf `.env.example`). |
| **Injection XSS / HTML / JS** | Aucun `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` ni URL `javascript:`. |
| **Injection CSS (créateur de thème)** | Couleurs strictement validées (`/^#[0-9a-f]{6}$/i`), valeurs numériques bornées et gardées par `Number.isFinite`, polices restreintes au catalogue `z.enum`, écriture exclusive via CSSOM (`style.setProperty`) avec purge entre thèmes. |
| **Import JSON & anti-DoS / pollution de prototype** | Limite de 10 Mo vérifiée avant lecture, `JSON.parse` protégé, plafonds sur toutes les collections (5 000 marqueurs, 500 joueurs, 200 factions, 1 000 annotations, 50 filtres, 50 statuts), longueurs bornées, schémas Zod en mode `jitless`, préfixe `loc-` réservé, clés interdites élargies (`__proto__`, `constructor`, `prototype`, `toLocaleString`, `isPrototypeOf`, `propertyIsEnumerable`, `__defineGetter__`…) + `Object.hasOwn`. |
| **Stockage navigateur** | Toutes les lectures `localStorage`, `sessionStorage` et IndexedDB sont revalidées par `safeParse` avec repli sûr ; `<ErrorBoundary>` isole les erreurs de rendu et ne réinitialise que `kenshi-map.pref.*` sans toucher aux marqueurs. |
| **Requêtes externes** | **0 requête externe** (application 100 % autonome). |

---

## 3. Sécurité navigateur (CSP et métadonnées)

- **CSP en production (`dist/index.html`) :**
  `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; manifest-src 'self'; base-uri 'none'; form-action 'none'`
  - `connect-src 'none'` est injecté automatiquement en production par un plugin Vite (`connect-src 'self'` conservé en `dev` pour le WebSocket HMR).
  - `blob:` et `data:` ont été retirés de `img-src` après vérification qu’aucune image ne les utilise.
  - `'unsafe-inline'` sur `style-src` reste nécessaire pour Radix (`react-remove-scroll`) et les styles inline React ; le risque est atténué par l’absence totale de point d’injection HTML.
- **Politique de référent :** `<meta name="referrer" content="no-referrer" />`.
- **Limites propres à GitHub Pages (documentées dans `SECURITY.md` et `README.md`) :**
  1. **Origine partagée `<utilisateur>.github.io` :** tous les sites Pages d’un même compte partagent `IndexedDB` et `localStorage`. Recommandation : sauvegardes JSON régulières, ou utilisation d’un domaine personnalisé.
  2. **En-têtes HTTP (`X-Frame-Options`, `frame-ancestors`, `X-Content-Type-Options`, `Permissions-Policy`) :** non configurables sur GitHub Pages seul ; un domaine personnalisé derrière un CDN permettrait de les ajouter.

---

## 4. Chaîne logicielle (Dépendances & GitHub Actions)

- **Dépendances :**
  - `npm audit` = **0 vulnérabilité**.
  - CLI `shadcn` retirée des `devDependencies` (−32+ dépendances transitives), `tw-animate-css` déplacé en `devDependencies`.
  - `react-zoom-pan-pinch` conservé épinglé en `4.4.0`.
  - `npm ci --ignore-scripts` vérifié fonctionnel (aucun script postinstall requis pour le build ou les tests).
- **Workflows `.github/workflows/ci.yml` et `deploy-pages.yml` :**
  - `permissions: {}` au niveau workflow ; droits minimaux accordés job par job (`contents: read` sur `build`/`check` ; `pages: write` + `id-token: write` uniquement sur `deploy`).
  - `persist-credentials: false` sur `actions/checkout`, `timeout-minutes` sur chaque job, `cancel-in-progress: false` sur Pages.
  - Les 4 actions officielles sont épinglées par SHA complet de 40 caractères (vérifiés via l’API GitHub le 21/12/2026) : `actions/checkout@3d3c42e…` (`v7.0.1`), `actions/setup-node@8fccf15…` (`v7.2.0`), `actions/upload-pages-artifact@184611a…` (`v5.0.1`), `actions/deploy-pages@368f825…` (`v5.0.1`).
  - `.github/dependabot.yml` ajouté pour surveiller `npm` et `github-actions` chaque semaine.
- **Recommandations à activer sur GitHub après `git push` :**
  - *Settings → Code security* : activer *Dependabot alerts*, *Secret scanning* et *Push protection* (gratuits sur dépôt public).
  - *Settings → Branches / Rulesets* : protéger `main` avec vérification obligatoire du workflow `CI`.
  - *Settings → Environments → github-pages* : limiter le déploiement à `main`.

# Sélection et routage des modèles IA (`AI_MODEL_ROUTING.md`)

- **Date de vérification :** 21 décembre 2026 (édition QuelleIA `2026-W52`, 21 décembre 2026 ; Web design relevé le 7 décembre 2026 ; dossier Traduction du 24 novembre 2026)
- **Fournisseur exclusif :** OpenRouter (via la connexion configurée dans OpenCode — aucune API directe Anthropic/Google/OpenAI utilisée)
- **Plafond tarifaire strict :** `≤ $20 / 1 M tokens` en entrée **ET** `≤ $20 / 1 M tokens` en sortie (vérifiés séparément) ; `≤ $4.25` par génération/retouche d’image
- **Taux de change EUR/USD consulté :** **1 EUR = 1,0704 USD** (BCE via `api.frankfurter.app`, date du 18 décembre 2026) → plafond de `$20,00 USD ≈ 18,68 €` (compatible avec le budget maximal d’environ 20 €)
- **Source des tarifs exacts :** API publique OpenRouter (`https://openrouter.ai/api/v1/models` et `/models/<id>/endpoints`) + catalogue OpenCode `openrouter`.

---

## 1. Modèles sélectionnés et effectivement utilisés

| Domaine / rôle | Tâche dans la mission | Classement QuelleIA consulté | Rang · Score (marge 90 %) · Couverture · Statut | Identifiant OpenRouter exact | Entrée / Sortie (USD / 1 M) | Cache / Image (USD) | Équiv. € (indicatif) | Fournisseurs standards admissibles | Justification |
|---|---|---|---|---|---|---|---|---|---|
| **Coordination, orchestration, agents, raisonnement** | Coordinateur principal de la mission (session principale) | [Agents](https://quelleia.com/classement/agents/), [Général](https://quelleia.com/classement/), [Raisonnement](https://quelleia.com/classement/raisonnement/) | Agents **#1** · 103,7 (101,8–105,6) · 78 % (7 mes.) · Confirmé<br>Général **#2** (ex æquo #1) · 103,1 · 100 % (31 mes.)<br>Raisonnement **#3** (#1 admissible) · 105,6 · 78 % | `openrouter/google/gemini-4-neon` | **$3,00 / $15,00** | Cache lecture : `$0,15/M`<br>Image entrée : `$0,000003/tok` | 2,80 € / 14,01 € | `google-ai-studio`, `google-vertex/global` ($3/$15) ; `flex` ($1,50/$7,50). *(Endpoints opt-in `/priority` à $5,40/$27 non utilisés)* | Meilleur modèle au classement Agents et #1 admissible en Raisonnement/Général ; contexte 1 M, appels d’outils et vision natifs ; correspond à la préférence initiale tout en restant sous le plafond. |
| **Code complexe, Web design, UX, accessibilité, français, i18n, sécurité & QA indépendante** | Audit 3 (Sécurité/GitHub), Audit 4 (UX/a11y/SEO/i18n), Lots 2, 3 et 4, Phase 8 (Ré-audit indépendant QA & sécurité) | [Code](https://quelleia.com/classement/code/), [Web design](https://quelleia.com/web-design/), [Web](https://quelleia.com/classement/web/), [Français](https://quelleia.com/classement/francais/), [Traduction](https://quelleia.com/traduction/), [Vision](https://quelleia.com/classement/vision/), [Sécurité](https://quelleia.com/classement/securite/) | Code **#2** (#1 admissible) · 100,8 (98,5–103,1) · 75 % (9 mes.) · Confirmé<br>Web design **#1** · Elo 1 454 (68,9 %, 2 846 duels)<br>Français **#1** · 101,8 · 50 % · Confirmé<br>Vision **#5** · 100,5 · 75 % (3 mes.) | `openrouter/anthropic/claude-opus-5.5#high` | **$4,00 / $20,00** | Cache lecture : `$0,20/M`<br>Cache écriture : `$5,00/M` | 3,74 € / 18,68 € | `anthropic`, `amazon-bedrock`, `azure/global`, `google-vertex/global`, `claude-on-aws` (tous $4/$20). *(Endpoint opt-in `anthropic/fast` à $8/$40 non utilisé)* | #1 admissible simultanément en Code, Web design, Web et Français, avec vision solide (75 % de couverture) et variante officielle `high` supportée. Atteint exactement le plafond de $20/M en sortie sans le dépasser. Complété par des outils locaux (`npm audit`, `axe-core`, Playwright) en sécurité (dossier QuelleIA sans classement actif). |
| **Inventaire, architecture, audit qualité & Lot 1 (outillage/tests/CI)** | Audit 1 (Architecture & ressources), Audit 2 (Qualité/perf/commentaires), Lot 1 (Vitest, CI/CD, Git) | [Code](https://quelleia.com/classement/code/), [Français](https://quelleia.com/classement/francais/) | Code **#5** (ex æquo #1) · 99,5 (96,6–102,4) · 67 % (8 mes.) · Confirmé<br>Français **#10** · 95,6 · 100 % (10 mes.) | `openrouter/anthropic/claude-sonnet-5.5#high` | **$2,00 / $10,00** | Cache lecture : `$0,10/M`<br>Cache écriture : `$2,50/M` | 1,87 € / 9,34 € | `anthropic`, `google-vertex/global`, `amazon-bedrock`, `azure/global`, `claude-on-aws` (0 endpoint > $2/$10) | Ex æquo avec le top Code pour moitié moins cher qu’Opus 5.5, aucun endpoint au-dessus de $10/M en sortie : idéal pour maîtriser la consommation sur les audits parallèles et l’outillage. |

---

## 2. Génération et retouche d’images

- **Usage dans cette mission :** **aucune génération ni retouche d’image par IA n’a été nécessaire** (les 5 cartes WebP et les 88 icônes existantes ont été préservées intactes, et le favicon + `placeholder.svg` sont des SVG propres édités en XML).
- **Vérification préventive effectuée :** sur [QuelleIA Images](https://quelleia.com/images/), #1 `GPT Image 2.6 Sunburst` (98,4) et #2 `GPT Image 2.5 Sunburst` (97,1) sont en tête, mais leur tarif unitaire exact n’était pas exposé dans `/api/v1/models` au moment du contrôle ; conformément à la règle « tarif exact inconnu = modèle interdit », ils n’auraient pas été appelés sans vérification préalable. Alternative vérifiée avec tarif explicite : `openrouter/google/gemini-nano-banana-3` (rang #8, score 91,6, `$1,50/M` entrée, `$7,50/M` sortie texte, `$0,00003/tok` sortie image).

---

## 3. Concurrents examinés et éliminés

| Modèle | Rang QuelleIA notable | Tarif OpenRouter (USD / 1 M) | Motif d’exclusion |
|---|---|---|---|
| `openai/gpt-6.3-astra` | #1 Général (106,0), #1 Raisonnement (108,6), #1 Web (107,9), #1 Écriture (107,3) | $8,00 / **$40,00** | **Interdit :** sortie > $20/M |
| `anthropic/claude-fable-5.2` | #1 Code (103,1), #2 Raisonnement (106,3), #3 Agents (101,8) | $8,00 / **$40,00** | **Interdit :** sortie > $20/M |
| `openai/gpt-6.2-astra` | #1 Vision (103,1), #2 Agents (103,1), #3 Général (102,4) | $8,00 / **$40,00** | **Interdit :** sortie > $20/M |
| `openai/gpt-6-astra` | #2 Web design (Elo 1 405), #3 Français (100,5) | $10,00 / **$50,00** | **Interdit :** sortie > $20/M |
| `anthropic/claude-fable-5.1` | #4 Code (99,5) | $10,00 / **$50,00** | **Interdit :** sortie > $20/M |
| `anthropic/claude-opus-5` | #11 Code (97,2) | $5,00 / **$25,00** | **Interdit :** sortie > $20/M |
| `google/gemini-4-carbon` | #3 Code (100,1, 42 % cov.), #2 Écriture (105,0) | $4,00 / $20,00 | Admissible, mais couverture Code inférieure (42 % contre 75 % pour Opus 5.5) |
| `openai/gpt-6.2-sol` | #3 Vision (102,7, 50 % cov.), #6 Raisonnement (102,7) | $2,00 / $10,00 | Admissible, retenu en secours ; Opus 5.5 offre une couverture Vision supérieure (75 %) et cumule #1 Web design + #1 Français |

---

## 4. Suivi de consommation

L’environnement OpenCode de cette session ne fournit pas d’outil d’interrogation directe du compteur de dépense OpenRouter en USD ; le montant exact consommé est consultable dans le tableau de bord OpenRouter (*Activity*). Nombre d’agents lancés : 4 agents d’audit initial (lecture seule), 4 agents d’implémentation (Lots 1 à 4), 1 agent de ré-audit indépendant (Phase 8).

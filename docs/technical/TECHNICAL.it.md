[Français](../TECHNICAL.md) | [English](./TECHNICAL.en.md) | [Español](./TECHNICAL.es.md) | **Italiano** | [Português](./TECHNICAL.pt.md) | [Türkçe](./TECHNICAL.tr.md) | [Українська](./TECHNICAL.uk.md) | [Русский](./TECHNICAL.ru.md)

[← Torna alla presentazione](../readme/README.it.md)

# Kenshi Map MMO — Documentazione tecnica

**Sito online:** https://loverdosepeppa.github.io/kenshimapmmo/

Mappa interattiva autonoma lato client per il mondo di **Kenshi**, pensata per il gioco in solitaria e per la condivisione delle basi in modalità multigiocatore / MMO. L'applicazione funziona interamente nel browser, senza account, senza server e senza richieste esterne.

## Funzionalità

- **304 luoghi ufficiali di Kenshi** (suddivisi in 8 categorie attive e 1 categoria «Negozi e mercanti» riservata a dati futuri; 9 luoghi verificati singolarmente e 295 ricavati dalle coordinate estratte dal gioco), con ricerca, filtri, punti che si adattano allo zoom, riposizionamento automatico delle etichette vicino ai bordi e **monitoraggio personale** (stati contraddistinti da colori, tag personalizzati, attenuazione e trasparenza per singolo luogo, giocatori e fazioni associati).
- **Marcatori personalizzati** (la mia base, base alleata, risorse, commercio, pericolo, reclutamento, bottino, punto d'interesse e altro):
  - 3 forme geometriche, 12 icone facoltative, palette di colori dedicate (con un contorno chiaro automatico per i colori scuri e un'opzione trasparente) e dimensione regolabile;
  - **etichette sulla mappa** (sopra, sotto o nascoste; dimensione, colore e carattere configurabili globalmente e per singolo marcatore);
  - posizionamento con un clic sulla mappa, con un'anteprima che si può trascinare o riposizionare con un altro clic; evidenziazione dall'elenco o dalla mappa;
  - **categorie personalizzate**, **stati personalizzati**, **filtri personalizzati**, colori a scelta (palette, selettore nativo o codice esadecimale), assegnazione a **giocatori** e **fazioni** e ordinamento per più criteri.
- **Modalità «Collega»:** traccia segmenti tratteggiati tra luoghi e marcatori (clic o Ctrl+clic) per visualizzare itinerari o alleanze.
- **Giocatori, fazioni e backup locali:** gestione dedicata nel registro e punti di ripristino locali in IndexedDB (con conferma prima dell'eliminazione e backup automatico prima che un'importazione sostituisca i dati esistenti).
- **Salvataggio locale e condivisione in modalità multigiocatore:**
  - persistenza automatica in IndexedDB (`kenshi-map-user`) con sincronizzazione tra schede (`BroadcastChannel`), risoluzione dei conflitti e riscrittura completa se il database viene eliminato durante l'uso;
  - **esportazione e importazione in formato JSON versionato (`schemaVersion: 6`, retrocompatibile con v1–v5)**, disponibili in presenza di almeno un dato personale (marcatori, monitoraggio dei luoghi, categorie, stati o filtri personalizzati, giocatori o fazioni).
- **Personalizzazione completa e indipendente** (le impostazioni vengono salvate localmente senza influire sui dati):
  1. **Lingua dell'interfaccia** (11 varianti linguistiche caricate su richiesta, rilevamento dal browser e `en-GB` come opzione di riserva): `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR`, con una **guida all'uso («Aiuto»)** integrata.
  2. **Nomenclatura di Kenshi:** nomi originali in inglese o traduzioni ufficiali del gioco (caricate su richiesta).
  3. **Tema grafico:** 8 temi CSS completi e uno **strumento per creare temi personalizzati** (colori, opacità, angoli arrotondati, carattere e anteprima del contrasto).
  4. **Caratteri per area:** 6 caratteri con licenza libera, ospitati sullo stesso sito e configurabili in modo indipendente in 6 aree.
  5. **Aspetto della mappa:** 5 sfondi cartografici allineati (WebP 4096×4096).
  6. **Pacchetti di icone:** 5 pacchetti integrati (Kenshi come predefinito, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG), uno **strumento per creare pacchetti personalizzati** e colori per categoria.
  7. **Etichette e colori:** stile predefinito delle etichette, colori per stati e filtri personalizzati e opacità dei luoghi attenuati.
  8. **Scorciatoie da tastiera:** personalizzabili a partire da un elenco di combinazioni consentite compatibili con i browser; si possono disattivare e ripristinare.

## Tecnologie e architettura

- **Stack:** React 19, TypeScript in modalità strict (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (fissato alla versione `4.4.0`), Dexie (IndexedDB), Zustand, Zod (`jitless`, compatibile con una CSP restrittiva), Vitest, `fake-indexeddb`, ESLint e Prettier.
- **Organizzazione di `src/`:**
  - `src/app/` — layout principale (`AppLayout`), coordinamento delle schede e scorciatoie globali;
  - `src/data/game/` — dati ufficiali del gioco in sola lettura (`locations.json`, `nomenclature.json`, categorie), **rigorosamente separati** dai marcatori personali (separazione controllata da ESLint);
  - `src/map/` — conversioni delle coordinate normalizzate `{ u, v } ∈ [0, 1]` (`coords.ts`) e motore di visualizzazione isolato (`viewport/`: scala inversa, dimensioni dei punti e riposizionamento delle etichette applicati direttamente al DOM senza rendering di React);
  - `src/layers/` — livelli dichiarati in `registry.ts` (sfondo, luoghi del gioco, linee di collegamento, marcatori personali);
  - `src/features/` — moduli funzionali (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`);
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## Formato di esportazione JSON (`schemaVersion: 6`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 6,
  "exportedAt": "2026-12-21T12:00:00.000Z",
  "customFilters": ["Escouade Nord"],
  "customCategories": ["Mine de fer"],
  "customStatuses": ["Active"],
  "locationAnnotations": [
    {
      "locationId": "loc-18919-newwworld-mod--510_29",
      "status": "visited",
      "tags": ["Escouade Nord"],
      "dimmed": false,
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "players": [
    {
      "id": "player-1",
      "name": "Bip",
      "notes": "",
      "factionIds": ["faction-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "factions": [
    {
      "id": "faction-1",
      "name": "Guilde libre",
      "color": "#b4532a",
      "notes": "",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "markers": [
    {
      "id": "00000000-0000-4000-8000-000000000001",
      "name": "Avant-poste",
      "description": "",
      "position": { "u": 0.5, "v": 0.5 },
      "shape": "circle",
      "color": "#d94b3d",
      "size": 18,
      "category": "base",
      "status": "none",
      "icon": "home",
      "iconColor": "#f5f5f5",
      "tags": ["Escouade Nord"],
      "ownerPlayerIds": ["player-1"],
      "factionIds": ["faction-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ]
}
```

Le posizioni `u` e `v` sono coordinate normalizzate in `[0, 1]`, indipendenti dallo sfondo della mappa. I file con `schemaVersion` da 1 a 5 vengono migrati automaticamente alla versione 6 durante l'importazione. `customFilters` e `customCategories` vengono omessi se vuoti. `category` contiene un identificatore integrato (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) oppure il nome di una categoria personalizzata, aggiunta automaticamente a `customCategories` durante l'importazione.

## Prerequisiti e installazione

- **Node.js ≥ 22.12** (vedi `.nvmrc`) e npm.
- È necessario un server HTTP locale: i moduli ES dei browser non supportano l'apertura diretta dell'applicazione tramite `file://`.

```bash
npm ci
npm run dev
```

## Comandi verificati

| Comando                | Funzione                                             |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Server di sviluppo locale (`http://localhost:5173`)  |
| `npm run build`        | Verifica TypeScript (`tsc -b`) e build di produzione |
| `npm run preview`      | Anteprima locale della directory `dist/`             |
| `npm run typecheck`    | Verifica dei tipi (`tsc -b`)                         |
| `npm run lint`         | Analisi statica con ESLint (`--max-warnings 0`)      |
| `npm test`             | Suite di test unitari Vitest                         |
| `npm run format:check` | Controllo della formattazione con Prettier           |
| `npm run check`        | Esegue `typecheck`, `lint` e `test` in sequenza      |

## Pubblicazione su GitHub Pages

Il repository include due workflow di GitHub Actions:

- `.github/workflows/ci.yml` — esegue il controllo dei tipi, il lint, i test unitari e la build a ogni push e pull request;
- `.github/workflows/deploy-pages.yml` — verifica e pubblica automaticamente `dist/` su GitHub Pages a ogni push su `main` (attiva _Settings → Pages → Source: GitHub Actions_).

L'applicazione viene compilata con `base: './'` e percorsi rigorosamente relativi: funziona sia alla radice di un dominio sia in un sottopercorso come `https://<utilisateur>.github.io/<depot>/`.

> **Nota sui dati locali:** su GitHub Pages (`<utilisateur>.github.io`), i progetti pubblicati con lo stesso account condividono l'origine nel browser. Usa regolarmente l'esportazione JSON per conservare una copia al di fuori del browser.

## Compatibilità

Testato su **Chromium** (Chrome, Edge, Opera, Brave) e **Firefox** in formato desktop (da 1024×600 a 1920×1080) e in formati compatti (pannello a scomparsa per dispositivi mobili sotto i 768 px). Safari e iOS non sono coperti dai test automatizzati.

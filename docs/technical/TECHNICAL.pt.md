[Français](../TECHNICAL.md) | [English](./TECHNICAL.en.md) | [Español](./TECHNICAL.es.md) | [Italiano](./TECHNICAL.it.md) | **Português** | [Türkçe](./TECHNICAL.tr.md) | [Українська](./TECHNICAL.uk.md) | [Русский](./TECHNICAL.ru.md)

[← Voltar à apresentação](../readme/README.pt.md)

# Kenshi Map MMO — Documentação técnica

**Site online:** https://loverdosepeppa.github.io/kenshimapmmo/

Mapa interativo autônomo do universo de **Kenshi**, para jogar sozinho ou compartilhar bases em partidas multijogador / MMO. O aplicativo funciona inteiramente no navegador, sem conta, sem servidor e sem requisições externas.

## Funcionalidades

- **304 locais oficiais de Kenshi** (distribuídos em 8 categorias ativas e 1 categoria «Lojas e vendedores» reservada para dados futuros; 9 locais verificados individualmente e 295 obtidos a partir de coordenadas extraídas do jogo), com busca, filtros, pontos que se ajustam ao zoom, reposicionamento automático dos rótulos perto das bordas e **acompanhamento pessoal** (status identificados por cores, etiquetas personalizadas, atenuação e transparência por local e associação a jogadores e facções).
- **Marcadores personalizados** (minha base, base aliada, recursos, comércio, perigo, recrutamento, saque, ponto de interesse e outros):
  - 3 formas geométricas, 12 ícones opcionais, paletas de cores próprias (com contorno claro automático para cores escuras e opção transparente) e tamanho ajustável;
  - **rótulos no mapa** (acima, abaixo ou ocultos; tamanho, cor e fonte ajustáveis de forma global e por marcador);
  - posicionamento com um clique no mapa, com uma prévia que pode ser arrastada ou reposicionada com outro clique, e realce a partir da lista ou do mapa;
  - **categorias personalizadas**, **status personalizados**, **filtros personalizados**, escolha de cores (paleta, seletor nativo ou código hexadecimal), atribuição a **jogadores** e **facções** e ordenação por vários critérios.
- **Modo «Conectar» («Ligar» em português de Portugal):** traçado de segmentos pontilhados entre locais e marcadores (clique ou Ctrl+clique) para visualizar rotas ou alianças.
- **Facções oficiais do jogo:** filtro de locais por qualquer uma das **58 facções de Kenshi** (principais, menores e ambientais, com chaves `game:<stringId>`), cada uma com sua **composição racial em porcentagem** (com base na wiki ou em estimativas) e suas **hostilidades em relação a determinadas raças**.
- **Raças:** 7 sub-raças básicas (`greenlander`, `scorchlander`, `shek`, `skeleton`, `hive_prince`, `hive_worker`, `hive_soldier`, com nomes localizados de acordo com a nomenclatura escolhida) e **raças personalizáveis** (nome e cor). É possível atribuir uma raça a cada jogador (`raceId`) e indicar raças hostis para cada facção (`hostileRaceIds`).
- **Diplomacia unilateral:** postura de uma facção em relação a outra (`ally`, `peace`, `neutral`, `war`), com **alterações locais** que substituem as relações canônicas do jogo. Ao realçar uma facção, aparecem **halos de guerra, aliança ou paz** no mapa ao redor dos locais das facções relacionadas. A exibição e as cores podem ser ajustadas em **Configurações → «Raças e diplomacia»**.
- **Jogadores, facções e backups locais:** gerenciamento dedicado no registro e pontos de restauração locais no IndexedDB (com confirmação antes da exclusão e backup automático antes de substituir dados em uma importação).
- **Salvamento local e compartilhamento multijogador:**
  - persistência automática no IndexedDB (`kenshi-map-user`, esquema Dexie **v6** com as tabelas `customRaces` e `diplomacyRelations`), com sincronização entre abas (`BroadcastChannel`), resolução de conflitos e regravação completa caso o banco de dados seja excluído durante o uso;
  - **exportação e importação em JSON com controle de versão (`schemaVersion: 7`, compatível com as versões 1 a 6)**, disponíveis assim que houver algum dado pessoal (marcadores, acompanhamento de locais, categorias, status ou filtros personalizados, jogadores, facções, raças personalizadas ou relações diplomáticas).
- **Personalização completa e independente** (salva localmente sem afetar seus dados):
  1. **Idioma da interface** (11 variantes de idioma carregadas sob demanda, detecção pelo navegador e `en-GB` como alternativa): `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR`, com **guia de uso («Ajuda»)** integrado.
  2. **Nomenclatura de Kenshi:** nomes originais em inglês ou traduções oficiais do jogo (carregadas sob demanda).
  3. **Tema visual:** 8 temas CSS completos e um **criador de temas personalizados** (cores, opacidade, arredondamento de cantos, fonte e prévia do contraste).
  4. **Fontes por área:** 6 fontes livres hospedadas no próprio site e configuráveis de forma independente em 6 áreas.
  5. **Aparência do mapa:** 5 fundos cartográficos alinhados (WebP 4096×4096).
  6. **Pacotes de ícones:** 5 pacotes integrados (Kenshi por padrão, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG), um **criador de pacotes personalizados** e cores por categoria.
  7. **Rótulos e cores:** estilo padrão dos rótulos, cores dos status e filtros personalizados e opacidade dos locais atenuados.
  8. **Atalhos de teclado:** personalizáveis a partir de uma lista de combinações permitidas compatíveis com os navegadores; podem ser desativados e redefinidos.

## Tecnologias e arquitetura

- **Stack:** React 19, TypeScript em modo estrito (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (fixado na versão `4.4.0`), Dexie (IndexedDB), Zustand, Zod (`jitless`, compatível com uma CSP estrita), Vitest, `fake-indexeddb`, ESLint e Prettier.
- **Organização de `src/`:**
  - `src/app/` — layout principal (`AppLayout`), coordenação das fichas e atalhos globais;
  - `src/data/game/` — dados oficiais do jogo somente para leitura (`locations.json`, `nomenclature.json`, categorias), **estritamente separados** dos marcadores pessoais (separação verificada pelo ESLint);
  - `src/map/` — conversões de coordenadas normalizadas `{ u, v } ∈ [0, 1]` (`coords.ts`) e motor de visualização isolado (`viewport/`: escala inversa, ajuste do tamanho dos pontos e reposicionamento dos rótulos aplicados diretamente ao DOM, sem renderização do React);
  - `src/layers/` — camadas declaradas em `registry.ts` (fundo, locais do jogo, linhas de ligação, marcadores pessoais);
  - `src/features/` — módulos de funcionalidades (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`);
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## Formato de exportação JSON (`schemaVersion: 7`)

```json
{
  "format": "kenshi-map-markers",
  "schemaVersion": 7,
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
      "factionId": "faction-1",
      "raceId": "shek",
      "locationRefs": [],
      "notes": "",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "factions": [
    {
      "id": "faction-1",
      "name": "Guilde libre",
      "color": "#b4532a",
      "description": "",
      "hostileRaceIds": ["skeleton", "race-1"],
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "customRaces": [
    {
      "id": "race-1",
      "name": "Nomade des dunes",
      "color": "#6a9e5f",
      "createdAt": "2026-12-21T12:00:00.000Z",
      "updatedAt": "2026-12-21T12:00:00.000Z"
    }
  ],
  "diplomacyRelations": [
    {
      "id": "faction-1->game:defaultEmpireFactionSID",
      "fromFactionId": "faction-1",
      "toFactionId": "game:defaultEmpireFactionSID",
      "stance": "war",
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

As posições `u` e `v` são coordenadas normalizadas em `[0, 1]`, independentes do fundo do mapa. Os arquivos com `schemaVersion` de 1 a 6 são migrados automaticamente para a versão 7 na importação. `customRaces` e `diplomacyRelations` são omitidos quando estão vazios. `raceId` e `hostileRaceIds` aceitam identificadores de raças básicas ou personalizadas. Uma relação diplomática é **direcional** (`fromFactionId` → `toFactionId`, identificador `from->to`) e pode ter como destino uma facção pessoal ou oficial (`game:<stringId>`). `customFilters` e `customCategories` são omitidos quando estão vazios. `category` contém um identificador integrado (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) ou o nome de uma categoria personalizada, que é adicionada automaticamente a `customCategories` na importação.

## Pré-requisitos e instalação

- **Node.js ≥ 22.12** (consulte `.nvmrc`) e npm.
- É necessário um servidor HTTP local: os módulos ES dos navegadores não permitem abrir o aplicativo diretamente via `file://`.

```bash
npm ci
npm run dev
```

## Comandos verificados

| Comando                | Função                                                      |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Servidor de desenvolvimento local (`http://localhost:5173`) |
| `npm run build`        | Verificação do TypeScript (`tsc -b`) e build de produção    |
| `npm run preview`      | Prévia local do diretório `dist/`                           |
| `npm run typecheck`    | Verificação de tipos (`tsc -b`)                             |
| `npm run lint`         | Análise estática com ESLint (`--max-warnings 0`)            |
| `npm test`             | Suíte de testes unitários do Vitest                         |
| `npm run format:check` | Verificação da formatação com Prettier                      |
| `npm run check`        | Executa `typecheck`, `lint` e `test` em sequência           |

## Publicação no GitHub Pages

O repositório inclui dois fluxos de trabalho do GitHub Actions:

- `.github/workflows/ci.yml` — executa a verificação de formatação, de tipos, o lint, os testes unitários e o build a cada pull request;
- `.github/workflows/deploy-pages.yml` — verifica e publica automaticamente `dist/` no GitHub Pages a cada push em `main` (ative _Settings → Pages → Source: GitHub Actions_).

O aplicativo é compilado com `base: './'` e caminhos estritamente relativos, por isso funciona tanto na raiz de um domínio quanto em um subcaminho como `https://<utilisateur>.github.io/<depot>/`.

> **Nota sobre os dados locais:** no GitHub Pages (`<utilisateur>.github.io`), os projetos publicados na mesma conta compartilham uma origem no navegador. Use a exportação JSON regularmente para manter uma cópia fora do navegador.

## Compatibilidade

Testado no **Chromium** (Chrome, Edge, Opera, Brave) e no **Firefox** em resoluções de desktop (1024×600 a 1920×1080) e em formatos compactos (painel móvel abaixo de 768 px). Safari e iOS não são cobertos por testes automatizados.

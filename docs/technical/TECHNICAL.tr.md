[Français](../TECHNICAL.md) | [English](./TECHNICAL.en.md) | [Español](./TECHNICAL.es.md) | [Italiano](./TECHNICAL.it.md) | [Português](./TECHNICAL.pt.md) | **Türkçe** | [Українська](./TECHNICAL.uk.md) | [Русский](./TECHNICAL.ru.md)

[← Tanıtıma dön](../readme/README.tr.md)

# Kenshi Map MMO — Teknik dokümantasyon

**Çevrimiçi site:** https://loverdosepeppa.github.io/kenshimapmmo/

**Kenshi** evreni için istemci tarafında çalışan bağımsız etkileşimli harita (tek oyunculu kullanım ve çok oyunculu / MMO ortamında üs paylaşımı için). Uygulama hesap, sunucu veya harici istek gerektirmeden tamamen tarayıcıda çalışır.

## Özellikler

- **304 resmî Kenshi konumu** (8 etkin kategori + gelecekteki veriler için ayrılmış 1 « Dükkânlar ve tüccarlar » kategorisi; 9 konum tek tek doğrulanmış, 295 konum oyundan çıkarılan koordinatlardan elde edilmiştir); arama, filtreler, yakınlaştırmaya duyarlı konum noktaları, kenarlara yakın etiketlerin otomatik yön değiştirmesi ve **kişisel takip** (renkli durumlar, özel etiketler, tekil soluklaştırma/saydamlık, ilişkili oyuncular ve fraksiyonlar) ile birlikte.
- **Özel işaretçiler** (üssüm, müttefik üssü, kaynaklar, ticaret, tehlike, işe alım, ganimet, ilgi noktası…):
  - 3 geometrik şekil, 12 isteğe bağlı simge, özel renk paletleri (koyu renklerde otomatik açık renk dış hat ve saydam seçeneğiyle) ve ayarlanabilir boyut;
  - **harita üzeri etiketler** (üstte, altta veya gizli; boyut, renk ve yazı tipi hem genel olarak hem de işaretçi bazında ayarlanabilir);
  - sürüklenebilir önizleme ile haritaya tıklayarak yerleştirme (veya yeni bir tıklamayla yeniden konumlandırma), listeden ya da haritadan vurgulama;
  - **özel kategoriler**, **özel durumlar**, **özel filtreler**, isteğe bağlı renkler (palet, yerel renk seçici veya onaltılık kod), **oyunculara** ve **fraksiyonlara** atama ve çok ölçütlü sıralama.
- **« Bağla » modu:** rotaları veya ittifakları görselleştirmek için konumlar ve işaretçiler arasında kesikli çizgi segmentleri çizme (tıklama veya Ctrl+Tıklama).
- **Resmî oyun fraksiyonları:** her biri **% cinsinden ırk dağılımına** (viki kaynaklı veya tahmini) ve **ırk düşmanlıklarına** sahip **58 Kenshi fraksiyonu** (büyük, küçük ve çevresel, `game:<stringId>` anahtarlarıyla) üzerinden konumları filtreleme.
- **Irklar:** 7 temel alt ırk (`greenlander`, `scorchlander`, `shek`, `skeleton`, `hive_prince`, `hive_worker`, `hive_soldier`, seçilen adlandırmaya göre yerelleştirilmiş adlarla) + **özelleştirilebilir ırklar** (ad, renk); her oyuncuya bir ırk (`raceId`) ve her fraksiyona düşman ırklar (`hostileRaceIds`) atama.
- **Tek yönlü diplomasi:** bir fraksiyonun diğerine yönelik yönlü tutumu (`ally`, `peace`, `neutral`, `war`), oyunun kanonik ilişkileri üzerinde **yerel geçersiz kılmalar** ve bir fraksiyon vurgulandığında ilişkili fraksiyonların konumları etrafında harita üzerinde **Savaş/Müttefik** (ve Barış) halesi; görünüm ve renkler **Ayarlar → « Irklar ve diplomasi »** bölümünden yapılandırılabilir.
- **Oyuncular, fraksiyonlar ve yerel yedekler:** kayıt panelinde özel yönetim ve IndexedDB içinde yerel geri yükleme noktaları (silme öncesinde onay ve içe aktarmayla değiştirme öncesinde otomatik yedekleme ile).
- **Yerel kayıt ve çok oyunculu paylaşım:**
  - çoklu sekme eşitlemesi (`BroadcastChannel`), çakışma çözümü ve kullanım sırasında veritabanı silinirse tam yeniden yazma özellikleriyle IndexedDB (`kenshi-map-user`, `customRaces` ve `diplomacyRelations` tablolarını içeren Dexie **v6** şeması) içinde otomatik kalıcılık;
  - herhangi bir kişisel veri (işaretçiler, konum takibi, özel kategoriler/durumlar/filtreler, oyuncular, fraksiyonlar, özel ırklar veya diplomatik ilişkiler) oluştuğu anda kullanılabilen **sürümlü JSON dışa ve içe aktarma (`schemaVersion: 7`, v1–v6 ile geriye dönük uyumlu)**.
- **Tam ve bağımsız özelleştirme** (verilerinizi etkilemeden yerel olarak saklanır):
  1. **Arayüz dili** (isteğe bağlı yüklenen 11 dil, tarayıcı algılama, `en-GB` yedek dili): `fr-FR`, `en-GB`, `en-US`, `es-ES`, `es-419`, `ru-RU`, `uk-UA`, `it-IT`, `pt-PT`, `pt-BR`, `tr-TR` ve yerleşik **kullanım kılavuzu (« Yardım »)**.
  2. **Kenshi adlandırması:** özgün İngilizce adlar veya oyunun resmî çevirileri (isteğe bağlı yüklenir).
  3. **Görsel tema:** 8 eksiksiz CSS teması + **özel tema oluşturucu** (renkler, opaklık, köşe yuvarlatma, yazı tipi, kontrast önizlemesi).
  4. **Bölgeye göre yazı tipleri:** 6 bölgede birbirinden bağımsız olarak ayarlanabilen, kendi bünyesinde barındırılan 6 özgür lisanslı yazı tipi.
  5. **Harita görünümü:** hizalanmış 5 harita altlığı (WebP 4096×4096).
  6. **Simge paketleri:** 5 yerleşik paket (varsayılan Kenshi, Transparent Map Icons, Simple Map Markers, Pictographic Map Symbols, Lucide SVG) + **özel paket oluşturucu** ve kategori bazlı renkler.
  7. **Etiketler ve renkler:** varsayılan etiket stili, özel durum ve filtre renkleri, soluklaştırılmış konumların opaklığı.
  8. **Klavye kısayolları:** tarayıcılarla uyumlu güvenli bir listeden özelleştirilebilir, devre dışı bırakılabilir ve sıfırlanabilir.

## Teknolojiler ve mimari

- **Stack:** React 19, katı TypeScript (`tsc -b`), Vite 8, Tailwind CSS v4, Radix UI, Lucide React, `react-zoom-pan-pinch` (`4.4.0` sürümüne sabitlenmiş), Dexie (IndexedDB), Zustand, Zod (`jitless`, katı CSP uyumlu), Vitest, `fake-indexeddb`, ESLint ve Prettier.
- **`src/` yapısı:**
  - `src/app/` — ana yerleşim (`AppLayout`), bilgi kartlarının koordinasyonu ve genel kısayollar;
  - `src/data/game/` — salt okunur resmî oyun verileri (`locations.json`, `nomenclature.json`, kategoriler), kişisel işaretçilerden **kesin olarak ayrılmıştır** (ESLint ile denetlenir);
  - `src/map/` — normalize edilmiş `{ u, v } ∈ [0, 1]` koordinat dönüşümleri (`coords.ts`) ve yalıtılmış görünüm motoru (`viewport/`: ters ölçekleme, nokta boyutu ve etiket yön değiştirmesi React yeniden işleme olmadan doğrudan DOM üzerinden yazılır);
  - `src/layers/` — `registry.ts` içinde tanımlanan katmanlar (altlık, oyun konumları, bağlantı çizgileri, kişisel işaretçiler);
  - `src/features/` — işlevsel modüller (`markers`, `game-locations`, `user-annotations`, `multiplayer`, `settings`, `toolbar`, `registry-panel`, `status-bar`, `help`);
  - `src/i18n/`, `src/themes/`, `src/icons/`, `src/components/`, `src/lib/`, `src/styles/`.

## JSON dışa aktarma biçimi (`schemaVersion: 7`)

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

`u` ve `v` konumları, harita altlığından bağımsız olarak `[0, 1]` aralığında normalize edilmiş koordinatlardır. `schemaVersion` 1 ila 6 sürümlü dosyalar, içe aktarma sırasında otomatik olarak sürüm 7'ye yükseltilir. `customRaces` ve `diplomacyRelations` boşsa dahil edilmez; `raceId` ve `hostileRaceIds` temel bir ırk tanımlayıcısını veya özel bir ırk tanımlayıcısını kabul eder; diplomatik bir ilişki **yönlüdür** (`fromFactionId` → `toFactionId`, tanımlayıcı `from->to`) ve kişisel ya da resmî bir fraksiyonu (`game:<stringId>`) hedefleyebilir. `customFilters` ve `customCategories` boşsa dahil edilmez; `category` yerleşik bir tanımlayıcı (`base`, `allied_base`, `resource`, `trade`, `danger`, `recruit`, `loot`, `poi`, `other`) ya da içe aktarma sırasında `customCategories` listesine otomatik olarak eklenen özel bir kategori adı alır.

## Ön koşullar ve kurulum

- **Node.js ≥ 22.12** (bkz. `.nvmrc`) ve npm.
- Yerel bir HTTP sunucusu gereklidir: tarayıcıların ES modülleri doğrudan `file://` üzerinden açılmayı desteklemez.

```bash
npm ci
npm run dev
```

## Doğrulanmış komutlar

| Komut                  | İşlev                                               |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Yerel geliştirme sunucusu (`http://localhost:5173`) |
| `npm run build`        | TypeScript denetimi (`tsc -b`) ve üretim derlemesi  |
| `npm run preview`      | `dist/` klasörünün yerel önizlemesi                 |
| `npm run typecheck`    | Tür denetimi (`tsc -b`)                             |
| `npm run lint`         | ESLint statik analizi (`--max-warnings 0`)          |
| `npm test`             | Vitest birim testi paketi                           |
| `npm run format:check` | Prettier biçimlendirme kontrolü                     |
| `npm run check`        | Sırasıyla `typecheck`, `lint` ve `test` çalıştırır  |

## GitHub Pages üzerinde yayınlama

Depo iki GitHub Actions iş akışı içerir:

- `.github/workflows/ci.yml` — her pull request işleminde biçimlendirme, tür denetimi, lint, birim testleri ve derlemeyi doğrular;
- `.github/workflows/deploy-pages.yml` — `main` dalına yapılan her push işleminde `dist/` klasörünü doğrular ve otomatik olarak GitHub Pages üzerinde yayınlar (_Settings → Pages → Source: GitHub Actions_ seçeneğini etkinleştirin).

Uygulama `base: './'` ve tamamen göreli yollarla derlenir: hem bir alan adının kök dizininde hem de `https://<kullanıcı>.github.io/<depo>/` gibi bir alt yolda sorunsuz çalışır.

> **Yerel veriler hakkında not:** GitHub Pages (`<kullanıcı>.github.io`) üzerinde, aynı hesap altında yayınlanan projeler aynı tarayıcı kaynağını (origin) paylaşır. Tarayıcı dışında bir yedek bulundurmak için düzenli olarak JSON dışa aktarmayı kullanın.

## Uyumluluk

Masaüstü boyutlarında (1024×600 – 1920×1080) ve kompakt ekranlarda (768 px altında mobil çekmece) **Chromium** (Chrome, Edge, Opera, Brave) ve **Firefox** üzerinde test edilmiştir. Safari ve iOS otomatik test kapsamına dahil değildir.

# Zadání: webové pen-and-paper RPG

Stav: výstup z úvodního brainstormingu, 2026-12-04. Dokument je zdroj pravdy pro
koncept a rozsah. Při implementaci ho průběžně aktualizujeme.

## 1. Vize

Počítačová hra, která se hraje jako pen-and-paper RPG na stole: hráč vede malou
družinu po scénáři složeném z lokací a encounterů, vyšetřuje, rozhoduje se,
testuje skilly, bojuje a postavy se mu časem vyvíjejí. Vzory: Arkham Horror Card
Game (scénáře, akty, vyšetřování, trauma), Fallout (skilly 1 až 100), Morrowind
(růst skillů používáním), Call of Cthulhu (d100 s modifikátory), gamebooky.

Hra je zároveň **framework**: jádro je nezávislé na světě, do něj se zapojují
univerza a scénáře. Díky tomu lze obsah psát ručně i generovat pomocí AI podle
pevného schématu.

Cílová skupina: autor a kamarádi. Publikace je možná později, proto první
univerzum (Lovecraft/Arkham) musí být nahraditelné vlastním světem bez zásahu do
jádra.

## 2. Vrstvy

| Vrstva | Co obsahuje | Příklad |
|---|---|---|
| **Framework (jádro + UI)** | Stav hry, pravidla, skill check, souboj, čas, inventář, růst, ukládání, obecné UI komponenty | skill check d100, tahový souboj, strom lokací |
| **Univerzum** | Pojmenování a seznamy: atributy, skilly, zdroje, stavy, perky, předměty, nepřátelé, archetypy, vizuální styl | Lovecraft: Sanity, Okultismus, Hluboký, archetyp Vyšetřovatel |
| **Scénář / kampaň** | Konkrétní příběh: akty, lokace, stopy, události, NPC, souboje, konce | „Pohřešovaný v Arkhamu", 2 akty, 7 lokací |

Pravidlo: jádro zná jen obecné pojmy (hodnota, test proti obtížnosti,
spotřebovatelný zdroj, stav, počítadlo). Nic v jádru se nesmí jmenovat Sanity
ani Pistole.

## 3. Herní smyčka

### 3.1 Kampaň

- Kampaň je graf scénářů. Po dokončení scénáře se podle výsledku a rozhodnutí
  vybírá další (větvení jako v Arkhamu: po scénáři 1 jde hráč do 2 nebo 3).
- Družina a její stav (skilly, perky, inventář, traumata, příznaky z příběhu)
  přechází mezi scénáři. Progres postav je hlavní zdroj radosti ze hry.
- Žádné úrovně. Progres je růst skillů používáním plus perky.

### 3.2 Scénář

- Scénář má akty. Akt má cíl (např. najít 3 stopy, dostat se na místo, přežít do
  rána). Splnění cíle posune hru do dalšího aktu; akty mohou větvit.
- V rámci aktu se hráč pohybuje volně po dostupných lokacích.
- Scénář definuje konce: úspěch, částečný úspěch, neúspěch, a jejich dopad na
  kampaň (příznaky, odměny, traumata).

### 3.3 Lokace

Lokace tvoří strom o dvou úrovních:

- **Mapa aktu** (město, kraj): přechod mezi místy je rychlé cestování, stojí
  čas a může spustit náhodnou událost.
- **Místo** (dům, jeskyně): má místnosti, mezi kterými se chodí přímo, bez
  mapy, jako v adventuře.

Každá lokace má obrázek, popis, seznam stop (hotspotů), východy a případné
podmínky vstupu.

### 3.4 Čas a tlak

Čas je hlavní obecný mechanismus tlaku.

- Každá akce má cenu v časových jednotkách (prohlédnout stopu, přesun,
  studium v knihovně, nákup, výslech).
- Scénář nebo akt má rozpočet času (např. jeden den) a časované události
  („ve 20:00 se stane X"). Hráč se rozhoduje, čím čas stráví.
- Doom counter z Arkhamu je speciální případ: čas tikající po kolech.
- Scénář může přidat lokální tlak: honičku, útěk, nutnost se někam dostat včas.
  Honička je samostatný typ encounteru se zrychleným časem.

### 3.5 Porážka a selhání

- **Měkká porážka** (výchozí): postava padne do bezvědomí a dostane fyzické nebo
  mentální trauma (trvalý postih, negativní trait). Scénář pokračuje nebo
  skončí horší variantou.
- **Tvrdá porážka**: konec kampaně. Jen tam, kde to scénář výslovně definuje
  (smrt hlavní postavy, katastrofické selhání).
- Společník může podle scénáře odejít nebo zemřít natrvalo.

## 4. Postavy a družina

### 4.1 Družina

- Družina má 1 až 4 postavy. Framework podporuje i hru s jedinou postavou.
- Všechny postavy mají stejnou datovou strukturu. Liší se jen příznak, kdo ji
  ovládá (hráč vs. příběh) a role hlavní postavy. NPC společník se může kdykoli
  stát plně ovládaným a naopak.
- **Hlavní postava** má speciální roli jen v příběhu (její smrt je tvrdá
  porážka). Jinak je rovnocenná.
- **Vyšetřování:** skill check provádí automaticky postava s nejvyšším skillem,
  hráč to vidí („Petra zkouší rozluštit runy, Okultismus 65 %") a může ručně
  vybrat jinou postavu, třeba kvůli růstu jejího skillu.
- **Komentáře společníků:** postava s nejvyšším skillem si něčeho všimne a řekne
  to. Technicky je to stopa s podmínkou viditelnosti a autorem repliky.
- **Souboj:** hráč ovládá všechny postavy družiny. Žádný autopilot.

### 4.2 Bez tříd, s archetypy

- Žádné třídy. Postavu definuje rozložení skillů a perků.
- **Archetypy** (vyšetřovatel, bojovník, mystik...) jsou předpřipravená
  rozložení skillů, startovní perky a vybavení. Hráč může vzít archetyp nebo si
  postavu složit vlastní (rozdělení bodů).
- Archetypy jsou součást univerza, ne jádra.

### 4.3 Co postava má

| Složka | Popis | Jádro / univerzum |
|---|---|---|
| Atributy | Několik základních hodnot (síla, vůle...) | jádro: číselná hodnota; univerzum: seznam |
| Skilly | Hodnota 1 až 100, testují se | jádro: mechanika; univerzum: seznam |
| Zdroje | Spotřebovatelné: zdraví, sanity, mana... | jádro: zdroj s min/max; univerzum: seznam |
| Stavy | Zraněný, otřesený, otrávený, trauma | jádro: stav s efekty (modifikátory); univerzum: seznam |
| Perky | Trvalé výhody získané podmínkou | jádro: podmínka → efekt; univerzum: seznam |
| Schopnosti | Aktivní akce (kouzlo, speciální útok) | jádro: akce s cenou; univerzum: seznam |
| Inventář | Předměty, vybavení, zbraně | jádro: sloty, váha volitelně; univerzum: předměty |
| Počítadla | Statistiky pro perky (zabití upíři, přečtené knihy) | jádro |
| Příznaky | Příběhové flagy (zná tajemství, naštval policii) | jádro |

### 4.4 Skill check

Jedno místo v kódu, přes které prochází každý test. Je to zároveň místo, kde
se počítá růst skillu.

```
cíl = hodnota skillu + součet modifikátorů
hod = d100
výsledek podle hodu vs. cíl
```

- Modifikátory jsou pojmenované a hráč je vidí v rozpisu:
  Střelné zbraně 50, tma −25, blízká vzdálenost +10, pohyblivý cíl −10 → 25 %.
- Zdroje modifikátorů: obtížnost z obsahu, stavy postavy, perky, vybavení,
  prostředí, schopnosti spolubojovníků.
- **Stupně úspěchu:** kritický úspěch (hod ≤ cíl/5), úspěch, částečný úspěch
  (volitelně, těsně nad cílem), neúspěch, fatální neúspěch (hod ≥ 96 nebo podle
  univerza). Obsah může na jednotlivé stupně reagovat různě.
- Náhoda jde ze seedovaného generátoru, aby byla hra deterministická a
  replaye/testy reprodukovatelné.
- Volitelně check bez náhody (jen porovnání) pro pasivní všímání si stop.

### 4.5 Růst a perky

- **Růst používáním:** každý check zapíše zkušenost do testovaného skillu, při
  úspěchu i neúspěchu (jiné množství). Souboj zvyšuje bojové skilly, vyšetřování
  vyšetřovací. Křivka zpomaluje s rostoucí hodnotou.
- **Perky** jsou obecný mechanismus „podmínka → odměna". Podmínka může být:
  počítadlo (10 zabitých upírů → Lovec upírů), hodnota skillu (Okultismus 70),
  událost ve scénáři (přečetl Necronomicon), kombinace. Odměna: modifikátor,
  nová schopnost, nový dialog, přístup někam.
- Konkrétní perky a křivky růstu definuje univerzum. Jádro jen vyhodnocuje.
- Zapínatelné pravidlo univerza; svět bez růstu používáním ho může vypnout.

## 5. Encounter a vyšetřování

### 5.1 Stopy (hotspoty)

Lokace má obrázek a na něm předdefinované stopy označené otazníčkem. Není to
pixel hunting; stopy jsou viditelné, pokud splňují podmínku.

Stopa má:

- pozici na obrázku (nebo jen pořadí v seznamu, když obrázek chybí),
- podmínku viditelnosti (vždy / skill ≥ X / má předmět / má příznak / jiná stopa
  objevena),
- typ: jen popis (flavor), skill check, volba z více akcí, dialog, přechod,
  souboj, získání předmětu,
- výsledky podle stupně úspěchu (text, změna stavu, odhalení dalších stop,
  posun cíle aktu),
- cenu v čase,
- zda je jednorázová nebo opakovatelná.

Otevřené: indikace „něčeho sis nevšiml" (např. nenápadný otazník s nižší
průhledností, nebo komentář společníka). Rozhodneme při prototypu.

### 5.2 Více cest k cíli

Pravidlo pro autory obsahu i pro AI prompt:

- **Co blokuje postup**, musí mít alespoň dvě řešení s různými důsledky.
  Truhla: páčení (skill), rozbití (poškodí obsah nebo zbraň), kouzlo (zdroj),
  klíč (najít, ukrást, zabít strážného → podezření).
- **Co je jen bonus**, může odměňovat jediný přístup. Znalost run odhalí
  vodítko, které jiný hráč nikdy neuvidí. To je v pořádku.
- Důsledky jsou obyčejné změny stavu (příznaky, zdroje, čas, stavy), nic
  speciálního v jádru.

### 5.3 Dialogy a NPC

- NPC je stopa s typem dialog. Dialog je jednoduchý strom uzlů s volbami;
  volba může mít podmínku, skill check (přesvědčit, zastrašit, podplatit) a
  důsledky.
- Plné dialogové stromy jako ve velkých RPG nejsou cíl. Krátké, s důsledky.

### 5.4 Náhodné události

- Náhodné události (obdoba mythos karet) se vybírají z balíčku definovaného
  univerzem a scénářem, s váhami a podmínkami.
- Spouštějí se při rychlém cestování, uplynutí času nebo podle scénáře.
- Jsou prvním kandidátem na just-in-time generování AI (viz 7.3).

## 6. Souboj

- Jednoduchý **tahový souboj bez pozic**. Iniciativa určí pořadí, střídají se
  postavy družiny a nepřátelé.
- Akce v tahu: útok (skill check zbraně s modifikátory), krytí/obrana, použít
  předmět, použít schopnost, utéct.
- Konec: jedna strana padne, uteče, nebo scénář souboj ukončí (dialog
  uprostřed boje, časovaná událost).
- Výstup souboje: zranění, spotřebované zdroje, uplynulý čas, počítadla, lup.
- **Vyhnutí se boji:** náhodným encounterům lze vždy uniknout; útěk je skill
  check (agilní nestvůry ho ztíží) a neúspěch znamená zásah navíc. Souboje ve
  scénáři jsou povinné jen tam, kde to scénář výslovně určí; jinak má mít hráč
  alternativu (plížení, diplomacie, obejít).
- Souboj je oddělený podsystém s jasným vstupem (účastníci, prostředí) a
  výstupem. Později lze vyměnit za taktický s pozicemi bez dopadu na zbytek.

## 7. Obsah

### 7.1 Formát

- Univerza a scénáře jsou datové soubory (YAML nebo JSON), validované schématem
  (Zod). Schéma je zároveň zdroj TypeScript typů a součást promptu pro AI.
- Obsah je oddělený od kódu; nový scénář nevyžaduje build.
- Scénáře se píší nejprve ručně, aby se schéma vyladilo na reálném obsahu.

### 7.2 Generování AI předem

- Samostatný nástroj (CLI), ne součást hry. Podle schématu a popisu univerza
  vygeneruje scénář: akty, lokace, stopy, NPC, události, texty, prompty pro
  obrázky.
- Výstup se validuje schématem a prochází kontrolou hratelnosti (každý akt má
  dosažitelný cíl, blokující překážky mají ≥ 2 řešení).
- Člověk může výstup upravit před zařazením.

### 7.3 Just-in-time generování (později, volitelně)

- Generování za běhu pro věci, kde nevadí nepředvídatelnost: náhodné události,
  flavor texty, drobné dialogy.
- Nikdy pro páteř scénáře. Musí jít vypnout a hra musí fungovat bez něj.

### 7.4 Obrázky

- Generované AI: lokace, portréty postav a NPC, nepřátelé, předměty.
- Obsah nese prompt a odkaz na soubor; do té doby placeholder.
- Pozice stop na obrázku se definují až po vygenerování obrázku (nástroj nebo
  ručně).

### 7.5 Jazyk

Otevřené (předpoklad): texty obsahu jsou lokalizovatelné od začátku (klíč →
text per jazyk), první obsah česky. UI jádra s překladovými soubory. Pokud by
to komplikovalo MVP, aspoň struktura obsahu musí jazyk oddělovat.

## 8. Technologie

- **TypeScript** všude.
- **Angular** pro UI (zkušenost autora). Angular CLI dnes používá esbuild a Vite,
  testy Vitest; nic dalšího se nevybírá.
- **Herní jádro jako čistá TS knihovna** (samostatný balíček v monorepu) bez
  závislosti na Angularu. Veškerá pravidla, stav a změny stavu, deterministická
  náhoda. Pokryté jednotkovými testy.
- **Zod** pro schémata obsahu a odvozené typy.
- **Bez backendu** v první fázi: obsah jako statické soubory, uložení hry v
  prohlížeči (IndexedDB). Stav hry je serializovatelný a změny stavu jsou
  explicitní akce, aby byl později možný multiplayer a replay.
- Platforma: web, počítač a tablet. Mobil nejdřív neřešíme.
- Hostování: statický web (GitHub Pages, Cloudflare Pages).

## 9. Rozsah

### 9.1 MVP (první hratelná verze)

- Družina 2 postav z archetypů (bez tvorby postavy).
- Jeden ručně napsaný scénář: 2 akty, 6 až 8 lokací ve dvou úrovních (mapa +
  jedno místo s místnostmi).
- Stopy s otazníčky, podmínky viditelnosti, skill checky s modifikátory a stupni
  úspěchu, automatický výběr postavy s nejlepším skillem.
- Rozpočet času a alespoň jedna časovaná událost.
- Jednoduchý tahový souboj, jeden povinný a jeden volitelný.
- Inventář bez váhy, pár předmětů s modifikátory.
- Konec scénáře s vyhodnocením.
- Placeholder obrázky, obsah česky, uložení hry v prohlížeči.
- Schéma obsahu validované Zodem, scénář načítaný ze souboru.

Mimo MVP: kampaň, růst skillů, perky, tvorba postavy, NPC dialogy nad rámec
jedné úrovně voleb, náhodné události, AI generování, generované obrázky,
lokalizace UI, multiplayer.

### 9.2 Další etapy (orientační pořadí)

1. Růst skillů používáním, perky, počítadla.
2. Kampaň: přenos družiny mezi scénáři, větvení.
3. Tvorba postavy a archetypy jako data univerza.
4. Náhodné události a balíčky.
5. Generování scénářů AI předem (CLI) a generované obrázky.
6. Druhé univerzum (fantasy nebo sci-fi) jako test obecnosti jádra.
7. Dialogové stromy, honičky, bohatší souboj.
8. Just-in-time generování, multiplayer.

### 9.3 Otevřené body

- Jazyk obsahu a UI (viz 7.5).
- Zda zavést druhé univerzum dřív, aby jádro nebylo přepsané na Lovecrafta.
  Doporučení: aspoň minimální stub (5 skillů, 2 zdroje) hned po MVP.
- Indikace přehlédnutých stop.
- Váha nebo sloty v inventáři.
- Tempo vývoje (ovlivňuje, kolik obecnosti stavět hned).
- Název projektu (pracovní název `rpg-engine`).

## 10. Slovník

| Pojem | Význam |
|---|---|
| Framework / jádro | Kód nezávislý na světě: pravidla, stav, UI komponenty |
| Univerzum | Set pravidel a obsahu pro jeden svět |
| Kampaň | Graf scénářů s přenosem družiny |
| Scénář | Jeden příběh s akty a konci |
| Akt | Fáze scénáře s cílem a sadou lokací |
| Lokace | Místo na mapě nebo místnost; má obrázek a stopy |
| Stopa (hotspot) | Interaktivní prvek lokace označený otazníčkem |
| Encounter | Obecné označení situace: stopa, dialog, souboj, událost |
| Skill check | Test d100 proti skillu s modifikátory |
| Modifikátor | Pojmenovaný posun cíle checku |
| Zdroj | Spotřebovatelná hodnota (zdraví, sanity) |
| Stav | Dočasný nebo trvalý efekt na postavě |
| Trauma | Trvalý stav získaný porážkou |
| Perk | Trvalá výhoda získaná splněním podmínky |
| Příznak | Příběhový flag ve stavu hry |
| Počítadlo | Číselná statistika pro podmínky perků |

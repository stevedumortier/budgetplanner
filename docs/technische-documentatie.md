# Technische documentatie – Budgetplanner "Centjes"

**Duo 1: Steve & Mathijs** · Syntra West – Full Stack Development · december 2026

Dit document legt uit hoe het project gebouwd is en hoe je het installeert, start en publiceert. Het **waarom** van de keuzes en het volledige gegevensmodel staan uitgebreider in het [projectvoorstel](projectvoorstel.md). De testresultaten staan in het [testrapport](testrapport.md). Kosten, problemen en bijdragen staan in [kosten, problemen en bijdragen](kosten-problemen-bijdragen.md).

## Inhoud

1. [Overzicht](#1-overzicht)
2. [Technologiekeuzes](#2-technologiekeuzes)
3. [Frontendarchitectuur](#3-frontendarchitectuur)
4. [Gegevensmodel](#4-gegevensmodel)
5. [Installatie frontend](#5-installatie-frontend)
6. [Database-initialisatie](#6-database-initialisatie)
7. [Publicatie en gebruikte diensten](#7-publicatie-en-gebruikte-diensten)
8. [Later koppelen aan de database](#8-later-koppelen-aan-de-database)

---

## 1. Overzicht

Het project bestaat uit twee losse delen in één repository:

| Map | Wat | Draait waar |
|---|---|---|
| `frontend/` | De webapplicatie: HTML, TypeScript en Tailwind CSS, gebouwd met Vite | Lokaal (`npm run dev`) en online (Netlify) |
| `database/` | PostgreSQL-scripts (schema, testdata, demo-query's, tests) en het ERD | Lokaal in PostgreSQL |
| `docs/` | Projectvoorstel, testrapport en deze documentatie | GitHub |

De frontend praat **niet** met de database. Hij werkt met dezelfde testgegevens, bewaard in de `localStorage` van de browser. Tabel- en veldnamen zijn in beide delen identiek, zodat een API ze later kan koppelen (zie [hoofdstuk 8](#8-later-koppelen-aan-de-database)).

```mermaid
flowchart LR
  subgraph Browser
    HTML[HTML-pagina per scherm] --> P[paginas/*.ts]
    P --> V[validatie/]
    P --> R[regels/]
    P --> O[opslag/Opslag]
    O <--> LS[(localStorage JSON)]
    O -. eerste keer / reset .-> SD[startdata.ts]
  end
  subgraph Lokaal
    PG[(PostgreSQL)] --- S[01_schema + 02_testdata]
  end
  SD -. zelfde gegevens .- S
```

---

## 2. Technologiekeuzes

| Technologie | Versie | Waarom | Waarvoor in dit project |
|---|---|---|---|
| HTML5 | – | Structuur en toegankelijkheid | Eén HTML-pagina per scherm (7 pagina's), semantische elementen (`header`, `nav`, `main`, `section`, `dialog`), formulieren |
| TypeScript | 7.0 | Leerstof; types vangen fouten vóór het draaien | Alle logica. `strict`-modus, interfaces per tabel, union types (`'inkomst' \| 'uitgave'`), een `Result`-type voor regels en validatie, type guards voor de JSON uit `localStorage` |
| Tailwind CSS | 4.3 | Maatwerkstijl (Finestar) sneller dan Bootstrap overschrijven | Thema met eigen kleuren en lettertypes (`@theme`), componentklassen (`.kaart`, `.knop-hoofd`, `.badge-ok` …), responsive breakpoints |
| Vite | 8.4 | De browser leest geen TypeScript | Lokale server met live herladen, productie-build naar `frontend/dist`, meerdere HTML-pagina's als ingang |
| Chart.js | 4.6 | Grafieken zonder framework | Staafgrafiek inkomsten/uitgaven per maand en donut uitgaven per categorie op het dashboard |
| Lucide | 1.84 | Rechtenvrije iconen (ISC-licentie) | Iconen in navigatie, knoppen en statusbadges; alleen de gebruikte iconen worden meegebundeld |
| Google Fonts: Anton + Inter | – | Finestar-typografie, open licentie (SIL OFL) | Anton voor titels en grote cijfers, Inter voor tekst |
| PostgreSQL | 15+ (getest op 18) | Leerstof; relationele database | Negen tabellen met sleutels, CHECK, UNIQUE en ON DELETE-regels |
| Git + GitHub | – | Versiebeheer en samenwerking | Repository, issues per taak, milestones per dag |
| Netlify | Free | Gratis hosting van een statische site | Publieke URL, bouwt automatisch vanaf `main` |

**Bewust níet gebruikt:**

- **Geen framework** (React, Vue): de leerstof is TypeScript met de DOM, en zeven schermen zijn goed te overzien zonder framework.
- **Geen `enum` en geen parameter properties**: `tsconfig` gebruikt `erasableSyntaxOnly`. Daarom gebruiken we union types zoals `type BudgetStatus = 'ok' | 'opgelet' | 'overschreden'`.
- **Geen backend of API**: dat is niet vereist voor de opdracht. Aanmelden is gesimuleerd.

---

## 3. Frontendarchitectuur

### 3.1 Mappenstructuur

```
frontend/
  index.html, dashboard.html, transacties.html, budgetten.html,
  rekeningen.html, categorieen.html, spaardoelen.html   ← één pagina per scherm
  vite.config.ts      Tailwind-plug-in + alle 7 pagina's als ingang voor de build
  tsconfig.json       strict-modus
  src/
    style.css         Tailwind-thema (kleuren, lettertypes) en componentklassen
    models/
      types.ts        interfaces met dezelfde velden als de tabellen + Data + Result
    opslag/
      opslag.ts       klasse Opslag: lezen/schrijven in localStorage, CRUD, cascades
      startdata.ts    testdata, identiek aan database/02_testdata.sql
    validatie/
      guards.ts       type guards: is de JSON uit localStorage echt onze Data?
      formulier.ts    veldvalidatie (verplicht, bedrag, datum, kleur …) → Result
    regels/
      berekeningen.ts saldo, gereserveerd/vrij saldo, budgetverbruik, spaardoelplanning,
                      dashboardtotalen, actieve categorieën
      controle.ts     controle van een transactie (saldobewaking, budget- en
                      spaardoelwaarschuwing, rechten), verwijderbeveiliging categorie
    ui/
      layout.ts       zijbalk, onderbalk, plusknop, schuivende markering, scrollanimaties,
                      oplopende tellers
      venster.ts      dialoogvensters voor formulieren en bevestigingen
      toast.ts        korte meldingen na een actie
      onderdelen.ts   herbruikbare stukjes HTML (statusbadge, tegel, leeg scherm, opties)
      format.ts       euro, datum, procent, HTML escapen
      iconen.ts       Lucide-iconen tekenen
      sessie.ts       gesimuleerde aanmelding (wie is aangemeld)
    paginas/
      index.ts, dashboard.ts, transacties.ts, budgetten.ts,
      rekeningen.ts, categorieen.ts, spaardoelen.ts   ← code per scherm
```

### 3.2 Lagen en hun verantwoordelijkheid

| Laag | Weet van | Weet níet van |
|---|---|---|
| `models/` | alleen types | niets anders |
| `opslag/` | models, guards | HTML, businessregels |
| `validatie/` | models | opslag, HTML |
| `regels/` | models, data (alleen lezen) | HTML, `localStorage` |
| `ui/` | HTML/DOM | businessregels |
| `paginas/` | alles hierboven | – |

`regels/` en `validatie/` krijgen hun gegevens als parameter en raken de DOM en `localStorage` niet aan. Je kunt ze dus los testen met vaste invoer (issue #31).

### 3.3 Verloop van een actie: een transactie toevoegen

1. **Pagina** (`paginas/transacties.ts`): de gebruiker vult het formulier in het venster in. Tijdens het typen toont een voorvertoning al de waarschuwingen ("je zit na deze uitgave op 95 % van je budget").
2. **Validatie** (`validatie/formulier.ts`): elk veld geeft een `Result` terug. Bij een fout verschijnt de boodschap onder het veld en wordt niets opgeslagen.
3. **Businessregels** (`regels/controle.ts` → `controleerTransactie`):
   - een **fout** (saldo onder nul, geen rechten op de rekening, verkeerd type categorie) → opslaan geweigerd, met uitleg;
   - een **waarschuwing** (budget ≥ 80 % of > 100 %, spaardoelgeld aangesproken) → eerst een bevestigingsvenster.
4. **Opslag** (`opslag.voegToe('transacties', …)`): nieuw id zoals `GENERATED ALWAYS AS IDENTITY`, daarna wordt alles als JSON bewaard.
5. **Pagina** tekent de lijst opnieuw en toont een toastmelding.

### 3.4 Opslag en foutafhandeling

- **Sleutel** in `localStorage`: `budgetplanner-data-v1` voor de data, `budgetplanner-gebruiker` voor wie aangemeld is.
- **Bij het laden** wordt de JSON gelezen als `unknown` en gecontroleerd met de type guards uit `guards.ts`. Is de JSON kapot of hoort hij niet bij ons model, dan laadt de app de startdata en meldt ze dat de gegevens hersteld zijn.
- **Oudere data** zonder de tabel `inactieve_categorieen` wordt aangevuld met een lege lijst (alles actief), zodat bestaande gebruikers hun gegevens niet kwijtraken.
- **Cascades**: `Opslag.verwijder()` voert dezelfde `ON DELETE CASCADE`-regels uit als de database. Een rekening verwijderen verwijdert bijvoorbeeld ook haar transacties, lidmaatschappen en spaardoelen met hun stortingen.
- **Onverwachte fouten** bij het opslaan van een formulier worden opgevangen met `try`/`catch` in `ui/venster.ts`. De gebruiker krijgt dan een duidelijke melding in het venster.
- **"Testdata herstellen"** in de zijbalk zet alles terug naar de startdata (`Opslag.reset()`).

### 3.5 Businessregels

| Regel | Functie | Gedrag |
|---|---|---|
| 1. Budgetwaarschuwing (80 % / 100 %) | `budgetStatus`, `budgetVerbruik` (berekeningen.ts) | ≥ 80 %: oranje + melding; > 100 %: rood; een nieuwe uitgave boven het budget vraagt bevestiging |
| 2. Saldobewaking | `controleerTransactie` (controle.ts) | Geen enkele rekening mag door een transactie onder nul gaan → geweigerd met uitleg |
| 3. Spaardoelplanning | `spaardoelPlanning` (berekeningen.ts) | (doelbedrag − gespaard) / resterende maanden; status `op schema`, `achterstand` of `gehaald` |
| 4. Verwijderbeveiliging categorie | `kanCategorieVerwijderen` (controle.ts) | Een categorie met transacties kan pas weg nadat je de transacties naar een andere categorie verplaatst |
| Gereserveerd geld beschermen | `gereserveerd`, `vrijSaldo`, `controleerTransactie` | Een uitgave onder het gereserveerde bedrag geeft een waarschuwing met bevestiging |

### 3.6 Aanmelden en rollen (gesimuleerd)

Op `index.html` kies je **Lotte** (beheerder) of **Jonas** (gebruiker). Het wachtwoord is voor beide dezelfde fictieve tekst, als constante in `paginas/index.ts`. Er wordt alleen het id van de gekozen gebruiker bewaard. **Dit is geen echte beveiliging** (opdracht 6.2): iedereen kan `localStorage` aanpassen. Elke pagina behalve het aanmeldscherm stuurt je terug naar `index.html` als niemand aangemeld is.

| Recht | Gebruiker | Beheerder |
|---|---|---|
| Eigen categorieën beheren | ja | ja |
| Standaardcategorieën wijzigen of verwijderen | nee | ja |
| Categorieën aan- of uitzetten (voor zichzelf) | ja | ja |
| Transacties op een rekening | volgens de rol op die rekening (eigenaar, bewerker, lezer) | idem |

### 3.7 Vormgeving

- **Thema**: zwart (`#0a0a0a`), lichte tekst, amberaccent `#e8a54b`. Amber is gereserveerd voor de hoofdactie en de actieve navigatie.
- **Kleur = betekenis**: groen = op schema/inkomst, oranje = bijna op, rood = over budget. Er staat altijd tekst bij, zodat het ook werkt voor kleurenblinden.
- **Responsive**: op gsm een navigatiebalk onderaan en een plusknop; vanaf 768 px een zijbalk; tot 1024 px staat de paginakop onder elkaar, daarboven naast elkaar. Getest op 375, 1024 en 1280 px zonder horizontaal scrollen (testrapport, issue #30).
- **Animaties**: kaarten schuiven in beeld (IntersectionObserver + CSS-transities), tellers lopen op, de markering in de zijbalk schuift mee. Alles staat uit bij `prefers-reduced-motion`.

---

## 4. Gegevensmodel

Het volledige ERD staat in [`database/erd.md`](../database/erd.md) en wordt op GitHub automatisch getekend. De uitleg per tabel en alle integriteitsregels staan in het [projectvoorstel, hoofdstuk 5](projectvoorstel.md#5-gegevensmodel).

Samengevat: **negen tabellen** in de derde normaalvorm.

| Tabel | Rol |
|---|---|
| `gebruikers` | wie de app gebruikt (rol gebruiker of beheerder) |
| `rekeningen` | zicht-, spaar- of cashrekening met beginsaldo |
| `rekening_leden` | koppeltabel gebruikers ↔ rekeningen, met rol (eigenaar, bewerker, lezer) |
| `categorieen` | standaardcategorieën (`gebruiker_id` NULL) en eigen categorieën |
| `inactieve_categorieen` | koppeltabel: categorieën die een gebruiker heeft uitgezet (geen rij = actief) |
| `transacties` | inkomst, uitgave of overboeking |
| `budgetten` | maandlimiet per gebruiker en categorie |
| `spaardoelen` | doel met bedrag, deadline en de rekening waarop gespaard wordt |
| `spaardoel_stortingen` | bedragen die op die rekening gereserveerd worden voor het doel |

**Niet bewaard maar berekend** (3NF): het saldo van een rekening, het type van een transactie, het gespaarde bedrag van een doel en het gereserveerde of vrije saldo.

**Frontend en database lopen gelijk.** `frontend/src/models/types.ts` heeft één interface per tabel met dezelfde veldnamen (snake_case, zoals in SQL). `frontend/src/opslag/startdata.ts` bevat exact dezelfde rijen en id's als `database/02_testdata.sql`. Dat is automatisch gecontroleerd: tabellen, kolommen, aantallen en elke waarde van alle 9 tabellen komen overeen. Pas je `02_testdata.sql` aan, pas dan ook `startdata.ts` aan.

---

## 5. Installatie frontend

**Vereist:** [Node.js](https://nodejs.org) 20.19+ of 22.12+ (vereist door Vite 8; getest met Node 24), npm en Git.

```bash
git clone https://github.com/stevedumortier/budgetplanner.git
cd budgetplanner/frontend
npm install
npm run dev        # lokale server, opent op http://localhost:5173
```

| Commando | Wat het doet |
|---|---|
| `npm run dev` | Lokale server met live herladen |
| `npm run typecheck` | TypeScript-controle zonder iets te bouwen (`tsc --noEmit`) |
| `npm run build` | TypeScript-controle + productieversie in `frontend/dist` |
| `npm run preview` | De gebouwde versie uit `dist` lokaal bekijken |

**Aanmelden:** kies Lotte of Jonas op het aanmeldscherm. De testdata staat meteen klaar. Met "Testdata herstellen" (onderaan in de zijbalk) zet je alles terug.

---

## 6. Database-initialisatie

**Vereist:** PostgreSQL **15 of nieuwer** (voor `UNIQUE NULLS NOT DISTINCT`). Getest op PostgreSQL 18. Een client zoals psql of DBeaver.

Voer de scripts uit **in deze volgorde** op een lege database:

```bash
createdb -U postgres budgetplanner
psql -U postgres -d budgetplanner -f database/01_schema.sql     # tabellen, sleutels, regels
psql -U postgres -d budgetplanner -f database/02_testdata.sql   # fictieve testgegevens
psql -U postgres -d budgetplanner -f database/04_tests.sql      # databasetests (wijzigt niets)
psql -U postgres -d budgetplanner -f database/03_queries.sql    # demo-query's
```

| Script | Inhoud | Opnieuw uitvoeren? |
|---|---|---|
| `01_schema.sql` | `DROP TABLE IF EXISTS` + `CREATE TABLE` voor 9 tabellen, CHECK/UNIQUE/REFERENCES, indexen | Ja, het verwijdert eerst alles |
| `02_testdata.sql` | `TRUNCATE … RESTART IDENTITY` + testgegevens, zodat de id's altijd kloppen | Ja |
| `03_queries.sql` | 9 demo-query's (JOIN, GROUP BY, HAVING, CASE, WITH, VIEW, BEGIN/COMMIT/ROLLBACK) en de belangrijkste weigeringen | Ja |
| `04_tests.sql` | Structuurtests, 23 weigeringen en toegestane acties in `BEGIN … ROLLBACK` | Ja, de data blijft ongewijzigd |

**Geen wachtwoorden in de repo.** Het `postgres`-wachtwoord vult iedereen lokaal zelf in bij psql of DBeaver; `.env`-bestanden staan in `.gitignore`.

---

## 7. Publicatie en gebruikte diensten

### 7.1 Netlify

De instellingen staan in [`netlify.toml`](../netlify.toml):

```toml
[build]
  base    = "frontend"
  command = "npm run build"
  publish = "dist"
```

- **Productie**: elke push naar `main` bouwt en publiceert de site.
- **Publieke URL**: *nog in te vullen na het koppelen van Netlify (issue #6).*
- Het is een statische site: alleen HTML, CSS en JavaScript. Er draait niets op een server en er wordt geen databank online gezet.

### 7.2 Gebruikte diensten en licenties

| Dienst / bibliotheek | Gebruik | Licentie / plan |
|---|---|---|
| Netlify | Hosting frontend | Free-plan |
| GitHub | Code, issues, milestones | Gratis account |
| PostgreSQL | Lokale database | PostgreSQL-licentie (open source) |
| DBeaver Community | Databaseclient | Apache 2.0 |
| Vite, TypeScript, Tailwind CSS | Build en styling | MIT / Apache 2.0 / MIT |
| Chart.js | Grafieken | MIT |
| Lucide | Iconen | ISC |
| Google Fonts (Anton, Inter) | Lettertypes | SIL Open Font License |

Er worden geen beelden of teksten uit de Finestar-template gebruikt: alleen de stijl diende als inspiratie. Alle namen, e-mailadressen en bedragen in de testdata zijn verzonnen.

De kosten en limieten van deze diensten staan in [kosten, problemen en bijdragen](kosten-problemen-bijdragen.md#1-kostenoverzicht).

---

## 8. Later koppelen aan de database

De architectuur is erop voorzien dat een backend later zonder grote herschrijving kan aansluiten:

1. Een REST API (bv. Express + Prisma) leest en schrijft dezelfde PostgreSQL-tabellen.
2. In de frontend vervangen we alleen `opslag/opslag.ts` door een klasse met dezelfde methodes (`lijst`, `zoek`, `voegToe`, `wijzig`, `verwijder` …) die `fetch()` gebruikt in plaats van `localStorage`. Die methodes worden dan `async`.
3. `models/`, `regels/`, `validatie/` en de pagina's blijven grotendeels gelijk, omdat de velden al dezelfde namen hebben als de kolommen.
4. De cascades die nu in `Opslag.verwijder()` nagebootst worden, doet de database dan zelf (`ON DELETE CASCADE`).
5. Echte aanmelding (wachtwoord-hash, sessie of token) komt dan op de server; de gesimuleerde aanmelding verdwijnt.

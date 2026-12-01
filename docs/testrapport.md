# Testrapport – Budgetplanner

Dit rapport bevat alle testresultaten: wat we testten, wat we verwachtten, wat er gebeurde en welke problemen we oplosten.

| Onderdeel | Status | Issue |
|---|---|---|
| [1. Database: structuur, relaties en integriteitsregels](#1-database) | ✅ getest | #12 |
| [2. Frontend: formulieren en CRUD](#2-frontend-formulieren-en-crud) | ✅ getest (50/50) | #32 |
| [3. Businessregels en validatie](#3-businessregels-en-validatie) | ✅ getest (78/78) | #31 |
| [4. Responsiviteit, browsers en toegankelijkheid](#4-responsiviteit-browsers-en-toegankelijkheid) | ✅ Chrome en Edge getest; Firefox, Safari en Lighthouse niet | #30, #33 |
| [5. Lokaal en online](#5-lokaal-en-online) | ✅ beide laptops en Netlify getest | #36 |

---

## 1. Database

**Getest door:** Mathijs · **Datum:** 30/11/2026, opnieuw uitgevoerd op 01/12/2026 · **Omgeving:** PostgreSQL 18, Windows 11, psql

### Hoe opnieuw uitvoeren

Op een lege database, in deze volgorde:

```bash
psql -U postgres -d budgetplanner -f database/01_schema.sql
psql -U postgres -d budgetplanner -f database/02_testdata.sql
psql -U postgres -d budgetplanner -f database/04_tests.sql    # deze tests
psql -U postgres -d budgetplanner -f database/03_queries.sql  # demo-query's
```

`04_tests.sql` verandert niets aan de testdata: geweigerde acties schrijven niets weg, en de toegestane acties staan in `BEGIN … ROLLBACK`. De laatste regel van het script controleert dat.

### Samenvatting

| Deel | Tests | Geslaagd |
|---|---|---|
| Structuur (S) | 5 | 5 |
| Weigeringen (I) | 26 | 26 |
| Toegestane acties en CASCADE (P) | 8 | 8 |
| Demo-query's (Q) | 11 | 11 |
| Testdata = startdata van de frontend (D) | 1 | 1 |
| **Totaal** | **51** | **51** |

De uitgebreide versie van `04_tests.sql` (tabel `inactieve_categorieen`: S4 met 14 vreemde sleutels, I24–I26, P07–P08) is op 01/12 uitgevoerd op een lege database. Alle tests slaagden.

### 1.1 Structuur

| ID | Test | Verwacht | Resultaat | |
|---|---|---|---|---|
| S1 | `01_schema.sql` op een lege database | geen fouten | geen fouten (8 meldingen "table does not exist, skipping" van de `DROP IF EXISTS`) | ✅ |
| S2 | `01_schema.sql` een tweede keer uitvoeren | geen fouten, tabellen opnieuw aangemaakt | geen fouten | ✅ |
| S3 | `02_testdata.sql` twee keer na elkaar | geen fouten, dezelfde id's (TRUNCATE … RESTART IDENTITY) | geen fouten | ✅ |
| S4 | Vreemde sleutels en hun ON DELETE-regel | 14 vreemde sleutels: 12 CASCADE, 2 RESTRICT | 14 vreemde sleutels, zie tabel hieronder | ✅ |
| S5 | Aantal rijen na de testdata | 2 · 6 · 8 · 12 · 2 · 96 · 25 · 5 · 12 | 2 gebruikers, 6 rekeningen, 8 leden, 12 categorieën, 2 uitgezette categorieën, 96 transacties, 25 budgetten, 5 spaardoelen, 12 stortingen | ✅ |

**Vreemde sleutels (S4)**

| Tabel | Kolom | Verwijst naar | Bij verwijderen |
|---|---|---|---|
| budgetten | categorie_id | categorieen | CASCADE |
| budgetten | gebruiker_id | gebruikers | CASCADE |
| categorieen | gebruiker_id | gebruikers | CASCADE |
| inactieve_categorieen | categorie_id | categorieen | CASCADE |
| inactieve_categorieen | gebruiker_id | gebruikers | CASCADE |
| rekening_leden | gebruiker_id | gebruikers | CASCADE |
| rekening_leden | rekening_id | rekeningen | CASCADE |
| spaardoel_stortingen | spaardoel_id | spaardoelen | CASCADE |
| spaardoelen | gebruiker_id | gebruikers | CASCADE |
| spaardoelen | rekening_id | rekeningen | CASCADE |
| transacties | betaald_door | gebruikers | **RESTRICT** |
| transacties | categorie_id | categorieen | **RESTRICT** |
| transacties | naar_rekening_id | rekeningen | CASCADE |
| transacties | rekening_id | rekeningen | CASCADE |

### 1.2 Weigeringen – de database houdt foute gegevens tegen

Elke actie hieronder moet een ERROR geven. Alle 26 werden geweigerd door de verwachte regel.

| ID | Actie | Regel | Foutmelding van PostgreSQL | |
|---|---|---|---|---|
| I01 | Transactie met bedrag −25 | CHECK `chk_transactie_bedrag` | violates check constraint "chk_transactie_bedrag" | ✅ |
| I02 | Transactie met bedrag 0 | CHECK `chk_transactie_bedrag` | violates check constraint "chk_transactie_bedrag" | ✅ |
| I03 | Tweede budget voor Lotte · Boodschappen · november | UNIQUE `uq_budget` | duplicate key value violates unique constraint "uq_budget" | ✅ |
| I04 | Budget met maand 15/11 i.p.v. 1/11 | CHECK `chk_budget_eerste_dag` | violates check constraint "chk_budget_eerste_dag" | ✅ |
| I05 | Budget met limiet 0 | CHECK `chk_budget_limiet` | violates check constraint "chk_budget_limiet" | ✅ |
| I06 | Categorie "Boodschappen" (met transacties) verwijderen | FK `ON DELETE RESTRICT` | violates RESTRICT setting of foreign key constraint "transacties_categorie_id_fkey" | ✅ |
| I07 | Overboeking van rekening 1 naar rekening 1 | CHECK `chk_overboeking_andere_rekening` | violates check constraint "chk_overboeking_andere_rekening" | ✅ |
| I08 | Transactie met categorie én doelrekening | CHECK `chk_transactie_soort` | violates check constraint "chk_transactie_soort" | ✅ |
| I09 | Transactie zonder categorie en zonder doelrekening | CHECK `chk_transactie_soort` | violates check constraint "chk_transactie_soort" | ✅ |
| I10 | Lid van een rekening met rol "baas" | CHECK `chk_lid_rol` | violates check constraint "chk_lid_rol" | ✅ |
| I11 | Gebruiker met rol "admin" | CHECK `chk_gebruiker_rol` | violates check constraint "chk_gebruiker_rol" | ✅ |
| I12 | Tweede gebruiker met lotte@voorbeeld.be | UNIQUE `email` | duplicate key value violates unique constraint "gebruikers_email_key" | ✅ |
| I13 | Tweede eigen categorie "Fitness" voor Lotte | UNIQUE `uq_categorie_naam` | duplicate key value violates unique constraint "uq_categorie_naam" | ✅ |
| I14 | Tweede standaardcategorie "Loon" (gebruiker_id NULL) | UNIQUE NULLS NOT DISTINCT | duplicate key … Key (gebruiker_id, naam)=(null, Loon) already exists | ✅ |
| I15 | Categorie met kleur "rood" | CHECK `chk_categorie_kleur` (#RRGGBB) | violates check constraint "chk_categorie_kleur" | ✅ |
| I16 | Rekening van type "beleggen" | CHECK `chk_rekening_type` | violates check constraint "chk_rekening_type" | ✅ |
| I17 | Spaarrekening met beginsaldo −10 | CHECK `chk_rekening_beginsaldo` | violates check constraint "chk_rekening_beginsaldo" | ✅ |
| I18 | Transactie op rekening 999 (bestaat niet) | FOREIGN KEY | violates foreign key constraint "transacties_rekening_id_fkey" | ✅ |
| I19 | Spaardoel op rekening 999 (bestaat niet) | FOREIGN KEY | violates foreign key constraint "spaardoelen_rekening_id_fkey" | ✅ |
| I20 | Jonas een tweede keer lid van de gedeelde rekening | PRIMARY KEY (rekening_id, gebruiker_id) | duplicate key value violates unique constraint "rekening_leden_pkey" | ✅ |
| I21 | Transactie zonder betaler | NOT NULL `betaald_door` | null value in column "betaald_door" violates not-null constraint | ✅ |
| I22 | Gebruiker Jonas (met transacties) verwijderen | FK `betaald_door ON DELETE RESTRICT` | violates RESTRICT setting of foreign key constraint "transacties_betaald_door_fkey" | ✅ |
| I23 | Spaardoel met doelbedrag 0 | CHECK `chk_spaardoel_bedrag` | violates check constraint "chk_spaardoel_bedrag" | ✅ |
| I24 | Jonas zet "Wonen" een tweede keer uit | PRIMARY KEY (gebruiker_id, categorie_id) | duplicate key value violates unique constraint "inactieve_categorieen_pkey" | ✅ |
| I25 | Categorie 999 (bestaat niet) uitzetten | FOREIGN KEY `categorie_id` | violates foreign key constraint "inactieve_categorieen_categorie_id_fkey" | ✅ |
| I26 | Categorie uitzetten voor gebruiker 999 (bestaat niet) | FOREIGN KEY `gebruiker_id` | violates foreign key constraint "inactieve_categorieen_gebruiker_id_fkey" | ✅ |

### 1.3 Toegestane acties en CASCADE

Deze acties moeten lukken. Ze staan in `BEGIN … ROLLBACK`, dus de testdata blijft gelijk.

| ID | Actie | Verwacht | Voor → na | |
|---|---|---|---|---|
| P01 | Jonas maakt een eigen categorie "Fitness" (Lotte heeft er al een) | toegestaan: de naam is uniek *per gebruiker* | 2 categorieën "Fitness" (gebruiker 1 en 2) | ✅ |
| P02 | Budget Lotte · Boodschappen voor december (bestaat al voor sep–nov) | toegestaan: andere maand | 4 budgetten (sep, okt, nov, dec) | ✅ |
| P03 | Spaarrekening Jonas verwijderen | CASCADE naar transacties (ook inkomende overboekingen), leden, spaardoelen en hun stortingen | transacties 4 → 0 · leden 1 → 0 · spaardoelen 2 → 0 · stortingen 5 → 0 | ✅ |
| P04 | Spaardoel "Citytrip Barcelona" verwijderen | CASCADE naar zijn stortingen | stortingen 4 → 0 | ✅ |
| P05 | Gebruiker zonder transacties verwijderen (kotgenoot met lidmaatschap, eigen categorie, budget en spaardoel) | CASCADE naar lidmaatschap, categorie, budget en spaardoel; de gedeelde rekening zelf blijft bestaan | leden 1 → 0 · categorieën 1 → 0 · budgetten 1 → 0 · spaardoelen 1 → 0 · gedeelde rekening 1 → 1 | ✅ |
| P06 | Categorie zonder transacties verwijderen | toegestaan, CASCADE naar haar budgetten | budgetten 1 → 0 | ✅ |
| P07 | Lotte zet "Wonen" uit (Jonas had dat al gedaan) | toegestaan: uitzetten is per gebruiker | 2 rijen voor categorie 3 (gebruiker 1 en 2) | ✅ |
| P08 | Uitgezette categorie zonder transacties verwijderen | CASCADE naar `inactieve_categorieen` | uitgezet 3 → 2 | ✅ |
| – | Controle na alle tests | testdata ongewijzigd | 2 gebruikers · 2 uitgezet · 96 transacties · 25 budgetten · 5 spaardoelen · 12 stortingen | ✅ |

### Testdata = startdata van de frontend

| ID | Test | Verwacht | Resultaat | |
|---|---|---|---|---|
| D1 | Alle 9 tabellen na `02_testdata.sql` als JSON exporteren (`json_agg`) en rij per rij, kolom per kolom vergelijken met `frontend/src/opslag/startdata.ts` | identiek | 168 rijen identiek. Eerst verschilde `aangemaakt_op` (de database vulde `now()` in); nu staat in `02_testdata.sql` dezelfde vaste datum als in de app | ✅ |

### 1.4 Demo-query's (`03_queries.sql`)

| ID | Query | Techniek | Verwacht | Resultaat | |
|---|---|---|---|---|---|
| Q1 | Uitgaven per categorie per maand | JOIN + GROUP BY | overboekingen tellen niet mee | 38 rijen (aug–nov), geen overboekingen | ✅ |
| Q2 | Budgetten ≥ 80 % | HAVING | alleen opgelet en overschreden | 13 rijen, van 86,4 % tot 118,7 % | ✅ |
| Q3 | Status per budget | CASE + LEFT JOIN | ok / opgelet / overschreden, ook budgetten zonder uitgaven | 25 rijen, alle drie de statussen; 2 budgetten met € 0 | ✅ |
| Q4 | Saldo per rekening (VIEW) | LEFT JOIN + SUM | inclusief in- en uitgaande overboekingen | 6 rekeningen, bv. gedeelde rekening € 240,55, portemonnee € 183,10 | ✅ |
| Q5 | Rekeningen van Jonas met rol | veel-op-veel | eigenaar, bewerker en lezer | 5 rekeningen | ✅ |
| Q6 | Wie betaalde wat op de gedeelde rekening | GROUP BY betaald_door | alleen uitgaven, geen bijdragen | Lotte € 3239,80 · Jonas € 519,65 | ✅ |
| Q7 | Voortgang spaardoelen | WITH + CASE | op schema / achterstand / gehaald | Rijbewijs = achterstand, Nieuwe fiets = gehaald, Barcelona € 110/maand, Noodfonds € 0 gespaard | ✅ |
| Q8a | Overboeking + storting | BEGIN / COMMIT | beide stappen samen bewaard | spaarrekening Lotte +€ 100 en storting toegevoegd | ✅ |
| Q8b | Te grote overboeking van spaarrekening | BEGIN / ROLLBACK | saldo negatief → terugdraaien | saldo −€ 3200 in de transactie, na ROLLBACK weer € 1800 | ✅ |
| Q9 | Vrij saldo per rekening | WITH + LEFT JOIN | saldo − gereserveerd | spaar Jonas: € 1800 − € 1150 = € 650 vrij | ✅ |
| Q9b | Waarschuwing gereserveerd geld | CASE | waarschuwing, geen weigering | "waarschuwing: spaardoel wordt aangesproken" | ✅ |

Na Q8a staat er echt een extra transactie en storting in de database. Voer `02_testdata.sql` opnieuw uit om terug te gaan naar de beginstand.

### 1.5 Problemen en oplossingen

| # | Probleem | Oorzaak | Oplossing |
|---|---|---|---|
| 1 | Issue #12 verwachtte: "Gebruiker verwijderen verwijdert zijn rekeningen (CASCADE)". Dat gebeurt niet. | Een rekening hoort niet bij één gebruiker: ze kan gedeeld zijn (veel-op-veel via `rekening_leden`). Een gebruiker met transacties kan bovendien niet verwijderd worden (`RESTRICT` op `betaald_door`), zodat de geschiedenis van een gedeelde rekening niet verdwijnt. | Model behouden en getest wat er wél gebeurt: I22 (gebruiker met transacties → geweigerd) en P05 (gebruiker zonder transacties → lidmaatschap, eigen categorieën, budgetten en spaardoelen verdwijnen, de gedeelde rekening blijft). |
| 2 | Q3 toonde "100,0 %" met status "opgelet" bij Gaming (€ 59,99 / € 60). Dat leek tegenstrijdig. | Afronding op 1 decimaal. | Limiet in de testdata op € 65 gezet (92,3 %). |
| 3 | Q2 toonde drie keer "Lotte · Fitness": het leken dubbele rijen. | Na het uitbreiden van de testdata naar 3 maanden ontbrak de maand in het resultaat. | Kolom `maand` toegevoegd aan Q2. |
| 4 | Test P06 gaf eerst "1 budget na verwijderen" (fout). | Fout in de test zelf: de telling na het verwijderen ving ook Lottes bestaande budget Uitgaan (ook € 100 in november). | Testbudget een uniek bedrag gegeven (€ 111,11); daarna 1 → 0. |
| 5 | Eerste keer `03_queries.sql`: niet elke query toonde alle mogelijke uitkomsten. | Testdata te beperkt (1 maand budgetten, geen gehaald spaardoel). | Testdata uitgebreid: augustus erbij, cash-rekening, budgetten voor 3 maanden, spaardoel "gehaald" en spaardoel zonder stortingen. |
| 6 | `aangemaakt_op` in de database verschilde van de startdata van de frontend (D1). | De kolom gebruikte de standaardwaarde `now()`: elke uitvoering gaf een andere tijd. | In `02_testdata.sql` een vaste waarde ingevuld (1/8/2026 09:00 UTC), dezelfde als in `startdata.ts`. |

### 1.6 Beperkingen

Deze regels gaan over meerdere tabellen of rijen. Een CHECK kan ze dus niet afdwingen, en daarom bewaakt de frontend ze (zie projectvoorstel, hoofdstuk 5):

- Elke rekening heeft minstens één eigenaar.
- Alleen een eigenaar of bewerker mag transacties toevoegen.
- Het type van de categorie moet passen bij de transactie.
- Een spaar- of cashrekening mag niet onder € 0 gaan door een transactie (in de database wordt alleen het beginsaldo gecontroleerd; Q8b toont hoe de app dit met een SQL-transactie kan tegenhouden).
- De rekening van een spaardoel moet een rekening zijn waar de gebruiker toegang toe heeft.

---

## 2. Frontend: formulieren en CRUD

**Getest door:** Mathijs · **Datum:** 30/11/2026 · **Omgeving:** `npm run dev` (Vite) op http://localhost:5179, Chromium, Windows 11 · **Startpunt:** de testdata (= `startdata.ts` = `02_testdata.sql`)

Elke test is in de browser uitgevoerd: formulier invullen, opslaan, en daarna de melding op het scherm én de inhoud van localStorage controleren.

### Samenvatting

| Scherm | Tests | Geslaagd |
|---|---|---|
| Aanmelden en rollen (F) | 4 | 4 |
| Categorieën (C) | 8 | 8 |
| Transacties (T) | 14 | 14 |
| Rekeningen (R) | 7 | 7 |
| Budgetten (B) | 5 | 5 |
| Spaardoelen (S) | 7 | 7 |
| Dashboard (D) | 2 | 2 |
| Database (DB) | 3 | 3 |
| **Totaal** | **50** | **50** |

### 2.1 Aanmelden en rollen

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| F01 | Naam "jonas" (kleine letters) + juist wachtwoord | aangemeld, naar dashboard | dashboard, gebruiker 2 | ✅ |
| F02 | Fout wachtwoord; onbekende naam met leeg wachtwoord | foutmelding, geen sessie | "Dit wachtwoord klopt niet…"; "Deze naam kennen we niet. Kies Lotte of Jonas." + "Vul je wachtwoord in." | ✅ |
| F03 | Niet aangemeld `/dashboard.html` openen | terug naar aanmelden | doorgestuurd naar `/index.html` | ✅ |
| F04 | Jonas (gewone gebruiker) op Categorieën | standaardcategorieën niet wijzigen, wel aan/uit zetten | 0 wijzig/verwijder-knoppen, 8 schakelaars, label "Alleen de beheerder kan ze wijzigen" | ✅ |

### 2.2 Categorieën (als Lotte, beheerder)

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| C1 | Opslaan met lege naam | foutmelding bij het veld | "Vul een naam in." | ✅ |
| C2 | Naam "fitness" (bestaat al als "Fitness") | geweigerd, hoofdletters maken niet uit | "Je hebt al een categorie met deze naam…" | ✅ |
| C3 | Nieuwe categorie "Reizen" | toegevoegd | id 13 in localStorage, toast | ✅ |
| C4 | Wijzigen naar "Reizen & vakantie" | gewijzigd, `&` correct getoond | toast, naam juist getoond | ✅ |
| C5 | Type wijzigen bij categorie met transacties | geweigerd | foutmelding, type ongewijzigd | ✅ |
| C6 | Categorie zonder transacties verwijderen | bevestiging, daarna weg | na "Verwijderen" verdwenen | ✅ |
| C7 | Fitness (4 transacties) verwijderen | melding met aantal; zonder keuze geweigerd; met keuze verplaatst | "Kies eerst een categorie…"; met Uitgaan: "4 transacties verplaatst en categorie verwijderd", budgetten Fitness 0 | ✅ |
| C9 | Naam `<img src=x onerror=…>` | als tekst getoond, niet uitgevoerd (XSS) | tekst zichtbaar, geen script | ✅ |

### 2.3 Transacties (als Lotte)

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| T01 | Leeg formulier opslaan | fout bij elk verplicht veld | "Vul een bedrag in.", "Vul een omschrijving in.", "Kies een categorie." | ✅ |
| T02 | Bedrag "12,345" | geweigerd (max. 2 decimalen) | "Gebruik alleen cijfers, met maximaal 2 cijfers na de komma (bv. 12,50)." | ✅ |
| T03 | Datum 01/01/2099 | geweigerd | "Een transactie kan niet in de toekomst liggen. Kies vandaag of vroeger." | ✅ |
| T04 | € 999.999 van de zichtrekening (saldo € 4.930,15) | geweigerd vóór opslaan, al zichtbaar in de voorvertoning | "Er staat maar € 4.930,15 op Zichtrekening Lotte… mag niet onder nul." · 0 transacties bijgekomen | ✅ |
| T05 | € 200 Boodschappen (budget € 150) | voorvertoning + bevestigingsvenster | voorvertoning "€ 4.930,15 → € 4.730,15" en "220 % van je budget Boodschappen: € 179,55 erover"; venster "Ben je zeker?" | ✅ |
| T06 | In T05 op "Annuleren" | niet opgeslagen, formulier blijft open | 0 bijgekomen, formulier open | ✅ |
| T07 | In T05 op "Toch opslaan" | opgeslagen | +1 transactie, toast "Transactie toegevoegd" | ✅ |
| T08 | Transactie wijzigen naar € 20,75 en nieuwe omschrijving | velden vooraf ingevuld, wijziging bewaard | bedragveld toonde "200"; na opslaan 20.75 + nieuwe omschrijving, toast "Transactie gewijzigd" | ✅ |
| T09 | Verwijderen, daarna annuleren | blijft bestaan | bevestiging toont omschrijving, bedrag en datum; transactie blijft | ✅ |
| T10 | Verwijderen en bevestigen | weg | verwijderd, toast "Transactie verwijderd" | ✅ |
| T11 | Zoeken op "colruyt" | alleen treffers, hoofdletters maken niet uit | 8 van 66 transacties, allemaal met "Colruyt" | ✅ |
| T12 | Filters combineren: "colruyt" + Uitgaven + Zichtrekening Lotte | 0 (alle Colruyt-uitgaven staan op de gedeelde rekening); chips en URL bijgewerkt | 0 transacties, chips "colruyt", "Uitgaven", "Zichtrekening Lotte", URL `?zoek=colruyt&type=uitgave&rekening=1` | ✅ |
| T13 | Zoekterm zonder treffers | lege staat | "Niets gevonden" | ✅ |
| T14 | Eén chip wissen, daarna "Alle filters wissen"; periode 1–15/11 | filters correct weg; periode telt alleen rekeningen van Lotte | 22 → 66 transacties, 0 chips; periode 13 (= eigen telling in localStorage) | ✅ |

### 2.4 Rekeningen (als Lotte)

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| R01 | Leeg formulier | fout bij naam | "Vul een naam voor de rekening in." | ✅ |
| R02 | Spaarrekening met beginsaldo −50 | geweigerd | "Een spaar- of cashrekening kan niet negatief beginnen." | ✅ |
| R03 | Zichtrekening met beginsaldo −50 | toegestaan (zoals de database) | opgeslagen; Lotte automatisch eigenaar in `rekening_leden` | ✅ |
| R04 | Rekening hernoemen | gewijzigd | toast "Rekening gewijzigd", nieuwe naam bewaard | ✅ |
| R05 | Verwijderen van een rekening met gegevens: bevestigingstekst | aantal transacties en spaardoelen in de melding | "Spaarrekening Lotte wordt verwijderd, samen met 4 transacties en 3 spaardoelen…"; na annuleren blijft ze | ✅ |
| R06 | Lege testrekening verwijderen | weg, ook het lidmaatschap | rekening en lid weg, toast "Rekening verwijderd" | ✅ |
| R07 | Spaarrekening Lotte echt verwijderen | CASCADE zoals P03 in de database | transacties 4 → 0, spaardoelen 3 → 0, stortingen → 0, leden → 0 | ✅ |

### 2.5 Budgetten (als Lotte)

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| B01 | Leeg formulier | fout bij categorie en limiet | "Kies een categorie.", "Vul een limiet in." | ✅ |
| B02 | Tweede budget Boodschappen in november | geweigerd (zoals `uq_budget`) | "Je hebt al een budget voor deze categorie in november 2026. Wijzig dat budget." · 0 bijgekomen | ✅ |
| B03 | Limiet −5 | geweigerd | "Gebruik alleen cijfers, met maximaal 2 cijfers na de komma…" | ✅ |
| B04 | Budget Boodschappen december € 100 | toegevoegd (andere maand, zoals P02) | toast "Budget toegevoegd", scherm springt naar december | ✅ |
| B05 | Kleuren van de balken in november | groen < 80 %, oranje 80–100 %, rood > 100 % | Gezondheid 0 % en Uitgaan 61 % groen; Boodschappen 86 % en Fitness 100 % oranje ("Bijna op"); Kleding 119 % rood ("Over budget") | ✅ |

### 2.6 Spaardoelen (als Lotte)

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| S01 | Leeg formulier | fout bij elk veld | "Vul waarvoor je spaart in.", "Vul een doelbedrag in.", "Kies een deadline." | ✅ |
| S02 | Deadline 01/01/2020 | geweigerd | "Kies een deadline in de toekomst." | ✅ |
| S03 | Deadline vandaag | geweigerd (grensgeval) | "Kies een deadline in de toekomst." | ✅ |
| S04 | Geldig doel € 500 tegen 30/06/2027 | toegevoegd | toast "Spaardoel toegevoegd" | ✅ |
| S05 | Storting € 999.999 | geweigerd: meer dan het vrije saldo | "Op Spaarrekening Lotte staat maar € 2.550,00 vrij. Boek eerst geld over naar deze rekening." | ✅ |
| S06 | Storting € 50 | bewaard | toast "€ 50,00 gestort voor Testdoel", 1 storting | ✅ |
| S07 | Spaardoel verwijderen | bevestiging met aantal stortingen; doel en stortingen weg | "Testdoel en 1 storting worden verwijderd. Het geld blijft op je rekening staan…"; beide weg | ✅ |

### 2.7 Dashboard en database

| ID | Scenario | Verwacht | Resultaat | |
|---|---|---|---|---|
| D01 | Dashboard openen | standaard de laatste maand met gegevens | november 2026; melding "Budget Kleding is overschreden" | ✅ |
| D02 | Maand wisselen naar oktober | titel, URL en cijfers aangepast | "oktober 2026", `?maand=2026-10`, uitgaven per categorie € 1.030 → € 1.065 | ✅ |
| DB1 | Transactie toevoegen, daarna de pagina herladen | komt terug uit de online database | na herladen 1 rij op het scherm, 1 in de database (97 transacties) | ✅ |
| DB2 | Knop "Testdata herstellen" na een wijziging | `herstel_testdata()` in de database, originele data | 97 → 96 transacties, pagina herladen | ✅ |
| DB3 | Database onbereikbaar (Supabase geblokkeerd in DevTools) | duidelijke foutpagina, geen lege of valse gegevens | "Database niet bereikbaar" met knop opnieuw proberen | ✅ |

DB1–DB3 vervangen de vroegere tests L01–L03 (kapotte of foute JSON in `localStorage`): sinds de koppeling met Supabase staat de data niet meer in `localStorage`. De andere scenario's van dit hoofdstuk zijn op 01/12/2026 opnieuw uitgevoerd op de online database (zie 4.2).

### 2.8 Opmerkingen

- T04: het negatieve saldo wordt getoond als "€ -995.068,85". Correct, maar het minteken staat na het euroteken. Niet aangepast, puur cosmetisch.
- De voorvertoning in het formulier toont dezelfde fout als de melding onder de knop. Dat is bewust: de gebruiker ziet de fout al tijdens het typen.

## 3. Businessregels en validatie

**Getest door:** Mathijs · **Datum:** 30/11/2026 · **Hoe uitvoeren:** `cd frontend && npm test`

De regels staan in `src/regels/` en `src/validatie/`. De testfuncties staan in `frontend/tests/` (`regels.test.ts`, `validatie.test.ts`, `testkit.ts`). We gebruiken geen testbibliotheek: Vite bouwt de tests (`vite build --ssr`) en Node voert ze uit. Bij één mislukte test stopt het script met exitcode 1.

Elke test gebruikt een eigen kleine dataset met vaste invoer. De groep "Frontend rekent zoals de database" vergelijkt de berekeningen op de volledige startdata met de uitkomsten van de demo-query's in 1.4.

### Samenvatting

| Groep | Tests | Geslaagd |
|---|---|---|
| Businessregel 1: budgetwaarschuwing | 10 | 10 |
| Businessregel 2: saldobewaking | 8 | 8 |
| Businessregel 2 bij wijzigen en verwijderen | 8 | 8 |
| Gereserveerd geld beschermen | 5 | 5 |
| Businessregel 3: spaardoelplanning | 5 | 5 |
| Businessregel 4: verwijderbeveiliging categorie | 3 | 3 |
| Categorieën aan/uit per gebruiker | 3 | 3 |
| Frontend = database (Q2, Q3, Q4, Q7, Q9) | 6 | 6 |
| Validatie bedrag | 8 | 8 |
| Validatie beginsaldo | 3 | 3 |
| Validatie datums | 7 | 7 |
| Validatie tekst, keuze, kleur, maand | 7 | 7 |
| Type guards (JSON uit de database) | 5 | 5 |
| **Totaal** | **78** | **78** |

`npx tsc --noEmit` geeft 0 fouten (de tests vallen onder `tsconfig`).

**Controle of de tests echt iets testen (mutatietest):** in de gebouwde code de 80 %-grens tijdelijk op 70 % gezet. Gevolg: 3 tests mislukken en het script stopt met exitcode 1. Daarna teruggezet: 70/70.

### 3.1 Businessregels

| ID | Regel | Invoer | Verwacht | Resultaat |
|---|---|---|---|---|
| BR1-1 | Budgetstatus | € 50 van € 100 | ok | ✅ |
| BR1-2 | Budgetstatus | € 79,99 van € 100 (grens) | ok | ✅ |
| BR1-3 | Budgetstatus | € 80 van € 100 (grens) | opgelet | ✅ |
| BR1-4 | Budgetstatus | € 100 van € 100 (grens) | opgelet, nog niet overschreden | ✅ |
| BR1-5 | Budgetstatus | € 100,01 van € 100 | overschreden | ✅ |
| BR1-6 | Waarschuwing bij nieuwe uitgave | +€ 5 → 75 % | geen waarschuwing | ✅ |
| BR1-7 | Waarschuwing bij nieuwe uitgave | +€ 10 → 80 % | waarschuwing "opgelet" | ✅ |
| BR1-8 | Waarschuwing bij nieuwe uitgave | +€ 40 → 110 % | bevestiging "overschreden" | ✅ |
| BR1-9 | Wat telt mee | inkomst in dezelfde categorie | telt niet | ✅ |
| BR1-10 | Wat telt mee | uitgave in een andere maand | telt niet voor november | ✅ |
| BR2-1 | Saldo | € 30 van € 100 | toegestaan | ✅ |
| BR2-2 | Saldo | € 100 van € 100 (grens) | toegestaan, saldo € 0 | ✅ |
| BR2-3 | Saldo | € 100,01 van € 100 | geweigerd | ✅ |
| BR2-4 | Saldo | overboeking € 1000,01 van spaarrekening met € 1000 | geweigerd | ✅ |
| BR2-5 | Saldo bij wijzigen | uitgave € 80 → € 100 bij saldo € 100 (oude telt niet mee) | toegestaan | ✅ |
| BR2-6 | Rechten | lezer voegt transactie toe | geweigerd | ✅ |
| BR2-7 | Overboeking | naar dezelfde rekening | geweigerd | ✅ |
| BR2-8 | Categorie | categorie van een andere gebruiker | geweigerd | ✅ |
| BR2-9 | Verwijderen | een uitgave verwijderen | toegestaan (saldo stijgt) | ✅ |
| BR2-10 | Verwijderen | een inkomst verwijderen, spaarrekening zou onder € 0 gaan | geweigerd | ✅ |
| BR2-11 | Verwijderen | een inkomst verwijderen, saldo zakt onder het gereserveerde bedrag | waarschuwing: spaardoel wordt aangesproken | ✅ |
| BR2-12 | Verwijderen | een inkomst verwijderen, saldo komt precies op het gereserveerde bedrag (grens) | geen waarschuwing | ✅ |
| BR2-13 | Wijzigen | inkomst naar een andere rekening verplaatsen, de OUDE rekening zou onder € 0 gaan | geweigerd | ✅ |
| BR2-14 | Wijzigen | uitgave verlagen op een zichtrekening die al negatief staat (grens) | toegestaan (saldo stijgt) | ✅ |
| BR2-15 | Rekening verwijderen | door de cascade verdwijnt een overboeking naar een ANDERE rekening, die onder € 0 zou gaan | geweigerd | ✅ |
| BR2-16 | Startdata | de 4 keer "Cash afhalen" van Jonas na elkaar verwijderen | de eerste 3 lukken, de 4e wordt geweigerd (portemonnee zou −€ 16,90 staan) | ✅ |
| GR-1 | Gereserveerd geld | stortingen € 400 + € 350 | € 750 gereserveerd | ✅ |
| GR-2 | Vrij saldo | € 930 − € 750 | € 180 | ✅ |
| GR-3 | Waarschuwing | € 150 uitgeven, € 780 over | geen waarschuwing | ✅ |
| GR-4 | Waarschuwing | € 180 uitgeven, precies € 750 over (grens) | geen waarschuwing | ✅ |
| GR-5 | Waarschuwing | € 180,01 uitgeven | waarschuwing: spaardoel wordt aangesproken | ✅ |
| BR3-1 | Spaarplan | (€ 900 − € 750) / 5 maanden | € 30 per maand, op schema | ✅ |
| BR3-2 | Spaarplan | deadline in de huidige maand (grens) | telt als 1 maand | ✅ |
| BR3-3 | Status | precies het doelbedrag gespaard (grens) | gehaald | ✅ |
| BR3-4 | Status | deadline voorbij, niet gehaald | achterstand | ✅ |
| BR3-5 | Status | geen stortingen | € 0 gespaard, 0 % | ✅ |
| BR4-1 | Categorie verwijderen | 0 transacties | mag weg | ✅ |
| BR4-2 | Categorie verwijderen | 1 transactie (grens) | melding in het enkelvoud | ✅ |
| BR4-3 | Categorie verwijderen | 3 transacties | melding met het aantal | ✅ |
| AU-1 | Categorie uitzetten | uitgezette categorie | niet in de keuzelijst | ✅ |
| AU-2 | Categorie uitzetten | transactie wijzigen met een intussen uitgezette categorie | huidige categorie blijft staan | ✅ |
| AU-3 | Categorie uitzetten | gebruiker 2 zet uit | niets verandert voor gebruiker 1 | ✅ |
| DB-1 | = Q4 | saldo gedeelde rekening | € 240,55 | ✅ |
| DB-2 | = Q4 | saldo portemonnee | € 183,10 | ✅ |
| DB-3 | = Q9 | vrij saldo spaarrekening Jonas | € 1800 − € 1150 = € 650 | ✅ |
| DB-4 | = Q2 | budgetten op 80 % of meer | 13 | ✅ |
| DB-5 | = Q3 | budgetten zonder uitgaven | 2 | ✅ |
| DB-6 | = Q7 | spaardoelen | Barcelona € 110/maand, Rijbewijs achterstand, Nieuwe fiets gehaald, Noodfonds € 0 | ✅ |

### 3.2 Validatie

| ID | Regel | Invoer | Verwacht | Resultaat |
|---|---|---|---|---|
| V-B1 | Bedrag | "12,50" (komma) | 12.5 | ✅ |
| V-B2 | Bedrag | "0.01" (grens) | geldig | ✅ |
| V-B3 | Bedrag | leeg | "Vul een bedrag in." | ✅ |
| V-B4 | Bedrag | 0 | ongeldig | ✅ |
| V-B5 | Bedrag | negatief | ongeldig | ✅ |
| V-B6 | Bedrag | 3 decimalen | ongeldig | ✅ |
| V-B7 | Bedrag | tekst | ongeldig | ✅ |
| V-B8 | Bedrag | "1e3" | ongeldig | ✅ |
| V-S1 | Beginsaldo | leeg | 0 | ✅ |
| V-S2 | Beginsaldo | negatief, zichtrekening | geldig | ✅ |
| V-S3 | Beginsaldo | negatief, spaarrekening | ongeldig | ✅ |
| V-D1 | Datum transactie | in het verleden | geldig | ✅ |
| V-D2 | Datum transactie | vandaag (grens) | geldig | ✅ |
| V-D3 | Datum transactie | in de toekomst | ongeldig | ✅ |
| V-D4 | Datum transactie | leeg | ongeldig | ✅ |
| V-D5 | Datum | maand 13 | ongeldig | ✅ |
| V-D6 | Deadline | in de toekomst | geldig | ✅ |
| V-D7 | Deadline | vandaag (grens) | ongeldig, te vroeg | ✅ |
| V-T1 | Tekst | "  Colruyt " | "Colruyt" | ✅ |
| V-T2 | Tekst | alleen spaties | ongeldig | ✅ |
| V-T3 | Tekst | 50 tekens / 51 tekens (grens) | geldig / ongeldig | ✅ |
| V-T4 | Keuzelijst | niets gekozen | ongeldig | ✅ |
| V-T5 | Kleur | "#e8a54b" | bewaard als "#E8A54B" | ✅ |
| V-T6 | Kleur | "rood" | ongeldig | ✅ |
| V-T7 | Maand | "2026-11" | "2026-11-01" | ✅ |
| V-G1 | Type guard | de startdata | geldige Data | ✅ |
| V-G2 | Type guard | leeg object | afgewezen | ✅ |
| V-G3 | Type guard | tabel is geen lijst | afgewezen | ✅ |
| V-G4 | Type guard | bedrag als tekst | afgewezen | ✅ |
| V-G5 | Type guard | ongeldige datum | afgewezen | ✅ |

## 4. Responsiviteit, browsers en toegankelijkheid

**Getest door:** Mathijs · **Datum:** 30/11/2026 · **Omgeving:** Chromium (ingebouwde browser van de ontwikkelomgeving), Windows 11

### 4.1 Breedtes

Elke pagina geladen op de gegeven breedte. Gemeten: horizontale overloop (`scrollWidth − clientWidth`) en het aantal elementen dat rechts buiten het scherm valt. Daarna visueel nagekeken met een screenshot.

| Pagina | 375 px | 768 px | 1024 px | 1280 px | 1440 px |
|---|---|---|---|---|---|
| Aanmelden | ✅ | ✅ | ✅ | ✅ | ✅ |
| Dashboard | ✅ | ✅ | ✅ | ✅ | ✅ |
| Transacties | ✅ | ✅ | ✅ | ✅ | ✅ |
| Rekeningen | ✅ | ✅ | ✅ | ✅ | ✅ |
| Budgetten | ✅ | ✅ na oplossing 1 | ✅ | ✅ | ✅ |
| Spaardoelen | ✅ | ✅ na oplossing 2 | ✅ | ✅ | ✅ |
| Categorieën | ✅ | ✅ | ✅ | ✅ | ✅ |

### 4.2 Browsers

| Test | Chrome 158 | Edge 158 | Firefox |
|---|---|---|---|
| Alle scenario's uit hoofdstuk 2 (50) | ✅ 50/50 | ✅ 50/50 | niet getest |
| Breedtes 375–1440 px (7 pagina's × 5 breedtes) | ✅ 0 px overloop | ✅ 0 px overloop | niet getest |
| Toetsenbord (tabvolgorde, Enter, Tab in venster, Escape, rijen openklappen) | ✅ | ✅ | niet getest |
| Consolefouten | 0 | 0 | – |

**Datum:** 01/12/2026 · **Hoe:** op de productieversie (`npm run build` + `npm run preview`). De scenario's uit hoofdstuk 2 zijn in Chrome en Edge opnieuw automatisch afgespeeld met een script dat de browser via het DevTools-protocol bestuurt: velden invullen, knoppen klikken, toetsen indrukken en daarna het scherm en de gegevens controleren, met dezelfde verwachte uitkomsten als in hoofdstuk 2. Zichtbare focus is daarnaast manueel nagekeken: links en knoppen krijgen een amberkleurige omlijning, invoervelden een amberkleurige rand.

Na de koppeling met Supabase is de volledige reeks in Chrome opnieuw uitgevoerd op de online database: 56/57 geslaagd. Alleen de automatische focuscontrole K2 faalt, omdat de headless browser geen zichtbare focus berekent; manueel is de focus wel zichtbaar (zie 4.3).

Firefox stond niet op de testlaptop en is niet getest. De app gebruikt alleen standaard webtechnieken (HTML, CSS, `<dialog>`, `fetch`, `localStorage`), die Firefox ondersteunt.

Safari (iPhone) is niet getest: we hadden geen iPhone ter beschikking. Gsm-schermen zijn getest via de breedte 375 px (DevTools-emulatie in Chrome en Edge).

### 4.3 Toegankelijkheid

| Test | Verwacht | Resultaat | |
|---|---|---|---|
| Taal van de pagina | `lang="nl"` op elke pagina | 7/7 pagina's | ✅ |
| Koppen | precies één `h1` per pagina | 7/7 pagina's | ✅ |
| Formuliervelden | elk veld heeft een label | 0 velden zonder label (ook filters en vensters) | ✅ |
| Knoppen en links | elke knop heeft een naam (ook icoonknoppen) | 0 zonder naam; bv. "Sluiten", "Filter … wissen" | ✅ |
| Tabvolgorde | logisch, geen `tabindex` > 0 | logo → menu → Afmelden → Testdata herstellen → hoofdknop → zoekveld → filters | ✅ |
| Zichtbare focus | focus altijd zichtbaar | links en knoppen: omlijning; velden: amberkleurige rand | ✅ |
| Venster met Enter openen | focus in het eerste veld | focus op "Bedrag" | ✅ |
| Tab in een venster | focus blijft in het venster | na 12 × Tab nog in het venster | ✅ |
| Escape | venster sluit, focus terug op de knop | gesloten, focus op "Transactie toevoegen" | ✅ |
| Rijen openklappen | met toetsenbord bereikbaar | Enter klapt open, spatie klapt dicht (`<details>/<summary>`), getest in Chrome en Edge | ✅ |
| Meldingen voor schermlezers | toasts worden voorgelezen | houder met `role="status"` en `aria-live="polite"` | ✅ |
| Lighthouse | score toegankelijkheid | niet uitgevoerd | – |

**Opmerking:** er is geen skiplink ("Naar inhoud"). Met het toetsenbord moet je eerst langs de 9 menu-items. Niet aangepast.

### 4.4 Problemen en oplossingen

| # | Probleem | Oorzaak | Oplossing |
|---|---|---|---|
| 1 | Budgetten op 768 px: 33 px horizontale overloop. De badges "Over budget" en "Bijna op" staken buiten de kaart. | Op 768 px staat het zijmenu er al, de kaarten worden smal, en de titel en de badge mochten niet onder elkaar. | `flex-wrap` op de kop van de budgetkaart (`budgetten.ts`): de badge springt naar de volgende regel. |
| 2 | Spaardoelen op 768 px: de titel ("Citytrip Barcelona") en de deadline werden links afgeknipt. Het vak "Spaar per maand" viel half buiten de kaart. | De twee kolommen (`md:grid-cols-[1fr_auto]`) begonnen al op 768 px. Naast het zijmenu was er te weinig plaats. | Twee kolommen pas vanaf `lg` (1024 px), met `minmax(0,1fr)`; titel `break-words` en groot lettertype pas vanaf `lg`; de vier cijfers op 2 kolommen tot `xl`. Daarna 0 px overloop op 375–1440 px. |

## 5. Lokaal en online

**Datum:** 30/11/2026 en 01/12/2026

| Test | Laptop Steve | Laptop Mathijs | Netlify |
|---|---|---|---|
| `npm install` + `npm run dev` | ✅ (01/12) | ✅ draait op http://localhost:5179 | – |
| `npm run build` (`tsc` + Vite) | ✅ 0 fouten (01/12) | ✅ 0 fouten | ✅ gepubliceerd op https://centjes.netlify.app/ (01/12) |
| `npm test` | ✅ 78/78 (01/12) | ✅ 78/78 | – |
| Database: `01`–`04` en demo-query's | ✅ 51/51 op PostgreSQL 18 (01/12): S4–S5, I01–I26, P01–P08, Q1–Q9b en de eindcontrole gelijk aan hoofdstuk 1 | ✅ 51/51 (hoofdstuk 1) | – |
| Alle 7 pagina's bereikbaar | – | – | ✅ HTTP 200; zelfde JS-bundel als de lokale build (01/12) |
| App op gsm | – | – | ✅ manueel (01/12) |
| App op laptop via URL | – | – | ✅ manueel (01/12) |

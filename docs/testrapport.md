# Testrapport – Budgetplanner

Dit rapport bevat alle testresultaten: wat we testten, wat we verwachtten, wat er gebeurde en welke problemen we oplosten.

| Onderdeel | Status | Issue |
|---|---|---|
| [1. Database: structuur, relaties en integriteitsregels](#1-database) | ✅ getest | #12 |
| [2. Frontend: formulieren en CRUD](#2-frontend-formulieren-en-crud) | ⏳ nog te testen | #32 |
| [3. Businessregels en validatie](#3-businessregels-en-validatie) | ⏳ nog te testen | #31 |
| [4. Responsiviteit, browsers en toegankelijkheid](#4-responsiviteit-browsers-en-toegankelijkheid) | ⏳ nog te testen | #30, #33 |
| [5. Lokaal en online](#5-lokaal-en-online) | ⏳ nog te testen | #36 |

---

## 1. Database

**Getest door:** Mathijs · **Datum:** 30/11/2026 · **Omgeving:** PostgreSQL 18, Windows 11, psql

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
| Weigeringen (I) | 23 | 23 |
| Toegestane acties en CASCADE (P) | 6 | 6 |
| Demo-query's (Q) | 11 | 11 |
| **Totaal** | **45** | **45** |

### 1.1 Structuur

| ID | Test | Verwacht | Resultaat | |
|---|---|---|---|---|
| S1 | `01_schema.sql` op een lege database | geen fouten | geen fouten (8 meldingen "table does not exist, skipping" van de `DROP IF EXISTS`) | ✅ |
| S2 | `01_schema.sql` een tweede keer uitvoeren | geen fouten, tabellen opnieuw aangemaakt | geen fouten | ✅ |
| S3 | `02_testdata.sql` twee keer na elkaar | geen fouten, dezelfde id's (TRUNCATE … RESTART IDENTITY) | geen fouten | ✅ |
| S4 | Vreemde sleutels en hun ON DELETE-regel | 12 vreemde sleutels: 10 CASCADE, 2 RESTRICT | 12 vreemde sleutels, zie tabel hieronder | ✅ |
| S5 | Aantal rijen na de testdata | 2 · 6 · 8 · 12 · 96 · 25 · 5 · 12 | 2 gebruikers, 6 rekeningen, 8 leden, 12 categorieën, 96 transacties, 25 budgetten, 5 spaardoelen, 12 stortingen | ✅ |

**Vreemde sleutels (S4)**

| Tabel | Kolom | Verwijst naar | Bij verwijderen |
|---|---|---|---|
| budgetten | categorie_id | categorieen | CASCADE |
| budgetten | gebruiker_id | gebruikers | CASCADE |
| categorieen | gebruiker_id | gebruikers | CASCADE |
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

Elke actie hieronder moet een ERROR geven. Alle 23 werden geweigerd door de verwachte regel.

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
| – | Controle na alle tests | testdata ongewijzigd | 2 gebruikers · 96 transacties · 25 budgetten · 5 spaardoelen · 12 stortingen | ✅ |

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

### 1.6 Beperkingen

Deze regels gaan over meerdere tabellen of rijen. Een CHECK kan ze dus niet afdwingen, en daarom bewaakt de frontend ze (zie projectvoorstel, hoofdstuk 5):

- Elke rekening heeft minstens één eigenaar.
- Alleen een eigenaar of bewerker mag transacties toevoegen.
- Het type van de categorie moet passen bij de transactie.
- Een spaar- of cashrekening mag niet onder € 0 gaan door een transactie (in de database wordt alleen het beginsaldo gecontroleerd; Q8b toont hoe de app dit met een SQL-transactie kan tegenhouden).
- De rekening van een spaardoel moet een rekening zijn waar de gebruiker toegang toe heeft.

---

## 2. Frontend: formulieren en CRUD

*Nog te testen (issue #32).* Per scherm: toevoegen, wijzigen, verwijderen, zoeken, filteren; foutafhandeling bij lege velden, ongeldige bedragen en kapotte localStorage.

| ID | Scenario | Verwacht | Resultaat | Probleem | Oplossing |
|---|---|---|---|---|---|
| | | | | | |

## 3. Businessregels en validatie

*Nog te testen (issue #31).* Testfuncties in TypeScript met vaste invoer en verwachte uitkomst.

| ID | Regel | Invoer | Verwacht | Resultaat |
|---|---|---|---|---|
| | | | | |

## 4. Responsiviteit, browsers en toegankelijkheid

*Nog te testen (issues #30, #33).* Chrome DevTools op 375, 768, 1024 en 1440 px; Chrome, Firefox, Edge en Safari (iPhone); Lighthouse en toetsenbordnavigatie.

| Test | Chrome | Firefox | Edge | Safari (iPhone) |
|---|---|---|---|---|
| | | | | |

## 5. Lokaal en online

*Nog te testen (issue #36).* `npm run dev` op beide laptops; Netlify-URL op gsm en laptop; database lokaal bij beide cursisten.

| Test | Laptop Steve | Laptop Mathijs | Netlify |
|---|---|---|---|
| | | | |

# Projectvoorstel – Persoonlijke budgetplanner

**Duo 1: Steve & Mathijs** · Syntra West – Full Stack Development · 30 november 2026 · *goedgekeurd*

> Hoofdstuk 2 (businessregels), 4 (architectuur) en 5 (gegevensmodel) zijn na de goedkeuring bijgewerkt naar de uitgewerkte database in [`/database`](../database). De wijzigingen staan onderaan in [Wijzigingen na goedkeuring](#wijzigingen-na-goedkeuring).

---

## 1. Probleemstelling en doelgroep

We bouwen een gratis, Nederlandstalige budgetplanner waarmee jongvolwassenen hun geld over meerdere rekeningen plannen, budgetten per categorie bewaken en spaardoelen halen, zonder hun bankgegevens te delen.

**Probleem.** Veel jongeren weten op het einde van de maand niet waar hun geld naartoe ging. Bank-apps tonen enkel de rekeningen van die ene bank en kijken vooral terug. Krachtige budgetapps zijn betalend, Engelstalig of vragen een koppeling met je bankrekening.

**Doelgroep.** Studenten en jongvolwassenen (18–30 jaar) in Vlaanderen met een eerste inkomen (studentenjob, eerste job) en meerdere rekeningen bij verschillende banken. Ze willen snel inzicht, zonder boekhoudkennis.

### Concurrentieanalyse

| Kenmerk | Bank-apps (KBC, BNP Paribas Fortis) | YNAB | Spendee | Onze app |
|---|---|---|---|---|
| Prijs | gratis | $14.99/maand of $109/jaar | gratis (beperkt), Premium $5.99/maand | gratis |
| Nederlandstalig | ja | nee | gedeeltelijk | ja |
| Rekeningen van meerdere banken | nee | ja | ja | ja (manueel) |
| Budget per categorie | ja | ja | 1 budget gratis | onbeperkt |
| Spaardoel met maandbedrag | beperkt | ja | nee | ja |
| Werkt zonder bankkoppeling | nee | optioneel | optioneel | ja |

- Bank-apps: [KBC Mobile](https://www.kbc.be/particulieren/nl/product/betalen/zelf-bankieren/met-je-smartphone/nieuw-in-mobile.html) en [Easy Banking App](https://www.bnpparibasfortis.be/nl/public/particulieren/dagelijks-bankieren/betalingen/easy-banking-app/budgetbeheer-tool) categoriseren automatisch, maar alleen voor de eigen rekeningen.
- [YNAB](https://getfinny.app/blog/ynab-pricing-2026): sterke methode ("geef elke euro een taak"), maar geen gratis versie en geen Europese bankkoppeling.
- [Spendee](https://www.spendee.com/premium): gratis versie beperkt tot 1 cash wallet en 1 budget.

**Onze positie.** We vullen het gat tussen de bank-apps (gratis maar beperkt) en YNAB (krachtig maar duur): gratis, in het Nederlands, met waarschuwingen voor je over budget gaat en een planning per spaardoel.

---

## 2. Functionaliteiten

De app moet minimaal zeven schermen bieden, met volledige CRUD op transacties, budgetten, rekeningen, categorieën en spaardoelen.

| Scherm | Wat de gebruiker kan |
|---|---|
| Aanmelden (gesimuleerd) | Kiezen tussen twee testgebruikers; rol "gebruiker" of "beheerder" |
| Dashboard | Saldo per rekening, inkomsten vs. uitgaven per maand, uitgaven per categorie (donut), budgetbalken, voortgang spaardoelen |
| Transacties | Toevoegen, bekijken, wijzigen, verwijderen; zoeken op omschrijving; filteren op periode, rekening, categorie en type |
| Budgetten | Maandbudget per categorie instellen, wijzigen, verwijderen; verbruik in % zien |
| Rekeningen | Rekeningen (zicht-, spaar- of cashrekening) beheren met beginsaldo; zien hoeveel er gereserveerd is voor spaardoelen en hoeveel vrij |
| Categorieën | Eigen categorieën met type (inkomst/uitgave) en kleur; beheerder beheert standaardcategorieën |
| Spaardoelen | Doel met bedrag, deadline en de rekening waarop gespaard wordt; stortingen toevoegen; voortgang en benodigd maandbedrag zien |

**Validatie.** Elk formulier wordt gecontroleerd vóór opslaan: verplichte velden, bedrag > 0 met max. 2 decimalen, datum niet in de toekomst voor transacties, deadline in de toekomst voor spaardoelen, unieke categorienaam per gebruiker. Fouten verschijnen onder het veld, een geslaagde actie toont een toastmelding.

### Businessregels

- **Budgetwaarschuwing.** Bereikt de som van de uitgaven in een categorie 80% van het maandbudget, dan kleurt de budgetbalk oranje en verschijnt een melding. Boven 100% wordt ze rood en vraagt de app bij een nieuwe uitgave in die categorie om bevestiging.
- **Saldobewaking.** Een uitgave die het saldo van een rekening onder nul zou brengen, wordt geweigerd met een duidelijke foutmelding (spaarrekeningen mogen nooit negatief).
- **Spaardoelplanning.** Per spaardoel berekent de app het bedrag dat je per resterende maand moet sparen: (doelbedrag − gespaard) / resterende maanden. Is de deadline voorbij en het doel niet gehaald, dan krijgt het de status "achterstand". Is het doelbedrag bereikt, dan is de status "gehaald".
- **Gereserveerd geld beschermen.** Elk spaardoel hoort bij een rekening. De stortingen reserveren een deel van het saldo van die rekening: vrij saldo = saldo − gereserveerd. Brengt een uitgave of overboeking het saldo onder het gereserveerde bedrag, dan toont de app een waarschuwing ("je spreekt je spaardoel aan") en vraagt ze om bevestiging. Onder nul blijft de saldobewaking gelden: dat wordt geweigerd.
- **Verwijderbeveiliging.** Een categorie met gekoppelde transacties kan niet verwijderd worden; de gebruiker moet de transacties eerst naar een andere categorie verplaatsen.

---

## 3. Technologieplan

We bouwen de frontend met HTML, Tailwind CSS en TypeScript, zonder framework. De database bouwen we apart in PostgreSQL. Bijna alles komt uit de leerstof; Vite en Chart.js zijn de enige aanvullende hulpmiddelen.

### Verplichte technologieën uit de leerstof

| Technologie | Waarom | Waarvoor | Samenwerking met andere onderdelen |
|---|---|---|---|
| HTML5 | Structuur en toegankelijkheid van elke pagina | Eén HTML-pagina per scherm, semantische elementen, formulieren | TypeScript vult de pagina met data; Tailwind stijlt de elementen |
| CSS3 + Tailwind CSS | Snel een consistente, responsive stijl opbouwen | Finestar-stijl, breakpoints voor gsm, tablet en desktop | Kleuren en fonts als thema-variabelen; TypeScript zet klassen aan en uit (bv. rode budgetbalk) |
| TypeScript | Leerstof; types vangen fouten vóór het draaien | Alle logica: interfaces voor Transactie, Budget, Rekening…; klassen voor de opslag en de businessregels; union types (inkomst/uitgave); Record/Map om per categorie te tellen | Leest formulieren uit de HTML, valideert ze, bewaart via de opslagklasse en tekent de pagina opnieuw |
| JavaScript (DOM) | De browser voert de gecompileerde JavaScript uit | Events, elementen tonen en verbergen, localStorage | TypeScript wordt omgezet naar JavaScript |
| JSON + localStorage | Leerstof (gegevens van buiten nakijken) | Gesimuleerde data bewaren zodat CRUD na een refresh blijft | Bij het laden controleren we de JSON met `unknown` en type guards (`is`) |
| Foutafhandeling (try/catch, Result-type) | Leerstof; duidelijke feedback | Businessregels geven een Result terug: gelukt of een foutboodschap | De pagina toont de fout onder het veld of als melding |
| SQL + PostgreSQL | Leerstof; relationele database | Afzonderlijke database: tabellen, sleutels, CHECK, UNIQUE, REFERENCES, ON DELETE | Zelfde velden als de TypeScript-interfaces |
| ERD in Mermaid + normalisatie | Leerstof (datamodel ontwerpen) | ERD met kraaienpoten, tabellen in derde normaalvorm | Het ERD is de bron voor CREATE TABLE én voor de interfaces |
| Git + GitHub | Versiebeheer en samenwerking in duo | Branches, pull requests, review door de partner | Netlify publiceert automatisch vanaf main |
| Netlify | Gratis hosting voor een statische site | Publieke URL | Bouwt het project bij elke push |
| Chrome DevTools | Debuggen en responsiviteit nakijken | Testfase | Resultaten in het testrapport |

### Aanvullende hulpmiddelen

| Hulpmiddel | Waarom en waarvoor | Samenwerking |
|---|---|---|
| Vite | De browser leest geen TypeScript. Vite zet onze .ts-bestanden om naar JavaScript, draait een lokale server met live herladen (`npm run dev`) en maakt de productieversie (`npm run build`). | Laadt Tailwind via de officiële plug-in; Netlify publiceert de map `dist` |
| Chart.js | Grafieken op het dashboard (lijn-, staaf- en donutgrafiek) zonder framework | Krijgt de bedragen per maand en per categorie die onze TypeScript-functies berekenen |
| PostgreSQL + psql/DBeaver | Database lokaal draaien en scripts uitvoeren. psql zagen we in de les, DBeaver gebruiken we voor een duidelijk overzicht | Voert de SQL-scripts uit op beide laptops |
| Google Fonts (Anton + Inter), Lucide-iconen | Rechtenvrije lettertypes en iconen | Via Tailwind-thema |

We kozen Tailwind boven Bootstrap: de Finestar-stijl is maatwerk, en dat bouw je met hulpklassen sneller dan door Bootstrap-componenten te overschrijven. Code verdelen over bestanden met import/export (hoofdstuk 13) en asynchroon werken (hoofdstuk 14) komen uit de TypeScript-cursus; die gebruiken we in dit project.

---

## 4. Architectuur

Frontend en database zijn twee aparte projecten in één repository; ze delen dezelfde datastructuur, zodat een API ze later kan koppelen zonder de frontend te herschrijven.

- **Frontend (`/frontend`)**: een HTML-pagina per scherm en een map `src/` met `models/` (interfaces en klassen per gegevenstype), `opslag/` (een klasse die de data als JSON in localStorage leest en schrijft), `regels/` (businessregels als losse, testbare functies die een Result teruggeven), `validatie/` (type guards voor formulieren en voor de JSON uit localStorage) en `paginas/` (code die de HTML vult en op events reageert). Een formulier gaat eerst door de validatie, dan naar de opslagklasse, en daarna wordt de pagina opnieuw getekend.
- **Database (`/database`)**: vier SQL-scripts die je in volgorde uitvoert op een lokale PostgreSQL (schema, testdata, demo-query's en tests), plus het ERD als Mermaid-bestand. Volledig los van de frontend te testen.
- **Later koppelen**: een REST API met Express en Prisma (hoofdstuk 12–15 van de backendcursus) leest dezelfde PostgreSQL-tabellen. In de frontend vervangen we dan enkel de opslagklasse door een klasse die met `fetch()` met die API praat; de rest van de code blijft gelijk. Omdat de interfaces en de tabellen dezelfde velden hebben, sluit dat naadloos aan.

---

## 5. Gegevensmodel

De database telt negen tabellen. Een rekening kan door meerdere gebruikers gedeeld worden, bijvoorbeeld een koppel of kotgenoten met een gezamenlijke rekening. Elke transactie hoort bij één rekening, is betaald door één gebruiker en is een inkomst, een uitgave of een overboeking. Elk spaardoel hoort bij de rekening waarop het geld ervoor staat.

Het volledige ERD staat in [`database/erd.md`](../database/erd.md).

| Tabel | Kolommen (PK vet, FK met →) | Integriteitsregels |
|---|---|---|
| gebruikers | **id**, naam, email, rol, aangemaakt_op | id GENERATED ALWAYS AS IDENTITY; email UNIQUE NOT NULL; rol CHECK (rol IN ('gebruiker','beheerder')); aangemaakt_op timestamptz DEFAULT now() |
| rekeningen | **id**, naam, type, beginsaldo, aangemaakt_op | type CHECK (type IN ('zicht','spaar','cash')); beginsaldo numeric(10,2) DEFAULT 0; CHECK (type = 'zicht' OR beginsaldo >= 0): spaar- en cashrekeningen beginnen nooit negatief |
| rekening_leden | **rekening_id** → rekeningen, **gebruiker_id** → gebruikers, rol | PK (rekening_id, gebruiker_id); rol CHECK (rol IN ('eigenaar','bewerker','lezer')); ON DELETE CASCADE bij rekening en gebruiker |
| categorieen | **id**, gebruiker_id → gebruikers (NULL = standaard), naam, type, kleur | type CHECK (type IN ('inkomst','uitgave')); kleur CHECK (hexcode #RRGGBB); UNIQUE NULLS NOT DISTINCT (gebruiker_id, naam); ON DELETE CASCADE bij gebruiker |
| inactieve_categorieen | **gebruiker_id** → gebruikers, **categorie_id** → categorieen | PK (gebruiker_id, categorie_id); geen rij = actief, zodat een uitgezette categorie per gebruiker uit de keuzelijsten verdwijnt; ON DELETE CASCADE bij gebruiker en categorie |
| transacties | **id**, rekening_id → rekeningen, betaald_door → gebruikers, categorie_id → categorieen, naar_rekening_id → rekeningen, bedrag, datum, omschrijving | bedrag numeric(10,2) CHECK (bedrag > 0); datum date NOT NULL; betaald_door NOT NULL; CHECK ((categorie_id IS NULL) <> (naar_rekening_id IS NULL)), dus óf een categorie óf een doelrekening; CHECK (naar_rekening_id <> rekening_id); ON DELETE RESTRICT bij categorie en betaler; ON DELETE CASCADE bij rekening en doelrekening |
| budgetten | **id**, gebruiker_id → gebruikers, categorie_id → categorieen, maand, limiet | maand date, CHECK eerste dag van de maand; UNIQUE (gebruiker_id, categorie_id, maand); limiet numeric(10,2) CHECK (limiet > 0); ON DELETE CASCADE bij gebruiker en categorie |
| spaardoelen | **id**, gebruiker_id → gebruikers, rekening_id → rekeningen, naam, doelbedrag, deadline, aangemaakt_op | doelbedrag numeric(10,2) CHECK (doelbedrag > 0); deadline date NOT NULL; rekening_id NOT NULL; ON DELETE CASCADE bij gebruiker en rekening |
| spaardoel_stortingen | **id**, spaardoel_id → spaardoelen, bedrag, datum | bedrag numeric(10,2) CHECK (bedrag > 0); datum date NOT NULL; ON DELETE CASCADE bij spaardoel |

**Normalisatie.** Het model staat in de derde normaalvorm: geen enkele waarde wordt dubbel bewaard. Afgeleide waarden bewaren we bewust niet, zodat ze nooit fout kunnen lopen:

- Het saldo van een rekening berekenen we uit beginsaldo, inkomsten, uitgaven en in- en uitgaande overboekingen.
- Het type van een transactie (inkomst of uitgave) volgt uit het type van haar categorie; een overboeking herken je aan `naar_rekening_id`.
- Het gespaarde bedrag van een spaardoel is de som van zijn stortingen.
- Het gereserveerde bedrag op een rekening is de som van de stortingen van de spaardoelen op die rekening; het vrije saldo is saldo − gereserveerd.

**Gedeelde rekeningen.** Wie toegang heeft tot een rekening, staat in de koppeltabel `rekening_leden`, met een rol:

- Een eigenaar mag alles, ook de rekening delen of verwijderen.
- Een bewerker mag transacties toevoegen, wijzigen en verwijderen.
- Een lezer mag alleen raadplegen.

Via `betaald_door` weten we op een gedeelde rekening wie wat betaald heeft. Een gebruiker met transacties kan daarom niet verwijderd worden (RESTRICT): anders verdwijnt de geschiedenis van een gedeelde rekening. Verwijder je een gebruiker zonder transacties, dan verdwijnen zijn of haar lidmaatschappen, eigen categorieën, budgetten en spaardoelen, maar een gedeelde rekening blijft bestaan.

**Overboekingen.** Een overboeking is één transactie met een `naar_rekening_id` en zonder categorie. Zo telt geld dat naar de spaarrekening gaat niet als uitgave in het dashboard en in de budgetten.

**Spaardoelen en stortingen.** Een spaardoel hoort bij één rekening (meestal een spaarrekening). Een storting verplaatst geen geld, maar reserveert een deel van het saldo van die rekening voor het doel. Daarom is er bewust geen koppeling tussen stortingen en transacties: die zou bedrag en datum dubbel bewaren. Wil de gebruiker geld overboeken én aan een doel toewijzen, dan bewaart de app beide in één keer (in SQL: één transactie met BEGIN/COMMIT).

**Budgetten.** Een budget is persoonlijk. Het telt de uitgaven in die categorie die de gebruiker zelf betaalde (`betaald_door`), op al de rekeningen van die gebruiker, ook de gedeelde.

**Relaties.**

- Gebruikers en rekeningen: veel-op-veel via `rekening_leden`.
- Een gebruiker heeft veel eigen categorieën, budgetten, spaardoelen en betaalde transacties (1-op-veel).
- Een rekening en een categorie hebben elk veel transacties (1-op-veel).
- Een rekening is ook doelrekening van veel overboekingen (1-op-veel).
- Een rekening heeft veel spaardoelen (1-op-veel).
- Een spaardoel heeft veel stortingen (1-op-veel).
- Een budget koppelt een gebruiker aan een categorie per maand.

**Regels in de frontend.** Deze regels gaan over meerdere tabellen of rijen en kunnen dus geen CHECK-constraint zijn:

- Elke rekening heeft minstens één eigenaar.
- Alleen een eigenaar of bewerker mag transacties toevoegen.
- Een overboeking mag alleen tussen twee rekeningen waar de gebruiker eigenaar of bewerker van is.
- Het type van de categorie moet passen bij de transactie.
- De categorie is een standaardcategorie of een eigen categorie van wie betaalde.
- Een spaar- of cashrekening mag niet onder € 0 gaan.
- De rekening van een spaardoel is een rekening waar de gebruiker toegang toe heeft.
- Een uitgave onder het gereserveerde bedrag geeft een waarschuwing (businessregel "gereserveerd geld beschermen").

**Testgegevens.** Alles is fictief:

- 2 gebruikers (een koppel)
- 6 rekeningen: per persoon een zicht- en spaarrekening, 1 gedeelde zichtrekening en 1 cashrekening (portemonnee)
- 12 categorieën: 8 standaard en 4 eigen
- 96 transacties over 4 maanden (augustus–november 2026), waarvan overboekingen, cash afhalen en betalingen door beide partners op de gedeelde rekening
- 25 budgetten over 3 maanden, met alle statussen (ok, opgelet, overschreden) en ook budgetten zonder uitgaven
- 5 spaardoelen met 12 stortingen, met alle statussen (op schema, achterstand, gehaald) en een doel zonder stortingen

**Query's voor de demo** (`03_queries.sql`).

1. Uitgaven per categorie per maand (JOIN + GROUP BY)
2. Budgetten boven 80% (HAVING)
3. Een status per budget met CASE: 'ok', 'opgelet', 'overschreden' (LEFT JOIN, ook budgetten zonder uitgaven)
4. Het saldo per rekening, met overboekingen (LEFT JOIN + SUM, bewaard als VIEW)
5. Alle rekeningen waartoe een gebruiker toegang heeft, met de rol (veel-op-veel via `rekening_leden`)
6. Wie hoeveel betaalde op de gedeelde rekening (GROUP BY betaald_door)
7. De voortgang van spaardoelen en het benodigde maandbedrag (WITH)
8. Transacties met BEGIN/COMMIT/ROLLBACK: een overboeking + storting die samen bewaard worden (COMMIT), en een overboeking die teruggedraaid wordt omdat een spaarrekening onder nul zou gaan (ROLLBACK)
9. Het vrije saldo per rekening (saldo − gereserveerd voor spaardoelen) en de waarschuwing als een uitgave een spaardoel aanspreekt (WITH + CASE)

We tonen ook dat de integriteitsregels werken. Deze acties worden geweigerd (in `03_queries.sql` de belangrijkste 10, in `04_tests.sql` alle 23):

- een negatief bedrag of een bedrag van 0
- een dubbel budget, of een budget dat niet op de eerste dag van de maand start
- het verwijderen van een gebruikte categorie
- het verwijderen van een gebruiker met transacties
- een overboeking naar dezelfde rekening
- een transactie met zowel een categorie als een doelrekening, of met geen van beide
- een ongeldige rol, een ongeldig rekeningtype of een ongeldige kleurcode
- een dubbel e-mailadres of een dubbele categorienaam
- een spaarrekening met een negatief beginsaldo
- een verwijzing naar een rekening die niet bestaat

**Bestanden.** De scripts staan in `/database`: `01_schema.sql`, `02_testdata.sql`, `03_queries.sql` en `04_tests.sql`. Het ERD staat als Mermaid-diagram met kraaienpoten in `erd.md` en wordt op GitHub automatisch getekend. De testresultaten staan in [`docs/testrapport.md`](testrapport.md).

---

## 6. Vormgeving

We nemen van [Finestar](https://templates.webflow.com/html/finestar-website-template) de donkere, contrastrijke look met een warm amberaccent, grote Anton-titels en scrollanimaties over. Lay-out en inhoud zijn volledig van ons.

| Finestar-element | Vertaling naar onze app |
|---|---|
| Donker, hoog contrast, amber accent | Donkere achtergrond, lichte tekst; amber voor knoppen, actieve menu-items en budgetwaarschuwingen |
| Grote, vette display-typografie (Anton) | Anton voor paginatitels en de grote cijfers op het dashboard (saldo, totaal uitgegeven); Inter voor tekst en formulieren |
| Veel witruimte, rustige secties | Ruime kaarten met veel padding, één onderwerp per kaart |
| Statistiekensectie met grote cijfers | Dashboard-tegels: saldo, inkomsten, uitgaven, spaarvoortgang |
| Scrollanimaties (fade/slide-in) | Kaarten en grafieken schuiven in beeld met CSS-transities en een IntersectionObserver; tellers lopen op naar hun waarde |
| Diensten-index met schuivende indicator | Navigatie met een schuivende markering onder het actieve menu-item |
| Gestapelde kaarten die schuiven | Spaardoelen als gestapelde kaarten die je doorscrollt |
| FAQ-accordeon | Uitklapbare transactiedetails |

**Responsief.** Mobile-first met Tailwind-breakpoints: op de smartphone een onderste navigatiebalk en tabellen als kaarten; vanaf tablet een zijbalk; op desktop een raster van 3–4 kolommen. We respecteren `prefers-reduced-motion`.

**Beelden.** Alleen eigen illustraties, Lucide-iconen en Google Fonts (open licenties); geen beelden uit de Finestar-template.

### Zelfverklarende interface

De gebruiker moet zonder uitleg weten wat er kan en moet. Daarvoor volgen we negen regels, die je terugziet in de mockups hieronder.

1. **Eén hoofdactie per scherm, altijd op dezelfde plek.** De gele knop rechtsboven (desktop) of de plusknop onderaan (gsm) voegt altijd iets toe. Geel gebruiken we voor niets anders.
2. **Knoppen zeggen wat ze doen.** Altijd tekst bij het icoon: "Wijzigen", "Verwijderen", "Uitgave opslaan" in plaats van "OK" of een los icoon.
3. **Kleur betekent altijd hetzelfde.** Groen = op schema of inkomst, oranje = bijna op, rood = over budget. Er staat altijd ook tekst bij ("Bijna op"), zodat het ook werkt voor kleurenblinden.
4. **Waarschuwen vóór het gebeurt.** Het formulier toont al tijdens het invullen dat je na deze uitgave op 95% van je budget zit.
5. **Foutmeldingen zeggen wat je moet doen**, direct onder het veld: "Vul een omschrijving in, zodat je de uitgave later terugvindt".
6. **Cijfers met context.** Niet alleen "€ 255", maar "€ 255 van € 300 · 85%", "Nog € 45 over voor 12 dagen" en "Spaar € 80 per maand".
7. **Een leeg scherm wordt een stappenplan.** Een nieuwe gebruiker ziet drie stappen (rekening, eerste transactie, budget) met één duidelijke knop.
8. **Navigatie met woorden.** Elk menu-item heeft een icoon én een naam, en de actieve pagina is gemarkeerd.
9. **Filters blijven zichtbaar** als labels met een kruisje en een link "Alle filters wissen", zodat je nooit vergeet dat er gefilterd wordt.

**Controle met de mockups.** Voor we programmeren, tonen we de mockups aan drie klasgenoten, telkens 5 seconden. Daarna vragen we: "Hoe voeg je een uitgave toe?", "Welk budget is in gevaar?" en "Hoeveel moet je sparen voor je rijbewijs?". Elke vraag die iemand niet meteen kan beantwoorden, is een punt dat we in het ontwerp aanpassen. De resultaten komen in het testrapport.

- **Mockup 1: dashboard (desktop).** Bovenaan staat wat aandacht vraagt (rode melding met knop "Bekijk budget"), daaronder de vier kerncijfers. Elk budget toont een status in woorden. — `mockups/01-dashboard-desktop.png`
- **Mockup 2: transacties (desktop).** Zoeken en filters staan bovenaan, de actieve filters zijn zichtbaar en elke rij heeft knoppen met tekst. — `mockups/02-transacties-desktop.png`
- **Mockup 3 en 4: nieuwe uitgave en eerste gebruik (gsm).** Het formulier waarschuwt vóór het opslaan en zegt bij een fout wat je moet doen. Een nieuwe gebruiker krijgt een stappenplan met één duidelijke knop. — `mockups/03-nieuwe-uitgave-gsm.png`, `mockups/04-eerste-gebruik-gsm.png`

De naam "Centjes" is een werktitel.

---

## 7. Online publicatie en budget

Het totale budget is **€ 0**: alle diensten zijn gratis en er is geen betaalkaart nodig.

| Dienst | Waarvoor | Kost | Beperkingen |
|---|---|---|---|
| [Netlify Free](https://www.netlify.com/blog/introducing-netlify-free-plan/) | Hosting frontend, publieke URL (*.netlify.app) | € 0 | Nieuwe accounts krijgen 300 credits/maand met harde limiet; elke productie-deploy kost [15 credits](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/) (± 20 deploys/maand), previews zijn gratis. Bij overschrijding gaat de site offline tot de volgende maand. |
| GitHub (gratis account) | Code, versiebeheer, samenwerking | € 0 | Ruim voldoende voor dit project |
| PostgreSQL | Lokale database op beide laptops | € 0 (open source) | Alleen lokaal; geen online database nodig |
| DBeaver Community | Databaseclient + ERD | € 0 (open source) | — |
| Google Fonts, Lucide, Chart.js, Vite | Lettertypes, iconen, grafieken, build-tool | € 0 (open licenties) | Licenties vermelden in de documentatie |
| Eigen domeinnaam | — | niet gekozen | Zou ± € 10/jaar kosten; netlify.app volstaat |

**Risico en reserveplan.** Om credits te sparen werken we via branches met gratis preview-deploys en deployen we enkel naar productie na een geslaagde review. Valt Netlify toch weg, dan publiceren we dezelfde dist-map op [GitHub Pages](https://docs.github.com/pages/getting-started-with-github-pages/github-pages-limits) (gratis, max. 1 GB per site, zachte limiet van 100 GB bandbreedte/maand).

**Toekomstige kosten.** Een echte backend met online database (bv. betalende hosting) of een eigen domein zouden later kosten meebrengen; die vallen buiten dit project.

---

## 8. Planning, taakverdeling, kwaliteitscontrole en testaanpak

Alles is af en getest woensdagavond; donderdag is enkel voor de demo en de verdediging.

### Planning

| Dag | Steve | Mathijs | Samen |
|---|---|---|---|
| Ma 30/11 | Vite-project, Tailwind-thema (Finestar-stijl), lay-out en navigatie | Databaseschema + testdata in PostgreSQL, ERD | Voorstel indienen en laten goedkeuren; GitHub-repo + Netlify koppelen |
| Di 1/12 | Dashboard + grafieken, spaardoelen | Transacties, budgetten, rekeningen, categorieën (CRUD) + opslagklasse | Businessregels + validatie in TypeScript; demo-query's schrijven |
| Wo 2/12 | Responsiviteit, animaties, foutafhandeling | Testscenario's uitvoeren, databasetesten | Kruiselingse code review, testrapport, documentatie, finale deploy |
| Do 3/12 | — | — | Demo + individuele verdediging |

### Taakverdeling en samenwerking

- Elke functie krijgt een eigen branch; samenvoegen in main gebeurt via een pull request die de andere persoon nakijkt en uitlegt.
- We wisselen woensdag van onderdeel om elkaars code te leren kennen: Steve legt de database en de opslagklasse uit, Mathijs het dashboard en de styling.
- Commits en pull requests tonen ieders bijdrage. Code die met AI gemaakt is, lezen we samen na tot we ze kunnen uitleggen.

### Kwaliteitscontrole

- Geen TypeScript-fouten (`tsc --noEmit`) vóór elke commit; TypeScript in strict-modus.
- Geen wachtwoorden of databasegegevens in de repo: `.env` staat in `.gitignore`, alleen fictieve data.
- Definition of done per functie: werkt op mobiel en desktop, validatie en foutmelding getest, gereviewd door de partner.

### Testaanpak

| Wat | Hoe | Wie |
|---|---|---|
| Businessregels en validatie | Testfuncties in TypeScript met vaste invoer en verwachte uitkomst (bv. 80%-waarschuwing, negatief saldo, spaarbedrag per maand) | Mathijs |
| Formulieren en CRUD | Manuele testscenario's: toevoegen, wijzigen, verwijderen, foutmeldingen | Steve |
| Responsiviteit | Chrome DevTools op 375, 768, 1024 en 1440 px | Steve |
| Browsercompatibiliteit | Manueel in Chrome, Firefox, Edge en Safari (iPhone) | Samen |
| Toegankelijkheid | Lighthouse in Chrome DevTools, toetsenbordnavigatie | Steve |
| Database | Scripts op een lege database uitvoeren; relaties, CHECK- en UNIQUE-regels en demo-query's testen met `04_tests.sql` en in DBeaver | Mathijs |
| Lokaal en online | `npm run dev` op beide laptops; Netlify-URL op gsm en laptop | Samen |

Alle resultaten (geslaagd/mislukt, probleem, oplossing) komen in het [testrapport](testrapport.md).

---

## Wijzigingen na goedkeuring

| Hoofdstuk | Wijziging | Waarom |
|---|---|---|
| 2 | Nieuwe businessregel "Gereserveerd geld beschermen"; status "gehaald" bij spaardoelplanning; rekening bij spaardoelen en vrij saldo bij rekeningen | Volgt uit de koppeling tussen spaardoel en rekening |
| 4 | Vier SQL-scripts in plaats van drie (`04_tests.sql` erbij) | Databasetests herhaalbaar maken |
| 5 | `spaardoelen.rekening_id → rekeningen` toegevoegd | Beantwoordt waar het geld voor een doel staat; maakt "gereserveerd" en "vrij saldo" mogelijk |
| 5 | Extra CHECK's: beginsaldo spaar/cash ≥ 0, kleur als hexcode, budget op de eerste dag van de maand | Meer foute invoer tegenhouden in de database |
| 5 | `betaald_door` ON DELETE RESTRICT en `naar_rekening_id` ON DELETE CASCADE vastgelegd | Stond nog niet in het voorstel; RESTRICT bewaart de geschiedenis van gedeelde rekeningen |
| 5 | Uitleg waarom stortingen niet aan transacties gekoppeld zijn | Een storting reserveert geld; een koppeling zou bedrag en datum dubbel bewaren (3NF) |
| 5 | Extra frontend-regels (overboeking tussen eigen rekeningen, rekening van spaardoel, waarschuwing gereserveerd geld) | Regels over meerdere tabellen |
| 5 | Testgegevens uitgebreid (6 rekeningen, 96 transacties, 25 budgetten, 5 spaardoelen, 12 stortingen) en query 9 toegevoegd | Elke demo-query toont alle mogelijke uitkomsten |

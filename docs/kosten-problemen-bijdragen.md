# Kosten, problemen en individuele bijdragen – Budgetplanner "Centjes"

**Duo 1: Steve & Mathijs** · Syntra West – Full Stack Development · december 2026

Dit document bundelt de verplichte opleveringsonderdelen uit fase 4 die niet in de [technische documentatie](technische-documentatie.md) of het [testrapport](testrapport.md) staan.

## Inhoud

1. [Kostenoverzicht](#1-kostenoverzicht)
2. [Problemen en oplossingen](#2-problemen-en-oplossingen)
3. [Beperkingen](#3-beperkingen)
4. [Individuele bijdragen](#4-individuele-bijdragen)
5. [Gebruik van AI](#5-gebruik-van-ai)

---

## 1. Kostenoverzicht

**Totaal: € 0.** Er is geen enkele betalende dienst gebruikt en er is geen betaalkaart gekoppeld.

| Dienst | Waarvoor | Plan | Kost | Gebruikslimieten | Wat als we de limiet halen? |
|---|---|---|---|---|---|
| [Netlify](https://www.netlify.com/pricing/) | Hosting van de frontend, publieke URL (`*.netlify.app`) | Free | € 0 | 300 credits per maand met harde limiet; een productie-deploy kost [15 credits](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/), dus ± 20 productie-deploys per maand. Previews van branches zijn gratis. | De site gaat offline tot de volgende maand. Er wordt **niets** aangerekend (harde limiet). |
| [Supabase](https://supabase.com/pricing) | Online PostgreSQL-database + REST-API | Free | € 0 | 500 MB database, 2 gratis projecten; een project zonder activiteit wordt na 1 week gepauzeerd | Bij een pauze is de database onbereikbaar tot je ze in het dashboard herstart; de app toont dan "Database niet bereikbaar". Er wordt niets aangerekend. |
| GitHub | Code, issues, milestones | Gratis account | € 0 | Ruim voldoende voor een publieke repository | – |
| PostgreSQL | Lokale database op beide laptops (tests) | Open source | € 0 | Geen | – |
| DBeaver Community | Databaseclient | Open source | € 0 | Geen | – |
| Node.js, npm, Vite, TypeScript, Tailwind CSS | Ontwikkeling en build | Open source | € 0 | Geen | – |
| Chart.js, Lucide | Grafieken, iconen | Open source (MIT, ISC) | € 0 | Geen | – |
| Google Fonts (Anton, Inter) | Lettertypes | SIL Open Font License | € 0 | Geen | – |
| Eigen domeinnaam | – | niet gekozen | € 0 | – | `netlify.app` volstaat |

### Verborgen kosten

- **Netlify-credits**: elke push naar `main` is een productie-deploy en kost credits. Veel kleine pushes na elkaar kunnen de maandlimiet sneller opgebruiken dan verwacht. Daarom bundelen we wijzigingen en testen we lokaal (`npm run build`) vóór we pushen.
- **Geen betaalkaart gekoppeld**: daardoor kan Netlify bij overschrijding niet automatisch upgraden of aanrekenen.

### Toekomstige kosten (buiten dit project)

| Uitbreiding | Waarom nodig | Geschatte kost |
|---|---|---|
| Supabase Pro | Geen pauze na inactiviteit, meer opslag en back-ups | Betalend per maand; niet nodig voor dit project |
| Echte aanmelding (Supabase Auth) | Echte gebruikers met eigen gegevens | Inbegrepen in het gratis plan, maar vraagt extra werk (policy's per gebruiker) |
| Eigen domeinnaam | Herkenbare URL | ± € 10 per jaar |
| Netlify Pro | Meer deploys of teamleden | Betalend per maand; niet nodig voor dit project |

### Reserveplan

Valt Netlify weg (limiet bereikt of storing), dan publiceren we dezelfde map `frontend/dist` gratis op GitHub Pages.

---

## 2. Problemen en oplossingen

### 2.1 Database

De databaseproblemen (onder meer de verwachte CASCADE bij het verwijderen van een gebruiker, afrondingen in Q3 en een fout in test P06) staan met oorzaak en oplossing in het [testrapport, 1.5](testrapport.md#15-problemen-en-oplossingen).

### 2.2 Frontend

| # | Probleem | Oorzaak | Oplossing |
|---|---|---|---|
| F1 | `npm run build` mislukte: *Cannot apply unknown utility class `knop`*. `tsc` gaf geen fouten. | In Tailwind CSS 4 mag je met `@apply` geen eigen componentklassen hergebruiken (`.knop-hoofd { @apply knop … }`). | De selectors gegroepeerd: `.knop, .knop-hoofd, .knop-rand … { … }`, zelfde voor `.badge-*` en `.melding-*`. Les: altijd ook `npm run build` draaien, niet alleen `tsc`. |
| F2 | De melding op het dashboard zei "€ 94,99 uitgegeven van **€ 109,98**", terwijl het budget € 80 was. | De limiet werd berekend als `uitgegeven − over`, maar `over` is negatief bij een overschrijding, dus het bedrag werd opgeteld. | De echte limiet `budget.limiet` gebruikt in plaats van ze terug te rekenen. |
| F3 | Tussen 768 en 1024 px scrolde de pagina 76 px opzij; op gsm ook Dashboard (23 px) en Categorieën (56 px). | Naast de zijbalk was te weinig plaats voor titel en knoppen naast elkaar; kaarten in een grid worden standaard zo breed als hun breedste inhoud. | Paginakop pas vanaf 1024 px naast elkaar, knoppen breken niet meer af, `min-width: 0` op kaarten. Daarna op 375, 1024 en 1280 px nagemeten: geen horizontale scroll meer. |
| F4 | Op gsm viel de knop "Transactie opslaan" onder de rand van het scherm. | Het hele venster scrolde, inclusief kop en voet. | Venster als flex-kolom: kop en voet blijven staan, alleen de velden scrollen. |
| F5 | Categorienamen werden afgekapt ("Stu…") op gsm en naast de zijbalk. | Badge, knoppen met tekst en later de aan/uit-schakelaar namen alle plaats in. | Type (inkomst/uitgave) naar de regel onder de naam verplaatst en "Wijzigen" als icoonknop (met `aria-label` voor schermlezers). |
| F6 | Feedback na een eerste demo: met veel categorieën wordt kiezen onoverzichtelijk. | Elke keuzelijst toonde alle standaard- en eigen categorieën. | Schakelaar per categorie. Uitgezette categorieën verdwijnen uit de keuzelijsten; oude transacties en budgetten blijven bestaan. Per gebruiker bewaard in een nieuwe koppeltabel `inactieve_categorieen`, omdat standaardcategorieën gedeeld zijn. |
| F7 | Bij het wijzigen van een oude transactie met een uitgezette categorie zou die categorie uit de lijst verdwijnen. | De keuzelijst filtert op actieve categorieën. | De huidige categorie van de transactie of het budget blijft altijd in de lijst staan (`actieveCategorieenVan(…, behoud)`). |
| F8 | Gebruikers met oude gegevens in `localStorage` zouden na de nieuwe tabel hun gegevens kwijt zijn. | De type guard keurde data zonder `inactieve_categorieen` af en laadde dan de startdata. | Bij het laden wordt een ontbrekende lijst aangevuld met `[]` (alles actief). Getest met oude data. |
| F9 | Het icoon `AlertTriangle` bestond niet meer. | Lucide 1.x hernoemde enkele iconen. | `TriangleAlert` gebruikt. |
| F10 | De startdata in TypeScript moest exact gelijk blijven aan `02_testdata.sql`. Bij het omzetten liep een INSERT over in de volgende. | Het patroon dat het einde van een INSERT zocht, stopte niet op de juiste `;`. | Patroon verbeterd. Daarna een controlescript dat ERD, schema, SQL-testdata en `startdata.ts` vergelijkt (tabellen, kolommen, id's, elke waarde): geen verschillen. |
| F11 | Foutmelding "Vul een omschrijving, zodat je de transactie later terugvindt in." was geen correcte zin. | De validatiefunctie plakt "Vul … in." rond de tekst. | Kortere tekst: "Vul een omschrijving in." |
| F12 | De saldobewaking (businessregel 2) kon omzeild worden: wie als Jonas de 4 keer "Cash afhalen" verwijderde, zag de portemonnee op −€ 16,90 staan. | De regel werd alleen gecontroleerd bij het opslaan van een transactie, en alleen voor de gekozen rekening. Een inkomst of inkomende overboeking **verwijderen**, een inkomst bij het **wijzigen** naar een andere rekening verplaatsen, of een **rekening verwijderen** (de cascade wist ook overboekingen naar andere rekeningen) verlaagt ook een saldo. | Eén functie `controleerSaldi(voor, na)` in `src/regels/controle.ts` vergelijkt het saldo van elke rekening vóór en na een wijziging: daalt het onder nul, dan wordt de actie geweigerd; daalt het onder het gereserveerde bedrag, dan volgt een waarschuwing. Ze wordt gebruikt bij toevoegen, wijzigen, transactie verwijderen en rekening verwijderen. 8 testfuncties toegevoegd (BR2-9 t/m BR2-16). |

---

## 3. Beperkingen

**Opdracht en architectuur**

- De app werkt **alleen met internet**: alle gegevens komen uit de online database op Supabase. Zonder verbinding (of als het gratis project gepauzeerd is) toont de app "Database niet bereikbaar".
- **Aanmelden is gesimuleerd** en is geen beveiliging: wie `localStorage` aanpast, kan zich als een andere gebruiker voordoen. Het wachtwoord is een vaste, fictieve tekst in de code. De publieke sleutel staat in de gebouwde JavaScript en geeft lees- en schrijfrechten op alle (fictieve) gegevens.
- Iedereen gebruikt **dezelfde gedeelde database**: wijzigingen van de ene bezoeker zijn zichtbaar voor de andere. "Testdata herstellen" zet de database voor iedereen terug.
- Er is **geen echte bankkoppeling**: transacties worden manueel ingevoerd (bewuste keuze, zie projectvoorstel).

**Regels die de database niet afdwingt** (alleen de frontend)

- Elke rekening heeft minstens één eigenaar; alleen eigenaar of bewerker mag transacties toevoegen.
- Het type van de categorie moet passen bij de transactie.
- Een rekening mag door een wijziging (transactie toevoegen, wijzigen of verwijderen, rekening verwijderen) niet onder nul gaan (de database controleert alleen het beginsaldo). Een zichtrekening mag wel negatief **beginnen** (bv. een bestaande overschrijding bij de bank); de app weigert dan alleen wijzigingen die het saldo nog verder onder nul brengen.
- Een gebruiker kan in de database ook een **eigen categorie van een andere gebruiker** uitzetten in `inactieve_categorieen`. De frontend laat dat niet toe; in PostgreSQL zou dat een trigger vragen.

**Nog open bij het schrijven van dit document**

- De publieke Netlify-URL staat nog niet in de README (issue #6).
- Testen op de laptop van Steve (testrapport, hoofdstuk 5).

---

## 4. Individuele bijdragen

De opdracht vraagt een **aantoonbare en evenwichtige** bijdrage van beide cursisten. Bewijs: de commits en pull requests in de [repository](https://github.com/stevedumortier/budgetplanner/commits/main) en de toewijzing van de [issues](https://github.com/stevedumortier/budgetplanner/issues).

### 4.1 Wat de git-geschiedenis toont

Stand op 1 december 2026, branch `main`:

| Commit | Auteur | Boodschap | Inhoud | Met AI |
|---|---|---|---|---|
| `7d77a69` | MathijsWarlop | Initial commit | Lege repository | ? |
| `35bc200` | MathijsWarlop | push | Projectstructuur en Vite-project | ? |
| `460737f` | MathijsWarlop | Database: schema, testdata en demo-query's | `01`–`03_*.sql`, ERD | ja |
| `f1913fc` | MathijsWarlop | Database testen, uitgebreide testdata en documentatie | `04_tests.sql`, testrapport, projectvoorstel | ja |
| `13b6a07` | MathijsWarlop | Frontend in Finestar-stijl met localStorage-opslag | Volledige frontend | ja |
| `8afbcec` | MathijsWarlop | push toggle | Categorieën aan/uit per gebruiker (`inactieve_categorieen`) | ja |
| `f150555` | MathijsWarlop | Afgewerkte frontend-issues sluiten | Lege commit die 18 issues sluit | ja |
| `0932d1b` | MathijsWarlop | Technische documentatie en kosten, problemen en bijdragen | `docs/` | ja |
| `04a02be` | MathijsWarlop | Testfuncties, manuele tests en testrapport | `frontend/tests/`, testrapport | ja |
| `7626c6a` | MathijsWarlop | Vloeiende paginaovergang en storting van een gekozen rekening | Paginaovergang, stortingen | ja |
| `078c16e` | MathijsWarlop | bugfixes | Saldobewaking bij wijzigen en verwijderen, testdata gelijk aan startdata | ja |
| `b0f2f76` | stevedumortier | Beweging en interactie in Finestar-stijl | Animaties: `ui/beweging.ts`, aanmeldpagina, `style.css` | ja |
| `82c9c87` | stevedumortier | Afmelden op gsm en zichtbare kop op transacties | Mobiele lay-out: afmelden in de onderste navigatie | ja |
| `afa5667` | MathijsWarlop | Saldobewaking … testdata gelijk aan startdata | Testrapport (browsers), projectvoorstel | ja |
| `674d0a7` | stevedumortier | Uitleg in comments bij alle code | Commentaar bij alle code | ja |
| `de87f10` | MathijsWarlop | Individuele bijdragen bijgewerkt | `docs/` | ja |
| `136a56f` | MathijsWarlop | Frontend gekoppeld aan online database op Supabase | `opslag/supabase.ts`, `opslag.ts`, pagina's, `05_supabase.sql`, documentatie | ja |

> De commits tonen alleen wie iets pushte. Werk dat buiten git gebeurde (zoals het ontwerp van de lay-out) of samen aan één laptop, staat in 4.2.

### 4.2 Taakverdeling

De geplande verdeling staat in het [projectvoorstel, hoofdstuk 8](projectvoorstel.md#8-planning-taakverdeling-kwaliteitscontrole-en-testaanpak). Hieronder staat wat **echt** door wie gedaan is.

| Onderdeel | Issues | Steve | Mathijs | Samen |
|---|---|---|---|---|
| Projectvoorstel | #3 | | tekst en technologieplan | |
| Vormgeving: ontwerp in Finestar-stijl | – | ontwerp van de lay-out (met AI gegenereerd), dat als stijlbasis voor de site diende | site gebouwd in die stijl | |
| ERD, schema, testdata, demo-query's | #8–#11 | | ✔ | |
| Databasetests en testrapport database | #12 | database lokaal opgezet en getest op eigen laptop | scripts en testrapport | |
| Vite-project, Tailwind-thema, lay-out en navigatie | #4, #5, #15 | afmelden in de mobiele lay-out (`82c9c87`) | Vite-project, thema, lay-out | |
| Models en opslagklasse | #13, #14 | | ✔ | |
| Aanmelden en rollen | #16 | | ✔ | |
| Transacties (CRUD, zoeken, filteren) | #17, #18 | | ✔ | |
| Rekeningen, categorieën, budgetten | #19–#21 | | ✔ | |
| Spaardoelen en dashboard | #22, #23 | | ✔ | |
| Validatie en businessregels | #24–#28 | | ✔ (ook saldobewaking bij wijzigen en verwijderen) | |
| Animaties en responsiviteit | #29, #30 | animaties en interactie in Finestar-stijl, aanmeldpagina (`b0f2f76`) | paginaovergang, oplossingen responsiviteit (4.4 testrapport) | |
| Uitleg in de code (comments) | #37 | commentaar bij alle code (`674d0a7`) | | |
| Testfuncties, testscenario's, browsers | #31–#33 | | ✔ | |
| Documentatie | #34, #35 | | ✔ | |
| Koppeling online database (Supabase) | – | | ✔ | |
| Online publicatie (Netlify) | #6 | ✔ | | |
| Demo en testen lokaal/online | #36, #38 | | | ✔ |

### 4.3 Kruiselingse controle

Volgens de afspraak (issue #37) legt elk de code van de ander uit en doet elk een kleine wijziging in code van de ander. Noteer hier per persoon welke wijziging dat was, met de link naar de commit of pull request.

| Wie | Uitgelegd aan de partner | Wijziging in code van de partner | Commit / PR |
|---|---|---|---|
| Steve | | | |
| Mathijs | | | |

---

## 5. Gebruik van AI

AI is toegestaan, maar vervangt onze kennis niet (opdracht, hoofdstuk 7).

- **Gebruikt:** Claude Code (Anthropic) als programmeerhulp. De meeste commits waarin AI meeschreef, hebben de regel `Co-Authored-By: Claude` in de commitboodschap; `8afbcec` (aan/uit per categorie) is ook met AI gemaakt maar mist die regel. De kolom "Met AI" in 4.1 geeft het overzicht; bij een vraagteken vult de auteur zelf aan.
- **Waarvoor:** onder meer het ontwerp van de lay-out in Finestar-stijl (Steve), de opbouw van de frontendpagina's en de stijl, het omzetten van de SQL-testdata naar TypeScript, het controlescript voor ERD en testdata, het opsporen van de problemen F1–F5 en het opstellen van deze documentatie.
- **Hoe we controleren:** elke wijziging wordt lokaal gebouwd (`npm run build`) en in de browser getest, op desktop en op 375 px. De AI-code lezen we samen na tot elk van ons ze kan uitleggen en aanpassen (issue #37). Beide cursisten blijven verantwoordelijk voor alle ingediende code.

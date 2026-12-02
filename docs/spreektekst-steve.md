# Spreektekst Steve · presentatie Centjes

Uitgeschreven tekst voor de delen van Steve (± 13 min). Gebaseerd op `docs/presentatie-demo.pdf`.
Niet van buiten leren: lees het een paar keer en zeg het daarna in je eigen woorden.
**Vet** = wat je moet tonen of klikken.

---

## Slide 01 · Titel (± 20 s)

> Goeiemorgen. Wij zijn Steve en Mathijs, duo 1. We stellen jullie Centjes voor: een gratis,
> Nederlandstalige budgetplanner voor jongvolwassenen. Eerst leggen we kort uit waarom we de app
> maakten en hoe hij gebouwd is. Daarna tonen we de app live, en apart daarvan de database.

---

## Slide 02 · Verloop (± 10 s)

> Zo verdelen we het: elk van ons stelt een deel voor en toont een deel van de demo. Wie niet
> spreekt, bedient de laptop. Ik begin met het probleem.

---

## Slide 03 · Probleem en doelgroep (± 2 min)

> Waar gaat mijn geld naartoe? Dat vragen veel jongeren zich op het einde van de maand af. Je hebt
> een zichtrekening bij de ene bank, een spaarrekening bij een andere en wat cash op zak, en nergens
> zie je het geheel.
>
> De bank-apps van KBC of BNP Paribas Fortis zijn gratis, maar ze tonen alleen de rekeningen van
> die ene bank. En ze kijken vooral terug: je ziet wat je al uitgegeven hebt, niet dat je bijna
> over je budget gaat.
>
> Onze doelgroep is 18 tot 30 jaar: studenten en jongvolwassenen in Vlaanderen met een eerste
> inkomen en rekeningen bij verschillende banken. Ze willen snel inzicht, zonder boekhoudkennis.
>
> Er bestaan al goede apps. YNAB is krachtig, maar kost 14,99 dollar per maand en is
> Engelstalig. Spendee is gratis, maar die gratis versie is beperkt tot één portemonnee en één
> budget.
>
> Daar zit Centjes tussen: gratis, in het Nederlands, en met twee dingen die het verschil maken.
> De app waarschuwt je vóór je over je budget gaat, niet erna. En voor elk spaardoel berekent hij
> hoeveel je per maand moet opzijzetten. Je voert alles zelf in, zonder bankkoppeling, dus je
> bankgegevens komen nergens terecht.
>
> Mathijs toont nu wat de app allemaal kan.

---

## Slide 08 · Vormgeving (± 1 min)

> Voor de vormgeving lieten we ons inspireren door Finestar, een Webflow-template. Inspiratie, geen
> kopie: we namen de stijl over, maar de lay-out en de inhoud zijn van ons.
>
> Wat we overnamen: zwart met hoog contrast en één warm amber accent. Grote titels in Anton, in
> hoofdletters, en Inter voor de gewone tekst. Een fijn kolommenraster op de achtergrond,
> genummerde secties en afgeronde kaarten met veel witruimte.
>
> Daarnaast is er beweging: letters die uit een masker schuiven, een lopende tekstband, tekst die
> woord per woord oplicht en een vloeiende overgang tussen de pagina's. Dat staat in
> `ui/beweging.ts` en `style.css`. Belangrijk: wie in zijn systeem "minder beweging" instelt,
> krijgt dat ook. Via `prefers-reduced-motion` zetten we alle animaties uit.
>
> Dat ziet u het best live, dus we gaan naar de demo.

---

## Slide 09 · Demo A · aanmelden en dashboard (± 3 min)

**A1 · centjes.netlify.app openen, langzaam scrollen**
> Dit is de publieke versie op Netlify. Bovenaan ziet u de letters van de titel uit een masker
> schuiven. Daaronder de lopende tekstband, en deze tekst licht woord per woord op terwijl ik
> scroll. Hier een lijst met de functies: als ik er een aanwijs, verschijnt een voorbeeld. En de
> proceslijn tekent zich terwijl je naar beneden gaat.

**A2 · op Aanmelden klikken zonder naam**
> Als ik aanmeld zonder iets in te vullen, verschijnt er een foutmelding onder het veld. Het
> formulier controleert dat zelf, nog voor er iets naar de database gaat.

**A3 · testaccount Lotte kiezen, wachtwoord `wachtwoord`**
> Ik meld aan als Lotte. Het aanmelden is gesimuleerd: er zijn twee testaccounts en er is geen
> echte beveiliging. Dat was ook niet gevraagd. Lotte is beheerder.

**A4 · dashboard, maand november**
> Dit is het dashboard voor november. Bovenaan staan de meldingen, bijvoorbeeld een budget dat
> bijna op is. Daaronder de kerncijfers, de staafgrafiek met inkomsten tegenover uitgaven per maand
> en de donut met de uitgaven per categorie. Verder de budgetten, de rekeningen en de spaardoelen.

**A5 · maand wisselen naar oktober**
> Als ik naar oktober ga, wordt alles opnieuw berekend. Er staat geen totaal of saldo in de
> database: alles komt uit de transacties zelf. Die berekeningen staan in
> `regels/berekeningen.ts`.
>
> Mathijs toont nu de transacties en de businessregels.

---

## Slide 11 · Demo C · spaardoelen, rollen, gsm (± 3 min)

**C1 · Spaardoelen → Citytrip Barcelona → storting € 50**
> Bij de spaardoelen stort ik 50 euro voor de citytrip naar Barcelona. De voortgang en het bedrag
> dat ik nog per maand moet sparen worden meteen opnieuw berekend: wat nog ontbreekt, gedeeld door
> het aantal maanden tot de deadline. Dat doet `spaardoelPlanning`. Elk doel krijgt ook een status:
> het rijbewijs heeft achterstand, de nieuwe fiets is gehaald.

**C2 · overboeking € 3.000 van Spaarrekening Lotte naar Zichtrekening Lotte**
> Nu probeer ik 3.000 euro van de spaarrekening naar de zichtrekening te zetten. Op de
> spaarrekening staat 3.300 euro, maar 750 daarvan is gereserveerd voor spaardoelen. De app
> waarschuwt: "je spreekt je spaardoel aan". Ik annuleer.

**C3 · Rekeningen**
> Op de rekeningenpagina zie je per rekening het totale saldo, wat gereserveerd is voor spaardoelen
> en wat je vrij kan uitgeven. De gezamenlijke rekening is gedeeld met Jonas, als bewerker.

**C4 · afmelden, aanmelden als Jonas**
> Ik meld af en meld aan als Jonas. Hij ziet de spaarrekening van Lotte ook, maar als lezer: hij kan
> kijken, niet wijzigen. Er zijn drie rollen: de eigenaar beheert alles, de bewerker beheert de
> transacties en de lezer kijkt alleen.

**C5 · DevTools, breedte 375 px**
> Op gsm-formaat, 375 pixels breed, schuift de navigatie naar een balk onderaan, met een plusknop
> om snel een transactie toe te voegen. Afmelden zit in de kopbalk. We testten ook op tablet en
> desktop.

**C6 · Testdata herstellen**
> Tot slot zet ik alles terug met "Testdata herstellen". Die knop roept de databasefunctie
> `herstel_testdata()` op in Supabase, zodat de volgende demo weer met dezelfde gegevens start.

---

## Slide 12 · Demo database · integriteitstests (± 1,5 min, na Mathijs)

**`04_tests.sql` uitvoeren op je eigen laptop**
> Mathijs toonde wat de database kan. Ik toon wat hij weigert. Dit is `04_tests.sql` op mijn eigen
> laptop, op een lokale PostgreSQL.
>
> Eerst de structuur. S4 somt alle vreemde sleutels op: veertien, waarvan twaalf met CASCADE en
> twee met RESTRICT. RESTRICT staat op de categorie en op de betaler van een transactie, omdat je
> financiële geschiedenis niet stil mag verdwijnen.
>
> Dan de tests I01 tot I26. Elk ervan probeert foute gegevens in te voeren en moet een ERROR geven.
> Een negatief bedrag botst op een CHECK. Een dubbel budget voor dezelfde categorie en maand botst
> op een UNIQUE. Een categorie met transacties verwijderen botst op de RESTRICT. Elke weigering
> komt dus van een regel in het schema, niet van de app.
>
> P01 tot P08 tonen wat wél mag, zoals een rekening verwijderen, waarna de transacties via CASCADE
> meeverdwijnen. Die draaien in een BEGIN … ROLLBACK. Op het einde kijken we na dat de testdata
> ongewijzigd is: de tests laten de database achter zoals ze hem vonden.

---

## Slide 13 · Testen en kwaliteit (± 1 min)

**`npm test` tonen: 78 van 78 geslaagd**
> We hebben getest, niet gehoopt. Er zijn 78 testfuncties in TypeScript voor de businessregels en
> de validatie. Elke test heeft een vaste invoer en een verwachte uitkomst. Dat kan omdat de
> regels geen HTML en geen opslag kennen. Hier: 78 van 78 geslaagd.
>
> In de database zijn er 34 tests: 26 weigeringen en 8 toegestane acties, plus de controles van de
> structuur. We testten op vier breedtes: 375, 768, 1024 en 1440 pixels. Daarnaast zijn er manuele
> scenario's per scherm, tests in verschillende browsers en een controle van de toegankelijkheid
> met Lighthouse en het toetsenbord.
>
> Alle resultaten staan in `docs/testrapport.md`, lokaal en online gecontroleerd.

---

## Slide 14 · Online en kosten (± 1 min)

> De totale kost is nul euro.
>
> Netlify draait op het gratis plan, met een harde limiet van 300 credits per maand. Elke push naar
> main is een productie-deploy en kost 15 credits. Dat is de verborgen kost: veel kleine pushes
> zouden de limiet snel opgebruiken. Daarom bundelen we wijzigingen en bouwen we eerst lokaal met
> `npm run build`.
>
> Supabase draait ook op het gratis plan, met 500 MB. Een project zonder activiteit pauzeert na
> een week. Dan meldt de app "Database niet bereikbaar". Er wordt niets aangerekend.
>
> Omdat er geen betaalkaart gekoppeld is, kan geen van beide diensten ons automatisch iets
> aanrekenen. We gebruiken alleen fictieve testgegevens. De publieke sleutel in de app hoort bij de
> rol `anon`. Dat is geen echte beveiliging, en dat zeggen we ook eerlijk.

---

## Slide 15 · Wat we geleerd hebben · jouw deel: Feedback (± 30 s)

*(na Mathijs' saldobewaking)*
> Mijn voorbeeld komt uit feedback. Na een eerste demo bleek dat kiezen uit veel categorieën
> onoverzichtelijk werd. Daarom kan elke gebruiker nu categorieën uitzetten. Daarvoor kwam er een
> nieuwe koppeltabel, `inactieve_categorieen`. Een uitgezette categorie verdwijnt uit de
> keuzelijst, maar oude transacties blijven gewoon staan.

*Samen, over AI en samenwerking:*
> We verdeelden de taken via GitHub-issues en hebben elkaars code uitgelegd en aangepast. AI heeft
> ons geholpen, bijvoorbeeld bij het ontwerp in Finestar-stijl en bij het opbouwen van de pagina's.
> Maar we kennen en verdedigen elke regel: daarom staat bij elke lijn code uitleg.

---

## Slide 16 · Vragen

> Dat was Centjes. Vraag gerust naar elke regel code of elke query. We kunnen allebei alles
> uitleggen en ter plaatse aanpassen: VS Code staat open en `npm run dev` draait.

---

### Waar staat wat (voor vragen)

| Onderwerp | Bestand |
|---|---|
| Budgetwaarschuwing, spaardoelplanning, saldo | `frontend/src/regels/berekeningen.ts` |
| Saldobewaking `controleerSaldi`, verwijderbeveiliging | `frontend/src/regels/controle.ts` |
| Formuliervalidatie (bedrag, datum, …) | `frontend/src/validatie/formulier.ts` |
| Type guards voor binnenkomende data | `frontend/src/validatie/guards.ts` |
| Animaties | `frontend/src/ui/beweging.ts` |
| Aanmelden en sessie | `frontend/src/paginas/index.ts`, `frontend/src/ui/sessie.ts` |
| Supabase-koppeling | `frontend/src/opslag/supabase.ts` |
| Schema, testdata, query's, tests | `database/01_schema.sql` … `04_tests.sql` |

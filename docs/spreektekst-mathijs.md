# Spreektekst Mathijs · presentatie Centjes

Uitgeschreven tekst voor de delen van Mathijs (± 12 min). Gebaseerd op `docs/presentatie-demo.pdf`.
Niet van buiten leren: lees het een paar keer en zeg het daarna in je eigen woorden.
**Vet** = wat je moet tonen of klikken.

---

## Slide 04 · Wat Centjes kan (± 1 min)

> Centjes heeft zeven schermen. Aanmelden is gesimuleerd, met twee testaccounts: Lotte, die
> beheerder is, en Jonas. Het dashboard geeft de kerncijfers, een staaf- en een donutgrafiek, en
> een overzicht van budgetten, rekeningen en spaardoelen. Bij de transacties voer je een inkomst,
> een uitgave of een overboeking in. Je kan er zoeken en filteren, en die filters blijven bewaard
> in de URL. Bij de budgetten stel je per categorie een limiet per maand in en zie je hoeveel
> procent je al verbruikt hebt. Een rekening is een zicht-, spaar- of cashrekening, en je kan ze
> delen met de rollen eigenaar, bewerker en lezer. Er zijn standaardcategorieën en eigen
> categorieën met een kleur, en elke gebruiker kan categorieën aan- of uitzetten. Een spaardoel
> heeft een doelbedrag, een deadline en stortingen, en de app toont hoeveel je per maand nodig hebt.
>
> Op elk scherm kan je toevoegen, bekijken, wijzigen en verwijderen: volledige CRUD. En overal
> dezelfde feedback: een fout staat onder het veld, als iets lukt krijg je een melding, en bij iets
> riskants vraagt de app eerst om bevestiging.

---

## Slide 05 · Technologie en architectuur (± 1,5 min)

> We hebben geen eigen backend nodig. Supabase is een online PostgreSQL-database die van elke tabel
> automatisch een REST-API maakt. De frontend spreekt die API rechtstreeks aan met `fetch()`.
>
> Vite is onze ontwikkelserver en bouwt de site, met één HTML-pagina per scherm. TypeScript geeft
> types aan alle data, en met type guards controleren we wat er binnenkomt. Tailwind CSS 4 gebruiken
> we voor het thema met onze eigen kleuren en lettertypes. Dat gaat sneller dan Bootstrap
> overschrijven, omdat de stijl maatwerk is. Chart.js tekent de grafieken en Lucide levert de
> iconen. Netlify geeft ons een publieke URL en zet de site online bij elke push naar main. Lokaal
> draaien we PostgreSQL om de database apart te testen.
>
> De code in `frontend/src` is in lagen opgedeeld: `paginas` heeft één script per scherm, `ui` de
> lay-out, vensters en meldingen, `regels` de berekeningen en businessregels, `validatie` de
> formulieren en type guards, `opslag` de opslagklasse en de Supabase-koppeling, en `models` de
> types van de tabellen.
>
> Het belangrijkste: de regels kennen geen HTML en geen opslag. Ze krijgen data binnen en geven een
> resultaat terug. Daardoor kunnen 78 tests ze los controleren.

---

## Slide 06 · Gegevensmodel (± 1,5 min)

**ERD tonen in `database/erd.md`**
> Het gegevensmodel heeft negen tabellen, in de derde normaalvorm. Gebruikers, rekeningen en
> `rekening_leden`: dat is de veel-op-veel-relatie tussen gebruikers en rekeningen, met de rol erbij.
> Bij de categorieën betekent een lege `gebruiker_id` dat het een standaardcategorie is. Verder zijn
> er `inactieve_categorieen`, transacties, budgetten, spaardoelen en `spaardoel_stortingen`.
>
> Niets wordt dubbel bewaard. Het saldo van een rekening staat nergens in een kolom. Het wordt
> berekend: het beginsaldo plus alle transacties. Hetzelfde voor het gespaarde bedrag: dat is de som
> van de stortingen. In SQL doet de VIEW `rekening_saldo` die berekening.
>
> De integriteit zit in de database zelf. CHECKs zorgen dat een bedrag groter dan nul is, dat een
> budgetmaand op de eerste dag van de maand valt en dat een kleurcode geldig is. Een transactie heeft
> óf een categorie, óf een doelrekening: dan is het een overboeking. De UNIQUE op de categorienaam
> gebruikt NULLS NOT DISTINCT, zodat je ook geen twee standaardcategorieën met dezelfde naam krijgt.
>
> Er zijn veertien vreemde sleutels: twaalf met CASCADE, twee met RESTRICT. Die twee staan op
> `categorie_id` en `betaald_door`, omdat je financiële geschiedenis niet stil mag verdwijnen als
> iemand een categorie of een gebruiker verwijdert.

---

## Slide 07 · Businessregels (± 1,5 min)

> Een budgetplanner is meer dan gegevens invullen. Er zijn vijf regels, en de twee belangrijkste
> licht ik toe.
>
> Regel één is de budgetwaarschuwing. Vanaf 80 procent wordt een budget oranje, boven 100 procent
> rood, en dan vraagt de app om bevestiging. We tellen alleen wat je zelf betaalde, in die categorie
> en die maand. Lotte heeft in november 129,55 euro van haar 150 euro voor boodschappen uitgegeven:
> 86 procent, dus oranje.
>
> Regel twee is de saldobewaking: een saldo mag nooit onder nul gaan. Dat controleren we bij elke
> wijziging, dus bij toevoegen, wijzigen én verwijderen. De functie `controleerSaldi(voor, na)` in
> `regels/controle.ts` berekent de saldi vóór en na de wijziging en vergelijkt ze voor elke rekening.
>
> Kort de andere regels. Stortingen reserveren geld voor een spaardoel, en wie daaronder zakt, krijgt
> een waarschuwing. De spaardoelplanning deelt wat nog ontbreekt door het aantal resterende maanden.
> En een categorie met transacties kan je niet verwijderen. Dat is dezelfde regel als de RESTRICT in
> de database.
>
> Bij gedeelde rekeningen beheert de eigenaar alles, de bewerker de transacties, en de lezer kijkt
> alleen.
>
> Steve vertelt nu over de vormgeving.

---

## Slide 10 · Demo B · transacties en regels (± 4 min)

**B1 · Transacties → zoeken op "Colruyt", filter Uitgaven en november**
> Ik zoek op "Colruyt" en filter op uitgaven in november. Kijk naar de adresbalk: de filters staan in
> de URL, dus als je de pagina herlaadt of de link deelt, blijven ze staan. Elke filter verschijnt
> ook als label dat je los kan wissen.

**B2 · nieuwe uitgave, bedrag `12,505`, datum morgen**
> Nu een nieuwe uitgave met een fout bedrag, 12,505, en een datum van morgen. Ik krijg twee fouten
> onder de velden: maximaal twee decimalen, en de datum mag niet in de toekomst liggen. Dat zijn
> `bedrag` en `datumNietInToekomst` in `validatie/formulier.ts`.

**B3 · uitgave € 25, Boodschappen, Zichtrekening Lotte, datum 28/11/2026**
> Een geldige uitgave van 25 euro voor boodschappen, eind november. Het budget gaat van 86 naar
> 103 procent. De app waarschuwt en vraagt om bevestiging. Ik bevestig.
>
> *(Let op: zet de datum op november, want de demo is in december.)*

**B4 · uitgave € 300 op de Gezamenlijke rekening**
> Nu 300 euro van de gezamenlijke rekening, terwijl daar maar 240,55 euro op staat. Dat wordt
> geweigerd, met uitleg waarom: dat is de saldobewaking.

**B5 · de uitgave van B3 wijzigen, daarna verwijderen**
> Wijzigen en verwijderen worden net zo gecontroleerd als toevoegen. Bij elke wijziging vergelijkt
> `controleerSaldi(voor, na)` de saldi. Ik pas de uitgave aan en verwijder ze daarna.

**B6 · Categorieën → Boodschappen verwijderen, Kleding uitzetten**
> Bij de categorieën probeer ik "Boodschappen" te verwijderen. Dat lukt niet, want er hangen
> transacties aan: dat is de verwijderbeveiliging, dezelfde regel als de RESTRICT in de database.
> "Kleding" kan ik wel uitzetten. Dan verdwijnt die uit de keuzelijst, maar de oude transacties
> blijven staan.
>
> Steve toont nu de spaardoelen, de rollen en de app op gsm.

---

## Slide 12 · Demo database · query's (± 2,5 min)

**Lege database: `01_schema.sql` en `02_testdata.sql` uitvoeren**
> De database werkt ook los van de app. Ik voer het schema en de testdata uit op een lege database.

**Q1 en Q2 · JOIN vs. LEFT JOIN, WHERE vs. HAVING**
> Een gewone JOIN geeft alleen rijen die in beide tabellen een match hebben. Een LEFT JOIN houdt ook
> de rijen links zonder match. WHERE filtert rijen vóór het groeperen, HAVING filtert de groepen
> erna. Query 2 toont bijvoorbeeld met HAVING de budgetten waarvan al minstens 80 procent verbruikt
> is.

**Q3 · status per budget met CASE**
> Query 3 geeft elk budget een status: ok, opgelet of overschreden, met een CASE. Door de LEFT JOIN
> verschijnen ook budgetten waar nog niets voor uitgegeven is, met nul euro.

**Q4 · saldo per rekening als VIEW**
> Query 4 maakt de VIEW `rekening_saldo`. Een view is een bewaarde query die je als een tabel
> gebruikt. Hij telt overboekingen twee keer mee: min op de rekening waar het geld vertrekt, plus op
> de rekening waar het aankomt. Ook hier zorgt een LEFT JOIN dat rekeningen zonder transacties
> gewoon hun beginsaldo tonen.

**Q7 · spaardoelen met WITH**
> Query 7 gebruikt WITH: een tijdelijke hulptabel die eerst per spaardoel het gespaarde bedrag
> optelt. Daarmee berekenen we de voortgang en het bedrag dat per maand nog nodig is.

**Q8 · BEGIN … COMMIT en BEGIN … ROLLBACK**
> Query 8 toont transacties, alles of niets. In 8a spaart Lotte 100 euro voor Barcelona. Dat zijn
> twee stappen: de overboeking naar haar spaarrekening en de storting op het spaardoel. Ze moeten
> samen slagen, dus staan ze tussen BEGIN en COMMIT.
>
> In 8b wil Jonas 5.000 euro van zijn spaarrekening halen, terwijl er maar 1.800 op staat. Binnen de
> transactie zie ik dat het saldo negatief wordt, dus doe ik een ROLLBACK. Na afloop is het saldo
> ongewijzigd: de overboeking is nooit gebeurd.
>
> *(Na 8a staat er een extra transactie: voer daarna `02_testdata.sql` opnieuw uit.)*
>
> Steve toont nu wat de database weigert.

---

## Slide 15 · Wat we geleerd hebben · jouw deel: Saldobewaking (± 30 s)

> Een probleem dat we tegenkwamen, zat in de saldobewaking. Eerst controleerden we alleen nieuwe
> uitgaven. Maar een inkomst verwijderen, of een rekening verwijderen waar overboekingen naartoe
> gingen, kon een saldo toch negatief maken. De oplossing was om niet per soort actie te
> controleren, maar de saldi van álle rekeningen vóór en na elke wijziging te vergelijken. Dat doet
> `controleerSaldi(voor, na)`.

*(Daarna Steve over feedback, en samen over AI en samenwerking: zie `spreektekst-steve.md`.)*

---

### Waar staat wat (voor vragen)

| Onderwerp | Bestand |
|---|---|
| Saldobewaking `controleerSaldi`, verwijderbeveiliging, rollen | `frontend/src/regels/controle.ts` |
| Budgetstatus, saldo, gereserveerd, spaardoelplanning | `frontend/src/regels/berekeningen.ts` |
| Formuliervalidatie (`bedrag`, `datumNietInToekomst`, …) | `frontend/src/validatie/formulier.ts` |
| Transactiepagina, filters in de URL | `frontend/src/paginas/transacties.ts` |
| Supabase-koppeling via `fetch()` | `frontend/src/opslag/supabase.ts` |
| ERD | `database/erd.md` |
| Schema, testdata, query's | `database/01_schema.sql`, `02_testdata.sql`, `03_queries.sql` |

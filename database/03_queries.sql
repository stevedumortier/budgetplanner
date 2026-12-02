-- =====================================================================
-- 03_queries.sql – demo-query's en tests van de integriteitsregels
-- Uitvoeren na 02_testdata.sql:  psql -U postgres -d budgetplanner -f 03_queries.sql
--
-- Deel A: query's voor de app (1 t/m 9)
-- Deel B: integriteitsregels die moeten WEIGEREN (elke query geeft bewust een ERROR)
--
-- Let op: query 8a voegt echt gegevens toe (COMMIT).
-- Voer 02_testdata.sql opnieuw uit om alles terug te zetten.
-- =====================================================================


-- =====================================================================
-- DEEL A – DEMO-QUERY'S
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Uitgaven per categorie per maand (JOIN + GROUP BY)
--    Overboekingen hebben geen categorie en vallen dus automatisch weg.
-- ---------------------------------------------------------------------
SELECT to_char(t.datum, 'YYYY-MM') AS maand, -- de datum als tekst 'jaar-maand', bv. 2026-11
       c.naam                      AS categorie, -- naam van de categorie
       COUNT(*)                    AS aantal, -- aantal transacties in de groep
       SUM(t.bedrag)               AS totaal -- som van de bedragen in de groep
FROM transacties t -- uit de transacties (afgekort t)
JOIN categorieen c ON c.id = t.categorie_id -- koppelen aan hun categorie; overboekingen (zonder categorie) vallen weg
WHERE c.type = 'uitgave' -- alleen uitgaven
GROUP BY maand, c.naam -- één rij per maand en categorie
ORDER BY maand, totaal DESC; -- per maand, de grootste uitgavenpost eerst


-- ---------------------------------------------------------------------
-- 2. Budgetten waarvan al minstens 80 % verbruikt is (HAVING)
--    Een budget telt de uitgaven die de gebruiker zelf betaalde,
--    in die categorie en die maand, op al zijn/haar rekeningen.
-- ---------------------------------------------------------------------
SELECT g.naam                                          AS gebruiker, -- van wie het budget is
       to_char(b.maand, 'YYYY-MM')                     AS maand, -- de maand als tekst
       c.naam                                          AS categorie, -- de categorie
       b.limiet, -- de limiet van het budget
       SUM(t.bedrag)                                   AS uitgegeven, -- wat er al uitgegeven is
       ROUND(SUM(t.bedrag) / b.limiet * 100, 1)        AS procent -- percentage van de limiet, afgerond op 1 decimaal
FROM budgetten b -- uit de budgetten
JOIN gebruikers  g ON g.id = b.gebruiker_id -- met de naam van de gebruiker
JOIN categorieen c ON c.id = b.categorie_id -- met de naam van de categorie
JOIN transacties t ON t.categorie_id = b.categorie_id -- de transacties in dezelfde categorie ...
                  AND t.betaald_door = b.gebruiker_id -- ... die de gebruiker zelf betaalde ...
                  AND date_trunc('month', t.datum) = b.maand -- ... in dezelfde maand (date_trunc zet de datum op de eerste van de maand)
GROUP BY b.id, g.naam, c.naam -- één rij per budget
HAVING SUM(t.bedrag) >= b.limiet * 0.8 -- HAVING filtert na het groeperen: alleen budgetten vanaf 80 %
ORDER BY procent DESC; -- het hoogste percentage eerst


-- ---------------------------------------------------------------------
-- 3. Status van elk budget (CASE): 'ok', 'opgelet' of 'overschreden'
--    LEFT JOIN: ook een budget zonder uitgaven verschijnt (met 0).
-- ---------------------------------------------------------------------
SELECT g.naam                                              AS gebruiker, -- van wie het budget is
       to_char(b.maand, 'YYYY-MM')                         AS maand, -- de maand als tekst
       c.naam                                              AS categorie, -- de categorie
       b.limiet, -- de limiet
       COALESCE(SUM(t.bedrag), 0)                          AS uitgegeven, -- uitgegeven; COALESCE maakt van NULL (geen uitgaven) een 0
       ROUND(COALESCE(SUM(t.bedrag), 0) / b.limiet * 100, 1) AS procent, -- percentage van de limiet
       CASE -- status bepalen:
           WHEN COALESCE(SUM(t.bedrag), 0) > b.limiet       THEN 'overschreden' -- meer dan de limiet
           WHEN COALESCE(SUM(t.bedrag), 0) >= b.limiet * 0.8 THEN 'opgelet' -- vanaf 80 %
           ELSE 'ok' -- anders in orde
       END                                                 AS status -- einde CASE, kolom status
FROM budgetten b -- uit de budgetten
JOIN gebruikers  g ON g.id = b.gebruiker_id -- met de naam van de gebruiker
JOIN categorieen c ON c.id = b.categorie_id -- met de naam van de categorie
LEFT JOIN transacties t ON t.categorie_id = b.categorie_id -- LEFT JOIN: het budget blijft ook zonder passende transacties
                       AND t.betaald_door = b.gebruiker_id -- zelf betaald
                       AND date_trunc('month', t.datum) = b.maand -- in dezelfde maand
GROUP BY b.id, g.naam, c.naam -- één rij per budget
ORDER BY g.naam, procent DESC; -- per gebruiker, het hoogste percentage eerst


-- ---------------------------------------------------------------------
-- 4. Saldo per rekening, met overboekingen (LEFT JOIN + SUM)
--    Het saldo wordt berekend, niet bewaard (3NF):
--      beginsaldo + inkomsten - uitgaven - uitgaande + inkomende overboekingen
--    We bewaren de query als VIEW, zodat we hem in query 8 kunnen hergebruiken.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW rekening_saldo AS -- een view is een bewaarde query die je als tabel kan gebruiken; OR REPLACE overschrijft een oude versie
SELECT r.id, -- nummer van de rekening
       r.naam, -- naam
       r.type, -- soort
       r.beginsaldo, -- beginsaldo
       r.beginsaldo + COALESCE(SUM( -- saldo = beginsaldo + de som van alle bewegingen (0 als er geen zijn):
           CASE -- per transactie het teken bepalen:
               WHEN t.rekening_id = r.id AND c.type = 'inkomst'         THEN  t.bedrag -- inkomst op deze rekening: erbij
               WHEN t.rekening_id = r.id AND c.type = 'uitgave'         THEN -t.bedrag -- uitgave van deze rekening: eraf
               WHEN t.rekening_id = r.id AND t.naar_rekening_id IS NOT NULL THEN -t.bedrag  -- uitgaande overboeking: eraf
               WHEN t.naar_rekening_id = r.id                           THEN  t.bedrag  -- inkomende overboeking: erbij
           END), 0) AS saldo -- einde CASE en SUM, kolom saldo
FROM rekeningen r -- uit de rekeningen
LEFT JOIN transacties t ON r.id IN (t.rekening_id, t.naar_rekening_id) -- alle transacties waarbij de rekening bron of doel is; LEFT: ook rekeningen zonder transacties
LEFT JOIN categorieen c ON c.id = t.categorie_id -- de categorie, om inkomst en uitgave te onderscheiden (leeg bij overboekingen)
GROUP BY r.id; -- één rij per rekening

SELECT * FROM rekening_saldo ORDER BY id; -- resultaat van de view tonen: het saldo van elke rekening


-- ---------------------------------------------------------------------
-- 5. Alle rekeningen waartoe een gebruiker toegang heeft, met zijn/haar rol
--    (veel-op-veel via rekening_leden) – hier voor Jonas (id 2)
-- ---------------------------------------------------------------------
SELECT g.naam AS gebruiker, -- naam van de gebruiker
       r.naam AS rekening, -- naam van de rekening
       r.type, -- soort rekening
       rl.rol -- rol van de gebruiker op die rekening
FROM rekening_leden rl -- uit de koppeltabel
JOIN gebruikers g ON g.id = rl.gebruiker_id -- met de gebruiker
JOIN rekeningen r ON r.id = rl.rekening_id -- met de rekening
WHERE g.id = 2 -- alleen Jonas
ORDER BY r.id; -- in volgorde van rekeningnummer


-- ---------------------------------------------------------------------
-- 6. Wie betaalde hoeveel op de gedeelde rekening (GROUP BY betaald_door)
--    Alleen uitgaven; de bijdragen (overboekingen) tellen niet mee.
-- ---------------------------------------------------------------------
SELECT g.naam         AS betaald_door, -- wie betaalde
       COUNT(*)       AS aantal_uitgaven, -- hoeveel uitgaven
       SUM(t.bedrag)  AS totaal_betaald -- samen hoeveel
FROM transacties t -- uit de transacties
JOIN gebruikers  g ON g.id = t.betaald_door -- met de naam van wie betaalde
JOIN categorieen c ON c.id = t.categorie_id -- met de categorie (valt overboekingen weg)
WHERE t.rekening_id = 5 -- alleen de gezamenlijke rekening
  AND c.type = 'uitgave' -- alleen uitgaven
GROUP BY g.naam -- één rij per persoon
ORDER BY totaal_betaald DESC; -- wie het meest betaalde eerst


-- ---------------------------------------------------------------------
-- 7. Voortgang van de spaardoelen en het benodigde maandbedrag (WITH)
--    benodigd per maand = (doelbedrag - gespaard) / resterende maanden
--    Deadline voorbij en doel niet gehaald -> status 'achterstand'
-- ---------------------------------------------------------------------
WITH gespaard AS ( -- WITH maakt een tijdelijke hulptabel 'gespaard' voor deze query
    SELECT sd.id, -- nummer van het doel
           sd.naam, -- naam
           sd.doelbedrag, -- doelbedrag
           sd.deadline, -- deadline
           COALESCE(SUM(st.bedrag), 0) AS gespaard -- som van de stortingen, 0 als er geen zijn
    FROM spaardoelen sd -- uit de spaardoelen
    LEFT JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id -- met hun stortingen; LEFT: ook doelen zonder stortingen
    GROUP BY sd.id -- één rij per doel
), -- einde gespaard; de komma start een tweede hulptabel
planning AS ( -- tweede hulptabel 'planning', bouwt verder op 'gespaard'
    SELECT *, -- alle kolommen van gespaard, plus:
           GREATEST(1, -- aantal maanden tussen deze maand en de maand van de deadline, minstens 1 (nooit delen door 0):
               (EXTRACT(YEAR  FROM deadline) - EXTRACT(YEAR  FROM current_date)) * 12 -- verschil in jaren, omgerekend naar maanden
             + (EXTRACT(MONTH FROM deadline) - EXTRACT(MONTH FROM current_date)) -- plus het verschil in maanden
           ) AS resterende_maanden -- einde GREATEST, kolom resterende_maanden
    FROM gespaard -- uit de eerste hulptabel
) -- einde planning
SELECT naam, -- naam van het doel
       doelbedrag, -- doelbedrag
       gespaard, -- al gespaard
       ROUND(gespaard / doelbedrag * 100, 1) AS procent, -- voortgang in procent
       deadline, -- deadline
       CASE -- status bepalen:
           WHEN gespaard >= doelbedrag     THEN 'gehaald' -- doel bereikt
           WHEN deadline < current_date    THEN 'achterstand' -- deadline voorbij en niet gehaald
           ELSE 'op schema' -- anders nog op tijd
       END AS status, -- einde CASE, kolom status
       CASE -- resterende maanden alleen tonen als het doel nog loopt:
           WHEN gespaard >= doelbedrag OR deadline < current_date THEN NULL -- gehaald of te laat: leeg
           ELSE resterende_maanden -- anders het aantal maanden
       END AS resterende_maanden, -- einde CASE
       CASE -- benodigd maandbedrag, ook alleen voor lopende doelen:
           WHEN gespaard >= doelbedrag OR deadline < current_date THEN NULL -- gehaald of te laat: leeg
           ELSE ROUND((doelbedrag - gespaard) / resterende_maanden, 2) -- wat nog ontbreekt, verdeeld over de resterende maanden, op 2 decimalen
       END AS benodigd_per_maand -- einde CASE
FROM planning -- uit de tweede hulptabel
ORDER BY deadline; -- de vroegste deadline eerst


-- ---------------------------------------------------------------------
-- 8. Transacties: alles of niets (BEGIN / COMMIT / ROLLBACK)
-- ---------------------------------------------------------------------

-- 8a. GELUKT: Lotte spaart € 100 voor Barcelona.
--     Twee stappen die samen moeten slagen: de overboeking naar haar
--     spaarrekening én de storting op het spaardoel.
BEGIN; -- start van de transactie: vanaf hier geldt alles of niets
    INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, datum, omschrijving) -- stap 1: de overboeking ...
    VALUES (1, 1, 2, 100.00, current_date, 'Sparen voor Barcelona'); -- ... van zicht Lotte (1) naar spaar Lotte (2), vandaag

    INSERT INTO spaardoel_stortingen (spaardoel_id, bedrag, datum) -- stap 2: de storting ...
    VALUES (1, 100.00, current_date); -- ... van € 100 op spaardoel 1 (Barcelona)

    SELECT id, naam, saldo FROM rekening_saldo WHERE id IN (1, 2);   -- controle binnen de transactie: spaar Lotte +100
COMMIT; -- beide stappen definitief bewaren


-- 8b. GEWEIGERD: Jonas wil € 5000 van zijn spaarrekening halen.
--     Er staat maar € 1800 op: de spaarrekening zou negatief worden.
--     We bekijken het saldo binnen de transactie en draaien alles terug.
BEGIN; -- start van de transactie
    INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, datum, omschrijving) -- de te grote overboeking ...
    VALUES (4, 2, 3, 5000.00, current_date, 'Te grote overboeking'); -- ... van spaar Jonas (4) naar zicht Jonas (3)

    SELECT id, naam, saldo FROM rekening_saldo WHERE id = 4;   -- saldo bekijken: negatief -> niet toegestaan
ROLLBACK; -- alles terugdraaien: de overboeking is nooit gebeurd

SELECT id, naam, saldo FROM rekening_saldo WHERE id = 4; -- controle: het saldo van de spaarrekening van Jonas is ongewijzigd


-- ---------------------------------------------------------------------
-- 9. Vrij saldo per rekening: saldo min het geld dat voor spaardoelen
--    gereserveerd is (WITH + LEFT JOIN). Basis voor de businessregel
--    "gereserveerd geld beschermen".
-- ---------------------------------------------------------------------
WITH gereserveerd AS ( -- hulptabel: gereserveerd bedrag per rekening
    SELECT sd.rekening_id, -- de rekening
           SUM(st.bedrag) AS gereserveerd -- som van alle stortingen op de doelen van die rekening
    FROM spaardoelen sd -- uit de spaardoelen
    JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id -- met hun stortingen
    GROUP BY sd.rekening_id -- één rij per rekening
) -- einde gereserveerd
SELECT rs.id, -- nummer van de rekening
       rs.naam, -- naam
       rs.saldo, -- saldo uit de view
       COALESCE(g.gereserveerd, 0)            AS gereserveerd, -- gereserveerd bedrag, 0 als er geen spaardoelen zijn
       rs.saldo - COALESCE(g.gereserveerd, 0) AS vrij_saldo -- wat je vrij kan gebruiken
FROM rekening_saldo rs -- uit de view met saldo's
LEFT JOIN gereserveerd g ON g.rekening_id = rs.id -- LEFT: ook rekeningen zonder spaardoelen
ORDER BY rs.id; -- in volgorde van rekeningnummer


-- 9b. Waarschuwing: Jonas wil € 1000 van zijn spaarrekening halen.
--     Het saldo blijft positief, maar hij spreekt zijn spaardoel aan.
--     De app toont dan een waarschuwing en vraagt om bevestiging.
WITH gereserveerd AS ( -- dezelfde hulptabel als hierboven
    SELECT sd.rekening_id, SUM(st.bedrag) AS gereserveerd -- gereserveerd bedrag per rekening
    FROM spaardoelen sd -- uit de spaardoelen
    JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id -- met hun stortingen
    GROUP BY sd.rekening_id -- één rij per rekening
) -- einde gereserveerd
SELECT rs.naam, -- naam van de rekening
       rs.saldo, -- huidig saldo
       COALESCE(g.gereserveerd, 0)  AS gereserveerd, -- gereserveerd bedrag
       1000.00                      AS gevraagd_bedrag, -- het bedrag dat Jonas wil afhalen
       CASE -- resultaat bepalen:
           WHEN rs.saldo - 1000.00 < 0                            THEN 'geweigerd: saldo negatief' -- spaarrekening zou negatief worden
           WHEN rs.saldo - 1000.00 < COALESCE(g.gereserveerd, 0)  THEN 'waarschuwing: spaardoel wordt aangesproken' -- er blijft minder over dan gereserveerd
           ELSE 'ok' -- anders geen probleem
       END AS resultaat -- einde CASE, kolom resultaat
FROM rekening_saldo rs -- uit de view met saldo's
LEFT JOIN gereserveerd g ON g.rekening_id = rs.id -- met het gereserveerde bedrag
WHERE rs.id = 4; -- alleen de spaarrekening van Jonas


-- =====================================================================
-- DEEL B – INTEGRITEITSREGELS (elke query hieronder MOET een ERROR geven)
-- =====================================================================

-- B1. Negatief bedrag -> chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (1, 1, 2, -25.00, 'Negatief bedrag'); -- ... met een negatief bedrag: geweigerd

-- B2. Dubbel budget (zelfde gebruiker, categorie en maand) -> uq_budget
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget toevoegen ...
VALUES (1, 2, '2026-11-01', 200.00); -- ... voor Lotte, Boodschappen, november: bestaat al, geweigerd

-- B3. Een categorie met transacties verwijderen -> ON DELETE RESTRICT
DELETE FROM categorieen WHERE naam = 'Boodschappen'; -- Boodschappen heeft transacties: verwijderen geweigerd

-- B4. Overboeking naar dezelfde rekening -> chk_overboeking_andere_rekening
INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, omschrijving) -- een overboeking toevoegen ...
VALUES (1, 1, 1, 50.00, 'Naar mezelf'); -- ... van rekening 1 naar rekening 1: geweigerd

-- B5. Zowel een categorie als een doelrekening -> chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, omschrijving) -- een transactie toevoegen ...
VALUES (1, 1, 2, 2, 50.00, 'Beide ingevuld'); -- ... met categorie én doelrekening: geweigerd

-- B6. Ongeldige rol -> chk_lid_rol
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) -- een lid toevoegen ...
VALUES (1, 2, 'baas'); -- ... met een rol die niet bestaat: geweigerd

-- B7. Dubbele categorienaam bij dezelfde gebruiker -> uq_categorie_naam
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Fitness', 'uitgave'); -- Lotte heeft al een categorie Fitness: geweigerd

-- B8. Spaarrekening met negatief beginsaldo -> chk_rekening_beginsaldo
INSERT INTO rekeningen (naam, type, beginsaldo) VALUES ('Foute spaarrekening', 'spaar', -10.00); -- spaarrekening die negatief begint: geweigerd

-- B9. Transactie op een rekening die niet bestaat -> vreemde sleutel (FOREIGN KEY)
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (999, 1, 2, 10.00, 'Onbestaande rekening'); -- ... op rekening 999, die niet bestaat: geweigerd

-- B10. Spaardoel op een rekening die niet bestaat -> vreemde sleutel (FOREIGN KEY)
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline) -- een spaardoel toevoegen ...
VALUES (1, 999, 'Onbestaande rekening', 100.00, '2027-01-31'); -- ... op rekening 999: geweigerd

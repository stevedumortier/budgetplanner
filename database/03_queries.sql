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
SELECT to_char(t.datum, 'YYYY-MM') AS maand,
       c.naam                      AS categorie,
       COUNT(*)                    AS aantal,
       SUM(t.bedrag)               AS totaal
FROM transacties t
JOIN categorieen c ON c.id = t.categorie_id
WHERE c.type = 'uitgave'
GROUP BY maand, c.naam
ORDER BY maand, totaal DESC;


-- ---------------------------------------------------------------------
-- 2. Budgetten waarvan al minstens 80 % verbruikt is (HAVING)
--    Een budget telt de uitgaven die de gebruiker zelf betaalde,
--    in die categorie en die maand, op al zijn/haar rekeningen.
-- ---------------------------------------------------------------------
SELECT g.naam                                          AS gebruiker,
       to_char(b.maand, 'YYYY-MM')                     AS maand,
       c.naam                                          AS categorie,
       b.limiet,
       SUM(t.bedrag)                                   AS uitgegeven,
       ROUND(SUM(t.bedrag) / b.limiet * 100, 1)        AS procent
FROM budgetten b
JOIN gebruikers  g ON g.id = b.gebruiker_id
JOIN categorieen c ON c.id = b.categorie_id
JOIN transacties t ON t.categorie_id = b.categorie_id
                  AND t.betaald_door = b.gebruiker_id
                  AND date_trunc('month', t.datum) = b.maand
GROUP BY b.id, g.naam, c.naam
HAVING SUM(t.bedrag) >= b.limiet * 0.8
ORDER BY procent DESC;


-- ---------------------------------------------------------------------
-- 3. Status van elk budget (CASE): 'ok', 'opgelet' of 'overschreden'
--    LEFT JOIN: ook een budget zonder uitgaven verschijnt (met 0).
-- ---------------------------------------------------------------------
SELECT g.naam                                              AS gebruiker,
       to_char(b.maand, 'YYYY-MM')                         AS maand,
       c.naam                                              AS categorie,
       b.limiet,
       COALESCE(SUM(t.bedrag), 0)                          AS uitgegeven,
       ROUND(COALESCE(SUM(t.bedrag), 0) / b.limiet * 100, 1) AS procent,
       CASE
           WHEN COALESCE(SUM(t.bedrag), 0) > b.limiet       THEN 'overschreden'
           WHEN COALESCE(SUM(t.bedrag), 0) >= b.limiet * 0.8 THEN 'opgelet'
           ELSE 'ok'
       END                                                 AS status
FROM budgetten b
JOIN gebruikers  g ON g.id = b.gebruiker_id
JOIN categorieen c ON c.id = b.categorie_id
LEFT JOIN transacties t ON t.categorie_id = b.categorie_id
                       AND t.betaald_door = b.gebruiker_id
                       AND date_trunc('month', t.datum) = b.maand
GROUP BY b.id, g.naam, c.naam
ORDER BY g.naam, procent DESC;


-- ---------------------------------------------------------------------
-- 4. Saldo per rekening, met overboekingen (LEFT JOIN + SUM)
--    Het saldo wordt berekend, niet bewaard (3NF):
--      beginsaldo + inkomsten - uitgaven - uitgaande + inkomende overboekingen
--    We bewaren de query als VIEW, zodat we hem in query 8 kunnen hergebruiken.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW rekening_saldo AS
SELECT r.id,
       r.naam,
       r.type,
       r.beginsaldo,
       r.beginsaldo + COALESCE(SUM(
           CASE
               WHEN t.rekening_id = r.id AND c.type = 'inkomst'         THEN  t.bedrag
               WHEN t.rekening_id = r.id AND c.type = 'uitgave'         THEN -t.bedrag
               WHEN t.rekening_id = r.id AND t.naar_rekening_id IS NOT NULL THEN -t.bedrag  -- uitgaande overboeking
               WHEN t.naar_rekening_id = r.id                           THEN  t.bedrag  -- inkomende overboeking
           END), 0) AS saldo
FROM rekeningen r
LEFT JOIN transacties t ON r.id IN (t.rekening_id, t.naar_rekening_id)
LEFT JOIN categorieen c ON c.id = t.categorie_id
GROUP BY r.id;

-- Resultaat van de view tonen: het saldo van elke rekening
SELECT * FROM rekening_saldo ORDER BY id;


-- ---------------------------------------------------------------------
-- 5. Alle rekeningen waartoe een gebruiker toegang heeft, met zijn/haar rol
--    (veel-op-veel via rekening_leden) – hier voor Jonas (id 2)
-- ---------------------------------------------------------------------
SELECT g.naam AS gebruiker,
       r.naam AS rekening,
       r.type,
       rl.rol
FROM rekening_leden rl
JOIN gebruikers g ON g.id = rl.gebruiker_id
JOIN rekeningen r ON r.id = rl.rekening_id
WHERE g.id = 2
ORDER BY r.id;


-- ---------------------------------------------------------------------
-- 6. Wie betaalde hoeveel op de gedeelde rekening (GROUP BY betaald_door)
--    Alleen uitgaven; de bijdragen (overboekingen) tellen niet mee.
-- ---------------------------------------------------------------------
SELECT g.naam         AS betaald_door,
       COUNT(*)       AS aantal_uitgaven,
       SUM(t.bedrag)  AS totaal_betaald
FROM transacties t
JOIN gebruikers  g ON g.id = t.betaald_door
JOIN categorieen c ON c.id = t.categorie_id
WHERE t.rekening_id = 5
  AND c.type = 'uitgave'
GROUP BY g.naam
ORDER BY totaal_betaald DESC;


-- ---------------------------------------------------------------------
-- 7. Voortgang van de spaardoelen en het benodigde maandbedrag (WITH)
--    benodigd per maand = (doelbedrag - gespaard) / resterende maanden
--    Deadline voorbij en doel niet gehaald -> status 'achterstand'
-- ---------------------------------------------------------------------
WITH gespaard AS (
    SELECT sd.id,
           sd.naam,
           sd.doelbedrag,
           sd.deadline,
           COALESCE(SUM(st.bedrag), 0) AS gespaard
    FROM spaardoelen sd
    LEFT JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id
    GROUP BY sd.id
),
planning AS (
    SELECT *,
           -- aantal maanden tussen deze maand en de maand van de deadline (minstens 1)
           GREATEST(1,
               (EXTRACT(YEAR  FROM deadline) - EXTRACT(YEAR  FROM current_date)) * 12
             + (EXTRACT(MONTH FROM deadline) - EXTRACT(MONTH FROM current_date))
           ) AS resterende_maanden
    FROM gespaard
)
SELECT naam,
       doelbedrag,
       gespaard,
       ROUND(gespaard / doelbedrag * 100, 1) AS procent,
       deadline,
       CASE
           WHEN gespaard >= doelbedrag     THEN 'gehaald'
           WHEN deadline < current_date    THEN 'achterstand'
           ELSE 'op schema'
       END AS status,
       CASE
           WHEN gespaard >= doelbedrag OR deadline < current_date THEN NULL
           ELSE resterende_maanden
       END AS resterende_maanden,
       CASE
           WHEN gespaard >= doelbedrag OR deadline < current_date THEN NULL
           ELSE ROUND((doelbedrag - gespaard) / resterende_maanden, 2)
       END AS benodigd_per_maand
FROM planning
ORDER BY deadline;


-- ---------------------------------------------------------------------
-- 8. Transacties: alles of niets (BEGIN / COMMIT / ROLLBACK)
-- ---------------------------------------------------------------------

-- 8a. GELUKT: Lotte spaart € 100 voor Barcelona.
--     Twee stappen die samen moeten slagen: de overboeking naar haar
--     spaarrekening én de storting op het spaardoel.
BEGIN;
    INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, datum, omschrijving)
    VALUES (1, 1, 2, 100.00, current_date, 'Sparen voor Barcelona');

    INSERT INTO spaardoel_stortingen (spaardoel_id, bedrag, datum)
    VALUES (1, 100.00, current_date);

    SELECT id, naam, saldo FROM rekening_saldo WHERE id IN (1, 2);   -- spaar Lotte +100
COMMIT;


-- 8b. GEWEIGERD: Jonas wil € 5000 van zijn spaarrekening halen.
--     Er staat maar € 1800 op: de spaarrekening zou negatief worden.
--     We bekijken het saldo binnen de transactie en draaien alles terug.
BEGIN;
    INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, datum, omschrijving)
    VALUES (4, 2, 3, 5000.00, current_date, 'Te grote overboeking');

    SELECT id, naam, saldo FROM rekening_saldo WHERE id = 4;   -- negatief -> niet toegestaan
ROLLBACK;

-- Controle: het saldo van de spaarrekening van Jonas is ongewijzigd
SELECT id, naam, saldo FROM rekening_saldo WHERE id = 4;


-- ---------------------------------------------------------------------
-- 9. Vrij saldo per rekening: saldo min het geld dat voor spaardoelen
--    gereserveerd is (WITH + LEFT JOIN). Basis voor de businessregel
--    "gereserveerd geld beschermen".
-- ---------------------------------------------------------------------
WITH gereserveerd AS (
    SELECT sd.rekening_id,
           SUM(st.bedrag) AS gereserveerd
    FROM spaardoelen sd
    JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id
    GROUP BY sd.rekening_id
)
SELECT rs.id,
       rs.naam,
       rs.saldo,
       COALESCE(g.gereserveerd, 0)            AS gereserveerd,
       rs.saldo - COALESCE(g.gereserveerd, 0) AS vrij_saldo
FROM rekening_saldo rs
LEFT JOIN gereserveerd g ON g.rekening_id = rs.id
ORDER BY rs.id;


-- 9b. Waarschuwing: Jonas wil € 1000 van zijn spaarrekening halen.
--     Het saldo blijft positief, maar hij spreekt zijn spaardoel aan.
--     De app toont dan een waarschuwing en vraagt om bevestiging.
WITH gereserveerd AS (
    SELECT sd.rekening_id, SUM(st.bedrag) AS gereserveerd
    FROM spaardoelen sd
    JOIN spaardoel_stortingen st ON st.spaardoel_id = sd.id
    GROUP BY sd.rekening_id
)
SELECT rs.naam,
       rs.saldo,
       COALESCE(g.gereserveerd, 0)  AS gereserveerd,
       1000.00                      AS gevraagd_bedrag,
       CASE
           WHEN rs.saldo - 1000.00 < 0                            THEN 'geweigerd: saldo negatief'
           WHEN rs.saldo - 1000.00 < COALESCE(g.gereserveerd, 0)  THEN 'waarschuwing: spaardoel wordt aangesproken'
           ELSE 'ok'
       END AS resultaat
FROM rekening_saldo rs
LEFT JOIN gereserveerd g ON g.rekening_id = rs.id
WHERE rs.id = 4;


-- =====================================================================
-- DEEL B – INTEGRITEITSREGELS (elke query hieronder MOET een ERROR geven)
-- =====================================================================

-- B1. Negatief bedrag -> chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (1, 1, 2, -25.00, 'Negatief bedrag');

-- B2. Dubbel budget (zelfde gebruiker, categorie en maand) -> uq_budget
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
VALUES (1, 2, '2026-11-01', 200.00);

-- B3. Een categorie met transacties verwijderen -> ON DELETE RESTRICT
DELETE FROM categorieen WHERE naam = 'Boodschappen';

-- B4. Overboeking naar dezelfde rekening -> chk_overboeking_andere_rekening
INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, omschrijving)
VALUES (1, 1, 1, 50.00, 'Naar mezelf');

-- B5. Zowel een categorie als een doelrekening -> chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, omschrijving)
VALUES (1, 1, 2, 2, 50.00, 'Beide ingevuld');

-- B6. Ongeldige rol -> chk_lid_rol
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol)
VALUES (1, 2, 'baas');

-- B7. Dubbele categorienaam bij dezelfde gebruiker -> uq_categorie_naam
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Fitness', 'uitgave');

-- B8. Spaarrekening met negatief beginsaldo -> chk_rekening_beginsaldo
INSERT INTO rekeningen (naam, type, beginsaldo) VALUES ('Foute spaarrekening', 'spaar', -10.00);

-- B9. Transactie op een rekening die niet bestaat -> vreemde sleutel (FOREIGN KEY)
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (999, 1, 2, 10.00, 'Onbestaande rekening');

-- B10. Spaardoel op een rekening die niet bestaat -> vreemde sleutel (FOREIGN KEY)
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline)
VALUES (1, 999, 'Onbestaande rekening', 100.00, '2027-01-31');

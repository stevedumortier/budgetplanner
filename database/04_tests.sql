-- =====================================================================
-- 04_tests.sql – databasetests: relaties en integriteitsregels
-- Uitvoeren na 01_schema.sql en 02_testdata.sql:
--     psql -U postgres -d budgetplanner -f 04_tests.sql
--
-- Deel 1  Structuur      : vreemde sleutels en aantallen
-- Deel 2  Weigeringen    : elke test MOET een ERROR geven (I01 – I26)
-- Deel 3  Toegestaan     : dit MOET lukken (P01 – P08)
--
-- Het script verandert niets aan de testdata: geweigerde acties schrijven
-- niets weg, en de toegestane acties staan in BEGIN ... ROLLBACK.
-- Resultaten: zie docs/testrapport.md
-- =====================================================================


-- =====================================================================
-- DEEL 1 – STRUCTUUR
-- =====================================================================

-- S4. Alle vreemde sleutels met hun ON DELETE-regel (verwacht: 14)
SELECT tc.table_name        AS tabel,
       kcu.column_name      AS kolom,
       ccu.table_name       AS verwijst_naar,
       rc.delete_rule       AS bij_verwijderen
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
     ON kcu.constraint_name = tc.constraint_name
JOIN information_schema.constraint_column_usage ccu
     ON ccu.constraint_name = tc.constraint_name
JOIN information_schema.referential_constraints rc
     ON rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
ORDER BY tabel, kolom;

-- S5. Aantal rijen per tabel
SELECT 'gebruikers'           AS tabel, COUNT(*) AS rijen FROM gebruikers
UNION ALL SELECT 'rekeningen',           COUNT(*) FROM rekeningen
UNION ALL SELECT 'rekening_leden',       COUNT(*) FROM rekening_leden
UNION ALL SELECT 'categorieen',          COUNT(*) FROM categorieen
UNION ALL SELECT 'inactieve_categorieen', COUNT(*) FROM inactieve_categorieen
UNION ALL SELECT 'transacties',          COUNT(*) FROM transacties
UNION ALL SELECT 'budgetten',            COUNT(*) FROM budgetten
UNION ALL SELECT 'spaardoelen',          COUNT(*) FROM spaardoelen
UNION ALL SELECT 'spaardoel_stortingen', COUNT(*) FROM spaardoel_stortingen;


-- =====================================================================
-- DEEL 2 – WEIGERINGEN (elke query hieronder MOET een ERROR geven)
-- =====================================================================

-- I01. Negatief bedrag -> CHECK chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (1, 1, 2, -25.00, 'I01');

-- I02. Bedrag 0 -> CHECK chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (1, 1, 2, 0, 'I02');

-- I03. Dubbel budget (zelfde gebruiker, categorie en maand) -> UNIQUE uq_budget
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
VALUES (1, 2, '2026-11-01', 200.00);

-- I04. Budgetmaand is niet de eerste dag -> CHECK chk_budget_eerste_dag
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
VALUES (1, 6, '2026-11-15', 20.00);

-- I05. Budgetlimiet 0 -> CHECK chk_budget_limiet
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
VALUES (1, 6, '2026-12-01', 0);

-- I06. Categorie met transacties verwijderen -> FOREIGN KEY ... ON DELETE RESTRICT
DELETE FROM categorieen WHERE naam = 'Boodschappen';

-- I07. Overboeking naar dezelfde rekening -> CHECK chk_overboeking_andere_rekening
INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, omschrijving)
VALUES (1, 1, 1, 50.00, 'I07');

-- I08. Zowel een categorie als een doelrekening -> CHECK chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, omschrijving)
VALUES (1, 1, 2, 2, 50.00, 'I08');

-- I09. Geen categorie en geen doelrekening -> CHECK chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, bedrag, omschrijving)
VALUES (1, 1, 50.00, 'I09');

-- I10. Ongeldige rol bij een rekening -> CHECK chk_lid_rol
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES (1, 2, 'baas');

-- I11. Ongeldige rol bij een gebruiker -> CHECK chk_gebruiker_rol
INSERT INTO gebruikers (naam, email, rol) VALUES ('Test', 'test@voorbeeld.be', 'admin');

-- I12. Dubbel e-mailadres -> UNIQUE (email)
INSERT INTO gebruikers (naam, email) VALUES ('Lotte Kopie', 'lotte@voorbeeld.be');

-- I13. Dubbele eigen categorienaam bij dezelfde gebruiker -> UNIQUE uq_categorie_naam
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Fitness', 'uitgave');

-- I14. Dubbele standaardcategorie (gebruiker_id NULL) -> UNIQUE NULLS NOT DISTINCT
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (NULL, 'Loon', 'inkomst');

-- I15. Ongeldige kleurcode -> CHECK chk_categorie_kleur
INSERT INTO categorieen (gebruiker_id, naam, type, kleur) VALUES (1, 'Reizen', 'uitgave', 'rood');

-- I16. Ongeldig rekeningtype -> CHECK chk_rekening_type
INSERT INTO rekeningen (naam, type) VALUES ('Beleggingen', 'beleggen');

-- I17. Spaarrekening met negatief beginsaldo -> CHECK chk_rekening_beginsaldo
INSERT INTO rekeningen (naam, type, beginsaldo) VALUES ('Foute spaarrekening', 'spaar', -10.00);

-- I18. Transactie op een rekening die niet bestaat -> FOREIGN KEY
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (999, 1, 2, 10.00, 'I18');

-- I19. Spaardoel op een rekening die niet bestaat -> FOREIGN KEY
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline)
VALUES (1, 999, 'I19', 100.00, '2027-01-31');

-- I20. Dezelfde gebruiker twee keer lid van dezelfde rekening -> PRIMARY KEY
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES (5, 2, 'lezer');

-- I21. Transactie zonder betaler -> NOT NULL (betaald_door)
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving)
VALUES (1, NULL, 2, 10.00, 'I21');

-- I22. Gebruiker met transacties verwijderen -> FOREIGN KEY betaald_door ON DELETE RESTRICT
DELETE FROM gebruikers WHERE id = 2;

-- I23. Spaardoel met doelbedrag 0 -> CHECK chk_spaardoel_bedrag
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline)
VALUES (1, 2, 'I23', 0, '2027-01-31');

-- I24. Dezelfde categorie twee keer uitzetten voor dezelfde gebruiker -> PRIMARY KEY
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (2, 3);

-- I25. Een categorie uitzetten die niet bestaat -> FOREIGN KEY categorie_id
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (2, 999);

-- I26. Een categorie uitzetten voor een gebruiker die niet bestaat -> FOREIGN KEY gebruiker_id
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (999, 3);


-- =====================================================================
-- DEEL 3 – TOEGESTAAN (dit MOET lukken; telkens teruggedraaid)
-- =====================================================================

-- P01. Dezelfde categorienaam bij een andere gebruiker is toegestaan
BEGIN;
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (2, 'Fitness', 'uitgave');
    SELECT 'P01' AS test, gebruiker_id, naam FROM categorieen WHERE naam = 'Fitness' ORDER BY gebruiker_id;
ROLLBACK;

-- P02. Hetzelfde budget voor een andere maand is toegestaan
BEGIN;
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) VALUES (1, 2, '2026-12-01', 150.00);
    SELECT 'P02' AS test, to_char(maand, 'YYYY-MM') AS maand, limiet
    FROM budgetten WHERE gebruiker_id = 1 AND categorie_id = 2 ORDER BY maand;
ROLLBACK;

-- P03. Rekening verwijderen -> CASCADE naar transacties (ook inkomende
--      overboekingen), leden en spaardoelen (en zo naar hun stortingen)
BEGIN;
    SELECT 'P03 voor' AS test,
           (SELECT COUNT(*) FROM transacties WHERE 4 IN (rekening_id, naar_rekening_id)) AS transacties,
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 4)                    AS leden,
           (SELECT COUNT(*) FROM spaardoelen WHERE rekening_id = 4)                       AS spaardoelen,
           (SELECT COUNT(*) FROM spaardoel_stortingen st
              JOIN spaardoelen sd ON sd.id = st.spaardoel_id WHERE sd.rekening_id = 4)    AS stortingen;
    DELETE FROM rekeningen WHERE id = 4;   -- spaarrekening Jonas
    SELECT 'P03 na' AS test,
           (SELECT COUNT(*) FROM transacties WHERE 4 IN (rekening_id, naar_rekening_id)) AS transacties,
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 4)                    AS leden,
           (SELECT COUNT(*) FROM spaardoelen WHERE id IN (3, 4))                          AS spaardoelen,
           (SELECT COUNT(*) FROM spaardoel_stortingen WHERE spaardoel_id IN (3, 4))       AS stortingen;
ROLLBACK;

-- P04. Spaardoel verwijderen -> CASCADE naar zijn stortingen
BEGIN;
    SELECT 'P04 voor' AS test, COUNT(*) AS stortingen FROM spaardoel_stortingen WHERE spaardoel_id = 1;
    DELETE FROM spaardoelen WHERE id = 1;
    SELECT 'P04 na'   AS test, COUNT(*) AS stortingen FROM spaardoel_stortingen WHERE spaardoel_id = 1;
ROLLBACK;

-- P05. Gebruiker ZONDER transacties verwijderen -> CASCADE naar lidmaatschappen,
--      eigen categorieën, budgetten en spaardoelen. De gedeelde rekening zelf blijft.
BEGIN;
    INSERT INTO gebruikers (naam, email) VALUES ('Kotgenoot Test', 'kotgenoot@voorbeeld.be');
    INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol)
        SELECT 5, id, 'lezer' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be';
    INSERT INTO categorieen (gebruiker_id, naam, type)
        SELECT id, 'Koffie', 'uitgave' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be';
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
        SELECT g.id, c.id, '2026-11-01', 25.00
        FROM gebruikers g JOIN categorieen c ON c.gebruiker_id = g.id
        WHERE g.email = 'kotgenoot@voorbeeld.be';
    INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline)
        SELECT id, 5, 'Koffiemachine', 150.00, '2027-03-31' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be';

    SELECT 'P05 voor' AS test,
           (SELECT COUNT(*) FROM rekening_leden rl JOIN gebruikers g ON g.id = rl.gebruiker_id WHERE g.email = 'kotgenoot@voorbeeld.be') AS leden,
           (SELECT COUNT(*) FROM categorieen  WHERE naam = 'Koffie')        AS categorieen,
           (SELECT COUNT(*) FROM budgetten    WHERE limiet = 25.00)         AS budgetten,
           (SELECT COUNT(*) FROM spaardoelen  WHERE naam = 'Koffiemachine') AS spaardoelen,
           (SELECT COUNT(*) FROM rekeningen   WHERE id = 5)                 AS gedeelde_rekening;

    DELETE FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be';

    SELECT 'P05 na' AS test,
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 5 AND rol = 'lezer') AS leden,
           (SELECT COUNT(*) FROM categorieen  WHERE naam = 'Koffie')        AS categorieen,
           (SELECT COUNT(*) FROM budgetten    WHERE limiet = 25.00)         AS budgetten,
           (SELECT COUNT(*) FROM spaardoelen  WHERE naam = 'Koffiemachine') AS spaardoelen,
           (SELECT COUNT(*) FROM rekeningen   WHERE id = 5)                 AS gedeelde_rekening;
ROLLBACK;

-- P06. Categorie ZONDER transacties verwijderen -> lukt, en CASCADE naar haar budgetten
BEGIN;
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Reizen', 'uitgave');
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet)
        SELECT 1, id, '2026-11-01', 111.11 FROM categorieen WHERE gebruiker_id = 1 AND naam = 'Reizen';
    SELECT 'P06 voor' AS test, COUNT(*) AS budgetten
    FROM budgetten b JOIN categorieen c ON c.id = b.categorie_id WHERE c.naam = 'Reizen';
    DELETE FROM categorieen WHERE gebruiker_id = 1 AND naam = 'Reizen';
    SELECT 'P06 na' AS test, COUNT(*) AS budgetten
    FROM budgetten WHERE limiet = 111.11;   -- uniek bedrag: alleen het testbudget
ROLLBACK;

-- P07. Dezelfde categorie uitzetten voor een ANDERE gebruiker is toegestaan (per gebruiker)
BEGIN;
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (1, 3);
    SELECT 'P07' AS test, gebruiker_id, categorie_id
    FROM inactieve_categorieen WHERE categorie_id = 3 ORDER BY gebruiker_id;
ROLLBACK;

-- P08. Uitgezette categorie ZONDER transacties verwijderen -> CASCADE naar inactieve_categorieen
BEGIN;
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (2, 'Reizen', 'uitgave');
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id)
        SELECT 2, id FROM categorieen WHERE gebruiker_id = 2 AND naam = 'Reizen';
    SELECT 'P08 voor' AS test, COUNT(*) AS uitgezet FROM inactieve_categorieen;
    DELETE FROM categorieen WHERE gebruiker_id = 2 AND naam = 'Reizen';
    SELECT 'P08 na' AS test, COUNT(*) AS uitgezet FROM inactieve_categorieen;
ROLLBACK;

-- Controle: de testdata is ongewijzigd (verwacht dezelfde aantallen als S5)
SELECT 'na de tests' AS controle,
       (SELECT COUNT(*) FROM gebruikers)           AS gebruikers,
       (SELECT COUNT(*) FROM inactieve_categorieen) AS uitgezet,
       (SELECT COUNT(*) FROM transacties)          AS transacties,
       (SELECT COUNT(*) FROM budgetten)            AS budgetten,
       (SELECT COUNT(*) FROM spaardoelen)          AS spaardoelen,
       (SELECT COUNT(*) FROM spaardoel_stortingen) AS stortingen;

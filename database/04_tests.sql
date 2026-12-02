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
SELECT tc.table_name        AS tabel, -- de tabel met de vreemde sleutel
       kcu.column_name      AS kolom, -- de kolom die verwijst
       ccu.table_name       AS verwijst_naar, -- de tabel waarnaar verwezen wordt
       rc.delete_rule       AS bij_verwijderen -- wat er gebeurt bij verwijderen (CASCADE, RESTRICT, ...)
FROM information_schema.table_constraints tc -- information_schema = de ingebouwde beschrijving van de database; hier alle beperkingen
JOIN information_schema.key_column_usage kcu -- met de kolommen van elke beperking ...
     ON kcu.constraint_name = tc.constraint_name -- ... via de naam van de beperking
JOIN information_schema.constraint_column_usage ccu -- met de kolom waarnaar verwezen wordt ...
     ON ccu.constraint_name = tc.constraint_name -- ... via dezelfde naam
JOIN information_schema.referential_constraints rc -- met de ON DELETE-regel ...
     ON rc.constraint_name = tc.constraint_name -- ... via dezelfde naam
WHERE tc.constraint_type = 'FOREIGN KEY' -- alleen vreemde sleutels
ORDER BY tabel, kolom; -- gesorteerd op tabel en kolom

-- S5. Aantal rijen per tabel
SELECT 'gebruikers'           AS tabel, COUNT(*) AS rijen FROM gebruikers -- één rij met de naam van de tabel en het aantal rijen
UNION ALL SELECT 'rekeningen',           COUNT(*) FROM rekeningen -- UNION ALL plakt de resultaten onder elkaar
UNION ALL SELECT 'rekening_leden',       COUNT(*) FROM rekening_leden -- aantal lidmaatschappen
UNION ALL SELECT 'categorieen',          COUNT(*) FROM categorieen -- aantal categorieën
UNION ALL SELECT 'inactieve_categorieen', COUNT(*) FROM inactieve_categorieen -- aantal uitgezette categorieën
UNION ALL SELECT 'transacties',          COUNT(*) FROM transacties -- aantal transacties
UNION ALL SELECT 'budgetten',            COUNT(*) FROM budgetten -- aantal budgetten
UNION ALL SELECT 'spaardoelen',          COUNT(*) FROM spaardoelen -- aantal spaardoelen
UNION ALL SELECT 'spaardoel_stortingen', COUNT(*) FROM spaardoel_stortingen; -- aantal stortingen


-- =====================================================================
-- DEEL 2 – WEIGERINGEN (elke query hieronder MOET een ERROR geven)
-- =====================================================================

-- I01. Negatief bedrag -> CHECK chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (1, 1, 2, -25.00, 'I01'); -- ... van -25: geweigerd

-- I02. Bedrag 0 -> CHECK chk_transactie_bedrag
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (1, 1, 2, 0, 'I02'); -- ... van 0: geweigerd (moet > 0)

-- I03. Dubbel budget (zelfde gebruiker, categorie en maand) -> UNIQUE uq_budget
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget toevoegen ...
VALUES (1, 2, '2026-11-01', 200.00); -- ... dat al bestaat (Lotte, Boodschappen, november): geweigerd

-- I04. Budgetmaand is niet de eerste dag -> CHECK chk_budget_eerste_dag
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget toevoegen ...
VALUES (1, 6, '2026-11-15', 20.00); -- ... op de 15de: geweigerd

-- I05. Budgetlimiet 0 -> CHECK chk_budget_limiet
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget toevoegen ...
VALUES (1, 6, '2026-12-01', 0); -- ... met limiet 0: geweigerd

-- I06. Categorie met transacties verwijderen -> FOREIGN KEY ... ON DELETE RESTRICT
DELETE FROM categorieen WHERE naam = 'Boodschappen'; -- Boodschappen heeft transacties: geweigerd

-- I07. Overboeking naar dezelfde rekening -> CHECK chk_overboeking_andere_rekening
INSERT INTO transacties (rekening_id, betaald_door, naar_rekening_id, bedrag, omschrijving) -- een overboeking toevoegen ...
VALUES (1, 1, 1, 50.00, 'I07'); -- ... van rekening 1 naar rekening 1: geweigerd

-- I08. Zowel een categorie als een doelrekening -> CHECK chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, omschrijving) -- een transactie toevoegen ...
VALUES (1, 1, 2, 2, 50.00, 'I08'); -- ... met categorie én doelrekening: geweigerd

-- I09. Geen categorie en geen doelrekening -> CHECK chk_transactie_soort
INSERT INTO transacties (rekening_id, betaald_door, bedrag, omschrijving) -- een transactie toevoegen ...
VALUES (1, 1, 50.00, 'I09'); -- ... zonder categorie en zonder doelrekening: geweigerd

-- I10. Ongeldige rol bij een rekening -> CHECK chk_lid_rol
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES (1, 2, 'baas'); -- rol 'baas' bestaat niet: geweigerd

-- I11. Ongeldige rol bij een gebruiker -> CHECK chk_gebruiker_rol
INSERT INTO gebruikers (naam, email, rol) VALUES ('Test', 'test@voorbeeld.be', 'admin'); -- rol 'admin' bestaat niet: geweigerd

-- I12. Dubbel e-mailadres -> UNIQUE (email)
INSERT INTO gebruikers (naam, email) VALUES ('Lotte Kopie', 'lotte@voorbeeld.be'); -- dit e-mailadres is al in gebruik: geweigerd

-- I13. Dubbele eigen categorienaam bij dezelfde gebruiker -> UNIQUE uq_categorie_naam
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Fitness', 'uitgave'); -- Lotte heeft al Fitness: geweigerd

-- I14. Dubbele standaardcategorie (gebruiker_id NULL) -> UNIQUE NULLS NOT DISTINCT
INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (NULL, 'Loon', 'inkomst'); -- standaardcategorie Loon bestaat al: geweigerd

-- I15. Ongeldige kleurcode -> CHECK chk_categorie_kleur
INSERT INTO categorieen (gebruiker_id, naam, type, kleur) VALUES (1, 'Reizen', 'uitgave', 'rood'); -- 'rood' is geen #RRGGBB-code: geweigerd

-- I16. Ongeldig rekeningtype -> CHECK chk_rekening_type
INSERT INTO rekeningen (naam, type) VALUES ('Beleggingen', 'beleggen'); -- type 'beleggen' bestaat niet: geweigerd

-- I17. Spaarrekening met negatief beginsaldo -> CHECK chk_rekening_beginsaldo
INSERT INTO rekeningen (naam, type, beginsaldo) VALUES ('Foute spaarrekening', 'spaar', -10.00); -- spaarrekening die negatief begint: geweigerd

-- I18. Transactie op een rekening die niet bestaat -> FOREIGN KEY
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (999, 1, 2, 10.00, 'I18'); -- ... op rekening 999, die niet bestaat: geweigerd

-- I19. Spaardoel op een rekening die niet bestaat -> FOREIGN KEY
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline) -- een spaardoel toevoegen ...
VALUES (1, 999, 'I19', 100.00, '2027-01-31'); -- ... op rekening 999: geweigerd

-- I20. Dezelfde gebruiker twee keer lid van dezelfde rekening -> PRIMARY KEY
INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES (5, 2, 'lezer'); -- Jonas is al lid van rekening 5: geweigerd

-- I21. Transactie zonder betaler -> NOT NULL (betaald_door)
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, bedrag, omschrijving) -- een uitgave toevoegen ...
VALUES (1, NULL, 2, 10.00, 'I21'); -- ... zonder betaler: geweigerd

-- I22. Gebruiker met transacties verwijderen -> FOREIGN KEY betaald_door ON DELETE RESTRICT
DELETE FROM gebruikers WHERE id = 2; -- Jonas heeft transacties: geweigerd

-- I23. Spaardoel met doelbedrag 0 -> CHECK chk_spaardoel_bedrag
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline) -- een spaardoel toevoegen ...
VALUES (1, 2, 'I23', 0, '2027-01-31'); -- ... met doelbedrag 0: geweigerd

-- I24. Dezelfde categorie twee keer uitzetten voor dezelfde gebruiker -> PRIMARY KEY
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (2, 3); -- Jonas heeft Wonen al uitgezet: geweigerd

-- I25. Een categorie uitzetten die niet bestaat -> FOREIGN KEY categorie_id
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (2, 999); -- categorie 999 bestaat niet: geweigerd

-- I26. Een categorie uitzetten voor een gebruiker die niet bestaat -> FOREIGN KEY gebruiker_id
INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (999, 3); -- gebruiker 999 bestaat niet: geweigerd


-- =====================================================================
-- DEEL 3 – TOEGESTAAN (dit MOET lukken; telkens teruggedraaid)
-- =====================================================================

-- P01. Dezelfde categorienaam bij een andere gebruiker is toegestaan
BEGIN; -- start van de transactie (wordt onderaan teruggedraaid)
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (2, 'Fitness', 'uitgave'); -- Jonas maakt ook een categorie Fitness: lukt
    SELECT 'P01' AS test, gebruiker_id, naam FROM categorieen WHERE naam = 'Fitness' ORDER BY gebruiker_id; -- toont nu twee keer Fitness, voor gebruiker 1 en 2
ROLLBACK; -- alles terugdraaien: de testdata blijft ongewijzigd

-- P02. Hetzelfde budget voor een andere maand is toegestaan
BEGIN; -- start van de transactie
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) VALUES (1, 2, '2026-12-01', 150.00); -- Lotte, Boodschappen, maar december: lukt
    SELECT 'P02' AS test, to_char(maand, 'YYYY-MM') AS maand, limiet -- toont de maanden en limieten ...
    FROM budgetten WHERE gebruiker_id = 1 AND categorie_id = 2 ORDER BY maand; -- ... van Lotte voor Boodschappen, nu ook december
ROLLBACK; -- terugdraaien

-- P03. Rekening verwijderen -> CASCADE naar transacties (ook inkomende
--      overboekingen), leden en spaardoelen (en zo naar hun stortingen)
BEGIN; -- start van de transactie
    SELECT 'P03 voor' AS test, -- aantallen vóór het verwijderen:
           (SELECT COUNT(*) FROM transacties WHERE 4 IN (rekening_id, naar_rekening_id)) AS transacties, -- transacties van of naar rekening 4
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 4)                    AS leden, -- leden van rekening 4
           (SELECT COUNT(*) FROM spaardoelen WHERE rekening_id = 4)                       AS spaardoelen, -- spaardoelen op rekening 4
           (SELECT COUNT(*) FROM spaardoel_stortingen st -- stortingen ...
              JOIN spaardoelen sd ON sd.id = st.spaardoel_id WHERE sd.rekening_id = 4)    AS stortingen; -- ... op de spaardoelen van rekening 4
    DELETE FROM rekeningen WHERE id = 4;   -- spaarrekening Jonas verwijderen
    SELECT 'P03 na' AS test, -- aantallen na het verwijderen (verwacht overal 0):
           (SELECT COUNT(*) FROM transacties WHERE 4 IN (rekening_id, naar_rekening_id)) AS transacties, -- transacties mee verwijderd
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 4)                    AS leden, -- leden mee verwijderd
           (SELECT COUNT(*) FROM spaardoelen WHERE id IN (3, 4))                          AS spaardoelen, -- spaardoelen 3 en 4 mee verwijderd
           (SELECT COUNT(*) FROM spaardoel_stortingen WHERE spaardoel_id IN (3, 4))       AS stortingen; -- en hun stortingen ook
ROLLBACK; -- terugdraaien

-- P04. Spaardoel verwijderen -> CASCADE naar zijn stortingen
BEGIN; -- start van de transactie
    SELECT 'P04 voor' AS test, COUNT(*) AS stortingen FROM spaardoel_stortingen WHERE spaardoel_id = 1; -- stortingen van doel 1 vóór het verwijderen
    DELETE FROM spaardoelen WHERE id = 1; -- doel 1 verwijderen
    SELECT 'P04 na'   AS test, COUNT(*) AS stortingen FROM spaardoel_stortingen WHERE spaardoel_id = 1; -- erna: 0 stortingen
ROLLBACK; -- terugdraaien

-- P05. Gebruiker ZONDER transacties verwijderen -> CASCADE naar lidmaatschappen,
--      eigen categorieën, budgetten en spaardoelen. De gedeelde rekening zelf blijft.
BEGIN; -- start van de transactie
    INSERT INTO gebruikers (naam, email) VALUES ('Kotgenoot Test', 'kotgenoot@voorbeeld.be'); -- testgebruiker aanmaken
    INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) -- de testgebruiker lid maken ...
        SELECT 5, id, 'lezer' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be'; -- ... van de gedeelde rekening, als lezer (id opgezocht via het e-mailadres)
    INSERT INTO categorieen (gebruiker_id, naam, type) -- een eigen categorie ...
        SELECT id, 'Koffie', 'uitgave' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be'; -- ... 'Koffie' voor de testgebruiker
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget ...
        SELECT g.id, c.id, '2026-11-01', 25.00 -- ... van € 25 in november ...
        FROM gebruikers g JOIN categorieen c ON c.gebruiker_id = g.id -- ... op de eigen categorie ...
        WHERE g.email = 'kotgenoot@voorbeeld.be'; -- ... van de testgebruiker
    INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline) -- een spaardoel ...
        SELECT id, 5, 'Koffiemachine', 150.00, '2027-03-31' FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be'; -- ... 'Koffiemachine' op de gedeelde rekening

    SELECT 'P05 voor' AS test, -- aantallen vóór het verwijderen (verwacht telkens 1):
           (SELECT COUNT(*) FROM rekening_leden rl JOIN gebruikers g ON g.id = rl.gebruiker_id WHERE g.email = 'kotgenoot@voorbeeld.be') AS leden, -- lidmaatschappen van de testgebruiker
           (SELECT COUNT(*) FROM categorieen  WHERE naam = 'Koffie')        AS categorieen, -- de eigen categorie
           (SELECT COUNT(*) FROM budgetten    WHERE limiet = 25.00)         AS budgetten, -- het budget (uniek bedrag)
           (SELECT COUNT(*) FROM spaardoelen  WHERE naam = 'Koffiemachine') AS spaardoelen, -- het spaardoel
           (SELECT COUNT(*) FROM rekeningen   WHERE id = 5)                 AS gedeelde_rekening; -- de gedeelde rekening

    DELETE FROM gebruikers WHERE email = 'kotgenoot@voorbeeld.be'; -- de testgebruiker verwijderen: lukt, want ze heeft geen transacties

    SELECT 'P05 na' AS test, -- aantallen erna (verwacht 0, behalve de gedeelde rekening: 1):
           (SELECT COUNT(*) FROM rekening_leden WHERE rekening_id = 5 AND rol = 'lezer') AS leden, -- lezers van rekening 5: weg
           (SELECT COUNT(*) FROM categorieen  WHERE naam = 'Koffie')        AS categorieen, -- eigen categorie: weg
           (SELECT COUNT(*) FROM budgetten    WHERE limiet = 25.00)         AS budgetten, -- budget: weg
           (SELECT COUNT(*) FROM spaardoelen  WHERE naam = 'Koffiemachine') AS spaardoelen, -- spaardoel: weg
           (SELECT COUNT(*) FROM rekeningen   WHERE id = 5)                 AS gedeelde_rekening; -- gedeelde rekening: blijft
ROLLBACK; -- terugdraaien

-- P06. Categorie ZONDER transacties verwijderen -> lukt, en CASCADE naar haar budgetten
BEGIN; -- start van de transactie
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (1, 'Reizen', 'uitgave'); -- nieuwe categorie Reizen voor Lotte
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) -- een budget ...
        SELECT 1, id, '2026-11-01', 111.11 FROM categorieen WHERE gebruiker_id = 1 AND naam = 'Reizen'; -- ... van € 111,11 op Reizen
    SELECT 'P06 voor' AS test, COUNT(*) AS budgetten -- aantal budgetten ...
    FROM budgetten b JOIN categorieen c ON c.id = b.categorie_id WHERE c.naam = 'Reizen'; -- ... op Reizen (verwacht 1)
    DELETE FROM categorieen WHERE gebruiker_id = 1 AND naam = 'Reizen'; -- de categorie verwijderen: lukt, ze heeft geen transacties
    SELECT 'P06 na' AS test, COUNT(*) AS budgetten -- aantal budgetten erna ...
    FROM budgetten WHERE limiet = 111.11;   -- ... met dat uniek bedrag: alleen het testbudget (verwacht 0)
ROLLBACK; -- terugdraaien

-- P07. Dezelfde categorie uitzetten voor een ANDERE gebruiker is toegestaan (per gebruiker)
BEGIN; -- start van de transactie
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES (1, 3); -- Lotte zet ook Wonen uit: lukt
    SELECT 'P07' AS test, gebruiker_id, categorie_id -- toont wie Wonen heeft uitgezet ...
    FROM inactieve_categorieen WHERE categorie_id = 3 ORDER BY gebruiker_id; -- ... nu Lotte en Jonas
ROLLBACK; -- terugdraaien

-- P08. Uitgezette categorie ZONDER transacties verwijderen -> CASCADE naar inactieve_categorieen
BEGIN; -- start van de transactie
    INSERT INTO categorieen (gebruiker_id, naam, type) VALUES (2, 'Reizen', 'uitgave'); -- nieuwe categorie Reizen voor Jonas
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) -- Jonas zet ze meteen uit ...
        SELECT 2, id FROM categorieen WHERE gebruiker_id = 2 AND naam = 'Reizen'; -- ... (id opgezocht via de naam)
    SELECT 'P08 voor' AS test, COUNT(*) AS uitgezet FROM inactieve_categorieen; -- aantal uitgezette categorieën (verwacht 3)
    DELETE FROM categorieen WHERE gebruiker_id = 2 AND naam = 'Reizen'; -- de categorie verwijderen
    SELECT 'P08 na' AS test, COUNT(*) AS uitgezet FROM inactieve_categorieen; -- erna weer 2: de rij is mee verwijderd
ROLLBACK; -- terugdraaien

SELECT 'na de tests' AS controle, -- controle: de testdata is ongewijzigd (verwacht dezelfde aantallen als S5)
       (SELECT COUNT(*) FROM gebruikers)           AS gebruikers, -- aantal gebruikers
       (SELECT COUNT(*) FROM inactieve_categorieen) AS uitgezet, -- aantal uitgezette categorieën
       (SELECT COUNT(*) FROM transacties)          AS transacties, -- aantal transacties
       (SELECT COUNT(*) FROM budgetten)            AS budgetten, -- aantal budgetten
       (SELECT COUNT(*) FROM spaardoelen)          AS spaardoelen, -- aantal spaardoelen
       (SELECT COUNT(*) FROM spaardoel_stortingen) AS stortingen; -- aantal stortingen

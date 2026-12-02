-- =====================================================================
-- 05_supabase.sql – de database online zetten op Supabase (gratis)
-- Uitvoeren in Supabase (SQL Editor), NA 01_schema.sql en 02_testdata.sql.
-- Lokaal (psql) is dit script NIET nodig.
--
-- Supabase maakt van elke tabel automatisch een REST-API (PostgREST).
-- De frontend spreekt die API rechtstreeks aan met fetch(), met de publieke
-- sleutel van het project. Die sleutel hoort bij de rol "anon".
-- Er is dus geen eigen backend nodig.
--
-- Let op: aanmelden is gesimuleerd (opdracht 6.2). De rol anon mag hieronder
-- alles lezen en wijzigen. Dat is geen echte beveiliging, en kan alleen omdat
-- de database uitsluitend fictieve testgegevens bevat.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Rechten voor de rol anon (de publieke sleutel van de frontend)
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon; -- anon mag het schema public gebruiken (zonder dit ziet de rol geen enkele tabel)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon; -- anon mag alle tabellen lezen, aanvullen, wijzigen en leegmaken
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon; -- anon mag de id-tellers gebruiken, nodig om rijen toe te voegen


-- ---------------------------------------------------------------------
-- 2. Row Level Security: Supabase raadt aan om RLS aan te zetten op elke
--    tabel die via de API bereikbaar is. Met RLS aan geldt alleen wat een
--    policy toelaat. Omdat aanmelden gesimuleerd is, laat één policy per
--    tabel alles toe voor anon.
-- ---------------------------------------------------------------------
DO $$ -- DO voert een naamloos PL/pgSQL-blok één keer uit; hier begint de code (tussen dollartekens)
DECLARE -- variabelen declareren:
    tabel text; -- tabel: de naam van de tabel in de lus
BEGIN -- begin van de code van het blok
    FOREACH tabel IN ARRAY ARRAY[ -- lus over een lijst met tabelnamen:
        'gebruikers', 'rekeningen', 'rekening_leden', 'categorieen', 'inactieve_categorieen', -- de tabellen die via de API bereikbaar zijn ...
        'transacties', 'budgetten', 'spaardoelen', 'spaardoel_stortingen' -- ... en de rest
    ] LOOP -- einde van de lijst, start van de lus
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tabel); -- RLS aanzetten op de tabel; format met %I zet de tabelnaam veilig tussen aanhalingstekens
        EXECUTE format('DROP POLICY IF EXISTS testdata_anon ON %I', tabel); -- een oude policy verwijderen, zodat het script opnieuw uitgevoerd kan worden
        EXECUTE format('CREATE POLICY testdata_anon ON %I FOR ALL TO anon USING (true) WITH CHECK (true)', tabel); -- policy: anon mag alles (FOR ALL) op elke rij (USING true) en mag elke rij schrijven (WITH CHECK true)
    END LOOP; -- einde van de lus
END $$; -- einde van het blok


-- ---------------------------------------------------------------------
-- 3. Functie voor de knop "Testdata herstellen" in de app.
--    De frontend roept ze op via POST /rest/v1/rpc/herstel_testdata.
--    De inhoud is dezelfde als 02_testdata.sql (gegenereerd uit dat script).
--    SECURITY DEFINER: de functie draait met de rechten van haar eigenaar,
--    zodat anon de tabellen mag leegmaken via deze functie, maar niet rechtstreeks.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION herstel_testdata() RETURNS void -- functie zonder parameters die niets teruggeeft; OR REPLACE overschrijft een oude versie
LANGUAGE plpgsql -- geschreven in PL/pgSQL, de procedurele taal van PostgreSQL
SECURITY DEFINER -- draait met de rechten van de eigenaar van de functie, niet van wie ze oproept
SET search_path = public -- tabellen altijd in het schema public zoeken (veilig bij SECURITY DEFINER)
AS $herstel$ -- hier begint de code van de functie (tussen dollartekens met de naam herstel)
BEGIN -- begin van de code van de functie
    TRUNCATE gebruikers, rekeningen, rekening_leden, categorieen, inactieve_categorieen, -- alle tabellen leegmaken ...
             transacties, budgetten, spaardoelen, spaardoel_stortingen -- ... ook deze ...
    RESTART IDENTITY CASCADE; -- ... de id-tellers terug op 1 zetten; CASCADE leegt ook tabellen die ernaar verwijzen


    -- ---------------------------------------------------------------------
    -- 2 gebruikers (een koppel)
    -- ---------------------------------------------------------------------
    INSERT INTO gebruikers (naam, email, rol, aangemaakt_op) VALUES -- gebruikers toevoegen: naam, e-mail, rol en vast aanmaaktijdstip
        ('Lotte Peeters', 'lotte@voorbeeld.be', 'beheerder', '2026-08-01 09:00:00+00'), -- id 1: Lotte Peeters, rol beheerder
        ('Jonas Maes',    'jonas@voorbeeld.be', 'gebruiker', '2026-08-01 09:00:00+00'); -- id 2: Jonas Maes, rol gebruiker (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 6 rekeningen: per persoon een zicht- en spaarrekening, 1 gedeelde
    -- zichtrekening en 1 cash-"rekening" (portemonnee)
    -- ---------------------------------------------------------------------
    INSERT INTO rekeningen (naam, type, beginsaldo, aangemaakt_op) VALUES -- rekeningen toevoegen: naam, soort, beginsaldo en vast aanmaaktijdstip
        ('Zichtrekening Lotte',   'zicht',  850.00, '2026-08-01 09:00:00+00'), -- id 1: zichtrekening met beginsaldo € 850,00
        ('Spaarrekening Lotte',   'spaar', 2500.00, '2026-08-01 09:00:00+00'), -- id 2: spaarrekening met beginsaldo € 2.500,00
        ('Zichtrekening Jonas',   'zicht',  620.00, '2026-08-01 09:00:00+00'), -- id 3: zichtrekening met beginsaldo € 620,00
        ('Spaarrekening Jonas',   'spaar', 1200.00, '2026-08-01 09:00:00+00'), -- id 4: spaarrekening met beginsaldo € 1.200,00
        ('Gezamenlijke rekening', 'zicht',  400.00, '2026-08-01 09:00:00+00'), -- id 5: zichtrekening met beginsaldo € 400,00
        ('Portemonnee Jonas',     'cash',    60.00, '2026-08-01 09:00:00+00'); -- id 6: cashrekening met beginsaldo € 60,00 (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- Wie heeft toegang tot welke rekening, met welke rol
    -- ---------------------------------------------------------------------
    INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES -- toegangsrechten toevoegen: rekening, gebruiker en rol
        (1, 1, 'eigenaar'), -- Lotte is eigenaar van Zichtrekening Lotte
        (2, 1, 'eigenaar'), -- Lotte is eigenaar van Spaarrekening Lotte
        (2, 2, 'lezer'), -- Jonas is lezer van Spaarrekening Lotte (mag de spaarrekening van Lotte alleen bekijken)
        (3, 2, 'eigenaar'), -- Jonas is eigenaar van Zichtrekening Jonas
        (4, 2, 'eigenaar'), -- Jonas is eigenaar van Spaarrekening Jonas
        (5, 1, 'eigenaar'), -- Lotte is eigenaar van Gezamenlijke rekening
        (5, 2, 'bewerker'), -- Jonas is bewerker van Gezamenlijke rekening (mag transacties op de gedeelde rekening beheren)
        (6, 2, 'eigenaar'); -- Jonas is eigenaar van Portemonnee Jonas (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 12 categorieën: 8 standaard (gebruiker_id NULL) en 4 eigen
    -- ---------------------------------------------------------------------
    INSERT INTO categorieen (gebruiker_id, naam, type, kleur) VALUES -- categorieën toevoegen: eigenaar (NULL = standaard), naam, soort en kleur
        (NULL, 'Loon',          'inkomst', '#22C55E'), -- id 1: inkomst 'Loon', standaard
        (NULL, 'Boodschappen',  'uitgave', '#F59E0B'), -- id 2: uitgave 'Boodschappen', standaard
        (NULL, 'Wonen',         'uitgave', '#3B82F6'), -- id 3: uitgave 'Wonen', standaard
        (NULL, 'Vervoer',       'uitgave', '#8B5CF6'), -- id 4: uitgave 'Vervoer', standaard
        (NULL, 'Uitgaan',       'uitgave', '#EC4899'), -- id 5: uitgave 'Uitgaan', standaard
        (NULL, 'Abonnementen',  'uitgave', '#14B8A6'), -- id 6: uitgave 'Abonnementen', standaard
        (NULL, 'Gezondheid',    'uitgave', '#EF4444'), -- id 7: uitgave 'Gezondheid', standaard
        (NULL, 'Kleding',       'uitgave', '#F97316'), -- id 8: uitgave 'Kleding', standaard
        (1,    'Studentenjob',  'inkomst', '#84CC16'), -- id 9: inkomst 'Studentenjob', eigen categorie van Lotte
        (1,    'Fitness',       'uitgave', '#06B6D4'), -- id 10: uitgave 'Fitness', eigen categorie van Lotte
        (2,    'Gaming',        'uitgave', '#A855F7'), -- id 11: uitgave 'Gaming', eigen categorie van Jonas
        (2,    'Huisdier',      'uitgave', '#EAB308'); -- id 12: uitgave 'Huisdier', eigen categorie van Jonas (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- Jonas heeft 2 standaardcategorieën uitgezet: ze verdwijnen uit zijn
    -- keuzelijsten. Wonen gebruikt hij nooit; Kleding heeft nog 1 oude
    -- transactie, die gewoon zichtbaar blijft.
    -- ---------------------------------------------------------------------
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES -- uitgezette categorieën toevoegen: gebruiker en categorie
        (2, 3), -- Jonas zette 'Wonen' uit
        (2, 8); -- Jonas zette 'Kleding' uit (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 96 transacties over augustus, september, oktober en november 2026
    -- Rekeningen:  1 zicht Lotte · 2 spaar Lotte · 3 zicht Jonas · 4 spaar Jonas
    --              5 gedeeld · 6 portemonnee Jonas (cash)
    -- Overboeking: categorie_id NULL + naar_rekening_id ingevuld
    -- ---------------------------------------------------------------------
    INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, datum, omschrijving) VALUES -- transacties toevoegen: rekening, wie betaalde, categorie of doelrekening, bedrag, datum en omschrijving
        -- ===== Augustus =====
        (1, 1, 1,    NULL, 1650.00, '2026-08-01', 'Loon augustus'), -- inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
        (3, 2, 1,    NULL, 1480.00, '2026-08-01', 'Loon augustus'), -- inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
        (1, 1, 4,    NULL,   49.00, '2026-08-01', 'NMBS-abonnement'), -- uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
        (1, 1, NULL, 2,     200.00, '2026-08-02', 'Maandelijks sparen'), -- overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
        (3, 2, NULL, 4,     150.00, '2026-08-02', 'Maandelijks sparen'), -- overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
        (1, 1, NULL, 5,     450.00, '2026-08-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
        (3, 2, NULL, 5,     450.00, '2026-08-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
        (5, 1, 3,    NULL,  650.00, '2026-08-03', 'Huur appartement'), -- uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
        (1, 1, 6,    NULL,   15.99, '2026-08-05', 'Netflix'), -- uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
        (1, 1, 10,   NULL,   29.90, '2026-08-05', 'Basic-Fit'), -- uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
        (3, 2, NULL, 6,      50.00, '2026-08-06', 'Cash afhalen'), -- overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
        (5, 1, 2,    NULL,   79.60, '2026-08-08', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 79,60 in 'Boodschappen' op Gezamenlijke rekening
        (5, 2, 12,   NULL,   32.50, '2026-08-10', 'Kattenvoer'), -- uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
        (3, 2, 4,    NULL,   44.30, '2026-08-11', 'Tanken'), -- uitgave van Jonas: € 44,30 in 'Vervoer' op Zichtrekening Jonas
        (6, 2, 5,    NULL,   22.00, '2026-08-14', 'Frietjes en drankje'), -- uitgave van Jonas: € 22,00 in 'Uitgaan' op Portemonnee Jonas
        (1, 1, 9,    NULL,  310.00, '2026-08-15', 'Studentenjob zomer'), -- inkomst van Lotte: € 310,00 in 'Studentenjob' op Zichtrekening Lotte
        (5, 2, 2,    NULL,   64.90, '2026-08-16', 'Delhaize'), -- uitgave van Jonas: € 64,90 in 'Boodschappen' op Gezamenlijke rekening
        (1, 1, 5,    NULL,   85.00, '2026-08-22', 'Festivalticket'), -- uitgave van Lotte: € 85,00 in 'Uitgaan' op Zichtrekening Lotte
        (5, 1, 2,    NULL,   93.75, '2026-08-23', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 93,75 in 'Boodschappen' op Gezamenlijke rekening
        (3, 2, 8,    NULL,   49.99, '2026-08-25', 'Zomerjas'), -- uitgave van Jonas: € 49,99 in 'Kleding' op Zichtrekening Jonas
        (5, 2, 7,    NULL,   18.60, '2026-08-28', 'Apotheek'), -- uitgave van Jonas: € 18,60 in 'Gezondheid' op Gezamenlijke rekening

        -- ===== September =====
        (1, 1, 1,    NULL, 1650.00, '2026-09-01', 'Loon september'), -- inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
        (3, 2, 1,    NULL, 1480.00, '2026-09-01', 'Loon september'), -- inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
        (1, 1, 4,    NULL,   49.00, '2026-09-01', 'NMBS-abonnement'), -- uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
        (1, 1, NULL, 2,     200.00, '2026-09-02', 'Maandelijks sparen'), -- overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
        (3, 2, NULL, 4,     150.00, '2026-09-02', 'Maandelijks sparen'), -- overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
        (1, 1, NULL, 5,     450.00, '2026-09-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
        (3, 2, NULL, 5,     450.00, '2026-09-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
        (5, 1, 3,    NULL,  650.00, '2026-09-03', 'Huur appartement'), -- uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
        (1, 1, 6,    NULL,   15.99, '2026-09-05', 'Netflix'), -- uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
        (1, 1, 10,   NULL,   29.90, '2026-09-05', 'Basic-Fit'), -- uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
        (5, 1, 2,    NULL,   84.35, '2026-09-06', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 84,35 in 'Boodschappen' op Gezamenlijke rekening
        (3, 2, NULL, 6,      50.00, '2026-09-06', 'Cash afhalen'), -- overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
        (3, 2, 4,    NULL,   42.10, '2026-09-08', 'Tanken'), -- uitgave van Jonas: € 42,10 in 'Vervoer' op Zichtrekening Jonas
        (5, 2, 12,   NULL,   32.50, '2026-09-10', 'Kattenvoer'), -- uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
        (1, 1, 5,    NULL,   38.50, '2026-09-12', 'Etentje met vrienden'), -- uitgave van Lotte: € 38,50 in 'Uitgaan' op Zichtrekening Lotte
        (5, 2, 2,    NULL,   67.80, '2026-09-13', 'Delhaize'), -- uitgave van Jonas: € 67,80 in 'Boodschappen' op Gezamenlijke rekening
        (1, 1, 9,    NULL,  220.00, '2026-09-15', 'Studentenjob weekend'), -- inkomst van Lotte: € 220,00 in 'Studentenjob' op Zichtrekening Lotte
        (3, 2, 11,   NULL,   59.99, '2026-09-18', 'Nieuwe game'), -- uitgave van Jonas: € 59,99 in 'Gaming' op Zichtrekening Jonas
        (3, 2, 5,    NULL,   27.00, '2026-09-19', 'Cinema'), -- uitgave van Jonas: € 27,00 in 'Uitgaan' op Zichtrekening Jonas
        (5, 1, 2,    NULL,   91.20, '2026-09-20', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 91,20 in 'Boodschappen' op Gezamenlijke rekening
        (1, 1, 7,    NULL,   12.40, '2026-09-24', 'Apotheek'), -- uitgave van Lotte: € 12,40 in 'Gezondheid' op Zichtrekening Lotte
        (6, 2, 5,    NULL,   18.50, '2026-09-26', 'Bowling'), -- uitgave van Jonas: € 18,50 in 'Uitgaan' op Portemonnee Jonas
        (1, 1, 8,    NULL,   39.95, '2026-09-27', 'T-shirts'), -- uitgave van Lotte: € 39,95 in 'Kleding' op Zichtrekening Lotte
        (5, 2, 7,    NULL,    9.80, '2026-09-29', 'Pleisters en paracetamol'), -- uitgave van Jonas: € 9,80 in 'Gezondheid' op Gezamenlijke rekening

        -- ===== Oktober =====
        (1, 1, 1,    NULL, 1650.00, '2026-10-01', 'Loon oktober'), -- inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
        (3, 2, 1,    NULL, 1480.00, '2026-10-01', 'Loon oktober'), -- inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
        (1, 1, 4,    NULL,   49.00, '2026-10-01', 'NMBS-abonnement'), -- uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
        (1, 1, NULL, 2,     200.00, '2026-10-02', 'Maandelijks sparen'), -- overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
        (3, 2, NULL, 4,     150.00, '2026-10-02', 'Maandelijks sparen'), -- overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
        (1, 1, NULL, 5,     450.00, '2026-10-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
        (3, 2, NULL, 5,     450.00, '2026-10-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
        (5, 1, 3,    NULL,  650.00, '2026-10-03', 'Huur appartement'), -- uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
        (5, 2, 2,    NULL,   78.65, '2026-10-04', 'Aldi'), -- uitgave van Jonas: € 78,65 in 'Boodschappen' op Gezamenlijke rekening
        (1, 1, 6,    NULL,   15.99, '2026-10-05', 'Netflix'), -- uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
        (1, 1, 10,   NULL,   29.90, '2026-10-05', 'Basic-Fit'), -- uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
        (3, 2, NULL, 6,      50.00, '2026-10-06', 'Cash afhalen'), -- overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
        (3, 2, 4,    NULL,   39.80, '2026-10-07', 'Tanken'), -- uitgave van Jonas: € 39,80 in 'Vervoer' op Zichtrekening Jonas
        (5, 2, 12,   NULL,   32.50, '2026-10-10', 'Kattenvoer'), -- uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
        (5, 1, 2,    NULL,   88.10, '2026-10-11', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 88,10 in 'Boodschappen' op Gezamenlijke rekening
        (6, 2, 5,    NULL,   24.00, '2026-10-12', 'Café met vrienden'), -- uitgave van Jonas: € 24,00 in 'Uitgaan' op Portemonnee Jonas
        (1, 1, 7,    NULL,   35.00, '2026-10-14', 'Tandarts (remgeld)'), -- uitgave van Lotte: € 35,00 in 'Gezondheid' op Zichtrekening Lotte
        (1, 1, 9,    NULL,  180.00, '2026-10-15', 'Studentenjob weekend'), -- inkomst van Lotte: € 180,00 in 'Studentenjob' op Zichtrekening Lotte
        (1, 1, 5,    NULL,   54.00, '2026-10-17', 'Verjaardagsfeestje'), -- uitgave van Lotte: € 54,00 in 'Uitgaan' op Zichtrekening Lotte
        (5, 2, 2,    NULL,   59.40, '2026-10-18', 'Delhaize'), -- uitgave van Jonas: € 59,40 in 'Boodschappen' op Gezamenlijke rekening
        (3, 2, 6,    NULL,   10.99, '2026-10-20', 'Spotify'), -- uitgave van Jonas: € 10,99 in 'Abonnementen' op Zichtrekening Jonas
        (1, 1, 8,    NULL,   69.95, '2026-10-21', 'Winterjas'), -- uitgave van Lotte: € 69,95 in 'Kleding' op Zichtrekening Lotte
        (3, 2, 5,    NULL,   45.00, '2026-10-24', 'Concert'), -- uitgave van Jonas: € 45,00 in 'Uitgaan' op Zichtrekening Jonas
        (5, 1, 2,    NULL,   73.25, '2026-10-25', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 73,25 in 'Boodschappen' op Gezamenlijke rekening

        -- ===== November =====
        (1, 1, 1,    NULL, 1650.00, '2026-11-01', 'Loon november'), -- inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
        (3, 2, 1,    NULL, 1480.00, '2026-11-01', 'Loon november'), -- inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
        (1, 1, 4,    NULL,   49.00, '2026-11-01', 'NMBS-abonnement'), -- uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
        (1, 1, NULL, 2,     200.00, '2026-11-02', 'Maandelijks sparen'), -- overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
        (3, 2, NULL, 4,     150.00, '2026-11-02', 'Maandelijks sparen'), -- overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
        (1, 1, NULL, 5,     450.00, '2026-11-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
        (3, 2, NULL, 5,     450.00, '2026-11-02', 'Bijdrage gezamenlijke rekening'), -- overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
        (5, 1, 3,    NULL,  650.00, '2026-11-03', 'Huur appartement'), -- uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
        (1, 1, 6,    NULL,   15.99, '2026-11-05', 'Netflix'), -- uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
        (1, 1, 10,   NULL,   29.90, '2026-11-05', 'Basic-Fit'), -- uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
        (3, 2, 4,    NULL,   38.50, '2026-11-06', 'Tanken'), -- uitgave van Jonas: € 38,50 in 'Vervoer' op Zichtrekening Jonas
        (3, 2, NULL, 6,      50.00, '2026-11-06', 'Cash afhalen'), -- overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
        (5, 1, 2,    NULL,   82.40, '2026-11-07', 'Colruyt weekboodschappen'), -- uitgave van Lotte: € 82,40 in 'Boodschappen' op Gezamenlijke rekening
        (3, 2, 5,    NULL,   35.00, '2026-11-07', 'Quizavond'), -- uitgave van Jonas: € 35,00 in 'Uitgaan' op Zichtrekening Jonas
        (1, 1, 5,    NULL,   42.00, '2026-11-08', 'Bowling'), -- uitgave van Lotte: € 42,00 in 'Uitgaan' op Zichtrekening Lotte
        (6, 2, 2,    NULL,   12.40, '2026-11-09', 'Bakker'), -- uitgave van Jonas: € 12,40 in 'Boodschappen' op Portemonnee Jonas
        (5, 2, 12,   NULL,   32.50, '2026-11-10', 'Kattenvoer'), -- uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
        (5, 2, 2,    NULL,   76.30, '2026-11-14', 'Delhaize'), -- uitgave van Jonas: € 76,30 in 'Boodschappen' op Gezamenlijke rekening
        (1, 1, 9,    NULL,  240.00, '2026-11-15', 'Studentenjob weekend'), -- inkomst van Lotte: € 240,00 in 'Studentenjob' op Zichtrekening Lotte
        (3, 2, 4,    NULL,   41.20, '2026-11-20', 'Tanken'), -- uitgave van Jonas: € 41,20 in 'Vervoer' op Zichtrekening Jonas
        (3, 2, 6,    NULL,   10.99, '2026-11-20', 'Spotify'), -- uitgave van Jonas: € 10,99 in 'Abonnementen' op Zichtrekening Jonas
        (5, 1, 2,    NULL,   47.15, '2026-11-21', 'Colruyt'), -- uitgave van Lotte: € 47,15 in 'Boodschappen' op Gezamenlijke rekening
        (3, 2, 5,    NULL,   32.50, '2026-11-21', 'Cinema en snacks'), -- uitgave van Jonas: € 32,50 in 'Uitgaan' op Zichtrekening Jonas
        (1, 1, 5,    NULL,   18.50, '2026-11-22', 'Café'), -- uitgave van Lotte: € 18,50 in 'Uitgaan' op Zichtrekening Lotte
        (5, 2, 7,    NULL,   14.20, '2026-11-24', 'Apotheek'), -- uitgave van Jonas: € 14,20 in 'Gezondheid' op Gezamenlijke rekening
        (1, 1, 8,    NULL,   94.99, '2026-11-27', 'Sneakers'), -- uitgave van Lotte: € 94,99 in 'Kleding' op Zichtrekening Lotte
        (3, 2, 11,   NULL,   59.99, '2026-11-28', 'Nieuwe game'); -- uitgave van Jonas: € 59,99 in 'Gaming' op Zichtrekening Jonas (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 25 budgetten voor september, oktober en november 2026
    -- Een budget is persoonlijk: het telt wat de gebruiker zelf betaalde,
    -- op al zijn/haar rekeningen (ook de gedeelde en de portemonnee).
    --
    -- Verwachte status (uitgegeven / limiet):
    --   SEPTEMBER
    --   Lotte  Boodschappen 175.55 / 150 = 117 % -> overschreden
    --   Lotte  Uitgaan       38.50 / 100 =  39 % -> ok
    --   Lotte  Fitness       29.90 /  30 = 99.7 % -> opgelet
    --   Lotte  Kleding       39.95 /  80 =  50 % -> ok
    --   Jonas  Boodschappen  67.80 / 120 =  57 % -> ok
    --   Jonas  Uitgaan       45.50 /  60 =  76 % -> ok
    --   Jonas  Gaming        59.99 /  65 =  92 % -> opgelet
    --   Jonas  Vervoer       42.10 / 120 =  35 % -> ok
    --   OKTOBER
    --   Lotte  Boodschappen 161.35 / 150 = 108 % -> overschreden
    --   Lotte  Uitgaan       54.00 / 100 =  54 % -> ok
    --   Lotte  Fitness       29.90 /  30 = 99.7 % -> opgelet
    --   Lotte  Kleding       69.95 /  80 =  87 % -> opgelet
    --   Jonas  Boodschappen 138.05 / 120 = 115 % -> overschreden
    --   Jonas  Uitgaan       69.00 /  60 = 115 % -> overschreden
    --   Jonas  Gaming         0.00 /  65 =   0 % -> ok   (geen uitgaven: alleen zichtbaar met LEFT JOIN)
    --   Jonas  Vervoer       39.80 / 120 =  33 % -> ok
    --   NOVEMBER
    --   Lotte  Boodschappen 129.55 / 150 =  86 % -> opgelet
    --   Lotte  Uitgaan       60.50 / 100 =  61 % -> ok
    --   Lotte  Fitness       29.90 /  30 = 99.7 % -> opgelet
    --   Lotte  Kleding       94.99 /  80 = 119 % -> overschreden
    --   Lotte  Gezondheid     0.00 /  40 =   0 % -> ok   (geen uitgaven: alleen zichtbaar met LEFT JOIN)
    --   Jonas  Boodschappen  88.70 / 120 =  74 % -> ok
    --   Jonas  Uitgaan       67.50 /  60 = 113 % -> overschreden
    --   Jonas  Gaming        59.99 /  65 =  92 % -> opgelet
    --   Jonas  Vervoer       79.70 / 120 =  66 % -> ok
    -- ---------------------------------------------------------------------
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) VALUES -- budgetten toevoegen: gebruiker, categorie, maand (eerste dag) en limiet
        -- september
        (1, 2,  '2026-09-01', 150.00), -- budget van Lotte voor 'Boodschappen' in september 2026: € 150,00
        (1, 5,  '2026-09-01', 100.00), -- budget van Lotte voor 'Uitgaan' in september 2026: € 100,00
        (1, 10, '2026-09-01',  30.00), -- budget van Lotte voor 'Fitness' in september 2026: € 30,00
        (1, 8,  '2026-09-01',  80.00), -- budget van Lotte voor 'Kleding' in september 2026: € 80,00
        (2, 2,  '2026-09-01', 120.00), -- budget van Jonas voor 'Boodschappen' in september 2026: € 120,00
        (2, 5,  '2026-09-01',  60.00), -- budget van Jonas voor 'Uitgaan' in september 2026: € 60,00
        (2, 11, '2026-09-01',  65.00), -- budget van Jonas voor 'Gaming' in september 2026: € 65,00
        (2, 4,  '2026-09-01', 120.00), -- budget van Jonas voor 'Vervoer' in september 2026: € 120,00
        -- oktober
        (1, 2,  '2026-10-01', 150.00), -- budget van Lotte voor 'Boodschappen' in oktober 2026: € 150,00
        (1, 5,  '2026-10-01', 100.00), -- budget van Lotte voor 'Uitgaan' in oktober 2026: € 100,00
        (1, 10, '2026-10-01',  30.00), -- budget van Lotte voor 'Fitness' in oktober 2026: € 30,00
        (1, 8,  '2026-10-01',  80.00), -- budget van Lotte voor 'Kleding' in oktober 2026: € 80,00
        (2, 2,  '2026-10-01', 120.00), -- budget van Jonas voor 'Boodschappen' in oktober 2026: € 120,00
        (2, 5,  '2026-10-01',  60.00), -- budget van Jonas voor 'Uitgaan' in oktober 2026: € 60,00
        (2, 11, '2026-10-01',  65.00), -- budget van Jonas voor 'Gaming' in oktober 2026: € 65,00
        (2, 4,  '2026-10-01', 120.00), -- budget van Jonas voor 'Vervoer' in oktober 2026: € 120,00
        -- november
        (1, 2,  '2026-11-01', 150.00), -- budget van Lotte voor 'Boodschappen' in november 2026: € 150,00
        (1, 5,  '2026-11-01', 100.00), -- budget van Lotte voor 'Uitgaan' in november 2026: € 100,00
        (1, 10, '2026-11-01',  30.00), -- budget van Lotte voor 'Fitness' in november 2026: € 30,00
        (1, 8,  '2026-11-01',  80.00), -- budget van Lotte voor 'Kleding' in november 2026: € 80,00
        (1, 7,  '2026-11-01',  40.00), -- budget van Lotte voor 'Gezondheid' in november 2026: € 40,00
        (2, 2,  '2026-11-01', 120.00), -- budget van Jonas voor 'Boodschappen' in november 2026: € 120,00
        (2, 5,  '2026-11-01',  60.00), -- budget van Jonas voor 'Uitgaan' in november 2026: € 60,00
        (2, 11, '2026-11-01',  65.00), -- budget van Jonas voor 'Gaming' in november 2026: € 65,00
        (2, 4,  '2026-11-01', 120.00); -- budget van Jonas voor 'Vervoer' in november 2026: € 120,00 (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 5 spaardoelen, elk gekoppeld aan de spaarrekening waarop het geld staat
    -- Verwachte status in query 7: op schema, achterstand en gehaald
    -- ---------------------------------------------------------------------
    INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline, aangemaakt_op) VALUES -- spaardoelen toevoegen: gebruiker, rekening, naam, doelbedrag, deadline en vast aanmaaktijdstip
        (1, 2, 'Citytrip Barcelona', 900.00,  '2027-04-30', '2026-08-01 09:00:00+00'), -- id 1: 'Citytrip Barcelona' van Lotte, € 900,00 tegen 2027-04-30 op Spaarrekening Lotte -> op schema
        (1, 2, 'Nieuwe laptop',      1200.00, '2027-08-31', '2026-08-01 09:00:00+00'), -- id 2: 'Nieuwe laptop' van Lotte, € 1.200,00 tegen 2027-08-31 op Spaarrekening Lotte -> op schema
        (2, 4, 'Rijbewijs',          1500.00, '2026-10-31', '2026-08-01 09:00:00+00'), -- id 3: 'Rijbewijs' van Jonas, € 1.500,00 tegen 2026-10-31 op Spaarrekening Jonas -> achterstand (deadline voorbij)
        (2, 4, 'Nieuwe fiets',        400.00, '2026-12-31', '2026-08-01 09:00:00+00'), -- id 4: 'Nieuwe fiets' van Jonas, € 400,00 tegen 2026-12-31 op Spaarrekening Jonas -> gehaald
        (1, 2, 'Noodfonds',          2000.00, '2027-12-31', '2026-08-01 09:00:00+00'); -- id 5: 'Noodfonds' van Lotte, € 2.000,00 tegen 2027-12-31 op Spaarrekening Lotte -> nog geen stortingen (LEFT JOIN) (laatste rij: ; sluit de INSERT af)


    -- ---------------------------------------------------------------------
    -- 12 stortingen: reserveren een deel van het saldo van de spaarrekening
    -- Gereserveerd: spaar Lotte 350 + 400 = 750 · spaar Jonas 750 + 400 = 1150
    -- ---------------------------------------------------------------------
    INSERT INTO spaardoel_stortingen (spaardoel_id, bedrag, datum) VALUES -- stortingen toevoegen: spaardoel, bedrag en datum
        (1, 100.00, '2026-09-05'), -- storting van € 100,00 voor 'Citytrip Barcelona' op 2026-09-05
        (1, 100.00, '2026-10-05'), -- storting van € 100,00 voor 'Citytrip Barcelona' op 2026-10-05
        (1, 100.00, '2026-11-05'), -- storting van € 100,00 voor 'Citytrip Barcelona' op 2026-11-05
        (1,  50.00, '2026-11-20'), -- storting van € 50,00 voor 'Citytrip Barcelona' op 2026-11-20
        (2, 150.00, '2026-09-10'), -- storting van € 150,00 voor 'Nieuwe laptop' op 2026-09-10
        (2, 150.00, '2026-10-10'), -- storting van € 150,00 voor 'Nieuwe laptop' op 2026-10-10
        (2, 100.00, '2026-11-10'), -- storting van € 100,00 voor 'Nieuwe laptop' op 2026-11-10
        (3, 300.00, '2026-08-15'), -- storting van € 300,00 voor 'Rijbewijs' op 2026-08-15
        (3, 250.00, '2026-09-15'), -- storting van € 250,00 voor 'Rijbewijs' op 2026-09-15
        (3, 200.00, '2026-10-15'), -- storting van € 200,00 voor 'Rijbewijs' op 2026-10-15
        (4, 200.00, '2026-08-20'), -- storting van € 200,00 voor 'Nieuwe fiets' op 2026-08-20
        (4, 200.00, '2026-10-20'); -- storting van € 200,00 voor 'Nieuwe fiets' op 2026-10-20 (laatste rij: ; sluit de INSERT af)
END; -- einde van de functie
$herstel$; -- einde van de functiecode

GRANT EXECUTE ON FUNCTION herstel_testdata() TO anon; -- anon mag de functie oproepen (POST /rest/v1/rpc/herstel_testdata)

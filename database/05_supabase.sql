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
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;


-- ---------------------------------------------------------------------
-- 2. Row Level Security: Supabase raadt aan om RLS aan te zetten op elke
--    tabel die via de API bereikbaar is. Met RLS aan geldt alleen wat een
--    policy toelaat. Omdat aanmelden gesimuleerd is, laat één policy per
--    tabel alles toe voor anon.
-- ---------------------------------------------------------------------
DO $$
DECLARE
    tabel text;
BEGIN
    FOREACH tabel IN ARRAY ARRAY[
        'gebruikers', 'rekeningen', 'rekening_leden', 'categorieen', 'inactieve_categorieen',
        'transacties', 'budgetten', 'spaardoelen', 'spaardoel_stortingen'
    ] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tabel);
        EXECUTE format('DROP POLICY IF EXISTS testdata_anon ON %I', tabel);
        EXECUTE format('CREATE POLICY testdata_anon ON %I FOR ALL TO anon USING (true) WITH CHECK (true)', tabel);
    END LOOP;
END $$;


-- ---------------------------------------------------------------------
-- 3. Functie voor de knop "Testdata herstellen" in de app.
--    De frontend roept ze op via POST /rest/v1/rpc/herstel_testdata.
--    De inhoud is dezelfde als 02_testdata.sql (gegenereerd uit dat script).
--    SECURITY DEFINER: de functie draait met de rechten van haar eigenaar,
--    zodat anon de tabellen mag leegmaken via deze functie, maar niet rechtstreeks.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION herstel_testdata() RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $herstel$
BEGIN
    TRUNCATE gebruikers, rekeningen, rekening_leden, categorieen, inactieve_categorieen,
             transacties, budgetten, spaardoelen, spaardoel_stortingen
    RESTART IDENTITY CASCADE;


    -- ---------------------------------------------------------------------
    -- 2 gebruikers (een koppel)
    -- ---------------------------------------------------------------------
    INSERT INTO gebruikers (naam, email, rol, aangemaakt_op) VALUES
        ('Lotte Peeters', 'lotte@voorbeeld.be', 'beheerder', '2026-08-01 09:00:00+00'),   -- id 1
        ('Jonas Maes',    'jonas@voorbeeld.be', 'gebruiker', '2026-08-01 09:00:00+00');   -- id 2


    -- ---------------------------------------------------------------------
    -- 6 rekeningen: per persoon een zicht- en spaarrekening, 1 gedeelde
    -- zichtrekening en 1 cash-"rekening" (portemonnee)
    -- ---------------------------------------------------------------------
    INSERT INTO rekeningen (naam, type, beginsaldo, aangemaakt_op) VALUES
        ('Zichtrekening Lotte',   'zicht',  850.00, '2026-08-01 09:00:00+00'),   -- id 1
        ('Spaarrekening Lotte',   'spaar', 2500.00, '2026-08-01 09:00:00+00'),   -- id 2
        ('Zichtrekening Jonas',   'zicht',  620.00, '2026-08-01 09:00:00+00'),   -- id 3
        ('Spaarrekening Jonas',   'spaar', 1200.00, '2026-08-01 09:00:00+00'),   -- id 4
        ('Gezamenlijke rekening', 'zicht',  400.00, '2026-08-01 09:00:00+00'),   -- id 5
        ('Portemonnee Jonas',     'cash',    60.00, '2026-08-01 09:00:00+00');   -- id 6


    -- ---------------------------------------------------------------------
    -- Wie heeft toegang tot welke rekening, met welke rol
    -- ---------------------------------------------------------------------
    INSERT INTO rekening_leden (rekening_id, gebruiker_id, rol) VALUES
        (1, 1, 'eigenaar'),
        (2, 1, 'eigenaar'),
        (2, 2, 'lezer'),      -- Jonas mag de spaarrekening van Lotte alleen bekijken
        (3, 2, 'eigenaar'),
        (4, 2, 'eigenaar'),
        (5, 1, 'eigenaar'),
        (5, 2, 'bewerker'),   -- Jonas mag transacties op de gedeelde rekening beheren
        (6, 2, 'eigenaar');


    -- ---------------------------------------------------------------------
    -- 12 categorieën: 8 standaard (gebruiker_id NULL) en 4 eigen
    -- ---------------------------------------------------------------------
    INSERT INTO categorieen (gebruiker_id, naam, type, kleur) VALUES
        (NULL, 'Loon',          'inkomst', '#22C55E'),   -- id 1
        (NULL, 'Boodschappen',  'uitgave', '#F59E0B'),   -- id 2
        (NULL, 'Wonen',         'uitgave', '#3B82F6'),   -- id 3
        (NULL, 'Vervoer',       'uitgave', '#8B5CF6'),   -- id 4
        (NULL, 'Uitgaan',       'uitgave', '#EC4899'),   -- id 5
        (NULL, 'Abonnementen',  'uitgave', '#14B8A6'),   -- id 6
        (NULL, 'Gezondheid',    'uitgave', '#EF4444'),   -- id 7
        (NULL, 'Kleding',       'uitgave', '#F97316'),   -- id 8
        (1,    'Studentenjob',  'inkomst', '#84CC16'),   -- id 9  (eigen, Lotte)
        (1,    'Fitness',       'uitgave', '#06B6D4'),   -- id 10 (eigen, Lotte)
        (2,    'Gaming',        'uitgave', '#A855F7'),   -- id 11 (eigen, Jonas)
        (2,    'Huisdier',      'uitgave', '#EAB308');   -- id 12 (eigen, Jonas)


    -- ---------------------------------------------------------------------
    -- Jonas heeft 2 standaardcategorieën uitgezet: ze verdwijnen uit zijn
    -- keuzelijsten. Wonen gebruikt hij nooit; Kleding heeft nog 1 oude
    -- transactie, die gewoon zichtbaar blijft.
    -- ---------------------------------------------------------------------
    INSERT INTO inactieve_categorieen (gebruiker_id, categorie_id) VALUES
        (2, 3),   -- Jonas: Wonen
        (2, 8);   -- Jonas: Kleding


    -- ---------------------------------------------------------------------
    -- 96 transacties over augustus, september, oktober en november 2026
    -- Rekeningen:  1 zicht Lotte · 2 spaar Lotte · 3 zicht Jonas · 4 spaar Jonas
    --              5 gedeeld · 6 portemonnee Jonas (cash)
    -- Overboeking: categorie_id NULL + naar_rekening_id ingevuld
    -- ---------------------------------------------------------------------
    INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, datum, omschrijving) VALUES
        -- ===== Augustus =====
        (1, 1, 1,    NULL, 1650.00, '2026-08-01', 'Loon augustus'),
        (3, 2, 1,    NULL, 1480.00, '2026-08-01', 'Loon augustus'),
        (1, 1, 4,    NULL,   49.00, '2026-08-01', 'NMBS-abonnement'),
        (1, 1, NULL, 2,     200.00, '2026-08-02', 'Maandelijks sparen'),
        (3, 2, NULL, 4,     150.00, '2026-08-02', 'Maandelijks sparen'),
        (1, 1, NULL, 5,     450.00, '2026-08-02', 'Bijdrage gezamenlijke rekening'),
        (3, 2, NULL, 5,     450.00, '2026-08-02', 'Bijdrage gezamenlijke rekening'),
        (5, 1, 3,    NULL,  650.00, '2026-08-03', 'Huur appartement'),
        (1, 1, 6,    NULL,   15.99, '2026-08-05', 'Netflix'),
        (1, 1, 10,   NULL,   29.90, '2026-08-05', 'Basic-Fit'),
        (3, 2, NULL, 6,      50.00, '2026-08-06', 'Cash afhalen'),
        (5, 1, 2,    NULL,   79.60, '2026-08-08', 'Colruyt weekboodschappen'),
        (5, 2, 12,   NULL,   32.50, '2026-08-10', 'Kattenvoer'),
        (3, 2, 4,    NULL,   44.30, '2026-08-11', 'Tanken'),
        (6, 2, 5,    NULL,   22.00, '2026-08-14', 'Frietjes en drankje'),
        (1, 1, 9,    NULL,  310.00, '2026-08-15', 'Studentenjob zomer'),
        (5, 2, 2,    NULL,   64.90, '2026-08-16', 'Delhaize'),
        (1, 1, 5,    NULL,   85.00, '2026-08-22', 'Festivalticket'),
        (5, 1, 2,    NULL,   93.75, '2026-08-23', 'Colruyt weekboodschappen'),
        (3, 2, 8,    NULL,   49.99, '2026-08-25', 'Zomerjas'),
        (5, 2, 7,    NULL,   18.60, '2026-08-28', 'Apotheek'),

        -- ===== September =====
        (1, 1, 1,    NULL, 1650.00, '2026-09-01', 'Loon september'),
        (3, 2, 1,    NULL, 1480.00, '2026-09-01', 'Loon september'),
        (1, 1, 4,    NULL,   49.00, '2026-09-01', 'NMBS-abonnement'),
        (1, 1, NULL, 2,     200.00, '2026-09-02', 'Maandelijks sparen'),
        (3, 2, NULL, 4,     150.00, '2026-09-02', 'Maandelijks sparen'),
        (1, 1, NULL, 5,     450.00, '2026-09-02', 'Bijdrage gezamenlijke rekening'),
        (3, 2, NULL, 5,     450.00, '2026-09-02', 'Bijdrage gezamenlijke rekening'),
        (5, 1, 3,    NULL,  650.00, '2026-09-03', 'Huur appartement'),
        (1, 1, 6,    NULL,   15.99, '2026-09-05', 'Netflix'),
        (1, 1, 10,   NULL,   29.90, '2026-09-05', 'Basic-Fit'),
        (5, 1, 2,    NULL,   84.35, '2026-09-06', 'Colruyt weekboodschappen'),
        (3, 2, NULL, 6,      50.00, '2026-09-06', 'Cash afhalen'),
        (3, 2, 4,    NULL,   42.10, '2026-09-08', 'Tanken'),
        (5, 2, 12,   NULL,   32.50, '2026-09-10', 'Kattenvoer'),
        (1, 1, 5,    NULL,   38.50, '2026-09-12', 'Etentje met vrienden'),
        (5, 2, 2,    NULL,   67.80, '2026-09-13', 'Delhaize'),
        (1, 1, 9,    NULL,  220.00, '2026-09-15', 'Studentenjob weekend'),
        (3, 2, 11,   NULL,   59.99, '2026-09-18', 'Nieuwe game'),
        (3, 2, 5,    NULL,   27.00, '2026-09-19', 'Cinema'),
        (5, 1, 2,    NULL,   91.20, '2026-09-20', 'Colruyt weekboodschappen'),
        (1, 1, 7,    NULL,   12.40, '2026-09-24', 'Apotheek'),
        (6, 2, 5,    NULL,   18.50, '2026-09-26', 'Bowling'),
        (1, 1, 8,    NULL,   39.95, '2026-09-27', 'T-shirts'),
        (5, 2, 7,    NULL,    9.80, '2026-09-29', 'Pleisters en paracetamol'),

        -- ===== Oktober =====
        (1, 1, 1,    NULL, 1650.00, '2026-10-01', 'Loon oktober'),
        (3, 2, 1,    NULL, 1480.00, '2026-10-01', 'Loon oktober'),
        (1, 1, 4,    NULL,   49.00, '2026-10-01', 'NMBS-abonnement'),
        (1, 1, NULL, 2,     200.00, '2026-10-02', 'Maandelijks sparen'),
        (3, 2, NULL, 4,     150.00, '2026-10-02', 'Maandelijks sparen'),
        (1, 1, NULL, 5,     450.00, '2026-10-02', 'Bijdrage gezamenlijke rekening'),
        (3, 2, NULL, 5,     450.00, '2026-10-02', 'Bijdrage gezamenlijke rekening'),
        (5, 1, 3,    NULL,  650.00, '2026-10-03', 'Huur appartement'),
        (5, 2, 2,    NULL,   78.65, '2026-10-04', 'Aldi'),
        (1, 1, 6,    NULL,   15.99, '2026-10-05', 'Netflix'),
        (1, 1, 10,   NULL,   29.90, '2026-10-05', 'Basic-Fit'),
        (3, 2, NULL, 6,      50.00, '2026-10-06', 'Cash afhalen'),
        (3, 2, 4,    NULL,   39.80, '2026-10-07', 'Tanken'),
        (5, 2, 12,   NULL,   32.50, '2026-10-10', 'Kattenvoer'),
        (5, 1, 2,    NULL,   88.10, '2026-10-11', 'Colruyt weekboodschappen'),
        (6, 2, 5,    NULL,   24.00, '2026-10-12', 'Café met vrienden'),
        (1, 1, 7,    NULL,   35.00, '2026-10-14', 'Tandarts (remgeld)'),
        (1, 1, 9,    NULL,  180.00, '2026-10-15', 'Studentenjob weekend'),
        (1, 1, 5,    NULL,   54.00, '2026-10-17', 'Verjaardagsfeestje'),
        (5, 2, 2,    NULL,   59.40, '2026-10-18', 'Delhaize'),
        (3, 2, 6,    NULL,   10.99, '2026-10-20', 'Spotify'),
        (1, 1, 8,    NULL,   69.95, '2026-10-21', 'Winterjas'),
        (3, 2, 5,    NULL,   45.00, '2026-10-24', 'Concert'),
        (5, 1, 2,    NULL,   73.25, '2026-10-25', 'Colruyt weekboodschappen'),

        -- ===== November =====
        (1, 1, 1,    NULL, 1650.00, '2026-11-01', 'Loon november'),
        (3, 2, 1,    NULL, 1480.00, '2026-11-01', 'Loon november'),
        (1, 1, 4,    NULL,   49.00, '2026-11-01', 'NMBS-abonnement'),
        (1, 1, NULL, 2,     200.00, '2026-11-02', 'Maandelijks sparen'),
        (3, 2, NULL, 4,     150.00, '2026-11-02', 'Maandelijks sparen'),
        (1, 1, NULL, 5,     450.00, '2026-11-02', 'Bijdrage gezamenlijke rekening'),
        (3, 2, NULL, 5,     450.00, '2026-11-02', 'Bijdrage gezamenlijke rekening'),
        (5, 1, 3,    NULL,  650.00, '2026-11-03', 'Huur appartement'),
        (1, 1, 6,    NULL,   15.99, '2026-11-05', 'Netflix'),
        (1, 1, 10,   NULL,   29.90, '2026-11-05', 'Basic-Fit'),
        (3, 2, 4,    NULL,   38.50, '2026-11-06', 'Tanken'),
        (3, 2, NULL, 6,      50.00, '2026-11-06', 'Cash afhalen'),
        (5, 1, 2,    NULL,   82.40, '2026-11-07', 'Colruyt weekboodschappen'),
        (3, 2, 5,    NULL,   35.00, '2026-11-07', 'Quizavond'),
        (1, 1, 5,    NULL,   42.00, '2026-11-08', 'Bowling'),
        (6, 2, 2,    NULL,   12.40, '2026-11-09', 'Bakker'),
        (5, 2, 12,   NULL,   32.50, '2026-11-10', 'Kattenvoer'),
        (5, 2, 2,    NULL,   76.30, '2026-11-14', 'Delhaize'),
        (1, 1, 9,    NULL,  240.00, '2026-11-15', 'Studentenjob weekend'),
        (3, 2, 4,    NULL,   41.20, '2026-11-20', 'Tanken'),
        (3, 2, 6,    NULL,   10.99, '2026-11-20', 'Spotify'),
        (5, 1, 2,    NULL,   47.15, '2026-11-21', 'Colruyt'),
        (3, 2, 5,    NULL,   32.50, '2026-11-21', 'Cinema en snacks'),
        (1, 1, 5,    NULL,   18.50, '2026-11-22', 'Café'),
        (5, 2, 7,    NULL,   14.20, '2026-11-24', 'Apotheek'),
        (1, 1, 8,    NULL,   94.99, '2026-11-27', 'Sneakers'),
        (3, 2, 11,   NULL,   59.99, '2026-11-28', 'Nieuwe game');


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
    INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) VALUES
        -- september
        (1, 2,  '2026-09-01', 150.00),
        (1, 5,  '2026-09-01', 100.00),
        (1, 10, '2026-09-01',  30.00),
        (1, 8,  '2026-09-01',  80.00),
        (2, 2,  '2026-09-01', 120.00),
        (2, 5,  '2026-09-01',  60.00),
        (2, 11, '2026-09-01',  65.00),
        (2, 4,  '2026-09-01', 120.00),
        -- oktober
        (1, 2,  '2026-10-01', 150.00),
        (1, 5,  '2026-10-01', 100.00),
        (1, 10, '2026-10-01',  30.00),
        (1, 8,  '2026-10-01',  80.00),
        (2, 2,  '2026-10-01', 120.00),
        (2, 5,  '2026-10-01',  60.00),
        (2, 11, '2026-10-01',  65.00),
        (2, 4,  '2026-10-01', 120.00),
        -- november
        (1, 2,  '2026-11-01', 150.00),
        (1, 5,  '2026-11-01', 100.00),
        (1, 10, '2026-11-01',  30.00),
        (1, 8,  '2026-11-01',  80.00),
        (1, 7,  '2026-11-01',  40.00),
        (2, 2,  '2026-11-01', 120.00),
        (2, 5,  '2026-11-01',  60.00),
        (2, 11, '2026-11-01',  65.00),
        (2, 4,  '2026-11-01', 120.00);


    -- ---------------------------------------------------------------------
    -- 5 spaardoelen, elk gekoppeld aan de spaarrekening waarop het geld staat
    -- Verwachte status in query 7: op schema, achterstand en gehaald
    -- ---------------------------------------------------------------------
    INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline, aangemaakt_op) VALUES
        (1, 2, 'Citytrip Barcelona', 900.00,  '2027-04-30', '2026-08-01 09:00:00+00'),   -- id 1 spaar Lotte  -> op schema
        (1, 2, 'Nieuwe laptop',      1200.00, '2027-08-31', '2026-08-01 09:00:00+00'),   -- id 2 spaar Lotte  -> op schema
        (2, 4, 'Rijbewijs',          1500.00, '2026-10-31', '2026-08-01 09:00:00+00'),   -- id 3 spaar Jonas  -> achterstand (deadline voorbij)
        (2, 4, 'Nieuwe fiets',        400.00, '2026-12-31', '2026-08-01 09:00:00+00'),   -- id 4 spaar Jonas  -> gehaald
        (1, 2, 'Noodfonds',          2000.00, '2027-12-31', '2026-08-01 09:00:00+00');   -- id 5 spaar Lotte  -> nog geen stortingen (LEFT JOIN)


    -- ---------------------------------------------------------------------
    -- 12 stortingen: reserveren een deel van het saldo van de spaarrekening
    -- Gereserveerd: spaar Lotte 350 + 400 = 750 · spaar Jonas 750 + 400 = 1150
    -- ---------------------------------------------------------------------
    INSERT INTO spaardoel_stortingen (spaardoel_id, bedrag, datum) VALUES
        (1, 100.00, '2026-09-05'),
        (1, 100.00, '2026-10-05'),
        (1, 100.00, '2026-11-05'),
        (1,  50.00, '2026-11-20'),
        (2, 150.00, '2026-09-10'),
        (2, 150.00, '2026-10-10'),
        (2, 100.00, '2026-11-10'),
        (3, 300.00, '2026-08-15'),
        (3, 250.00, '2026-09-15'),
        (3, 200.00, '2026-10-15'),
        (4, 200.00, '2026-08-20'),
        (4, 200.00, '2026-10-20');
END;
$herstel$;

GRANT EXECUTE ON FUNCTION herstel_testdata() TO anon;

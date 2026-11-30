-- =====================================================================
-- 02_testdata.sql – fictieve testgegevens
-- Uitvoeren na 01_schema.sql:  psql -U postgres -d budgetplanner -f 02_testdata.sql
--
-- Alle namen, e-mailadressen en bedragen zijn verzonnen.
-- Het script maakt de tabellen eerst leeg en zet de id-tellers terug op 1,
-- zodat de id's hieronder altijd kloppen en je het opnieuw kan uitvoeren.
-- =====================================================================

TRUNCATE gebruikers, rekeningen, rekening_leden, categorieen, transacties,
         budgetten, spaardoelen, spaardoel_stortingen
RESTART IDENTITY CASCADE;


-- ---------------------------------------------------------------------
-- 2 gebruikers (een koppel)
-- ---------------------------------------------------------------------
INSERT INTO gebruikers (naam, email, rol) VALUES
    ('Lotte Peeters', 'lotte@voorbeeld.be', 'beheerder'),   -- id 1
    ('Jonas Maes',    'jonas@voorbeeld.be', 'gebruiker');   -- id 2


-- ---------------------------------------------------------------------
-- 5 rekeningen: per persoon een zicht- en spaarrekening + 1 gedeelde
-- ---------------------------------------------------------------------
INSERT INTO rekeningen (naam, type, beginsaldo) VALUES
    ('Zichtrekening Lotte',  'zicht',  850.00),   -- id 1
    ('Spaarrekening Lotte',  'spaar', 2500.00),   -- id 2
    ('Zichtrekening Jonas',  'zicht',  620.00),   -- id 3
    ('Spaarrekening Jonas',  'spaar', 1200.00),   -- id 4
    ('Gezamenlijke rekening','zicht',  400.00);   -- id 5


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
    (5, 2, 'bewerker');   -- Jonas mag transacties op de gedeelde rekening beheren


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
-- 63 transacties over september, oktober en november 2026
-- Rekeningen:  1 zicht Lotte · 2 spaar Lotte · 3 zicht Jonas · 4 spaar Jonas · 5 gedeeld
-- Overboeking: categorie_id NULL + naar_rekening_id ingevuld
-- ---------------------------------------------------------------------
INSERT INTO transacties (rekening_id, betaald_door, categorie_id, naar_rekening_id, bedrag, datum, omschrijving) VALUES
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
    (3, 2, 4,    NULL,   42.10, '2026-09-08', 'Tanken'),
    (5, 2, 12,   NULL,   32.50, '2026-09-10', 'Kattenvoer'),
    (1, 1, 5,    NULL,   38.50, '2026-09-12', 'Etentje met vrienden'),
    (5, 2, 2,    NULL,   67.80, '2026-09-13', 'Delhaize'),
    (1, 1, 9,    NULL,  220.00, '2026-09-15', 'Studentenjob weekend'),
    (3, 2, 11,   NULL,   59.99, '2026-09-18', 'Nieuwe game'),
    (3, 2, 5,    NULL,   27.00, '2026-09-19', 'Cinema'),
    (5, 1, 2,    NULL,   91.20, '2026-09-20', 'Colruyt weekboodschappen'),
    (1, 1, 7,    NULL,   12.40, '2026-09-24', 'Apotheek'),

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
    (3, 2, 4,    NULL,   39.80, '2026-10-07', 'Tanken'),
    (5, 2, 12,   NULL,   32.50, '2026-10-10', 'Kattenvoer'),
    (5, 1, 2,    NULL,   88.10, '2026-10-11', 'Colruyt weekboodschappen'),
    (1, 1, 9,    NULL,  180.00, '2026-10-15', 'Studentenjob weekend'),
    (1, 1, 5,    NULL,   54.00, '2026-10-17', 'Verjaardagsfeestje'),
    (5, 2, 2,    NULL,   59.40, '2026-10-18', 'Delhaize'),
    (1, 1, 8,    NULL,   69.95, '2026-10-21', 'Winterjas'),
    (3, 2, 5,    NULL,   45.00, '2026-10-24', 'Concert'),
    (5, 1, 2,    NULL,   73.25, '2026-10-25', 'Colruyt weekboodschappen'),

    -- ===== November (budgetten van deze maand: zie hieronder) =====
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
    (5, 1, 2,    NULL,   82.40, '2026-11-07', 'Colruyt weekboodschappen'),
    (3, 2, 5,    NULL,   35.00, '2026-11-07', 'Quizavond'),
    (1, 1, 5,    NULL,   42.00, '2026-11-08', 'Bowling'),
    (5, 2, 12,   NULL,   32.50, '2026-11-10', 'Kattenvoer'),
    (5, 2, 2,    NULL,   76.30, '2026-11-14', 'Delhaize'),
    (1, 1, 9,    NULL,  240.00, '2026-11-15', 'Studentenjob weekend'),
    (3, 2, 4,    NULL,   41.20, '2026-11-20', 'Tanken'),
    (5, 1, 2,    NULL,   47.15, '2026-11-21', 'Colruyt'),
    (3, 2, 5,    NULL,   32.50, '2026-11-21', 'Cinema en snacks'),
    (1, 1, 5,    NULL,   18.50, '2026-11-22', 'Café'),
    (1, 1, 8,    NULL,   94.99, '2026-11-27', 'Sneakers'),
    (3, 2, 11,   NULL,   59.99, '2026-11-28', 'Nieuwe game');


-- ---------------------------------------------------------------------
-- 8 budgetten voor november 2026 (persoonlijk: telt wat de gebruiker zelf betaalde)
-- Verwachte status:
--   Lotte  Boodschappen 129.55 / 150 = 86 %  -> opgelet
--   Lotte  Uitgaan       60.50 / 100 = 61 %  -> ok
--   Lotte  Fitness       29.90 /  30 = 99.7 % -> opgelet
--   Lotte  Kleding       94.99 /  80 = 119 % -> overschreden
--   Jonas  Boodschappen  76.30 / 120 = 64 %  -> ok
--   Jonas  Uitgaan       67.50 /  60 = 113 % -> overschreden
--   Jonas  Gaming        59.99 /  65 = 92 %  -> opgelet
--   Jonas  Vervoer       79.70 / 120 = 66 %  -> ok
-- ---------------------------------------------------------------------
INSERT INTO budgetten (gebruiker_id, categorie_id, maand, limiet) VALUES
    (1, 2,  '2026-11-01', 150.00),
    (1, 5,  '2026-11-01', 100.00),
    (1, 10, '2026-11-01',  30.00),
    (1, 8,  '2026-11-01',  80.00),
    (2, 2,  '2026-11-01', 120.00),
    (2, 5,  '2026-11-01',  60.00),
    (2, 11, '2026-11-01',  65.00),
    (2, 4,  '2026-11-01', 120.00);


-- ---------------------------------------------------------------------
-- 3 spaardoelen, elk gekoppeld aan de spaarrekening waarop het geld staat
-- ---------------------------------------------------------------------
INSERT INTO spaardoelen (gebruiker_id, rekening_id, naam, doelbedrag, deadline) VALUES
    (1, 2, 'Citytrip Barcelona', 900.00,  '2027-04-30'),   -- id 1 (spaar Lotte)
    (1, 2, 'Nieuwe laptop',      1200.00, '2027-08-31'),   -- id 2 (spaar Lotte)
    (2, 4, 'Rijbewijs',          1500.00, '2026-10-31');   -- id 3 (spaar Jonas, deadline voorbij -> achterstand)


-- ---------------------------------------------------------------------
-- 10 stortingen: reserveren een deel van het saldo van de spaarrekening
-- Gereserveerd: spaar Lotte 350 + 400 = 750 · spaar Jonas 750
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
    (3, 200.00, '2026-10-15');

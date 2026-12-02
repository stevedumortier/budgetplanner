-- =====================================================================
-- 01_schema.sql – tabellen, sleutels en integriteitsregels
-- Budgetplanner · Syntra West Full Stack Development
--
-- Uitvoeren:  psql -U postgres -d budgetplanner -f 01_schema.sql
-- Vereist PostgreSQL 15+ (UNIQUE NULLS NOT DISTINCT)
-- Het script mag opnieuw uitgevoerd worden: het verwijdert eerst alles.
-- =====================================================================

DROP TABLE IF EXISTS spaardoel_stortingen CASCADE; -- opruimen in omgekeerde volgorde: eerst de tabellen die naar andere verwijzen; CASCADE ruimt ook afhankelijke objecten op
DROP TABLE IF EXISTS spaardoelen          CASCADE; -- spaardoelen (verwijst naar gebruikers en rekeningen)
DROP TABLE IF EXISTS budgetten            CASCADE; -- budgetten (verwijst naar gebruikers en categorieën)
DROP TABLE IF EXISTS transacties          CASCADE; -- transacties (verwijst naar rekeningen, gebruikers en categorieën)
DROP TABLE IF EXISTS inactieve_categorieen CASCADE; -- uitgezette categorieën per gebruiker
DROP TABLE IF EXISTS categorieen          CASCADE; -- categorieën (verwijst naar gebruikers)
DROP TABLE IF EXISTS rekening_leden       CASCADE; -- koppeltabel gebruikers ↔ rekeningen
DROP TABLE IF EXISTS rekeningen           CASCADE; -- rekeningen
DROP TABLE IF EXISTS gebruikers           CASCADE; -- gebruikers als laatste: alle andere tabellen verwijzen ernaar


-- ---------------------------------------------------------------------
-- gebruikers: wie de app gebruikt (aanmelden is gesimuleerd)
-- ---------------------------------------------------------------------
CREATE TABLE gebruikers ( -- tabel met de gebruikers
    id            integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel; ALWAYS: je kan het niet zelf invullen
    naam          varchar(100) NOT NULL, -- naam, verplicht, maximaal 100 tekens
    email         varchar(255) NOT NULL UNIQUE, -- e-mailadres, verplicht en uniek: twee gebruikers kunnen niet hetzelfde adres hebben
    rol           varchar(20)  NOT NULL DEFAULT 'gebruiker' -- rol, standaard 'gebruiker'
                  CONSTRAINT chk_gebruiker_rol CHECK (rol IN ('gebruiker', 'beheerder')), -- alleen deze twee rollen zijn toegelaten
    aangemaakt_op timestamptz  NOT NULL DEFAULT now() -- tijdstip van aanmaken (met tijdzone), standaard nu
); -- einde gebruikers


-- ---------------------------------------------------------------------
-- rekeningen: zicht-, spaar- of cashrekening.
-- Het saldo wordt NIET bewaard maar berekend (3NF): beginsaldo + transacties.
-- ---------------------------------------------------------------------
CREATE TABLE rekeningen ( -- tabel met de rekeningen
    id            integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    naam          varchar(100)  NOT NULL, -- naam van de rekening, verplicht
    type          varchar(10)   NOT NULL -- soort rekening, verplicht
                  CONSTRAINT chk_rekening_type CHECK (type IN ('zicht', 'spaar', 'cash')), -- alleen zicht, spaar of cash
    beginsaldo    numeric(10,2) NOT NULL DEFAULT 0, -- saldo bij het aanmaken: exact getal met 2 decimalen (geen afrondingsfouten zoals bij float), standaard 0
    aangemaakt_op timestamptz   NOT NULL DEFAULT now(), -- tijdstip van aanmaken, standaard nu
    CONSTRAINT chk_rekening_beginsaldo CHECK (type = 'zicht' OR beginsaldo >= 0) -- spaar- en cashrekeningen mogen nooit negatief beginnen; alleen een zichtrekening mag in het rood
); -- einde rekeningen


-- ---------------------------------------------------------------------
-- rekening_leden: koppeltabel voor de veel-op-veel tussen gebruikers en rekeningen.
-- Samengestelde primaire sleutel: een gebruiker staat maar één keer per rekening.
-- ---------------------------------------------------------------------
CREATE TABLE rekening_leden ( -- wie toegang heeft tot welke rekening
    rekening_id  integer     NOT NULL REFERENCES rekeningen (id) ON DELETE CASCADE, -- vreemde sleutel naar de rekening; wordt de rekening verwijderd, dan verdwijnt ook dit lidmaatschap
    gebruiker_id integer     NOT NULL REFERENCES gebruikers (id) ON DELETE CASCADE, -- vreemde sleutel naar de gebruiker; idem bij verwijderen van de gebruiker
    rol          varchar(10) NOT NULL -- rechten van dit lid op de rekening
                 CONSTRAINT chk_lid_rol CHECK (rol IN ('eigenaar', 'bewerker', 'lezer')), -- eigenaar (alles), bewerker (transacties) of lezer (alleen kijken)
    PRIMARY KEY (rekening_id, gebruiker_id) -- samengestelde primaire sleutel: elke combinatie rekening + gebruiker maar één keer
); -- einde rekening_leden


-- ---------------------------------------------------------------------
-- categorieen: gebruiker_id NULL = standaardcategorie (beheerd door de beheerder).
-- NULLS NOT DISTINCT: ook twee standaardcategorieën met dezelfde naam zijn verboden.
-- ---------------------------------------------------------------------
CREATE TABLE categorieen ( -- tabel met de categorieën
    id           integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    gebruiker_id integer     REFERENCES gebruikers (id) ON DELETE CASCADE, -- eigenaar van een eigen categorie; NULL = standaardcategorie voor iedereen
    naam         varchar(50) NOT NULL, -- naam, verplicht
    type         varchar(10) NOT NULL -- soort categorie, verplicht
                 CONSTRAINT chk_categorie_type CHECK (type IN ('inkomst', 'uitgave')), -- een categorie is voor inkomsten of voor uitgaven
    kleur        char(7)     NOT NULL DEFAULT '#F59E0B' -- kleurcode, standaard amber
                 CONSTRAINT chk_categorie_kleur CHECK (kleur ~ '^#[0-9A-Fa-f]{6}$'), -- reguliere expressie: # gevolgd door precies 6 hexadecimale tekens
    CONSTRAINT uq_categorie_naam UNIQUE NULLS NOT DISTINCT (gebruiker_id, naam) -- een naam maar één keer per gebruiker; NULLS NOT DISTINCT telt NULL als gelijk, dus ook geen dubbele standaardcategorieën
); -- einde categorieen


-- ---------------------------------------------------------------------
-- inactieve_categorieen: categorieën die een gebruiker heeft uitgezet.
-- Een uitgezette categorie verschijnt niet meer in de keuzelijsten van die
-- gebruiker; bestaande transacties en budgetten blijven gewoon bestaan.
-- Per gebruiker, omdat standaardcategorieën door iedereen gedeeld worden.
-- Geen rij = actief (de standaard), dus nieuwe categorieën zijn meteen actief.
-- ---------------------------------------------------------------------
CREATE TABLE inactieve_categorieen ( -- welke gebruiker welke categorie heeft uitgezet
    gebruiker_id integer NOT NULL REFERENCES gebruikers (id)  ON DELETE CASCADE, -- de gebruiker die de categorie uitzette
    categorie_id integer NOT NULL REFERENCES categorieen (id) ON DELETE CASCADE, -- de uitgezette categorie
    PRIMARY KEY (gebruiker_id, categorie_id) -- elke combinatie maar één keer
); -- einde inactieve_categorieen


-- ---------------------------------------------------------------------
-- transacties: een inkomst, uitgave of overboeking.
--   * inkomst/uitgave: categorie_id ingevuld, naar_rekening_id leeg
--     (of het een inkomst of uitgave is, volgt uit het type van de categorie)
--   * overboeking:     naar_rekening_id ingevuld, categorie_id leeg
-- ---------------------------------------------------------------------
CREATE TABLE transacties ( -- tabel met alle geldbewegingen
    id               integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    rekening_id      integer       NOT NULL REFERENCES rekeningen  (id) ON DELETE CASCADE, -- de rekening waarop de transactie gebeurt (bij een overboeking: de rekening waar het geld vandaan komt)
    betaald_door     integer       NOT NULL REFERENCES gebruikers  (id) ON DELETE RESTRICT, -- wie de transactie deed; RESTRICT: een gebruiker met transacties kan niet verwijderd worden
    categorie_id     integer                REFERENCES categorieen (id) ON DELETE RESTRICT, -- categorie (bij inkomst/uitgave); RESTRICT: een gebruikte categorie kan niet verwijderd worden
    naar_rekening_id integer                REFERENCES rekeningen  (id) ON DELETE CASCADE, -- doelrekening (alleen bij een overboeking)
    bedrag           numeric(10,2) NOT NULL -- bedrag, altijd positief: de richting volgt uit de categorie of de overboeking
                     CONSTRAINT chk_transactie_bedrag CHECK (bedrag > 0), -- het bedrag moet groter zijn dan 0
    datum            date          NOT NULL DEFAULT current_date, -- datum, standaard vandaag
    omschrijving     varchar(200)  NOT NULL DEFAULT '', -- korte omschrijving, standaard leeg
    CONSTRAINT chk_transactie_soort -- óf een categorie, óf een doelrekening (nooit beide, nooit geen van beide):
        CHECK ((categorie_id IS NULL) <> (naar_rekening_id IS NULL)), -- precies één van de twee is leeg (<> = verschillend)
    CONSTRAINT chk_overboeking_andere_rekening -- een overboeking gaat altijd naar een andere rekening:
        CHECK (naar_rekening_id <> rekening_id) -- doel en bron verschillen (bij NULL is de controle onbekend en dus geslaagd)
); -- einde transacties


-- ---------------------------------------------------------------------
-- budgetten: persoonlijke maandlimiet per categorie.
-- maand = eerste dag van de maand, bv. 2026-11-01.
-- ---------------------------------------------------------------------
CREATE TABLE budgetten ( -- tabel met de budgetten
    id           integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    gebruiker_id integer       NOT NULL REFERENCES gebruikers  (id) ON DELETE CASCADE, -- van wie het budget is
    categorie_id integer       NOT NULL REFERENCES categorieen (id) ON DELETE CASCADE, -- voor welke categorie
    maand        date          NOT NULL -- de maand, bewaard als datum
                 CONSTRAINT chk_budget_eerste_dag CHECK (EXTRACT(DAY FROM maand) = 1), -- moet de eerste dag van de maand zijn
    limiet       numeric(10,2) NOT NULL -- het maximale bedrag voor die maand
                 CONSTRAINT chk_budget_limiet CHECK (limiet > 0), -- groter dan 0
    CONSTRAINT uq_budget UNIQUE (gebruiker_id, categorie_id, maand) -- per gebruiker maar één budget per categorie per maand
); -- einde budgetten


-- ---------------------------------------------------------------------
-- spaardoelen: het gespaarde bedrag wordt NIET bewaard (3NF),
-- het is de som van de stortingen.
-- rekening_id: op welke rekening het geld voor dit doel staat.
-- Stortingen reserveren een deel van het saldo van die rekening.
-- ---------------------------------------------------------------------
CREATE TABLE spaardoelen ( -- tabel met de spaardoelen
    id            integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    gebruiker_id  integer       NOT NULL REFERENCES gebruikers (id) ON DELETE CASCADE, -- van wie het doel is
    rekening_id   integer       NOT NULL REFERENCES rekeningen (id) ON DELETE CASCADE, -- op welke rekening het geld staat
    naam          varchar(100)  NOT NULL, -- naam van het doel, bv. 'Rijbewijs'
    doelbedrag    numeric(10,2) NOT NULL -- het bedrag dat je wil bereiken
                  CONSTRAINT chk_spaardoel_bedrag CHECK (doelbedrag > 0), -- groter dan 0
    deadline      date          NOT NULL, -- tegen wanneer het doel gehaald moet zijn
    aangemaakt_op timestamptz   NOT NULL DEFAULT now() -- tijdstip van aanmaken, standaard nu
); -- einde spaardoelen


-- ---------------------------------------------------------------------
-- spaardoel_stortingen: elke storting naar een spaardoel
-- ---------------------------------------------------------------------
CREATE TABLE spaardoel_stortingen ( -- tabel met de stortingen
    id           integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY, -- automatisch oplopend nummer, de primaire sleutel
    spaardoel_id integer       NOT NULL REFERENCES spaardoelen (id) ON DELETE CASCADE, -- het spaardoel; wordt het doel verwijderd, dan ook zijn stortingen
    bedrag       numeric(10,2) NOT NULL -- het gestorte bedrag
                 CONSTRAINT chk_storting_bedrag CHECK (bedrag > 0), -- groter dan 0
    datum        date          NOT NULL DEFAULT current_date -- datum van de storting, standaard vandaag
); -- einde spaardoel_stortingen


CREATE INDEX idx_transacties_rekening      ON transacties (rekening_id); -- indexen op vreemde sleutels die vaak in JOIN/WHERE gebruikt worden: transacties per rekening snel opzoeken
CREATE INDEX idx_transacties_naar_rekening ON transacties (naar_rekening_id); -- inkomende overboekingen per rekening
CREATE INDEX idx_transacties_categorie     ON transacties (categorie_id); -- transacties per categorie (budgetten, grafieken)
CREATE INDEX idx_transacties_betaald_door  ON transacties (betaald_door); -- transacties per gebruiker
CREATE INDEX idx_spaardoelen_rekening      ON spaardoelen (rekening_id); -- spaardoelen per rekening (gereserveerd geld)
CREATE INDEX idx_stortingen_spaardoel      ON spaardoel_stortingen (spaardoel_id); -- stortingen per spaardoel (gespaard bedrag)

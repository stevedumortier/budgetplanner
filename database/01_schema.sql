-- =====================================================================
-- 01_schema.sql – tabellen, sleutels en integriteitsregels
-- Budgetplanner · Syntra West Full Stack Development
--
-- Uitvoeren:  psql -U postgres -d budgetplanner -f 01_schema.sql
-- Vereist PostgreSQL 15+ (UNIQUE NULLS NOT DISTINCT)
-- Het script mag opnieuw uitgevoerd worden: het verwijdert eerst alles.
-- =====================================================================

-- Opruimen in omgekeerde volgorde (eerst de tabellen die naar andere verwijzen)
DROP TABLE IF EXISTS spaardoel_stortingen CASCADE;
DROP TABLE IF EXISTS spaardoelen          CASCADE;
DROP TABLE IF EXISTS budgetten            CASCADE;
DROP TABLE IF EXISTS transacties          CASCADE;
DROP TABLE IF EXISTS inactieve_categorieen CASCADE;
DROP TABLE IF EXISTS categorieen          CASCADE;
DROP TABLE IF EXISTS rekening_leden       CASCADE;
DROP TABLE IF EXISTS rekeningen           CASCADE;
DROP TABLE IF EXISTS gebruikers           CASCADE;


-- ---------------------------------------------------------------------
-- gebruikers: wie de app gebruikt (aanmelden is gesimuleerd)
-- ---------------------------------------------------------------------
CREATE TABLE gebruikers (
    id            integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    naam          varchar(100) NOT NULL,
    email         varchar(255) NOT NULL UNIQUE,
    rol           varchar(20)  NOT NULL DEFAULT 'gebruiker'
                  CONSTRAINT chk_gebruiker_rol CHECK (rol IN ('gebruiker', 'beheerder')),
    aangemaakt_op timestamptz  NOT NULL DEFAULT now()
);


-- ---------------------------------------------------------------------
-- rekeningen: zicht-, spaar- of cashrekening.
-- Het saldo wordt NIET bewaard maar berekend (3NF): beginsaldo + transacties.
-- ---------------------------------------------------------------------
CREATE TABLE rekeningen (
    id            integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    naam          varchar(100)  NOT NULL,
    type          varchar(10)   NOT NULL
                  CONSTRAINT chk_rekening_type CHECK (type IN ('zicht', 'spaar', 'cash')),
    beginsaldo    numeric(10,2) NOT NULL DEFAULT 0,
    aangemaakt_op timestamptz   NOT NULL DEFAULT now(),
    -- spaar- en cashrekeningen mogen nooit negatief beginnen
    CONSTRAINT chk_rekening_beginsaldo CHECK (type = 'zicht' OR beginsaldo >= 0)
);


-- ---------------------------------------------------------------------
-- rekening_leden: koppeltabel voor de veel-op-veel tussen gebruikers en rekeningen.
-- Samengestelde primaire sleutel: een gebruiker staat maar één keer per rekening.
-- ---------------------------------------------------------------------
CREATE TABLE rekening_leden (
    rekening_id  integer     NOT NULL REFERENCES rekeningen (id) ON DELETE CASCADE,
    gebruiker_id integer     NOT NULL REFERENCES gebruikers (id) ON DELETE CASCADE,
    rol          varchar(10) NOT NULL
                 CONSTRAINT chk_lid_rol CHECK (rol IN ('eigenaar', 'bewerker', 'lezer')),
    PRIMARY KEY (rekening_id, gebruiker_id)
);


-- ---------------------------------------------------------------------
-- categorieen: gebruiker_id NULL = standaardcategorie (beheerd door de beheerder).
-- NULLS NOT DISTINCT: ook twee standaardcategorieën met dezelfde naam zijn verboden.
-- ---------------------------------------------------------------------
CREATE TABLE categorieen (
    id           integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    gebruiker_id integer     REFERENCES gebruikers (id) ON DELETE CASCADE,
    naam         varchar(50) NOT NULL,
    type         varchar(10) NOT NULL
                 CONSTRAINT chk_categorie_type CHECK (type IN ('inkomst', 'uitgave')),
    kleur        char(7)     NOT NULL DEFAULT '#F59E0B'
                 CONSTRAINT chk_categorie_kleur CHECK (kleur ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT uq_categorie_naam UNIQUE NULLS NOT DISTINCT (gebruiker_id, naam)
);


-- ---------------------------------------------------------------------
-- inactieve_categorieen: categorieën die een gebruiker heeft uitgezet.
-- Een uitgezette categorie verschijnt niet meer in de keuzelijsten van die
-- gebruiker; bestaande transacties en budgetten blijven gewoon bestaan.
-- Per gebruiker, omdat standaardcategorieën door iedereen gedeeld worden.
-- Geen rij = actief (de standaard), dus nieuwe categorieën zijn meteen actief.
-- ---------------------------------------------------------------------
CREATE TABLE inactieve_categorieen (
    gebruiker_id integer NOT NULL REFERENCES gebruikers (id)  ON DELETE CASCADE,
    categorie_id integer NOT NULL REFERENCES categorieen (id) ON DELETE CASCADE,
    PRIMARY KEY (gebruiker_id, categorie_id)
);


-- ---------------------------------------------------------------------
-- transacties: een inkomst, uitgave of overboeking.
--   * inkomst/uitgave: categorie_id ingevuld, naar_rekening_id leeg
--     (of het een inkomst of uitgave is, volgt uit het type van de categorie)
--   * overboeking:     naar_rekening_id ingevuld, categorie_id leeg
-- ---------------------------------------------------------------------
CREATE TABLE transacties (
    id               integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rekening_id      integer       NOT NULL REFERENCES rekeningen  (id) ON DELETE CASCADE,
    betaald_door     integer       NOT NULL REFERENCES gebruikers  (id) ON DELETE RESTRICT,
    categorie_id     integer                REFERENCES categorieen (id) ON DELETE RESTRICT,
    naar_rekening_id integer                REFERENCES rekeningen  (id) ON DELETE CASCADE,
    bedrag           numeric(10,2) NOT NULL
                     CONSTRAINT chk_transactie_bedrag CHECK (bedrag > 0),
    datum            date          NOT NULL DEFAULT current_date,
    omschrijving     varchar(200)  NOT NULL DEFAULT '',
    -- óf een categorie, óf een doelrekening (nooit beide, nooit geen van beide)
    CONSTRAINT chk_transactie_soort
        CHECK ((categorie_id IS NULL) <> (naar_rekening_id IS NULL)),
    -- een overboeking gaat altijd naar een andere rekening
    CONSTRAINT chk_overboeking_andere_rekening
        CHECK (naar_rekening_id <> rekening_id)
);


-- ---------------------------------------------------------------------
-- budgetten: persoonlijke maandlimiet per categorie.
-- maand = eerste dag van de maand, bv. 2026-11-01.
-- ---------------------------------------------------------------------
CREATE TABLE budgetten (
    id           integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    gebruiker_id integer       NOT NULL REFERENCES gebruikers  (id) ON DELETE CASCADE,
    categorie_id integer       NOT NULL REFERENCES categorieen (id) ON DELETE CASCADE,
    maand        date          NOT NULL
                 CONSTRAINT chk_budget_eerste_dag CHECK (EXTRACT(DAY FROM maand) = 1),
    limiet       numeric(10,2) NOT NULL
                 CONSTRAINT chk_budget_limiet CHECK (limiet > 0),
    CONSTRAINT uq_budget UNIQUE (gebruiker_id, categorie_id, maand)
);


-- ---------------------------------------------------------------------
-- spaardoelen: het gespaarde bedrag wordt NIET bewaard (3NF),
-- het is de som van de stortingen.
-- rekening_id: op welke rekening het geld voor dit doel staat.
-- Stortingen reserveren een deel van het saldo van die rekening.
-- ---------------------------------------------------------------------
CREATE TABLE spaardoelen (
    id            integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    gebruiker_id  integer       NOT NULL REFERENCES gebruikers (id) ON DELETE CASCADE,
    rekening_id   integer       NOT NULL REFERENCES rekeningen (id) ON DELETE CASCADE,
    naam          varchar(100)  NOT NULL,
    doelbedrag    numeric(10,2) NOT NULL
                  CONSTRAINT chk_spaardoel_bedrag CHECK (doelbedrag > 0),
    deadline      date          NOT NULL,
    aangemaakt_op timestamptz   NOT NULL DEFAULT now()
);


-- ---------------------------------------------------------------------
-- spaardoel_stortingen: elke storting naar een spaardoel
-- ---------------------------------------------------------------------
CREATE TABLE spaardoel_stortingen (
    id           integer       GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spaardoel_id integer       NOT NULL REFERENCES spaardoelen (id) ON DELETE CASCADE,
    bedrag       numeric(10,2) NOT NULL
                 CONSTRAINT chk_storting_bedrag CHECK (bedrag > 0),
    datum        date          NOT NULL DEFAULT current_date
);


-- Indexen op vreemde sleutels die vaak in JOIN/WHERE gebruikt worden
CREATE INDEX idx_transacties_rekening      ON transacties (rekening_id);
CREATE INDEX idx_transacties_naar_rekening ON transacties (naar_rekening_id);
CREATE INDEX idx_transacties_categorie     ON transacties (categorie_id);
CREATE INDEX idx_transacties_betaald_door  ON transacties (betaald_door);
CREATE INDEX idx_spaardoelen_rekening      ON spaardoelen (rekening_id);
CREATE INDEX idx_stortingen_spaardoel      ON spaardoel_stortingen (spaardoel_id);

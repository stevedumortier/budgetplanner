# Budgetplanner

Gratis, Nederlandstalige budgetplanner voor jongvolwassenen. Duo-project Syntra West – Full Stack Development (Steve & Mathijs).

**Live:** https://centjes.netlify.app/

## Structuur

```
frontend/        Vite + TypeScript + Tailwind CSS (één HTML-pagina per scherm)
  src/models/      interfaces per tabel (zelfde velden als de database)
  src/opslag/      opslagklasse (online database via Supabase) en startdata voor de tests
  src/regels/      berekeningen en businessregels die een Result teruggeven
  src/validatie/   type guards voor de data uit de database en veldvalidatie
  src/ui/          lay-out, vensters, meldingen en herbruikbare onderdelen
  src/paginas/     code per scherm
database/        PostgreSQL-scripts en ERD
  01_schema.sql    tabellen, sleutels, integriteitsregels
  02_testdata.sql  fictieve testgegevens
  03_queries.sql   demo-query's
  04_tests.sql     databasetests
  05_supabase.sql  rechten, RLS en herstelfunctie voor de online database
  erd.md           ERD (Mermaid)
docs/            projectvoorstel, testrapport en documentatie
```

## Frontend lokaal draaien

De app haalt al haar gegevens uit een online PostgreSQL-database op [Supabase](https://supabase.com). Kopieer eerst `frontend/.env.example` naar `frontend/.env.local` en vul de URL en de publieke sleutel van het Supabase-project in (staat in `.gitignore`).

```bash
cd frontend
npm install
npm run dev        # lokale server met live herladen
npm run typecheck  # TypeScript-controle (vóór elke commit)
npm run build      # productieversie in frontend/dist
```

## Database initialiseren (PostgreSQL 15+)

**Online (Supabase, gebruikt door de app):** voer in de SQL Editor van Supabase na elkaar `01_schema.sql`, `02_testdata.sql` en `05_supabase.sql` uit.

**Lokaal (psql, voor de databasetests):**

```bash
createdb budgetplanner
psql -d budgetplanner -f database/01_schema.sql
psql -d budgetplanner -f database/02_testdata.sql
psql -d budgetplanner -f database/04_tests.sql
psql -d budgetplanner -f database/03_queries.sql
```

## Publicatie

Netlify bouwt automatisch vanaf `main` (instellingen in `netlify.toml`). Stel op Netlify de omgevingsvariabelen `VITE_SUPABASE_URL` en `VITE_SUPABASE_KEY` in (Site configuration → Environment variables) vóór de eerste deploy.

## Documentatie

- [Projectvoorstel](docs/projectvoorstel.md)
- [Technische documentatie](docs/technische-documentatie.md): technologiekeuzes, architectuur, gegevensmodel, installatie, database-initialisatie en publicatie
- [Kosten, problemen en bijdragen](docs/kosten-problemen-bijdragen.md): kostenoverzicht, problemen en oplossingen, beperkingen, individuele bijdragen en AI-gebruik
- [Testrapport](docs/testrapport.md)
- [ERD](database/erd.md)

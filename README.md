# Budgetplanner

Gratis, Nederlandstalige budgetplanner voor jongvolwassenen. Duo-project Syntra West – Full Stack Development (Steve & Mathijs).

## Structuur

```
frontend/        Vite + TypeScript + Tailwind CSS (één HTML-pagina per scherm)
  src/models/      interfaces en klassen per gegevenstype
  src/opslag/      opslagklasse (JSON in localStorage)
  src/regels/      businessregels die een Result teruggeven
  src/validatie/   type guards voor formulieren en localStorage
  src/paginas/     code per scherm
database/        PostgreSQL-scripts en ERD
  01_schema.sql    tabellen, sleutels, integriteitsregels
  02_testdata.sql  fictieve testgegevens
  03_queries.sql   demo-query's
  erd.md           ERD (Mermaid)
```

## Frontend lokaal draaien

```bash
cd frontend
npm install
npm run dev        # lokale server met live herladen
npm run typecheck  # TypeScript-controle (vóór elke commit)
npm run build      # productieversie in frontend/dist
```

## Database initialiseren (PostgreSQL 15+)

```bash
createdb budgetplanner
psql -d budgetplanner -f database/01_schema.sql
psql -d budgetplanner -f database/02_testdata.sql
psql -d budgetplanner -f database/03_queries.sql
```

## Publicatie

Netlify bouwt automatisch vanaf `main` (instellingen in `netlify.toml`).

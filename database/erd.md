# ERD – Budgetplanner

Negen tabellen in de derde normaalvorm. Afgeleide waarden (saldo van een rekening, gespaard bedrag van een spaardoel, type van een transactie) worden niet bewaard maar berekend.

```mermaid
erDiagram
    gebruikers {
        int id PK
        varchar naam
        varchar email UK
        varchar rol "gebruiker | beheerder"
        timestamptz aangemaakt_op
    }
    rekeningen {
        int id PK
        varchar naam
        varchar type "zicht | spaar | cash"
        numeric beginsaldo "default 0"
        timestamptz aangemaakt_op
    }
    rekening_leden {
        int rekening_id PK, FK
        int gebruiker_id PK, FK
        varchar rol "eigenaar | bewerker | lezer"
    }
    categorieen {
        int id PK
        int gebruiker_id FK "NULL = standaardcategorie"
        varchar naam "uniek per gebruiker"
        varchar type "inkomst | uitgave"
        varchar kleur
    }
    inactieve_categorieen {
        int gebruiker_id PK, FK
        int categorie_id PK, FK
    }
    transacties {
        int id PK
        int rekening_id FK
        int betaald_door FK
        int categorie_id FK "NULL bij overboeking"
        int naar_rekening_id FK "alleen bij overboeking"
        numeric bedrag "groter dan 0"
        date datum
        varchar omschrijving
    }
    budgetten {
        int id PK
        int gebruiker_id FK
        int categorie_id FK
        date maand "1e dag van de maand"
        numeric limiet "groter dan 0"
    }
    spaardoelen {
        int id PK
        int gebruiker_id FK
        int rekening_id FK "rekening waarop gespaard wordt"
        varchar naam
        numeric doelbedrag "groter dan 0"
        date deadline
        timestamptz aangemaakt_op
    }
    spaardoel_stortingen {
        int id PK
        int spaardoel_id FK
        numeric bedrag "groter dan 0"
        date datum
    }

    gebruikers   ||--o{ rekening_leden       : "heeft toegang via"
    rekeningen   ||--o{ rekening_leden       : "wordt gedeeld via"
    gebruikers   |o--o{ categorieen          : "maakt eigen"
    gebruikers   ||--o{ inactieve_categorieen : "zet uit"
    categorieen  ||--o{ inactieve_categorieen : "uitgezet door"
    gebruikers   ||--o{ transacties          : "betaalt"
    rekeningen   ||--o{ transacties          : "bevat"
    rekeningen   |o--o{ transacties          : "ontvangt overboeking"
    categorieen  |o--o{ transacties          : "categoriseert"
    gebruikers   ||--o{ budgetten            : "stelt in"
    categorieen  ||--o{ budgetten            : "begrensd door"
    gebruikers   ||--o{ spaardoelen          : "heeft"
    rekeningen   ||--o{ spaardoelen          : "reserveert geld voor"
    spaardoelen  ||--o{ spaardoel_stortingen : "krijgt"
```

## Relaties

| Relatie | Soort | Via |
|---|---|---|
| gebruikers – rekeningen | veel-op-veel | `rekening_leden` (met rol) |
| gebruikers – categorieën | 0/1-op-veel | `categorieen.gebruiker_id` (NULL = standaard) |
| gebruikers – uitgezette categorieën | veel-op-veel | `inactieve_categorieen` (geen rij = actief) |
| gebruikers – transacties | 1-op-veel | `transacties.betaald_door` |
| rekeningen – transacties | 1-op-veel | `transacties.rekening_id` |
| rekeningen – overboekingen | 0/1-op-veel | `transacties.naar_rekening_id` |
| categorieën – transacties | 0/1-op-veel | `transacties.categorie_id` (NULL bij overboeking) |
| gebruikers – budgetten, categorieën – budgetten | 1-op-veel | `budgetten.gebruiker_id`, `budgetten.categorie_id` |
| gebruikers – spaardoelen | 1-op-veel | `spaardoelen.gebruiker_id` |
| rekeningen – spaardoelen | 1-op-veel | `spaardoelen.rekening_id` (de rekening waarop het geld voor het doel staat) |
| spaardoelen – stortingen | 1-op-veel | `spaardoel_stortingen.spaardoel_id` |

## Spaardoelen en gereserveerd geld

Een spaardoel hoort bij één rekening (meestal een spaarrekening). Een storting verplaatst geen geld, maar **reserveert** een deel van het saldo van die rekening voor het doel.

- Gespaard voor een doel = som van zijn stortingen
- Gereserveerd op een rekening = som van alle stortingen van de spaardoelen op die rekening
- Vrij saldo = saldo − gereserveerd

Businessregel: een uitgave of overboeking die het saldo onder het gereserveerde bedrag brengt, geeft een waarschuwing ("je spreekt je spaardoel aan").

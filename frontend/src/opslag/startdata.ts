// Startdata: dezelfde fictieve gegevens als database/02_testdata.sql
// (gegenereerd uit dat script, zodat app en database dezelfde cijfers tonen).
import type { Data } from '../models/types' // type van de volledige dataset

export const startdata: Data = { // beginsituatie van de app; ook gebruikt door de tests
  gebruikers: [ // tabel gebruikers: twee testgebruikers: Lotte (beheerder) en Jonas (gebruiker)
    { id: 1, naam: "Lotte Peeters", email: "lotte@voorbeeld.be", rol: "beheerder", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Lotte Peeters, beheerder
    { id: 2, naam: "Jonas Maes", email: "jonas@voorbeeld.be", rol: "gebruiker", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Jonas Maes, gebruiker
  ], // einde gebruikers
  rekeningen: [ // tabel rekeningen: zicht-, spaar- en cashrekeningen; het huidige saldo wordt berekend
    { id: 1, naam: "Zichtrekening Lotte", type: "zicht", beginsaldo: 850.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // zichtrekening met beginsaldo € 850,00
    { id: 2, naam: "Spaarrekening Lotte", type: "spaar", beginsaldo: 2500.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // spaarrekening met beginsaldo € 2.500,00
    { id: 3, naam: "Zichtrekening Jonas", type: "zicht", beginsaldo: 620.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // zichtrekening met beginsaldo € 620,00
    { id: 4, naam: "Spaarrekening Jonas", type: "spaar", beginsaldo: 1200.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // spaarrekening met beginsaldo € 1.200,00
    { id: 5, naam: "Gezamenlijke rekening", type: "zicht", beginsaldo: 400.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // zichtrekening met beginsaldo € 400,00
    { id: 6, naam: "Portemonnee Jonas", type: "cash", beginsaldo: 60.0, aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // cashrekening met beginsaldo € 60,00
  ], // einde rekeningen
  rekening_leden: [ // tabel rekening_leden: wie toegang heeft tot welke rekening; rekening 2 en 5 worden gedeeld
    { rekening_id: 1, gebruiker_id: 1, rol: "eigenaar" }, // Lotte is eigenaar van Zichtrekening Lotte
    { rekening_id: 2, gebruiker_id: 1, rol: "eigenaar" }, // Lotte is eigenaar van Spaarrekening Lotte
    { rekening_id: 2, gebruiker_id: 2, rol: "lezer" }, // Jonas is lezer (alleen bekijken) van Spaarrekening Lotte
    { rekening_id: 3, gebruiker_id: 2, rol: "eigenaar" }, // Jonas is eigenaar van Zichtrekening Jonas
    { rekening_id: 4, gebruiker_id: 2, rol: "eigenaar" }, // Jonas is eigenaar van Spaarrekening Jonas
    { rekening_id: 5, gebruiker_id: 1, rol: "eigenaar" }, // Lotte is eigenaar van Gezamenlijke rekening
    { rekening_id: 5, gebruiker_id: 2, rol: "bewerker" }, // Jonas is bewerker (mag transacties toevoegen) van Gezamenlijke rekening
    { rekening_id: 6, gebruiker_id: 2, rol: "eigenaar" }, // Jonas is eigenaar van Portemonnee Jonas
  ], // einde rekening_leden
  categorieen: [ // tabel categorieen: gebruiker_id null = standaardcategorie, anders een eigen categorie
    { id: 1, gebruiker_id: null, naam: "Loon", type: "inkomst", kleur: "#22C55E" }, // standaardcategorie voor inkomsten
    { id: 2, gebruiker_id: null, naam: "Boodschappen", type: "uitgave", kleur: "#F59E0B" }, // standaardcategorie voor uitgaven
    { id: 3, gebruiker_id: null, naam: "Wonen", type: "uitgave", kleur: "#3B82F6" }, // standaardcategorie voor uitgaven
    { id: 4, gebruiker_id: null, naam: "Vervoer", type: "uitgave", kleur: "#8B5CF6" }, // standaardcategorie voor uitgaven
    { id: 5, gebruiker_id: null, naam: "Uitgaan", type: "uitgave", kleur: "#EC4899" }, // standaardcategorie voor uitgaven
    { id: 6, gebruiker_id: null, naam: "Abonnementen", type: "uitgave", kleur: "#14B8A6" }, // standaardcategorie voor uitgaven
    { id: 7, gebruiker_id: null, naam: "Gezondheid", type: "uitgave", kleur: "#EF4444" }, // standaardcategorie voor uitgaven
    { id: 8, gebruiker_id: null, naam: "Kleding", type: "uitgave", kleur: "#F97316" }, // standaardcategorie voor uitgaven
    { id: 9, gebruiker_id: 1, naam: "Studentenjob", type: "inkomst", kleur: "#84CC16" }, // eigen categorie van Lotte voor inkomsten
    { id: 10, gebruiker_id: 1, naam: "Fitness", type: "uitgave", kleur: "#06B6D4" }, // eigen categorie van Lotte voor uitgaven
    { id: 11, gebruiker_id: 2, naam: "Gaming", type: "uitgave", kleur: "#A855F7" }, // eigen categorie van Jonas voor uitgaven
    { id: 12, gebruiker_id: 2, naam: "Huisdier", type: "uitgave", kleur: "#EAB308" }, // eigen categorie van Jonas voor uitgaven
  ], // einde categorieen
  inactieve_categorieen: [ // tabel inactieve_categorieen: Jonas heeft 'Wonen' en 'Kleding' uitgezet
    { gebruiker_id: 2, categorie_id: 3 }, // Jonas heeft 'Wonen' uitgezet
    { gebruiker_id: 2, categorie_id: 8 }, // Jonas heeft 'Kleding' uitgezet
  ], // einde inactieve_categorieen
  transacties: [ // tabel transacties: inkomsten, uitgaven en overboekingen van augustus tot november 2026
    { id: 1, rekening_id: 1, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 1650.0, datum: "2026-08-01", omschrijving: "Loon augustus" }, // inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
    { id: 2, rekening_id: 3, betaald_door: 2, categorie_id: 1, naar_rekening_id: null, bedrag: 1480.0, datum: "2026-08-01", omschrijving: "Loon augustus" }, // inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
    { id: 3, rekening_id: 1, betaald_door: 1, categorie_id: 4, naar_rekening_id: null, bedrag: 49.0, datum: "2026-08-01", omschrijving: "NMBS-abonnement" }, // uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
    { id: 4, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 200.0, datum: "2026-08-02", omschrijving: "Maandelijks sparen" }, // overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
    { id: 5, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 4, bedrag: 150.0, datum: "2026-08-02", omschrijving: "Maandelijks sparen" }, // overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
    { id: 6, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-08-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
    { id: 7, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-08-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
    { id: 8, rekening_id: 5, betaald_door: 1, categorie_id: 3, naar_rekening_id: null, bedrag: 650.0, datum: "2026-08-03", omschrijving: "Huur appartement" }, // uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
    { id: 9, rekening_id: 1, betaald_door: 1, categorie_id: 6, naar_rekening_id: null, bedrag: 15.99, datum: "2026-08-05", omschrijving: "Netflix" }, // uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
    { id: 10, rekening_id: 1, betaald_door: 1, categorie_id: 10, naar_rekening_id: null, bedrag: 29.9, datum: "2026-08-05", omschrijving: "Basic-Fit" }, // uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
    { id: 11, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 6, bedrag: 50.0, datum: "2026-08-06", omschrijving: "Cash afhalen" }, // overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
    { id: 12, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 79.6, datum: "2026-08-08", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 79,60 in 'Boodschappen' op Gezamenlijke rekening
    { id: 13, rekening_id: 5, betaald_door: 2, categorie_id: 12, naar_rekening_id: null, bedrag: 32.5, datum: "2026-08-10", omschrijving: "Kattenvoer" }, // uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
    { id: 14, rekening_id: 3, betaald_door: 2, categorie_id: 4, naar_rekening_id: null, bedrag: 44.3, datum: "2026-08-11", omschrijving: "Tanken" }, // uitgave van Jonas: € 44,30 in 'Vervoer' op Zichtrekening Jonas
    { id: 15, rekening_id: 6, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 22.0, datum: "2026-08-14", omschrijving: "Frietjes en drankje" }, // uitgave van Jonas: € 22,00 in 'Uitgaan' op Portemonnee Jonas
    { id: 16, rekening_id: 1, betaald_door: 1, categorie_id: 9, naar_rekening_id: null, bedrag: 310.0, datum: "2026-08-15", omschrijving: "Studentenjob zomer" }, // inkomst van Lotte: € 310,00 in 'Studentenjob' op Zichtrekening Lotte
    { id: 17, rekening_id: 5, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 64.9, datum: "2026-08-16", omschrijving: "Delhaize" }, // uitgave van Jonas: € 64,90 in 'Boodschappen' op Gezamenlijke rekening
    { id: 18, rekening_id: 1, betaald_door: 1, categorie_id: 5, naar_rekening_id: null, bedrag: 85.0, datum: "2026-08-22", omschrijving: "Festivalticket" }, // uitgave van Lotte: € 85,00 in 'Uitgaan' op Zichtrekening Lotte
    { id: 19, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 93.75, datum: "2026-08-23", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 93,75 in 'Boodschappen' op Gezamenlijke rekening
    { id: 20, rekening_id: 3, betaald_door: 2, categorie_id: 8, naar_rekening_id: null, bedrag: 49.99, datum: "2026-08-25", omschrijving: "Zomerjas" }, // uitgave van Jonas: € 49,99 in 'Kleding' op Zichtrekening Jonas
    { id: 21, rekening_id: 5, betaald_door: 2, categorie_id: 7, naar_rekening_id: null, bedrag: 18.6, datum: "2026-08-28", omschrijving: "Apotheek" }, // uitgave van Jonas: € 18,60 in 'Gezondheid' op Gezamenlijke rekening
    { id: 22, rekening_id: 1, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 1650.0, datum: "2026-09-01", omschrijving: "Loon september" }, // inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
    { id: 23, rekening_id: 3, betaald_door: 2, categorie_id: 1, naar_rekening_id: null, bedrag: 1480.0, datum: "2026-09-01", omschrijving: "Loon september" }, // inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
    { id: 24, rekening_id: 1, betaald_door: 1, categorie_id: 4, naar_rekening_id: null, bedrag: 49.0, datum: "2026-09-01", omschrijving: "NMBS-abonnement" }, // uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
    { id: 25, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 200.0, datum: "2026-09-02", omschrijving: "Maandelijks sparen" }, // overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
    { id: 26, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 4, bedrag: 150.0, datum: "2026-09-02", omschrijving: "Maandelijks sparen" }, // overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
    { id: 27, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-09-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
    { id: 28, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-09-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
    { id: 29, rekening_id: 5, betaald_door: 1, categorie_id: 3, naar_rekening_id: null, bedrag: 650.0, datum: "2026-09-03", omschrijving: "Huur appartement" }, // uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
    { id: 30, rekening_id: 1, betaald_door: 1, categorie_id: 6, naar_rekening_id: null, bedrag: 15.99, datum: "2026-09-05", omschrijving: "Netflix" }, // uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
    { id: 31, rekening_id: 1, betaald_door: 1, categorie_id: 10, naar_rekening_id: null, bedrag: 29.9, datum: "2026-09-05", omschrijving: "Basic-Fit" }, // uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
    { id: 32, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 84.35, datum: "2026-09-06", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 84,35 in 'Boodschappen' op Gezamenlijke rekening
    { id: 33, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 6, bedrag: 50.0, datum: "2026-09-06", omschrijving: "Cash afhalen" }, // overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
    { id: 34, rekening_id: 3, betaald_door: 2, categorie_id: 4, naar_rekening_id: null, bedrag: 42.1, datum: "2026-09-08", omschrijving: "Tanken" }, // uitgave van Jonas: € 42,10 in 'Vervoer' op Zichtrekening Jonas
    { id: 35, rekening_id: 5, betaald_door: 2, categorie_id: 12, naar_rekening_id: null, bedrag: 32.5, datum: "2026-09-10", omschrijving: "Kattenvoer" }, // uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
    { id: 36, rekening_id: 1, betaald_door: 1, categorie_id: 5, naar_rekening_id: null, bedrag: 38.5, datum: "2026-09-12", omschrijving: "Etentje met vrienden" }, // uitgave van Lotte: € 38,50 in 'Uitgaan' op Zichtrekening Lotte
    { id: 37, rekening_id: 5, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 67.8, datum: "2026-09-13", omschrijving: "Delhaize" }, // uitgave van Jonas: € 67,80 in 'Boodschappen' op Gezamenlijke rekening
    { id: 38, rekening_id: 1, betaald_door: 1, categorie_id: 9, naar_rekening_id: null, bedrag: 220.0, datum: "2026-09-15", omschrijving: "Studentenjob weekend" }, // inkomst van Lotte: € 220,00 in 'Studentenjob' op Zichtrekening Lotte
    { id: 39, rekening_id: 3, betaald_door: 2, categorie_id: 11, naar_rekening_id: null, bedrag: 59.99, datum: "2026-09-18", omschrijving: "Nieuwe game" }, // uitgave van Jonas: € 59,99 in 'Gaming' op Zichtrekening Jonas
    { id: 40, rekening_id: 3, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 27.0, datum: "2026-09-19", omschrijving: "Cinema" }, // uitgave van Jonas: € 27,00 in 'Uitgaan' op Zichtrekening Jonas
    { id: 41, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 91.2, datum: "2026-09-20", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 91,20 in 'Boodschappen' op Gezamenlijke rekening
    { id: 42, rekening_id: 1, betaald_door: 1, categorie_id: 7, naar_rekening_id: null, bedrag: 12.4, datum: "2026-09-24", omschrijving: "Apotheek" }, // uitgave van Lotte: € 12,40 in 'Gezondheid' op Zichtrekening Lotte
    { id: 43, rekening_id: 6, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 18.5, datum: "2026-09-26", omschrijving: "Bowling" }, // uitgave van Jonas: € 18,50 in 'Uitgaan' op Portemonnee Jonas
    { id: 44, rekening_id: 1, betaald_door: 1, categorie_id: 8, naar_rekening_id: null, bedrag: 39.95, datum: "2026-09-27", omschrijving: "T-shirts" }, // uitgave van Lotte: € 39,95 in 'Kleding' op Zichtrekening Lotte
    { id: 45, rekening_id: 5, betaald_door: 2, categorie_id: 7, naar_rekening_id: null, bedrag: 9.8, datum: "2026-09-29", omschrijving: "Pleisters en paracetamol" }, // uitgave van Jonas: € 9,80 in 'Gezondheid' op Gezamenlijke rekening
    { id: 46, rekening_id: 1, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 1650.0, datum: "2026-10-01", omschrijving: "Loon oktober" }, // inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
    { id: 47, rekening_id: 3, betaald_door: 2, categorie_id: 1, naar_rekening_id: null, bedrag: 1480.0, datum: "2026-10-01", omschrijving: "Loon oktober" }, // inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
    { id: 48, rekening_id: 1, betaald_door: 1, categorie_id: 4, naar_rekening_id: null, bedrag: 49.0, datum: "2026-10-01", omschrijving: "NMBS-abonnement" }, // uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
    { id: 49, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 200.0, datum: "2026-10-02", omschrijving: "Maandelijks sparen" }, // overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
    { id: 50, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 4, bedrag: 150.0, datum: "2026-10-02", omschrijving: "Maandelijks sparen" }, // overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
    { id: 51, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-10-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
    { id: 52, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-10-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
    { id: 53, rekening_id: 5, betaald_door: 1, categorie_id: 3, naar_rekening_id: null, bedrag: 650.0, datum: "2026-10-03", omschrijving: "Huur appartement" }, // uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
    { id: 54, rekening_id: 5, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 78.65, datum: "2026-10-04", omschrijving: "Aldi" }, // uitgave van Jonas: € 78,65 in 'Boodschappen' op Gezamenlijke rekening
    { id: 55, rekening_id: 1, betaald_door: 1, categorie_id: 6, naar_rekening_id: null, bedrag: 15.99, datum: "2026-10-05", omschrijving: "Netflix" }, // uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
    { id: 56, rekening_id: 1, betaald_door: 1, categorie_id: 10, naar_rekening_id: null, bedrag: 29.9, datum: "2026-10-05", omschrijving: "Basic-Fit" }, // uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
    { id: 57, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 6, bedrag: 50.0, datum: "2026-10-06", omschrijving: "Cash afhalen" }, // overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
    { id: 58, rekening_id: 3, betaald_door: 2, categorie_id: 4, naar_rekening_id: null, bedrag: 39.8, datum: "2026-10-07", omschrijving: "Tanken" }, // uitgave van Jonas: € 39,80 in 'Vervoer' op Zichtrekening Jonas
    { id: 59, rekening_id: 5, betaald_door: 2, categorie_id: 12, naar_rekening_id: null, bedrag: 32.5, datum: "2026-10-10", omschrijving: "Kattenvoer" }, // uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
    { id: 60, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 88.1, datum: "2026-10-11", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 88,10 in 'Boodschappen' op Gezamenlijke rekening
    { id: 61, rekening_id: 6, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 24.0, datum: "2026-10-12", omschrijving: "Café met vrienden" }, // uitgave van Jonas: € 24,00 in 'Uitgaan' op Portemonnee Jonas
    { id: 62, rekening_id: 1, betaald_door: 1, categorie_id: 7, naar_rekening_id: null, bedrag: 35.0, datum: "2026-10-14", omschrijving: "Tandarts (remgeld)" }, // uitgave van Lotte: € 35,00 in 'Gezondheid' op Zichtrekening Lotte
    { id: 63, rekening_id: 1, betaald_door: 1, categorie_id: 9, naar_rekening_id: null, bedrag: 180.0, datum: "2026-10-15", omschrijving: "Studentenjob weekend" }, // inkomst van Lotte: € 180,00 in 'Studentenjob' op Zichtrekening Lotte
    { id: 64, rekening_id: 1, betaald_door: 1, categorie_id: 5, naar_rekening_id: null, bedrag: 54.0, datum: "2026-10-17", omschrijving: "Verjaardagsfeestje" }, // uitgave van Lotte: € 54,00 in 'Uitgaan' op Zichtrekening Lotte
    { id: 65, rekening_id: 5, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 59.4, datum: "2026-10-18", omschrijving: "Delhaize" }, // uitgave van Jonas: € 59,40 in 'Boodschappen' op Gezamenlijke rekening
    { id: 66, rekening_id: 3, betaald_door: 2, categorie_id: 6, naar_rekening_id: null, bedrag: 10.99, datum: "2026-10-20", omschrijving: "Spotify" }, // uitgave van Jonas: € 10,99 in 'Abonnementen' op Zichtrekening Jonas
    { id: 67, rekening_id: 1, betaald_door: 1, categorie_id: 8, naar_rekening_id: null, bedrag: 69.95, datum: "2026-10-21", omschrijving: "Winterjas" }, // uitgave van Lotte: € 69,95 in 'Kleding' op Zichtrekening Lotte
    { id: 68, rekening_id: 3, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 45.0, datum: "2026-10-24", omschrijving: "Concert" }, // uitgave van Jonas: € 45,00 in 'Uitgaan' op Zichtrekening Jonas
    { id: 69, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 73.25, datum: "2026-10-25", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 73,25 in 'Boodschappen' op Gezamenlijke rekening
    { id: 70, rekening_id: 1, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 1650.0, datum: "2026-11-01", omschrijving: "Loon november" }, // inkomst van Lotte: € 1.650,00 in 'Loon' op Zichtrekening Lotte
    { id: 71, rekening_id: 3, betaald_door: 2, categorie_id: 1, naar_rekening_id: null, bedrag: 1480.0, datum: "2026-11-01", omschrijving: "Loon november" }, // inkomst van Jonas: € 1.480,00 in 'Loon' op Zichtrekening Jonas
    { id: 72, rekening_id: 1, betaald_door: 1, categorie_id: 4, naar_rekening_id: null, bedrag: 49.0, datum: "2026-11-01", omschrijving: "NMBS-abonnement" }, // uitgave van Lotte: € 49,00 in 'Vervoer' op Zichtrekening Lotte
    { id: 73, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 200.0, datum: "2026-11-02", omschrijving: "Maandelijks sparen" }, // overboeking door Lotte: € 200,00 van Zichtrekening Lotte naar Spaarrekening Lotte
    { id: 74, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 4, bedrag: 150.0, datum: "2026-11-02", omschrijving: "Maandelijks sparen" }, // overboeking door Jonas: € 150,00 van Zichtrekening Jonas naar Spaarrekening Jonas
    { id: 75, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-11-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Lotte: € 450,00 van Zichtrekening Lotte naar Gezamenlijke rekening
    { id: 76, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 5, bedrag: 450.0, datum: "2026-11-02", omschrijving: "Bijdrage gezamenlijke rekening" }, // overboeking door Jonas: € 450,00 van Zichtrekening Jonas naar Gezamenlijke rekening
    { id: 77, rekening_id: 5, betaald_door: 1, categorie_id: 3, naar_rekening_id: null, bedrag: 650.0, datum: "2026-11-03", omschrijving: "Huur appartement" }, // uitgave van Lotte: € 650,00 in 'Wonen' op Gezamenlijke rekening
    { id: 78, rekening_id: 1, betaald_door: 1, categorie_id: 6, naar_rekening_id: null, bedrag: 15.99, datum: "2026-11-05", omschrijving: "Netflix" }, // uitgave van Lotte: € 15,99 in 'Abonnementen' op Zichtrekening Lotte
    { id: 79, rekening_id: 1, betaald_door: 1, categorie_id: 10, naar_rekening_id: null, bedrag: 29.9, datum: "2026-11-05", omschrijving: "Basic-Fit" }, // uitgave van Lotte: € 29,90 in 'Fitness' op Zichtrekening Lotte
    { id: 80, rekening_id: 3, betaald_door: 2, categorie_id: 4, naar_rekening_id: null, bedrag: 38.5, datum: "2026-11-06", omschrijving: "Tanken" }, // uitgave van Jonas: € 38,50 in 'Vervoer' op Zichtrekening Jonas
    { id: 81, rekening_id: 3, betaald_door: 2, categorie_id: null, naar_rekening_id: 6, bedrag: 50.0, datum: "2026-11-06", omschrijving: "Cash afhalen" }, // overboeking door Jonas: € 50,00 van Zichtrekening Jonas naar Portemonnee Jonas
    { id: 82, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 82.4, datum: "2026-11-07", omschrijving: "Colruyt weekboodschappen" }, // uitgave van Lotte: € 82,40 in 'Boodschappen' op Gezamenlijke rekening
    { id: 83, rekening_id: 3, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 35.0, datum: "2026-11-07", omschrijving: "Quizavond" }, // uitgave van Jonas: € 35,00 in 'Uitgaan' op Zichtrekening Jonas
    { id: 84, rekening_id: 1, betaald_door: 1, categorie_id: 5, naar_rekening_id: null, bedrag: 42.0, datum: "2026-11-08", omschrijving: "Bowling" }, // uitgave van Lotte: € 42,00 in 'Uitgaan' op Zichtrekening Lotte
    { id: 85, rekening_id: 6, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 12.4, datum: "2026-11-09", omschrijving: "Bakker" }, // uitgave van Jonas: € 12,40 in 'Boodschappen' op Portemonnee Jonas
    { id: 86, rekening_id: 5, betaald_door: 2, categorie_id: 12, naar_rekening_id: null, bedrag: 32.5, datum: "2026-11-10", omschrijving: "Kattenvoer" }, // uitgave van Jonas: € 32,50 in 'Huisdier' op Gezamenlijke rekening
    { id: 87, rekening_id: 5, betaald_door: 2, categorie_id: 2, naar_rekening_id: null, bedrag: 76.3, datum: "2026-11-14", omschrijving: "Delhaize" }, // uitgave van Jonas: € 76,30 in 'Boodschappen' op Gezamenlijke rekening
    { id: 88, rekening_id: 1, betaald_door: 1, categorie_id: 9, naar_rekening_id: null, bedrag: 240.0, datum: "2026-11-15", omschrijving: "Studentenjob weekend" }, // inkomst van Lotte: € 240,00 in 'Studentenjob' op Zichtrekening Lotte
    { id: 89, rekening_id: 3, betaald_door: 2, categorie_id: 4, naar_rekening_id: null, bedrag: 41.2, datum: "2026-11-20", omschrijving: "Tanken" }, // uitgave van Jonas: € 41,20 in 'Vervoer' op Zichtrekening Jonas
    { id: 90, rekening_id: 3, betaald_door: 2, categorie_id: 6, naar_rekening_id: null, bedrag: 10.99, datum: "2026-11-20", omschrijving: "Spotify" }, // uitgave van Jonas: € 10,99 in 'Abonnementen' op Zichtrekening Jonas
    { id: 91, rekening_id: 5, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 47.15, datum: "2026-11-21", omschrijving: "Colruyt" }, // uitgave van Lotte: € 47,15 in 'Boodschappen' op Gezamenlijke rekening
    { id: 92, rekening_id: 3, betaald_door: 2, categorie_id: 5, naar_rekening_id: null, bedrag: 32.5, datum: "2026-11-21", omschrijving: "Cinema en snacks" }, // uitgave van Jonas: € 32,50 in 'Uitgaan' op Zichtrekening Jonas
    { id: 93, rekening_id: 1, betaald_door: 1, categorie_id: 5, naar_rekening_id: null, bedrag: 18.5, datum: "2026-11-22", omschrijving: "Café" }, // uitgave van Lotte: € 18,50 in 'Uitgaan' op Zichtrekening Lotte
    { id: 94, rekening_id: 5, betaald_door: 2, categorie_id: 7, naar_rekening_id: null, bedrag: 14.2, datum: "2026-11-24", omschrijving: "Apotheek" }, // uitgave van Jonas: € 14,20 in 'Gezondheid' op Gezamenlijke rekening
    { id: 95, rekening_id: 1, betaald_door: 1, categorie_id: 8, naar_rekening_id: null, bedrag: 94.99, datum: "2026-11-27", omschrijving: "Sneakers" }, // uitgave van Lotte: € 94,99 in 'Kleding' op Zichtrekening Lotte
    { id: 96, rekening_id: 3, betaald_door: 2, categorie_id: 11, naar_rekening_id: null, bedrag: 59.99, datum: "2026-11-28", omschrijving: "Nieuwe game" }, // uitgave van Jonas: € 59,99 in 'Gaming' op Zichtrekening Jonas
  ], // einde transacties
  budgetten: [ // tabel budgetten: maandlimieten per gebruiker en categorie
    { id: 1, gebruiker_id: 1, categorie_id: 2, maand: "2026-09-01", limiet: 150.0 }, // Lotte: max. € 150,00 aan 'Boodschappen' in september 2026
    { id: 2, gebruiker_id: 1, categorie_id: 5, maand: "2026-09-01", limiet: 100.0 }, // Lotte: max. € 100,00 aan 'Uitgaan' in september 2026
    { id: 3, gebruiker_id: 1, categorie_id: 10, maand: "2026-09-01", limiet: 30.0 }, // Lotte: max. € 30,00 aan 'Fitness' in september 2026
    { id: 4, gebruiker_id: 1, categorie_id: 8, maand: "2026-09-01", limiet: 80.0 }, // Lotte: max. € 80,00 aan 'Kleding' in september 2026
    { id: 5, gebruiker_id: 2, categorie_id: 2, maand: "2026-09-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Boodschappen' in september 2026
    { id: 6, gebruiker_id: 2, categorie_id: 5, maand: "2026-09-01", limiet: 60.0 }, // Jonas: max. € 60,00 aan 'Uitgaan' in september 2026
    { id: 7, gebruiker_id: 2, categorie_id: 11, maand: "2026-09-01", limiet: 65.0 }, // Jonas: max. € 65,00 aan 'Gaming' in september 2026
    { id: 8, gebruiker_id: 2, categorie_id: 4, maand: "2026-09-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Vervoer' in september 2026
    { id: 9, gebruiker_id: 1, categorie_id: 2, maand: "2026-10-01", limiet: 150.0 }, // Lotte: max. € 150,00 aan 'Boodschappen' in oktober 2026
    { id: 10, gebruiker_id: 1, categorie_id: 5, maand: "2026-10-01", limiet: 100.0 }, // Lotte: max. € 100,00 aan 'Uitgaan' in oktober 2026
    { id: 11, gebruiker_id: 1, categorie_id: 10, maand: "2026-10-01", limiet: 30.0 }, // Lotte: max. € 30,00 aan 'Fitness' in oktober 2026
    { id: 12, gebruiker_id: 1, categorie_id: 8, maand: "2026-10-01", limiet: 80.0 }, // Lotte: max. € 80,00 aan 'Kleding' in oktober 2026
    { id: 13, gebruiker_id: 2, categorie_id: 2, maand: "2026-10-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Boodschappen' in oktober 2026
    { id: 14, gebruiker_id: 2, categorie_id: 5, maand: "2026-10-01", limiet: 60.0 }, // Jonas: max. € 60,00 aan 'Uitgaan' in oktober 2026
    { id: 15, gebruiker_id: 2, categorie_id: 11, maand: "2026-10-01", limiet: 65.0 }, // Jonas: max. € 65,00 aan 'Gaming' in oktober 2026
    { id: 16, gebruiker_id: 2, categorie_id: 4, maand: "2026-10-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Vervoer' in oktober 2026
    { id: 17, gebruiker_id: 1, categorie_id: 2, maand: "2026-11-01", limiet: 150.0 }, // Lotte: max. € 150,00 aan 'Boodschappen' in november 2026
    { id: 18, gebruiker_id: 1, categorie_id: 5, maand: "2026-11-01", limiet: 100.0 }, // Lotte: max. € 100,00 aan 'Uitgaan' in november 2026
    { id: 19, gebruiker_id: 1, categorie_id: 10, maand: "2026-11-01", limiet: 30.0 }, // Lotte: max. € 30,00 aan 'Fitness' in november 2026
    { id: 20, gebruiker_id: 1, categorie_id: 8, maand: "2026-11-01", limiet: 80.0 }, // Lotte: max. € 80,00 aan 'Kleding' in november 2026
    { id: 21, gebruiker_id: 1, categorie_id: 7, maand: "2026-11-01", limiet: 40.0 }, // Lotte: max. € 40,00 aan 'Gezondheid' in november 2026
    { id: 22, gebruiker_id: 2, categorie_id: 2, maand: "2026-11-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Boodschappen' in november 2026
    { id: 23, gebruiker_id: 2, categorie_id: 5, maand: "2026-11-01", limiet: 60.0 }, // Jonas: max. € 60,00 aan 'Uitgaan' in november 2026
    { id: 24, gebruiker_id: 2, categorie_id: 11, maand: "2026-11-01", limiet: 65.0 }, // Jonas: max. € 65,00 aan 'Gaming' in november 2026
    { id: 25, gebruiker_id: 2, categorie_id: 4, maand: "2026-11-01", limiet: 120.0 }, // Jonas: max. € 120,00 aan 'Vervoer' in november 2026
  ], // einde budgetten
  spaardoelen: [ // tabel spaardoelen: spaardoelen met hun rekening en deadline
    { id: 1, gebruiker_id: 1, rekening_id: 2, naam: "Citytrip Barcelona", doelbedrag: 900.0, deadline: "2027-04-30", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Lotte spaart € 900,00 tegen 2027-04-30 op Spaarrekening Lotte
    { id: 2, gebruiker_id: 1, rekening_id: 2, naam: "Nieuwe laptop", doelbedrag: 1200.0, deadline: "2027-08-31", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Lotte spaart € 1.200,00 tegen 2027-08-31 op Spaarrekening Lotte
    { id: 3, gebruiker_id: 2, rekening_id: 4, naam: "Rijbewijs", doelbedrag: 1500.0, deadline: "2026-10-31", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Jonas spaart € 1.500,00 tegen 2026-10-31 op Spaarrekening Jonas
    { id: 4, gebruiker_id: 2, rekening_id: 4, naam: "Nieuwe fiets", doelbedrag: 400.0, deadline: "2026-12-31", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Jonas spaart € 400,00 tegen 2026-12-31 op Spaarrekening Jonas
    { id: 5, gebruiker_id: 1, rekening_id: 2, naam: "Noodfonds", doelbedrag: 2000.0, deadline: "2027-12-31", aangemaakt_op: "2026-08-01T09:00:00.000Z" }, // Lotte spaart € 2.000,00 tegen 2027-12-31 op Spaarrekening Lotte
  ], // einde spaardoelen
  spaardoel_stortingen: [ // tabel spaardoel_stortingen: bedragen die aan de spaardoelen toegewezen zijn
    { id: 1, spaardoel_id: 1, bedrag: 100.0, datum: "2026-09-05" }, // € 100,00 naar spaardoel 'Citytrip Barcelona'
    { id: 2, spaardoel_id: 1, bedrag: 100.0, datum: "2026-10-05" }, // € 100,00 naar spaardoel 'Citytrip Barcelona'
    { id: 3, spaardoel_id: 1, bedrag: 100.0, datum: "2026-11-05" }, // € 100,00 naar spaardoel 'Citytrip Barcelona'
    { id: 4, spaardoel_id: 1, bedrag: 50.0, datum: "2026-11-20" }, // € 50,00 naar spaardoel 'Citytrip Barcelona'
    { id: 5, spaardoel_id: 2, bedrag: 150.0, datum: "2026-09-10" }, // € 150,00 naar spaardoel 'Nieuwe laptop'
    { id: 6, spaardoel_id: 2, bedrag: 150.0, datum: "2026-10-10" }, // € 150,00 naar spaardoel 'Nieuwe laptop'
    { id: 7, spaardoel_id: 2, bedrag: 100.0, datum: "2026-11-10" }, // € 100,00 naar spaardoel 'Nieuwe laptop'
    { id: 8, spaardoel_id: 3, bedrag: 300.0, datum: "2026-08-15" }, // € 300,00 naar spaardoel 'Rijbewijs'
    { id: 9, spaardoel_id: 3, bedrag: 250.0, datum: "2026-09-15" }, // € 250,00 naar spaardoel 'Rijbewijs'
    { id: 10, spaardoel_id: 3, bedrag: 200.0, datum: "2026-10-15" }, // € 200,00 naar spaardoel 'Rijbewijs'
    { id: 11, spaardoel_id: 4, bedrag: 200.0, datum: "2026-08-20" }, // € 200,00 naar spaardoel 'Nieuwe fiets'
    { id: 12, spaardoel_id: 4, bedrag: 200.0, datum: "2026-10-20" }, // € 200,00 naar spaardoel 'Nieuwe fiets'
  ], // einde spaardoel_stortingen
} // einde startdata

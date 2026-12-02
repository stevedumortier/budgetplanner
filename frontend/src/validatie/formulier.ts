// Validatie van formuliervelden. Elke functie geeft een Result terug:
// de gecontroleerde waarde, of een foutboodschap die zegt wat de gebruiker moet doen.
import { gelukt, mislukt, type Result } from '../models/types' // hulpfuncties om een geslaagd of mislukt resultaat te maken
import { vandaag } from '../regels/berekeningen' // datum van vandaag, om datums mee te vergelijken

export function verplichteTekst(waarde: string, wat: string, max = 100): Result<string> { // niet-lege tekst van maximaal `max` tekens
  const tekst = waarde.trim() // spaties vooraan en achteraan weghalen
  if (tekst === '') return mislukt(`Vul ${wat} in.`) // niets ingevuld
  if (tekst.length > max) return mislukt(`Gebruik maximaal ${max} tekens.`) // te lang
  return gelukt(tekst) // in orde: de opgeschoonde tekst teruggeven
} // einde verplichteTekst

export function bedrag(waarde: string, wat = 'een bedrag'): Result<number> { // bedrag > 0 met maximaal 2 decimalen; komma én punt zijn toegestaan ("12,50")
  const tekst = waarde.trim().replace(',', '.') // spaties weg en een komma wordt een punt
  if (tekst === '') return mislukt(`Vul ${wat} in.`) // niets ingevuld
  if (!/^\d+(\.\d{1,2})?$/.test(tekst)) { // alleen cijfers, eventueel gevolgd door een punt en 1 of 2 cijfers?
    return mislukt('Gebruik alleen cijfers, met maximaal 2 cijfers na de komma (bv. 12,50).') // nee: foutboodschap
  } // einde if
  const getal = Number(tekst) // tekst omzetten naar een getal
  if (getal <= 0) return mislukt('Het bedrag moet groter zijn dan 0.') // 0 is geen geldig bedrag
  if (getal > 99_999_999.99) return mislukt('Dat bedrag is te groot.') // past niet in de databasekolom NUMERIC(10,2)
  return gelukt(getal) // in orde: het getal teruggeven
} // einde bedrag

export function beginsaldo(waarde: string, type: string): Result<number> { // beginsaldo: mag 0 zijn, en negatief alleen bij een zichtrekening
  const tekst = waarde.trim().replace(',', '.') // spaties weg en een komma wordt een punt
  if (tekst === '') return gelukt(0) // niets ingevuld betekent 0
  if (!/^-?\d+(\.\d{1,2})?$/.test(tekst)) { // optioneel minteken, cijfers en maximaal 2 decimalen?
    return mislukt('Gebruik alleen cijfers, met maximaal 2 cijfers na de komma.') // nee: foutboodschap
  } // einde if
  const getal = Number(tekst) // tekst omzetten naar een getal
  if (getal < 0 && type !== 'zicht') return mislukt('Een spaar- of cashrekening kan niet negatief beginnen.') // negatief mag alleen bij een zichtrekening
  return gelukt(getal) // in orde: het getal teruggeven
} // einde beginsaldo

const isGeldigeDatum = (waarde: string): boolean => // juiste vorm 'YYYY-MM-DD' én een bestaande datum?
  /^\d{4}-\d{2}-\d{2}$/.test(waarde) && !Number.isNaN(new Date(waarde).getTime()) // vorm controleren en of de browser er een echte datum van kan maken

export function datumNietInToekomst(waarde: string): Result<string> { // transactiedatum: verplicht en niet in de toekomst
  if (!isGeldigeDatum(waarde)) return mislukt('Kies een datum.') // leeg of ongeldig
  if (waarde > vandaag()) return mislukt('Een transactie kan niet in de toekomst liggen. Kies vandaag of vroeger.') // 'YYYY-MM-DD' kan je als tekst vergelijken
  return gelukt(waarde) // in orde
} // einde datumNietInToekomst

export function deadlineInToekomst(waarde: string): Result<string> { // deadline van een spaardoel: verplicht en in de toekomst
  if (!isGeldigeDatum(waarde)) return mislukt('Kies een deadline.') // leeg of ongeldig
  if (waarde <= vandaag()) return mislukt('Kies een deadline in de toekomst.') // vandaag of vroeger is te vroeg
  return gelukt(waarde) // in orde
} // einde deadlineInToekomst

export function keuze(waarde: string, wat: string): Result<number> { // gekozen id uit een <select>; een lege waarde betekent dat er niets gekozen is
  const getal = Number(waarde) // de waarde van de keuzelijst als getal
  if (waarde === '' || !Number.isInteger(getal)) return mislukt(`Kies ${wat}.`) // niets gekozen of geen geheel getal
  return gelukt(getal) // in orde: het gekozen id
} // einde keuze

export function kleur(waarde: string): Result<string> { // hexkleur '#RRGGBB', bewaard in hoofdletters
  return /^#[0-9A-Fa-f]{6}$/.test(waarde) ? gelukt(waarde.toUpperCase()) : mislukt('Kies een kleur.') // # gevolgd door 6 hexcijfers: in hoofdletters teruggeven, anders fout
} // einde kleur

export function maand(waarde: string): Result<string> { // 'YYYY-MM' uit een maandveld, opgeslagen als eerste dag van de maand
  return /^\d{4}-\d{2}$/.test(waarde) ? gelukt(`${waarde}-01`) : mislukt('Kies een maand.') // geldige vorm: '-01' erachter plakken, anders fout
} // einde maand

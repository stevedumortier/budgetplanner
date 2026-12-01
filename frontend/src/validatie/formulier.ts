// Validatie van formuliervelden. Elke functie geeft een Result terug:
// de gecontroleerde waarde, of een foutboodschap die zegt wat de gebruiker moet doen.
import { gelukt, mislukt, type Result } from '../models/types'
import { vandaag } from '../regels/berekeningen'

/** Niet-lege tekst (spaties vooraan/achteraan worden weggehaald), maximaal `max` tekens. */
export function verplichteTekst(waarde: string, wat: string, max = 100): Result<string> {
  const tekst = waarde.trim()
  if (tekst === '') return mislukt(`Vul ${wat} in.`)
  if (tekst.length > max) return mislukt(`Gebruik maximaal ${max} tekens.`)
  return gelukt(tekst)
}

/** Bedrag > 0 met maximaal 2 decimalen. Komma én punt zijn toegestaan ("12,50"). */
export function bedrag(waarde: string, wat = 'een bedrag'): Result<number> {
  const tekst = waarde.trim().replace(',', '.')
  if (tekst === '') return mislukt(`Vul ${wat} in.`)
  if (!/^\d+(\.\d{1,2})?$/.test(tekst)) {
    return mislukt('Gebruik alleen cijfers, met maximaal 2 cijfers na de komma (bv. 12,50).')
  }
  const getal = Number(tekst)
  if (getal <= 0) return mislukt('Het bedrag moet groter zijn dan 0.')
  if (getal > 99_999_999.99) return mislukt('Dat bedrag is te groot.')
  return gelukt(getal)
}

/** Beginsaldo: mag 0 zijn, en negatief alleen bij een zichtrekening. */
export function beginsaldo(waarde: string, type: string): Result<number> {
  const tekst = waarde.trim().replace(',', '.')
  if (tekst === '') return gelukt(0)
  if (!/^-?\d+(\.\d{1,2})?$/.test(tekst)) {
    return mislukt('Gebruik alleen cijfers, met maximaal 2 cijfers na de komma.')
  }
  const getal = Number(tekst)
  if (getal < 0 && type !== 'zicht') return mislukt('Een spaar- of cashrekening kan niet negatief beginnen.')
  return gelukt(getal)
}

/** Juiste vorm 'YYYY-MM-DD' én een bestaande datum. */
const isGeldigeDatum = (waarde: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(waarde) && !Number.isNaN(new Date(waarde).getTime())

/** Transactiedatum: verplicht en niet in de toekomst. */
export function datumNietInToekomst(waarde: string): Result<string> {
  if (!isGeldigeDatum(waarde)) return mislukt('Kies een datum.')
  if (waarde > vandaag()) return mislukt('Een transactie kan niet in de toekomst liggen. Kies vandaag of vroeger.')
  return gelukt(waarde)
}

/** Deadline van een spaardoel: verplicht en in de toekomst. */
export function deadlineInToekomst(waarde: string): Result<string> {
  if (!isGeldigeDatum(waarde)) return mislukt('Kies een deadline.')
  if (waarde <= vandaag()) return mislukt('Kies een deadline in de toekomst.')
  return gelukt(waarde)
}

/** Gekozen id uit een <select>; een lege waarde betekent dat er niets gekozen is. */
export function keuze(waarde: string, wat: string): Result<number> {
  const getal = Number(waarde)
  if (waarde === '' || !Number.isInteger(getal)) return mislukt(`Kies ${wat}.`)
  return gelukt(getal)
}

/** Hexkleur '#RRGGBB', bewaard in hoofdletters. */
export function kleur(waarde: string): Result<string> {
  return /^#[0-9A-Fa-f]{6}$/.test(waarde) ? gelukt(waarde.toUpperCase()) : mislukt('Kies een kleur.')
}

/** 'YYYY-MM' uit een maandveld, opgeslagen als eerste dag van de maand. */
export function maand(waarde: string): Result<string> {
  return /^\d{4}-\d{2}$/.test(waarde) ? gelukt(`${waarde}-01`) : mislukt('Kies een maand.')
}

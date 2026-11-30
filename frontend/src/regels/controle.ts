// Businessregels die bij het opslaan gecontroleerd worden.
// Elke regel geeft een Result terug: gelukt (eventueel met waarschuwingen) of een foutboodschap.
import { gelukt, mislukt, type Data, type Result, type Transactie } from '../models/types'
import {
  budgetStatus, effectOpRekening, gereserveerd, magBewerken, maandVan, rolOp, rond, saldo, uitgegevenVoor,
} from './berekeningen'

export interface Waarschuwing {
  soort: 'budget-opgelet' | 'budget-overschreden' | 'spaardoel'
  tekst: string
}

/** Een transactie zonder id: zo komt ze uit het formulier. */
export type NieuweTransactie = Omit<Transactie, 'id'>

/**
 * Controleert een nieuwe of gewijzigde transactie tegen alle regels.
 * - Fout (opslaan geweigerd): geen rechten, verkeerde categorie, saldo onder nul (businessregel 2).
 * - Waarschuwing (bevestiging nodig): budget >= 80 % of > 100 % (businessregel 1),
 *   saldo onder het gereserveerde bedrag (businessregel "gereserveerd geld beschermen").
 */
export function controleerTransactie(
  nieuw: NieuweTransactie, data: Readonly<Data>, wijzigId: number | null = null,
): Result<Waarschuwing[]> {
  // Rechten: alleen eigenaar of bewerker mag transacties toevoegen of wijzigen
  if (!magBewerken(rolOp(nieuw.rekening_id, nieuw.betaald_door, data))) {
    return mislukt('Je mag op deze rekening geen transacties toevoegen. Vraag de eigenaar om je bewerker te maken.')
  }

  if (nieuw.naar_rekening_id !== null) {
    if (nieuw.naar_rekening_id === nieuw.rekening_id) return mislukt('Kies een andere rekening om naar over te boeken.')
    if (!magBewerken(rolOp(nieuw.naar_rekening_id, nieuw.betaald_door, data))) {
      return mislukt('Je mag alleen overboeken naar een rekening waar je eigenaar of bewerker van bent.')
    }
  } else {
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id)
    if (!categorie) return mislukt('Kies een categorie.')
    if (categorie.gebruiker_id !== null && categorie.gebruiker_id !== nieuw.betaald_door) {
      return mislukt('Deze categorie is van iemand anders. Kies een standaardcategorie of een eigen categorie.')
    }
  }

  // Data zoals ze NA het opslaan zou zijn (de oude versie van de transactie telt niet meer mee)
  const anderen = data.transacties.filter((t) => t.id !== wijzigId)
  const naOpslaan: Data = { ...data, transacties: [...anderen, { ...nieuw, id: -1 }] } as Data

  // Businessregel 2: saldobewaking – geen enkele rekening mag onder nul gaan door deze transactie
  const rekening = data.rekeningen.find((r) => r.id === nieuw.rekening_id)
  if (!rekening) return mislukt('Kies een rekening.')
  const effect = effectOpRekening({ ...nieuw, id: -1 }, rekening.id, naOpslaan)
  const nieuwSaldo = saldo(rekening, naOpslaan)
  if (effect < 0 && nieuwSaldo < 0) {
    const nu = saldo(rekening, { ...data, transacties: anderen } as Data)
    return mislukt(
      `Er staat maar ${euro(nu)} op ${rekening.naam}. Na deze transactie zou het saldo ${euro(nieuwSaldo)} zijn, en dat mag niet onder nul.`,
    )
  }

  const waarschuwingen: Waarschuwing[] = []

  // Gereserveerd geld beschermen
  const voorDoelen = gereserveerd(rekening.id, data)
  if (effect < 0 && voorDoelen > 0 && nieuwSaldo < voorDoelen) {
    waarschuwingen.push({
      soort: 'spaardoel',
      tekst: `Je spreekt je spaardoelen aan: op ${rekening.naam} is ${euro(voorDoelen)} gereserveerd, en na deze transactie staat er nog ${euro(nieuwSaldo)} op.`,
    })
  }

  // Businessregel 1: budgetwaarschuwing (alleen voor uitgaven met een categorie)
  if (nieuw.categorie_id !== null) {
    const maand = maandVan(nieuw.datum)
    const budget = data.budgetten.find(
      (b) => b.gebruiker_id === nieuw.betaald_door && b.categorie_id === nieuw.categorie_id && maandVan(b.maand) === maand,
    )
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id)
    if (budget && categorie?.type === 'uitgave') {
      const na = uitgegevenVoor(nieuw.betaald_door, budget.categorie_id, maand, naOpslaan)
      const procent = Math.round((na / budget.limiet) * 100)
      const status = budgetStatus(na, budget.limiet)
      if (status === 'overschreden') {
        waarschuwingen.push({
          soort: 'budget-overschreden',
          tekst: `Na deze uitgave zit je op ${procent} % van je budget ${categorie.naam}: ${euro(rond(na - budget.limiet))} erover.`,
        })
      } else if (status === 'opgelet') {
        waarschuwingen.push({
          soort: 'budget-opgelet',
          tekst: `Na deze uitgave zit je op ${procent} % van je budget ${categorie.naam}. Nog ${euro(rond(budget.limiet - na))} over.`,
        })
      }
    }
  }

  return gelukt(waarschuwingen)
}

/** Businessregel 4: verwijderbeveiliging – een categorie met transacties mag niet weg. */
export function kanCategorieVerwijderen(categorieId: number, data: Readonly<Data>): Result<true> {
  const aantal = data.transacties.filter((t) => t.categorie_id === categorieId).length
  if (aantal > 0) {
    return mislukt(
      `Deze categorie heeft nog ${aantal} ${aantal === 1 ? 'transactie' : 'transacties'}. Verplaats ze eerst naar een andere categorie.`,
    )
  }
  return gelukt(true)
}

/** Een rekening heeft altijd minstens één eigenaar; alleen een eigenaar mag ze wijzigen of verwijderen. */
export function isEigenaar(rekeningId: number, gebruikerId: number, data: Readonly<Data>): boolean {
  return rolOp(rekeningId, gebruikerId, data) === 'eigenaar'
}

const euro = (x: number): string =>
  new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(x)

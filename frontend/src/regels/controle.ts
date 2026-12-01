// Businessregels die bij het opslaan gecontroleerd worden.
// Elke regel geeft een Result terug: gelukt (eventueel met waarschuwingen) of een foutboodschap.
import { gelukt, mislukt, type Data, type Result, type Transactie } from '../models/types'
import {
  budgetStatus, gereserveerd, magBewerken, maandVan, rolOp, rond, saldo, uitgegevenVoor,
} from './berekeningen'

/** Melding die het opslaan niet tegenhoudt, maar wel om bevestiging vraagt. */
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

  // Overboeking: doelrekening moet anders zijn en de gebruiker moet er ook op mogen schrijven
  if (nieuw.naar_rekening_id !== null) {
    if (nieuw.naar_rekening_id === nieuw.rekening_id) return mislukt('Kies een andere rekening om naar over te boeken.')
    if (!magBewerken(rolOp(nieuw.naar_rekening_id, nieuw.betaald_door, data))) {
      return mislukt('Je mag alleen overboeken naar een rekening waar je eigenaar of bewerker van bent.')
    }
  // Inkomst of uitgave: de categorie moet bestaan en standaard of van de gebruiker zelf zijn
  } else {
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id)
    if (!categorie) return mislukt('Kies een categorie.')
    if (categorie.gebruiker_id !== null && categorie.gebruiker_id !== nieuw.betaald_door) {
      return mislukt('Deze categorie is van iemand anders. Kies een standaardcategorie of een eigen categorie.')
    }
  }

  if (!data.rekeningen.some((r) => r.id === nieuw.rekening_id)) return mislukt('Kies een rekening.')

  // Data zoals ze NA het opslaan zou zijn (de oude versie van de transactie telt niet meer mee).
  // Bij wijzigen kan ook de OUDE rekening dalen (bv. een inkomst naar een andere rekening verplaatst):
  // controleerSaldi kijkt daarom naar alle rekeningen, niet alleen naar de gekozen rekening.
  const anderen = data.transacties.filter((t) => t.id !== wijzigId)
  const naOpslaan: Data = { ...data, transacties: [...anderen, { ...nieuw, id: -1 }] } as Data

  // Businessregel 2 (saldobewaking) en "gereserveerd geld beschermen"
  const saldi = controleerSaldi(data, naOpslaan)
  if (!saldi.ok) return saldi
  const waarschuwingen: Waarschuwing[] = [...saldi.waarde]

  // Businessregel 1: budgetwaarschuwing (alleen voor uitgaven met een categorie)
  if (nieuw.categorie_id !== null) {
    const maand = maandVan(nieuw.datum)
    const budget = data.budgetten.find(
      (b) => b.gebruiker_id === nieuw.betaald_door && b.categorie_id === nieuw.categorie_id && maandVan(b.maand) === maand,
    )
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id)
    if (budget && categorie?.type === 'uitgave') {
      // Uitgegeven bedrag in die maand INCLUSIEF deze transactie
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

/**
 * Businessregel 2 (saldobewaking) en "gereserveerd geld beschermen", voor ELKE wijziging:
 * een transactie toevoegen, wijzigen of verwijderen, of een rekening verwijderen (cascade).
 * We vergelijken het saldo van elke rekening vóór en na de wijziging:
 * - Daalt een saldo en komt het onder nul: geweigerd (fout).
 * - Daalt een saldo onder het bedrag dat voor spaardoelen gereserveerd is: waarschuwing.
 * Een rekening waarvan het saldo niet daalt, keuren we nooit af (bv. een inkomst op een
 * zichtrekening die met een negatief beginsaldo startte).
 */
export function controleerSaldi(voor: Readonly<Data>, na: Readonly<Data>): Result<Waarschuwing[]> {
  const waarschuwingen: Waarschuwing[] = []
  for (const rekening of na.rekeningen) {
    const oud = voor.rekeningen.find((r) => r.id === rekening.id)
    if (!oud) continue // nieuwe rekening: niets om mee te vergelijken
    const saldoVoor = saldo(oud, voor)
    const saldoNa = saldo(rekening, na)
    if (saldoNa >= saldoVoor) continue // saldo daalt niet: altijd in orde
    if (saldoNa < 0) {
      return mislukt(
        `Er staat nu ${euro(saldoVoor)} op ${rekening.naam}. Hierna zou het saldo ${euro(saldoNa)} zijn, en dat mag niet onder nul.`,
      )
    }
    const voorDoelen = gereserveerd(rekening.id, na)
    if (voorDoelen > 0 && saldoNa < voorDoelen) {
      waarschuwingen.push({
        soort: 'spaardoel',
        tekst: `Je spreekt je spaardoelen aan: op ${rekening.naam} is ${euro(voorDoelen)} gereserveerd, en hierna staat er nog ${euro(saldoNa)} op.`,
      })
    }
  }
  return gelukt(waarschuwingen)
}

/** Controle vóór het verwijderen van een transactie: een inkomst of inkomende overboeking weghalen verlaagt een saldo. */
export function controleerVerwijderTransactie(id: number, data: Readonly<Data>): Result<Waarschuwing[]> {
  return controleerSaldi(data, { ...data, transacties: data.transacties.filter((t) => t.id !== id) } as Data)
}

/**
 * Controle vóór het verwijderen van een rekening. Door ON DELETE CASCADE verdwijnen ook de overboekingen
 * van en naar die rekening, en dat kan het saldo van een ANDERE rekening verlagen.
 */
export function controleerVerwijderRekening(id: number, data: Readonly<Data>): Result<Waarschuwing[]> {
  const spaardoelen = data.spaardoelen.filter((s) => s.rekening_id !== id)
  const doelIds = new Set(spaardoelen.map((s) => s.id))
  return controleerSaldi(data, {
    ...data,
    rekeningen: data.rekeningen.filter((r) => r.id !== id),
    transacties: data.transacties.filter((t) => t.rekening_id !== id && t.naar_rekening_id !== id),
    spaardoelen,
    spaardoel_stortingen: data.spaardoel_stortingen.filter((s) => doelIds.has(s.spaardoel_id)),
  } as Data)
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

/** Bedrag als euro (hier lokaal, zodat de regels niet afhangen van de UI-map). */
const euro = (x: number): string =>
  new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(x)

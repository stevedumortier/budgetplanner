// Businessregels die bij het opslaan gecontroleerd worden.
// Elke regel geeft een Result terug: gelukt (eventueel met waarschuwingen) of een foutboodschap.
import { gelukt, mislukt, type Data, type Result, type Transactie } from '../models/types' // resultaten maken en de nodige types
import { // berekeningen die de regels gebruiken:
  budgetStatus, gereserveerd, magBewerken, maandVan, rolOp, rond, saldo, uitgegevenVoor, // status van een budget, gereserveerd bedrag, rechten, maand, rol, afronden, saldo, uitgaven per categorie
} from './berekeningen' // uit het bestand met de berekeningen

export interface Waarschuwing { // melding die het opslaan niet tegenhoudt, maar wel om bevestiging vraagt
  soort: 'budget-opgelet' | 'budget-overschreden' | 'spaardoel' // waarover de waarschuwing gaat
  tekst: string // de tekst die de gebruiker te zien krijgt
} // einde Waarschuwing

export type NieuweTransactie = Omit<Transactie, 'id'> // een transactie zonder id: zo komt ze uit het formulier

/**
 * Controleert een nieuwe of gewijzigde transactie tegen alle regels.
 * - Fout (opslaan geweigerd): geen rechten, verkeerde categorie, saldo onder nul (businessregel 2).
 * - Waarschuwing (bevestiging nodig): budget >= 80 % of > 100 % (businessregel 1),
 *   saldo onder het gereserveerde bedrag (businessregel "gereserveerd geld beschermen").
 */
export function controleerTransactie( // controleert een transactie; geeft de waarschuwingen terug of een fout
  nieuw: NieuweTransactie, data: Readonly<Data>, wijzigId: number | null = null, // de transactie, alle data, en bij wijzigen het id van de oude versie
): Result<Waarschuwing[]> { // resultaat: lijst met waarschuwingen of een foutboodschap
  if (!magBewerken(rolOp(nieuw.rekening_id, nieuw.betaald_door, data))) { // rechten: alleen eigenaar of bewerker mag transacties toevoegen of wijzigen
    return mislukt('Je mag op deze rekening geen transacties toevoegen. Vraag de eigenaar om je bewerker te maken.') // anders geweigerd
  } // einde if

  if (nieuw.naar_rekening_id !== null) { // overboeking: doelrekening moet anders zijn en de gebruiker moet er ook op mogen schrijven
    if (nieuw.naar_rekening_id === nieuw.rekening_id) return mislukt('Kies een andere rekening om naar over te boeken.') // niet naar dezelfde rekening overboeken
    if (!magBewerken(rolOp(nieuw.naar_rekening_id, nieuw.betaald_door, data))) { // mag de gebruiker op de doelrekening schrijven?
      return mislukt('Je mag alleen overboeken naar een rekening waar je eigenaar of bewerker van bent.') // nee: geweigerd
    } // einde if
  } else { // inkomst of uitgave: de categorie moet bestaan en standaard of van de gebruiker zelf zijn
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id) // de gekozen categorie opzoeken
    if (!categorie) return mislukt('Kies een categorie.') // geen (bestaande) categorie gekozen
    if (categorie.gebruiker_id !== null && categorie.gebruiker_id !== nieuw.betaald_door) { // eigen categorie van iemand anders?
      return mislukt('Deze categorie is van iemand anders. Kies een standaardcategorie of een eigen categorie.') // dan geweigerd
    } // einde if
  } // einde if/else

  if (!data.rekeningen.some((r) => r.id === nieuw.rekening_id)) return mislukt('Kies een rekening.') // de rekening moet bestaan

  const anderen = data.transacties.filter((t) => t.id !== wijzigId) // alle transacties behalve de oude versie van deze transactie (bij wijzigen)
  const naOpslaan: Data = { ...data, transacties: [...anderen, { ...nieuw, id: -1 }] } as Data // de data zoals ze NA het opslaan zou zijn; -1 als tijdelijk id

  const saldi = controleerSaldi(data, naOpslaan) // businessregel 2 (saldobewaking) en "gereserveerd geld beschermen"; kijkt naar alle rekeningen, want bij wijzigen kan ook de OUDE rekening dalen
  if (!saldi.ok) return saldi // een saldo zou onder nul gaan: de fout doorgeven
  const waarschuwingen: Waarschuwing[] = [...saldi.waarde] // de waarschuwingen over spaardoelen als begin van de lijst

  if (nieuw.categorie_id !== null) { // businessregel 1: budgetwaarschuwing (alleen voor transacties met een categorie)
    const maand = maandVan(nieuw.datum) // de maand van de transactie, 'YYYY-MM'
    const budget = data.budgetten.find( // het budget van deze gebruiker voor deze categorie in deze maand zoeken
      (b) => b.gebruiker_id === nieuw.betaald_door && b.categorie_id === nieuw.categorie_id && maandVan(b.maand) === maand, // zelfde gebruiker, categorie en maand
    ) // einde find
    const categorie = data.categorieen.find((c) => c.id === nieuw.categorie_id) // de categorie opzoeken (voor het type en de naam)
    if (budget && categorie?.type === 'uitgave') { // er is een budget en het gaat om een uitgave
      const na = uitgegevenVoor(nieuw.betaald_door, budget.categorie_id, maand, naOpslaan) // uitgegeven bedrag in die maand INCLUSIEF deze transactie
      const procent = Math.round((na / budget.limiet) * 100) // hoeveel procent van het budget dat is
      const status = budgetStatus(na, budget.limiet) // ok, opgelet (>= 80 %) of overschreden (> 100 %)
      if (status === 'overschreden') { // meer dan het budget?
        waarschuwingen.push({ // waarschuwing toevoegen:
          soort: 'budget-overschreden', // soort: budget overschreden
          tekst: `Na deze uitgave zit je op ${procent} % van je budget ${categorie.naam}: ${euro(rond(na - budget.limiet))} erover.`, // met het percentage en hoeveel erover
        }) // einde push
      } else if (status === 'opgelet') { // bijna op?
        waarschuwingen.push({ // waarschuwing toevoegen:
          soort: 'budget-opgelet', // soort: budget bijna op
          tekst: `Na deze uitgave zit je op ${procent} % van je budget ${categorie.naam}. Nog ${euro(rond(budget.limiet - na))} over.`, // met het percentage en wat er nog over is
        }) // einde push
      } // einde if/else
    } // einde if budget
  } // einde if categorie

  return gelukt(waarschuwingen) // geen fouten: gelukt, met de (eventueel lege) lijst waarschuwingen
} // einde controleerTransactie

/**
 * Businessregel 2 (saldobewaking) en "gereserveerd geld beschermen", voor ELKE wijziging:
 * een transactie toevoegen, wijzigen of verwijderen, of een rekening verwijderen (cascade).
 * We vergelijken het saldo van elke rekening vóór en na de wijziging:
 * - Daalt een saldo en komt het onder nul: geweigerd (fout).
 * - Daalt een saldo onder het bedrag dat voor spaardoelen gereserveerd is: waarschuwing.
 * Een rekening waarvan het saldo niet daalt, keuren we nooit af (bv. een inkomst op een
 * zichtrekening die met een negatief beginsaldo startte).
 */
export function controleerSaldi(voor: Readonly<Data>, na: Readonly<Data>): Result<Waarschuwing[]> { // vergelijkt de saldi vóór en na een wijziging
  const waarschuwingen: Waarschuwing[] = [] // lijst met waarschuwingen, begint leeg
  for (const rekening of na.rekeningen) { // elke rekening die na de wijziging nog bestaat
    const oud = voor.rekeningen.find((r) => r.id === rekening.id) // dezelfde rekening vóór de wijziging
    if (!oud) continue // nieuwe rekening: niets om mee te vergelijken
    const saldoVoor = saldo(oud, voor) // saldo vóór de wijziging
    const saldoNa = saldo(rekening, na) // saldo na de wijziging
    if (saldoNa >= saldoVoor) continue // saldo daalt niet: altijd in orde
    if (saldoNa < 0) { // saldo daalt én komt onder nul?
      return mislukt( // dan geweigerd, met uitleg:
        `Er staat nu ${euro(saldoVoor)} op ${rekening.naam}. Hierna zou het saldo ${euro(saldoNa)} zijn, en dat mag niet onder nul.`, // huidig en toekomstig saldo
      ) // einde mislukt
    } // einde if
    const voorDoelen = gereserveerd(rekening.id, na) // bedrag dat op deze rekening voor spaardoelen gereserveerd is
    if (voorDoelen > 0 && saldoNa < voorDoelen) { // komt het saldo onder dat gereserveerde bedrag?
      waarschuwingen.push({ // dan een waarschuwing toevoegen:
        soort: 'spaardoel', // soort: spaardoelen worden aangesproken
        tekst: `Je spreekt je spaardoelen aan: op ${rekening.naam} is ${euro(voorDoelen)} gereserveerd, en hierna staat er nog ${euro(saldoNa)} op.`, // gereserveerd bedrag en nieuw saldo
      }) // einde push
    } // einde if
  } // einde for
  return gelukt(waarschuwingen) // geen enkel saldo onder nul: gelukt, met de waarschuwingen
} // einde controleerSaldi

export function controleerVerwijderTransactie(id: number, data: Readonly<Data>): Result<Waarschuwing[]> { // controle vóór het verwijderen van een transactie: een inkomst of inkomende overboeking weghalen verlaagt een saldo
  return controleerSaldi(data, { ...data, transacties: data.transacties.filter((t) => t.id !== id) } as Data) // saldi vergelijken met de data zonder deze transactie
} // einde controleerVerwijderTransactie

export function controleerVerwijderRekening(id: number, data: Readonly<Data>): Result<Waarschuwing[]> { // controle vóór het verwijderen van een rekening: door ON DELETE CASCADE verdwijnen ook overboekingen van en naar die rekening, en dat kan het saldo van een ANDERE rekening verlagen
  const spaardoelen = data.spaardoelen.filter((s) => s.rekening_id !== id) // spaardoelen die blijven (niet op deze rekening)
  const doelIds = new Set(spaardoelen.map((s) => s.id)) // hun id's, om de stortingen te filteren
  return controleerSaldi(data, { // saldi vergelijken met de data zoals ze na het verwijderen zou zijn:
    ...data, // alle tabellen overnemen, en deze vervangen:
    rekeningen: data.rekeningen.filter((r) => r.id !== id), // zonder deze rekening
    transacties: data.transacties.filter((t) => t.rekening_id !== id && t.naar_rekening_id !== id), // zonder transacties van of naar deze rekening
    spaardoelen, // zonder spaardoelen op deze rekening
    spaardoel_stortingen: data.spaardoel_stortingen.filter((s) => doelIds.has(s.spaardoel_id)), // zonder stortingen van die spaardoelen
  } as Data) // einde controleerSaldi-aanroep
} // einde controleerVerwijderRekening

export function kanCategorieVerwijderen(categorieId: number, data: Readonly<Data>): Result<true> { // businessregel 4: verwijderbeveiliging – een categorie met transacties mag niet weg
  const aantal = data.transacties.filter((t) => t.categorie_id === categorieId).length // aantal transacties met deze categorie
  if (aantal > 0) { // zijn er transacties?
    return mislukt( // dan geweigerd, met uitleg:
      `Deze categorie heeft nog ${aantal} ${aantal === 1 ? 'transactie' : 'transacties'}. Verplaats ze eerst naar een andere categorie.`, // hoeveel transacties en wat te doen
    ) // einde mislukt
  } // einde if
  return gelukt(true) // geen transacties: verwijderen mag
} // einde kanCategorieVerwijderen

export function isEigenaar(rekeningId: number, gebruikerId: number, data: Readonly<Data>): boolean { // een rekening heeft altijd minstens één eigenaar; alleen een eigenaar mag ze wijzigen of verwijderen
  return rolOp(rekeningId, gebruikerId, data) === 'eigenaar' // true als de gebruiker eigenaar is van de rekening
} // einde isEigenaar

const euro = (x: number): string => // bedrag als euro (hier lokaal, zodat de regels niet afhangen van de UI-map)
  new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(x) // Belgische opmaak, bv. '€ 12,50'

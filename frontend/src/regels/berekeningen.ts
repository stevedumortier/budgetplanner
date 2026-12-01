// Afgeleide waarden: worden NIET bewaard (3NF), maar telkens berekend.
// Dezelfde logica als de query's in database/03_queries.sql.
import type { Budget, Data, LidRol, Rekening, Spaardoel, Transactie, TransactieSoort } from '../models/types'

/** Afronden op 2 decimalen (centen), om zwevendekommafouten te vermijden. */
export const rond = (x: number): number => Math.round(x * 100) / 100

/** Datum van vandaag in lokale tijd, 'YYYY-MM-DD'. */
export function vandaag(): string {
  const d = new Date()
  const tweeCijfers = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${tweeCijfers(d.getMonth() + 1)}-${tweeCijfers(d.getDate())}`
}
/** 'YYYY-MM' van een datum. */
export const maandVan = (datum: string): string => datum.slice(0, 7)

/** Soort van een transactie: overboeking als er een doelrekening is, anders het type van de categorie. */
export function soortVan(t: Transactie, data: Readonly<Data>): TransactieSoort {
  if (t.naar_rekening_id !== null) return 'overboeking'
  return data.categorieen.find((c) => c.id === t.categorie_id)?.type ?? 'uitgave'
}

/** Effect van één transactie op het saldo van een rekening (query 4). */
export function effectOpRekening(t: Transactie, rekeningId: number, data: Readonly<Data>): number {
  const soort = soortVan(t, data)
  if (t.rekening_id === rekeningId) {
    if (soort === 'inkomst') return t.bedrag
    return -t.bedrag // uitgave of uitgaande overboeking
  }
  if (t.naar_rekening_id === rekeningId) return t.bedrag // inkomende overboeking
  return 0
}

/** Huidig saldo: beginsaldo plus het effect van alle transacties op die rekening. */
export function saldo(rekening: Rekening, data: Readonly<Data>): number {
  return rond(data.transacties.reduce((som, t) => som + effectOpRekening(t, rekening.id, data), rekening.beginsaldo))
}

/** Som van de stortingen van alle spaardoelen op een rekening (query 9). */
export function gereserveerd(rekeningId: number, data: Readonly<Data>): number {
  const doelen = new Set(data.spaardoelen.filter((s) => s.rekening_id === rekeningId).map((s) => s.id))
  return rond(data.spaardoel_stortingen.filter((s) => doelen.has(s.spaardoel_id)).reduce((som, s) => som + s.bedrag, 0))
}

/** Saldo dat nog vrij te besteden is: saldo min wat voor spaardoelen gereserveerd is. */
export const vrijSaldo = (rekening: Rekening, data: Readonly<Data>): number =>
  rond(saldo(rekening, data) - gereserveerd(rekening.id, data))

/** Rol van een gebruiker op een rekening, of undefined als die geen toegang heeft. */
export const rolOp = (rekeningId: number, gebruikerId: number, data: Readonly<Data>): LidRol | undefined =>
  data.rekening_leden.find((l) => l.rekening_id === rekeningId && l.gebruiker_id === gebruikerId)?.rol

/** Eigenaars en bewerkers mogen transacties wijzigen; lezers alleen bekijken. */
export const magBewerken = (rol: LidRol | undefined): boolean => rol === 'eigenaar' || rol === 'bewerker'

/** Rekeningen waartoe de gebruiker toegang heeft (met eender welke rol). */
export const rekeningenVan = (gebruikerId: number, data: Readonly<Data>): Rekening[] =>
  data.rekeningen.filter((r) => rolOp(r.id, gebruikerId, data) !== undefined)

/** Categorieën die een gebruiker mag gebruiken: standaard + eigen. */
export const categorieenVan = (gebruikerId: number, data: Readonly<Data>) =>
  data.categorieen.filter((c) => c.gebruiker_id === null || c.gebruiker_id === gebruikerId)

/** Staat de categorie aan voor deze gebruiker? Geen rij in inactieve_categorieen = actief. */
export const isActief = (categorieId: number, gebruikerId: number, data: Readonly<Data>): boolean =>
  !data.inactieve_categorieen.some((i) => i.categorie_id === categorieId && i.gebruiker_id === gebruikerId)

/**
 * Categorieën voor een keuzelijst: alleen de actieve.
 * `behoud` blijft er altijd in staan (bv. de huidige categorie bij het wijzigen van een transactie).
 */
export const actieveCategorieenVan = (gebruikerId: number, data: Readonly<Data>, behoud: number | null = null) =>
  categorieenVan(gebruikerId, data).filter((c) => c.id === behoud || isActief(c.id, gebruikerId, data))

// ---------------------------------------------------------------------
// Businessregel 1: budgetwaarschuwing (80 % / 100 %)
// ---------------------------------------------------------------------
export type BudgetStatus = 'ok' | 'opgelet' | 'overschreden'

/** Vanaf 80 % van de limiet 'opgelet', boven de limiet 'overschreden'. */
export function budgetStatus(uitgegeven: number, limiet: number): BudgetStatus {
  if (uitgegeven > limiet) return 'overschreden'
  if (uitgegeven >= limiet * 0.8) return 'opgelet'
  return 'ok'
}

/** Uitgaven die tellen voor een budget: zelf betaald, in die categorie en die maand (query 3). */
export function uitgegevenVoor(gebruikerId: number, categorieId: number, maand: string, data: Readonly<Data>): number {
  return rond(
    data.transacties
      .filter((t) => t.betaald_door === gebruikerId && t.categorie_id === categorieId && maandVan(t.datum) === maand)
      .reduce((som, t) => som + t.bedrag, 0),
  )
}

/** Hoeveel van een budget al gebruikt is; `over` is negatief bij overschrijding. */
export interface BudgetVerbruik {
  uitgegeven: number
  procent: number
  status: BudgetStatus
  over: number
}

/** Berekent uitgegeven bedrag, percentage, status en resterend bedrag van een budget. */
export function budgetVerbruik(budget: Budget, data: Readonly<Data>): BudgetVerbruik {
  const uitgegeven = uitgegevenVoor(budget.gebruiker_id, budget.categorie_id, maandVan(budget.maand), data)
  return {
    uitgegeven,
    procent: rond((uitgegeven / budget.limiet) * 100),
    status: budgetStatus(uitgegeven, budget.limiet),
    over: rond(budget.limiet - uitgegeven),
  }
}

// ---------------------------------------------------------------------
// Businessregel 3: spaardoelplanning
// ---------------------------------------------------------------------
export type SpaardoelStatus = 'op schema' | 'achterstand' | 'gehaald'

/** Voortgang van een spaardoel; maanden en bedrag per maand zijn null als het doel gehaald of verlopen is. */
export interface SpaardoelPlanning {
  gespaard: number
  procent: number
  status: SpaardoelStatus
  resterendeMaanden: number | null
  perMaand: number | null
}

/** Aantal maanden tussen de maand van vandaag en de maand van de deadline (minstens 1). */
export function resterendeMaanden(deadline: string, op: string = vandaag()): number {
  // Jaar en maand van deadline (d) en vandaag (v); de dag telt niet mee
  const [jd, md] = deadline.split('-').map(Number)
  const [jv, mv] = op.split('-').map(Number)
  return Math.max(1, (jd - jv) * 12 + (md - mv))
}

/**
 * Status van een spaardoel: gehaald, achterstand (deadline voorbij) of op schema.
 * Op schema geeft ook het bedrag dat nog per maand gespaard moet worden.
 */
export function spaardoelPlanning(doel: Spaardoel, data: Readonly<Data>, op: string = vandaag()): SpaardoelPlanning {
  const gespaard = rond(
    data.spaardoel_stortingen.filter((s) => s.spaardoel_id === doel.id).reduce((som, s) => som + s.bedrag, 0),
  )
  const procent = rond((gespaard / doel.doelbedrag) * 100)
  if (gespaard >= doel.doelbedrag) return { gespaard, procent, status: 'gehaald', resterendeMaanden: null, perMaand: null }
  if (doel.deadline < op) return { gespaard, procent, status: 'achterstand', resterendeMaanden: null, perMaand: null }
  const maanden = resterendeMaanden(doel.deadline, op)
  return { gespaard, procent, status: 'op schema', resterendeMaanden: maanden, perMaand: rond((doel.doelbedrag - gespaard) / maanden) }
}

// ---------------------------------------------------------------------
// Statistieken voor het dashboard
// ---------------------------------------------------------------------
export interface MaandTotaal {
  maand: string
  inkomsten: number
  uitgaven: number
}

/** Inkomsten en uitgaven per maand op de rekeningen van een gebruiker (overboekingen tellen niet). */
export function totalenPerMaand(gebruikerId: number, data: Readonly<Data>): MaandTotaal[] {
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id))
  const perMaand = new Map<string, MaandTotaal>()
  for (const t of data.transacties) {
    if (!rekeningen.has(t.rekening_id)) continue
    const soort = soortVan(t, data)
    // Overboekingen tussen eigen rekeningen zijn geen echte inkomst of uitgave
    if (soort === 'overboeking') continue
    const maand = maandVan(t.datum)
    const rij = perMaand.get(maand) ?? { maand, inkomsten: 0, uitgaven: 0 }
    if (soort === 'inkomst') rij.inkomsten = rond(rij.inkomsten + t.bedrag)
    else rij.uitgaven = rond(rij.uitgaven + t.bedrag)
    perMaand.set(maand, rij)
  }
  return [...perMaand.values()].sort((a, b) => a.maand.localeCompare(b.maand))
}

/** Uitgaven per categorie in een maand, door de gebruiker zelf betaald (query 1). */
export function uitgavenPerCategorie(gebruikerId: number, maand: string, data: Readonly<Data>): Record<number, number> {
  const totaal: Record<number, number> = {}
  for (const t of data.transacties) {
    if (t.betaald_door !== gebruikerId || maandVan(t.datum) !== maand || t.categorie_id === null) continue
    if (soortVan(t, data) !== 'uitgave') continue
    totaal[t.categorie_id] = rond((totaal[t.categorie_id] ?? 0) + t.bedrag)
  }
  return totaal
}

/** Alle maanden waarin de gebruiker transacties of budgetten heeft, nieuwste eerst. */
export function beschikbareMaanden(gebruikerId: number, data: Readonly<Data>): string[] {
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id))
  const maanden = new Set<string>()
  for (const t of data.transacties) if (rekeningen.has(t.rekening_id)) maanden.add(maandVan(t.datum))
  for (const b of data.budgetten) if (b.gebruiker_id === gebruikerId) maanden.add(maandVan(b.maand))
  // De huidige maand staat er altijd in, ook zonder gegevens
  maanden.add(maandVan(vandaag()))
  return [...maanden].sort().reverse()
}

/** Standaardmaand: deze maand als er gegevens zijn, anders de laatste maand met gegevens. */
export function standaardMaand(gebruikerId: number, data: Readonly<Data>): string {
  const huidige = maandVan(vandaag())
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id))
  const heeftData = (m: string) => data.transacties.some((t) => rekeningen.has(t.rekening_id) && maandVan(t.datum) === m)
  if (heeftData(huidige)) return huidige
  return beschikbareMaanden(gebruikerId, data).find(heeftData) ?? huidige
}

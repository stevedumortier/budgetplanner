// Afgeleide waarden: worden NIET bewaard (3NF), maar telkens berekend.
// Dezelfde logica als de query's in database/03_queries.sql.
import type { Budget, Data, LidRol, Rekening, Spaardoel, Transactie, TransactieSoort } from '../models/types' // de types die hier gebruikt worden

export const rond = (x: number): number => Math.round(x * 100) / 100 // afronden op 2 decimalen (centen), om zwevendekommafouten te vermijden (bv. 0.1 + 0.2)

export function vandaag(): string { // datum van vandaag in lokale tijd, 'YYYY-MM-DD'
  const d = new Date() // huidige datum en tijd
  const tweeCijfers = (n: number) => String(n).padStart(2, '0') // 5 -> '05'
  return `${d.getFullYear()}-${tweeCijfers(d.getMonth() + 1)}-${tweeCijfers(d.getDate())}` // jaar-maand-dag; getMonth() telt vanaf 0, daarom + 1
} // einde vandaag
export const maandVan = (datum: string): string => datum.slice(0, 7) // 'YYYY-MM' van een datum (de eerste 7 tekens)

export function soortVan(t: Transactie, data: Readonly<Data>): TransactieSoort { // soort van een transactie: overboeking als er een doelrekening is, anders het type van de categorie
  if (t.naar_rekening_id !== null) return 'overboeking' // doelrekening ingevuld: overboeking
  return data.categorieen.find((c) => c.id === t.categorie_id)?.type ?? 'uitgave' // anders het type van de categorie (inkomst/uitgave); categorie niet gevonden = uitgave
} // einde soortVan

export function effectOpRekening(t: Transactie, rekeningId: number, data: Readonly<Data>): number { // effect van één transactie op het saldo van een rekening (query 4)
  const soort = soortVan(t, data) // inkomst, uitgave of overboeking
  if (t.rekening_id === rekeningId) { // de transactie staat op deze rekening
    if (soort === 'inkomst') return t.bedrag // inkomst: saldo gaat omhoog
    return -t.bedrag // uitgave of uitgaande overboeking: saldo gaat omlaag
  } // einde if
  if (t.naar_rekening_id === rekeningId) return t.bedrag // inkomende overboeking: saldo gaat omhoog
  return 0 // de transactie heeft niets met deze rekening te maken
} // einde effectOpRekening

export function saldo(rekening: Rekening, data: Readonly<Data>): number { // huidig saldo: beginsaldo plus het effect van alle transacties op die rekening
  return rond(data.transacties.reduce((som, t) => som + effectOpRekening(t, rekening.id, data), rekening.beginsaldo)) // optellen vanaf het beginsaldo, en afronden op centen
} // einde saldo

export function gereserveerd(rekeningId: number, data: Readonly<Data>): number { // som van de stortingen van alle spaardoelen op een rekening (query 9)
  const doelen = new Set(data.spaardoelen.filter((s) => s.rekening_id === rekeningId).map((s) => s.id)) // id's van de spaardoelen op deze rekening
  return rond(data.spaardoel_stortingen.filter((s) => doelen.has(s.spaardoel_id)).reduce((som, s) => som + s.bedrag, 0)) // hun stortingen optellen
} // einde gereserveerd

export const vrijSaldo = (rekening: Rekening, data: Readonly<Data>): number => // saldo dat nog vrij te besteden is
  rond(saldo(rekening, data) - gereserveerd(rekening.id, data)) // saldo min wat voor spaardoelen gereserveerd is

export const rolOp = (rekeningId: number, gebruikerId: number, data: Readonly<Data>): LidRol | undefined => // rol van een gebruiker op een rekening, of undefined als die geen toegang heeft
  data.rekening_leden.find((l) => l.rekening_id === rekeningId && l.gebruiker_id === gebruikerId)?.rol // de koppeling zoeken en de rol eruit halen

export const magBewerken = (rol: LidRol | undefined): boolean => rol === 'eigenaar' || rol === 'bewerker' // eigenaars en bewerkers mogen transacties wijzigen; lezers alleen bekijken

export const rekeningenVan = (gebruikerId: number, data: Readonly<Data>): Rekening[] => // rekeningen waartoe de gebruiker toegang heeft (met eender welke rol)
  data.rekeningen.filter((r) => rolOp(r.id, gebruikerId, data) !== undefined) // alleen rekeningen waarop de gebruiker een rol heeft

export const categorieenVan = (gebruikerId: number, data: Readonly<Data>) => // categorieën die een gebruiker mag gebruiken
  data.categorieen.filter((c) => c.gebruiker_id === null || c.gebruiker_id === gebruikerId) // standaardcategorieën (gebruiker_id null) + eigen categorieën

export const isActief = (categorieId: number, gebruikerId: number, data: Readonly<Data>): boolean => // staat de categorie aan voor deze gebruiker?
  !data.inactieve_categorieen.some((i) => i.categorie_id === categorieId && i.gebruiker_id === gebruikerId) // geen rij in inactieve_categorieen = actief

export const actieveCategorieenVan = (gebruikerId: number, data: Readonly<Data>, behoud: number | null = null) => // categorieën voor een keuzelijst: alleen de actieve
  categorieenVan(gebruikerId, data).filter((c) => c.id === behoud || isActief(c.id, gebruikerId, data)) // `behoud` blijft er altijd in (bv. de huidige categorie bij het wijzigen van een transactie)

// ---------------------------------------------------------------------
// Businessregel 1: budgetwaarschuwing (80 % / 100 %)
// ---------------------------------------------------------------------
export type BudgetStatus = 'ok' | 'opgelet' | 'overschreden' // mogelijke statussen van een budget

export function budgetStatus(uitgegeven: number, limiet: number): BudgetStatus { // vanaf 80 % van de limiet 'opgelet', boven de limiet 'overschreden'
  if (uitgegeven > limiet) return 'overschreden' // meer dan de limiet
  if (uitgegeven >= limiet * 0.8) return 'opgelet' // 80 % of meer
  return 'ok' // minder dan 80 %
} // einde budgetStatus

export function uitgegevenVoor(gebruikerId: number, categorieId: number, maand: string, data: Readonly<Data>): number { // uitgaven die tellen voor een budget: zelf betaald, in die categorie en die maand (query 3)
  return rond( // afgerond op centen:
    data.transacties // alle transacties
      .filter((t) => t.betaald_door === gebruikerId && t.categorie_id === categorieId && maandVan(t.datum) === maand) // alleen die van deze gebruiker, categorie en maand
      .reduce((som, t) => som + t.bedrag, 0), // de bedragen optellen
  ) // einde rond
} // einde uitgegevenVoor

export interface BudgetVerbruik { // hoeveel van een budget al gebruikt is
  uitgegeven: number // uitgegeven bedrag
  procent: number // uitgegeven als percentage van de limiet
  status: BudgetStatus // ok, opgelet of overschreden
  over: number // resterend bedrag; negatief bij overschrijding
} // einde BudgetVerbruik

export function budgetVerbruik(budget: Budget, data: Readonly<Data>): BudgetVerbruik { // berekent uitgegeven bedrag, percentage, status en resterend bedrag van een budget
  const uitgegeven = uitgegevenVoor(budget.gebruiker_id, budget.categorie_id, maandVan(budget.maand), data) // uitgaven voor dit budget
  return { // het resultaat:
    uitgegeven, // het uitgegeven bedrag
    procent: rond((uitgegeven / budget.limiet) * 100), // percentage van de limiet
    status: budgetStatus(uitgegeven, budget.limiet), // status volgens businessregel 1
    over: rond(budget.limiet - uitgegeven), // wat er nog over is (negatief = erover)
  } // einde object
} // einde budgetVerbruik

// ---------------------------------------------------------------------
// Businessregel 3: spaardoelplanning
// ---------------------------------------------------------------------
export type SpaardoelStatus = 'op schema' | 'achterstand' | 'gehaald' // mogelijke statussen van een spaardoel

export interface SpaardoelPlanning { // voortgang van een spaardoel
  gespaard: number // som van de stortingen
  procent: number // gespaard als percentage van het doelbedrag
  status: SpaardoelStatus // op schema, achterstand of gehaald
  resterendeMaanden: number | null // maanden tot de deadline; null als het doel gehaald of verlopen is
  perMaand: number | null // bedrag dat nog per maand gespaard moet worden; null als gehaald of verlopen
} // einde SpaardoelPlanning

export function resterendeMaanden(deadline: string, op: string = vandaag()): number { // aantal maanden tussen de maand van vandaag en de maand van de deadline (minstens 1)
  const [jd, md] = deadline.split('-').map(Number) // jaar en maand van de deadline (de dag telt niet mee)
  const [jv, mv] = op.split('-').map(Number) // jaar en maand van vandaag
  return Math.max(1, (jd - jv) * 12 + (md - mv)) // verschil in maanden, maar nooit minder dan 1
} // einde resterendeMaanden

export function spaardoelPlanning(doel: Spaardoel, data: Readonly<Data>, op: string = vandaag()): SpaardoelPlanning { // status van een spaardoel: gehaald, achterstand (deadline voorbij) of op schema met het bedrag per maand
  const gespaard = rond( // afgerond op centen:
    data.spaardoel_stortingen.filter((s) => s.spaardoel_id === doel.id).reduce((som, s) => som + s.bedrag, 0), // de stortingen voor dit doel optellen
  ) // einde rond
  const procent = rond((gespaard / doel.doelbedrag) * 100) // percentage van het doelbedrag
  if (gespaard >= doel.doelbedrag) return { gespaard, procent, status: 'gehaald', resterendeMaanden: null, perMaand: null } // doelbedrag bereikt
  if (doel.deadline < op) return { gespaard, procent, status: 'achterstand', resterendeMaanden: null, perMaand: null } // deadline voorbij en niet gehaald
  const maanden = resterendeMaanden(doel.deadline, op) // maanden tot de deadline
  return { gespaard, procent, status: 'op schema', resterendeMaanden: maanden, perMaand: rond((doel.doelbedrag - gespaard) / maanden) } // op schema: wat nog ontbreekt, verdeeld over de resterende maanden
} // einde spaardoelPlanning

// ---------------------------------------------------------------------
// Statistieken voor het dashboard
// ---------------------------------------------------------------------
export interface MaandTotaal { // totalen van één maand
  maand: string // 'YYYY-MM'
  inkomsten: number // som van de inkomsten
  uitgaven: number // som van de uitgaven
} // einde MaandTotaal

export function totalenPerMaand(gebruikerId: number, data: Readonly<Data>): MaandTotaal[] { // inkomsten en uitgaven per maand op de rekeningen van een gebruiker (overboekingen tellen niet)
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id)) // id's van de rekeningen van de gebruiker
  const perMaand = new Map<string, MaandTotaal>() // per maand de totalen
  for (const t of data.transacties) { // alle transacties overlopen
    if (!rekeningen.has(t.rekening_id)) continue // niet op een rekening van de gebruiker: overslaan
    const soort = soortVan(t, data) // inkomst, uitgave of overboeking
    if (soort === 'overboeking') continue // overboekingen tussen eigen rekeningen zijn geen echte inkomst of uitgave
    const maand = maandVan(t.datum) // de maand van de transactie
    const rij = perMaand.get(maand) ?? { maand, inkomsten: 0, uitgaven: 0 } // de totalen van die maand, of nieuwe lege totalen
    if (soort === 'inkomst') rij.inkomsten = rond(rij.inkomsten + t.bedrag) // inkomst optellen bij de inkomsten
    else rij.uitgaven = rond(rij.uitgaven + t.bedrag) // uitgave optellen bij de uitgaven
    perMaand.set(maand, rij) // de totalen terug in de Map zetten
  } // einde for
  return [...perMaand.values()].sort((a, b) => a.maand.localeCompare(b.maand)) // als lijst, gesorteerd van oud naar nieuw
} // einde totalenPerMaand

export function uitgavenPerCategorie(gebruikerId: number, maand: string, data: Readonly<Data>): Record<number, number> { // uitgaven per categorie in een maand, door de gebruiker zelf betaald (query 1)
  const totaal: Record<number, number> = {} // { categorie_id: totaal }
  for (const t of data.transacties) { // alle transacties overlopen
    if (t.betaald_door !== gebruikerId || maandVan(t.datum) !== maand || t.categorie_id === null) continue // andere betaler, andere maand of geen categorie: overslaan
    if (soortVan(t, data) !== 'uitgave') continue // geen uitgave: overslaan
    totaal[t.categorie_id] = rond((totaal[t.categorie_id] ?? 0) + t.bedrag) // bij het totaal van die categorie optellen (begint bij 0)
  } // einde for
  return totaal // de totalen per categorie
} // einde uitgavenPerCategorie

export function beschikbareMaanden(gebruikerId: number, data: Readonly<Data>): string[] { // alle maanden waarin de gebruiker transacties of budgetten heeft, nieuwste eerst
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id)) // id's van de rekeningen van de gebruiker
  const maanden = new Set<string>() // Set: elke maand maar één keer
  for (const t of data.transacties) if (rekeningen.has(t.rekening_id)) maanden.add(maandVan(t.datum)) // maanden van de transacties op die rekeningen
  for (const b of data.budgetten) if (b.gebruiker_id === gebruikerId) maanden.add(maandVan(b.maand)) // maanden van de budgetten van de gebruiker
  maanden.add(maandVan(vandaag())) // de huidige maand staat er altijd in, ook zonder gegevens
  return [...maanden].sort().reverse() // als lijst, nieuwste eerst ('YYYY-MM' sorteert als tekst correct)
} // einde beschikbareMaanden

export function standaardMaand(gebruikerId: number, data: Readonly<Data>): string { // standaardmaand: deze maand als er gegevens zijn, anders de laatste maand met gegevens
  const huidige = maandVan(vandaag()) // de huidige maand
  const rekeningen = new Set(rekeningenVan(gebruikerId, data).map((r) => r.id)) // id's van de rekeningen van de gebruiker
  const heeftData = (m: string) => data.transacties.some((t) => rekeningen.has(t.rekening_id) && maandVan(t.datum) === m) // zijn er transacties in maand m?
  if (heeftData(huidige)) return huidige // deze maand heeft gegevens: die nemen
  return beschikbareMaanden(gebruikerId, data).find(heeftData) ?? huidige // anders de nieuwste maand met gegevens, of toch de huidige
} // einde standaardMaand

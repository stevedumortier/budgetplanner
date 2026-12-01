// Type guards: controleren of onbekende JSON (uit de database-API) echt onze Data is.
import type {
  Budget, Categorie, Data, Gebruiker, InactieveCategorie, Rekening, RekeningLid, Spaardoel, Storting, Transactie,
} from '../models/types'

// Kleine bouwstenen voor de controles hieronder
type Obj = Record<string, unknown>

const isObject = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const isStr = (x: unknown): x is string => typeof x === 'string'
const isNumOfNull = (x: unknown): boolean => x === null || isNum(x)
/** Is x één van de toegelaten tekstwaarden (zoals een CHECK-constraint)? */
const isEen = <T extends string>(x: unknown, opties: readonly T[]): x is T =>
  isStr(x) && (opties as readonly string[]).includes(x)
/** Tekst in de vorm 'YYYY-MM-DD'. */
const isDatum = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x)

// Eén guard per tabel: controleert elk veld en zijn type
export const isGebruiker = (x: unknown): x is Gebruiker =>
  isObject(x) && isNum(x.id) && isStr(x.naam) && isStr(x.email) &&
  isEen(x.rol, ['gebruiker', 'beheerder'] as const) && isStr(x.aangemaakt_op)

export const isRekening = (x: unknown): x is Rekening =>
  isObject(x) && isNum(x.id) && isStr(x.naam) &&
  isEen(x.type, ['zicht', 'spaar', 'cash'] as const) && isNum(x.beginsaldo) && isStr(x.aangemaakt_op)

export const isRekeningLid = (x: unknown): x is RekeningLid =>
  isObject(x) && isNum(x.rekening_id) && isNum(x.gebruiker_id) &&
  isEen(x.rol, ['eigenaar', 'bewerker', 'lezer'] as const)

export const isCategorie = (x: unknown): x is Categorie =>
  isObject(x) && isNum(x.id) && isNumOfNull(x.gebruiker_id) && isStr(x.naam) &&
  isEen(x.type, ['inkomst', 'uitgave'] as const) && isStr(x.kleur)

export const isInactieveCategorie = (x: unknown): x is InactieveCategorie =>
  isObject(x) && isNum(x.gebruiker_id) && isNum(x.categorie_id)

export const isTransactie = (x: unknown): x is Transactie =>
  isObject(x) && isNum(x.id) && isNum(x.rekening_id) && isNum(x.betaald_door) &&
  isNumOfNull(x.categorie_id) && isNumOfNull(x.naar_rekening_id) &&
  isNum(x.bedrag) && isDatum(x.datum) && isStr(x.omschrijving)

export const isBudget = (x: unknown): x is Budget =>
  isObject(x) && isNum(x.id) && isNum(x.gebruiker_id) && isNum(x.categorie_id) &&
  isDatum(x.maand) && isNum(x.limiet)

export const isSpaardoel = (x: unknown): x is Spaardoel =>
  isObject(x) && isNum(x.id) && isNum(x.gebruiker_id) && isNum(x.rekening_id) && isStr(x.naam) &&
  isNum(x.doelbedrag) && isDatum(x.deadline) && isStr(x.aangemaakt_op)

export const isStorting = (x: unknown): x is Storting =>
  isObject(x) && isNum(x.id) && isNum(x.spaardoel_id) && isNum(x.bedrag) && isDatum(x.datum)

/** Is x een array waarvan ELK element de guard doorstaat? */
const isLijst = <T>(x: unknown, guard: (y: unknown) => y is T): x is T[] =>
  Array.isArray(x) && x.every(guard)

/** Volledige controle van de data uit de database. */
export const isData = (x: unknown): x is Data =>
  isObject(x) &&
  isLijst(x.gebruikers, isGebruiker) &&
  isLijst(x.rekeningen, isRekening) &&
  isLijst(x.rekening_leden, isRekeningLid) &&
  isLijst(x.categorieen, isCategorie) &&
  isLijst(x.inactieve_categorieen, isInactieveCategorie) &&
  isLijst(x.transacties, isTransactie) &&
  isLijst(x.budgetten, isBudget) &&
  isLijst(x.spaardoelen, isSpaardoel) &&
  isLijst(x.spaardoel_stortingen, isStorting)

// Type guards: controleren of onbekende JSON (uit de database-API) echt onze Data is.
import type { // alleen types (verdwijnen na het compileren):
  Budget, Categorie, Data, Gebruiker, InactieveCategorie, Rekening, RekeningLid, Spaardoel, Storting, Transactie, // één type per tabel + Data
} from '../models/types' // uit het bestand met alle datamodellen

type Obj = Record<string, unknown> // een object met onbekende velden

const isObject = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x) // is x een gewoon object (geen null, geen array)?
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) // is x een echt getal (geen NaN of oneindig)?
const isStr = (x: unknown): x is string => typeof x === 'string' // is x tekst?
const isNumOfNull = (x: unknown): boolean => x === null || isNum(x) // is x een getal of null (voor optionele verwijzingen)?
const isEen = <T extends string>(x: unknown, opties: readonly T[]): x is T => // is x één van de toegelaten tekstwaarden (zoals een CHECK-constraint)?
  isStr(x) && (opties as readonly string[]).includes(x) // x moet tekst zijn en in de lijst voorkomen
const isDatum = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) // tekst in de vorm 'YYYY-MM-DD'

export const isGebruiker = (x: unknown): x is Gebruiker => // is x een geldige rij uit de tabel gebruikers?
  isObject(x) && isNum(x.id) && isStr(x.naam) && isStr(x.email) && // object met id, naam en e-mail ...
  isEen(x.rol, ['gebruiker', 'beheerder'] as const) && isStr(x.aangemaakt_op) // ... een toegelaten rol en een aanmaakdatum

export const isRekening = (x: unknown): x is Rekening => // is x een geldige rekening?
  isObject(x) && isNum(x.id) && isStr(x.naam) && // object met id en naam ...
  isEen(x.type, ['zicht', 'spaar', 'cash'] as const) && isNum(x.beginsaldo) && isStr(x.aangemaakt_op) // ... toegelaten type, beginsaldo en aanmaakdatum

export const isRekeningLid = (x: unknown): x is RekeningLid => // is x een geldige koppeling rekening-gebruiker?
  isObject(x) && isNum(x.rekening_id) && isNum(x.gebruiker_id) && // object met beide verwijzingen ...
  isEen(x.rol, ['eigenaar', 'bewerker', 'lezer'] as const) // ... en een toegelaten rol

export const isCategorie = (x: unknown): x is Categorie => // is x een geldige categorie?
  isObject(x) && isNum(x.id) && isNumOfNull(x.gebruiker_id) && isStr(x.naam) && // object met id, gebruiker (null = standaardcategorie) en naam ...
  isEen(x.type, ['inkomst', 'uitgave'] as const) && isStr(x.kleur) // ... toegelaten type en een kleur

export const isInactieveCategorie = (x: unknown): x is InactieveCategorie => // is x een geldige rij 'categorie verborgen voor gebruiker'?
  isObject(x) && isNum(x.gebruiker_id) && isNum(x.categorie_id) // object met beide verwijzingen

export const isTransactie = (x: unknown): x is Transactie => // is x een geldige transactie?
  isObject(x) && isNum(x.id) && isNum(x.rekening_id) && isNum(x.betaald_door) && // object met id, rekening en betaler ...
  isNumOfNull(x.categorie_id) && isNumOfNull(x.naar_rekening_id) && // ... categorie en doelrekening (elk mag null zijn) ...
  isNum(x.bedrag) && isDatum(x.datum) && isStr(x.omschrijving) // ... bedrag als getal, geldige datum en omschrijving

export const isBudget = (x: unknown): x is Budget => // is x een geldig budget?
  isObject(x) && isNum(x.id) && isNum(x.gebruiker_id) && isNum(x.categorie_id) && // object met id, gebruiker en categorie ...
  isDatum(x.maand) && isNum(x.limiet) // ... maand als datum en een limiet

export const isSpaardoel = (x: unknown): x is Spaardoel => // is x een geldig spaardoel?
  isObject(x) && isNum(x.id) && isNum(x.gebruiker_id) && isNum(x.rekening_id) && isStr(x.naam) && // object met id, gebruiker, rekening en naam ...
  isNum(x.doelbedrag) && isDatum(x.deadline) && isStr(x.aangemaakt_op) // ... doelbedrag, deadline en aanmaakdatum

export const isStorting = (x: unknown): x is Storting => // is x een geldige storting naar een spaardoel?
  isObject(x) && isNum(x.id) && isNum(x.spaardoel_id) && isNum(x.bedrag) && isDatum(x.datum) // object met id, spaardoel, bedrag en datum

const isLijst = <T>(x: unknown, guard: (y: unknown) => y is T): x is T[] => // is x een array waarvan ELK element de guard doorstaat?
  Array.isArray(x) && x.every(guard) // eerst controleren dat het een array is, dan elk element

export const isData = (x: unknown): x is Data => // volledige controle van de data uit de database
  isObject(x) && // het geheel moet een object zijn
  isLijst(x.gebruikers, isGebruiker) && // met een lijst geldige gebruikers
  isLijst(x.rekeningen, isRekening) && // een lijst geldige rekeningen
  isLijst(x.rekening_leden, isRekeningLid) && // een lijst geldige rekeningleden
  isLijst(x.categorieen, isCategorie) && // een lijst geldige categorieën
  isLijst(x.inactieve_categorieen, isInactieveCategorie) && // een lijst verborgen categorieën
  isLijst(x.transacties, isTransactie) && // een lijst geldige transacties
  isLijst(x.budgetten, isBudget) && // een lijst geldige budgetten
  isLijst(x.spaardoelen, isSpaardoel) && // een lijst geldige spaardoelen
  isLijst(x.spaardoel_stortingen, isStorting) // en een lijst geldige stortingen

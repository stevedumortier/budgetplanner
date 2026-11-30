// Interfaces met DEZELFDE velden als de tabellen in database/01_schema.sql.
// Zo kan de opslagklasse later vervangen worden door een API zonder de rest te herschrijven.

export type GebruikerRol = 'gebruiker' | 'beheerder'
export type RekeningType = 'zicht' | 'spaar' | 'cash'
export type LidRol = 'eigenaar' | 'bewerker' | 'lezer'
export type CategorieType = 'inkomst' | 'uitgave'
/** Afgeleid, niet bewaard: een transactie met naar_rekening_id is een overboeking. */
export type TransactieSoort = CategorieType | 'overboeking'

export interface Gebruiker {
  id: number
  naam: string
  email: string
  rol: GebruikerRol
  aangemaakt_op: string
}

export interface Rekening {
  id: number
  naam: string
  type: RekeningType
  beginsaldo: number
  aangemaakt_op: string
}

export interface RekeningLid {
  rekening_id: number
  gebruiker_id: number
  rol: LidRol
}

export interface Categorie {
  id: number
  /** null = standaardcategorie (beheerd door de beheerder) */
  gebruiker_id: number | null
  naam: string
  type: CategorieType
  kleur: string
}

/** Koppeltabel: categorieën die een gebruiker heeft uitgezet (geen rij = actief). */
export interface InactieveCategorie {
  gebruiker_id: number
  categorie_id: number
}

export interface Transactie {
  id: number
  rekening_id: number
  betaald_door: number
  /** ingevuld bij inkomst/uitgave, null bij een overboeking */
  categorie_id: number | null
  /** ingevuld bij een overboeking, anders null */
  naar_rekening_id: number | null
  bedrag: number
  /** 'YYYY-MM-DD' */
  datum: string
  omschrijving: string
}

export interface Budget {
  id: number
  gebruiker_id: number
  categorie_id: number
  /** eerste dag van de maand, 'YYYY-MM-01' */
  maand: string
  limiet: number
}

export interface Spaardoel {
  id: number
  gebruiker_id: number
  rekening_id: number
  naam: string
  doelbedrag: number
  /** 'YYYY-MM-DD' */
  deadline: string
  aangemaakt_op: string
}

export interface Storting {
  id: number
  spaardoel_id: number
  bedrag: number
  datum: string
}

/** Alle tabellen samen: zo staat het in localStorage. */
export interface Data {
  gebruikers: Gebruiker[]
  rekeningen: Rekening[]
  rekening_leden: RekeningLid[]
  categorieen: Categorie[]
  inactieve_categorieen: InactieveCategorie[]
  transacties: Transactie[]
  budgetten: Budget[]
  spaardoelen: Spaardoel[]
  spaardoel_stortingen: Storting[]
}

/** Tabellen met een eigen id (alles behalve de koppeltabellen). */
export type TabelMetId = Exclude<keyof Data, 'rekening_leden' | 'inactieve_categorieen'>
export type Rij<T extends TabelMetId> = Data[T][number]

/** Resultaat van een regel of validatie: gelukt met een waarde, of een foutboodschap. */
export type Result<T> = { ok: true; waarde: T } | { ok: false; fout: string }

export const gelukt = <T>(waarde: T): Result<T> => ({ ok: true, waarde })
export const mislukt = <T = never>(fout: string): Result<T> => ({ ok: false, fout })

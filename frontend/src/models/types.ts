// Interfaces met DEZELFDE velden als de tabellen in database/01_schema.sql.
// Zo kan de opslagklasse later vervangen worden door een API zonder de rest te herschrijven.

export type GebruikerRol = 'gebruiker' | 'beheerder' // toegelaten rollen van een gebruiker (zoals de CHECK-constraint in het schema)
export type RekeningType = 'zicht' | 'spaar' | 'cash' // toegelaten soorten rekeningen
export type LidRol = 'eigenaar' | 'bewerker' | 'lezer' // toegelaten rollen van een gebruiker op een rekening
export type CategorieType = 'inkomst' | 'uitgave' // een categorie is voor inkomsten of voor uitgaven
export type TransactieSoort = CategorieType | 'overboeking' // afgeleid, niet bewaard: een transactie met naar_rekening_id is een overboeking

export interface Gebruiker { // een persoon die kan inloggen; een beheerder beheert ook de standaardcategorieën
  id: number // uniek nummer (primaire sleutel)
  naam: string // volledige naam
  email: string // e-mailadres (uniek)
  rol: GebruikerRol // 'gebruiker' of 'beheerder'
  aangemaakt_op: string // datum en tijd van aanmaken
} // einde Gebruiker

export interface Rekening { // bank- of cashrekening; het huidige saldo wordt berekend uit beginsaldo + transacties
  id: number // uniek nummer
  naam: string // naam van de rekening, bv. 'Gezamenlijke rekening'
  type: RekeningType // zicht, spaar of cash
  beginsaldo: number // saldo bij het aanmaken van de rekening
  aangemaakt_op: string // datum en tijd van aanmaken
} // einde Rekening

export interface RekeningLid { // koppeltabel: welke gebruiker toegang heeft tot welke rekening, en met welke rol
  rekening_id: number // verwijzing naar de rekening
  gebruiker_id: number // verwijzing naar de gebruiker
  rol: LidRol // eigenaar, bewerker of lezer
} // einde RekeningLid

export interface Categorie { // categorie voor inkomsten of uitgaven, met een kleur voor grafieken en labels
  id: number // uniek nummer
  gebruiker_id: number | null // eigenaar van de categorie; null = standaardcategorie (beheerd door de beheerder)
  naam: string // naam, bv. 'Boodschappen'
  type: CategorieType // inkomst of uitgave
  kleur: string // hexkleur, bv. '#E8A54B'
} // einde Categorie

export interface InactieveCategorie { // koppeltabel: categorieën die een gebruiker heeft uitgezet (geen rij = actief)
  gebruiker_id: number // verwijzing naar de gebruiker
  categorie_id: number // verwijzing naar de uitgezette categorie
} // einde InactieveCategorie

export interface Transactie { // één geldbeweging: inkomst, uitgave of overboeking tussen twee rekeningen
  id: number // uniek nummer
  rekening_id: number // rekening waarvan (of waarop) het geld gaat
  betaald_door: number // gebruiker die de transactie deed
  categorie_id: number | null // ingevuld bij inkomst/uitgave, null bij een overboeking
  naar_rekening_id: number | null // ingevuld bij een overboeking (de doelrekening), anders null
  bedrag: number // altijd positief; of het erbij of eraf gaat volgt uit de soort
  datum: string // 'YYYY-MM-DD'
  omschrijving: string // korte tekst, bv. 'Colruyt'
} // einde Transactie

export interface Budget { // maandelijkse limiet die een gebruiker instelt voor één uitgavencategorie
  id: number // uniek nummer
  gebruiker_id: number // eigenaar van het budget
  categorie_id: number // de uitgavencategorie
  maand: string // eerste dag van de maand, 'YYYY-MM-01'
  limiet: number // maximaal bedrag voor die maand
} // einde Budget

export interface Spaardoel { // bedrag dat een gebruiker tegen een deadline wil sparen, gereserveerd op een rekening
  id: number // uniek nummer
  gebruiker_id: number // eigenaar van het spaardoel
  rekening_id: number // rekening waarop het geld gereserveerd wordt
  naam: string // naam, bv. 'Zomervakantie'
  doelbedrag: number // bedrag dat bereikt moet worden
  deadline: string // 'YYYY-MM-DD'
  aangemaakt_op: string // datum van aanmaken (start van de spaarperiode)
} // einde Spaardoel

export interface Storting { // bedrag dat aan een spaardoel is toegewezen
  id: number // uniek nummer
  spaardoel_id: number // verwijzing naar het spaardoel
  bedrag: number // gestort bedrag
  datum: string // datum van de storting, 'YYYY-MM-DD'
} // einde Storting

export interface Data { // alle tabellen samen: zo laadt de opslagklasse ze uit de database
  gebruikers: Gebruiker[] // tabel gebruikers
  rekeningen: Rekening[] // tabel rekeningen
  rekening_leden: RekeningLid[] // tabel rekening_leden
  categorieen: Categorie[] // tabel categorieen
  inactieve_categorieen: InactieveCategorie[] // tabel inactieve_categorieen
  transacties: Transactie[] // tabel transacties
  budgetten: Budget[] // tabel budgetten
  spaardoelen: Spaardoel[] // tabel spaardoelen
  spaardoel_stortingen: Storting[] // tabel spaardoel_stortingen
} // einde Data

export type TabelMetId = Exclude<keyof Data, 'rekening_leden' | 'inactieve_categorieen'> // namen van de tabellen met een eigen id (alles behalve de koppeltabellen)
export type Rij<T extends TabelMetId> = Data[T][number] // type van één rij in tabel T, bv. Rij<'transacties'> = Transactie

export type Result<T> = { ok: true; waarde: T } | { ok: false; fout: string } // resultaat van een regel of validatie: gelukt met een waarde, of een foutboodschap

export const gelukt = <T>(waarde: T): Result<T> => ({ ok: true, waarde }) // maakt een geslaagd resultaat met een waarde
export const mislukt = <T = never>(fout: string): Result<T> => ({ ok: false, fout }) // maakt een mislukt resultaat met een foutboodschap

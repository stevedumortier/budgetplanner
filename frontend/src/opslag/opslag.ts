// Opslagklasse: leest en schrijft alle data als JSON in localStorage.
// Later kan deze klasse vervangen worden door een klasse die met fetch() een API aanspreekt.
import type { Data, LidRol, Rij, TabelMetId } from '../models/types'
import { isData } from '../validatie/guards'
import { startdata } from './startdata'

/** Sleutel in localStorage; '-v1' laat toe om later een nieuw formaat te herkennen. */
const SLEUTEL = 'budgetplanner-data-v1'

/** Diepe kopie, zodat niemand per ongeluk de startdata wijzigt. */
const kopie = <T>(x: T): T => structuredClone(x)

/** Houdt alle data in het geheugen en schrijft na elke wijziging alles terug naar localStorage. */
export class Opslag {
  private data: Data
  /** true als de opgeslagen data kapot was en we de startdata herstelden */
  readonly hersteld: boolean

  /** Laadt de data; schrijft ze meteen weg als het de eerste keer is of als ze hersteld moest worden. */
  constructor() {
    const resultaat = Opslag.lees()
    this.data = resultaat.data
    this.hersteld = resultaat.hersteld
    if (resultaat.hersteld || localStorage.getItem(SLEUTEL) === null) this.bewaar()
  }

  /** Leest en controleert de JSON uit localStorage; valt terug op de startdata als ze ontbreekt of ongeldig is. */
  private static lees(): { data: Data; hersteld: boolean } {
    const tekst = localStorage.getItem(SLEUTEL)
    if (tekst === null) return { data: kopie(startdata), hersteld: false }
    try {
      const json: unknown = JSON.parse(tekst)
      // Data van vóór de tabel inactieve_categorieen bestond: alles was toen actief
      if (typeof json === 'object' && json !== null && !('inactieve_categorieen' in json)) {
        Object.assign(json, { inactieve_categorieen: [] })
      }
      // Typecontrole: alleen data met de juiste vorm wordt aanvaard
      if (isData(json)) return { data: json, hersteld: false }
      return { data: kopie(startdata), hersteld: true }
    // Ongeldige JSON (bv. handmatig aangepast): opnieuw beginnen met de startdata
    } catch {
      return { data: kopie(startdata), hersteld: true }
    }
  }

  /** Schrijft de volledige dataset als JSON naar localStorage. */
  private bewaar(): void {
    localStorage.setItem(SLEUTEL, JSON.stringify(this.data))
  }

  /** Alleen-lezen toegang tot alle tabellen. */
  get alles(): Readonly<Data> {
    return this.data
  }

  /** Alle rijen van één tabel (dezelfde array, dus niet rechtstreeks aanpassen). */
  lijst<T extends TabelMetId>(tabel: T): Rij<T>[] {
    return this.data[tabel] as Rij<T>[]
  }

  /** Zoekt één rij op id, of undefined als die niet bestaat. */
  zoek<T extends TabelMetId>(tabel: T, id: number): Rij<T> | undefined {
    return this.lijst(tabel).find((rij) => rij.id === id)
  }

  /** Voegt een rij toe met een nieuw id (zoals GENERATED ALWAYS AS IDENTITY). */
  voegToe<T extends TabelMetId>(tabel: T, rij: Omit<Rij<T>, 'id'>): Rij<T> {
    const lijst = this.lijst(tabel)
    // Nieuw id = hoogste bestaande id + 1
    const id = lijst.reduce((max, r) => Math.max(max, r.id), 0) + 1
    const nieuw = { ...rij, id } as Rij<T>
    lijst.push(nieuw)
    this.bewaar()
    return nieuw
  }

  /** Overschrijft de opgegeven velden van een bestaande rij (zoals UPDATE ... WHERE id = ?). */
  wijzig<T extends TabelMetId>(tabel: T, id: number, velden: Partial<Omit<Rij<T>, 'id'>>): void {
    const rij = this.zoek(tabel, id)
    if (!rij) throw new Error(`Rij ${id} bestaat niet in ${tabel}`)
    Object.assign(rij, velden)
    this.bewaar()
  }

  /** Verwijdert een rij en voert de ON DELETE CASCADE-regels van de database na. */
  verwijder<T extends TabelMetId>(tabel: T, id: number): void {
    const d = this.data
    switch (tabel) {
      // Rekening weg: ook haar transacties (in en uit), leden en spaardoelen met hun stortingen
      case 'rekeningen':
        d.transacties = d.transacties.filter((t) => t.rekening_id !== id && t.naar_rekening_id !== id)
        d.rekening_leden = d.rekening_leden.filter((l) => l.rekening_id !== id)
        for (const doel of d.spaardoelen.filter((s) => s.rekening_id === id)) this.verwijderStortingen(doel.id)
        d.spaardoelen = d.spaardoelen.filter((s) => s.rekening_id !== id)
        break
      // Categorie weg: ook de budgetten en aan/uit-instellingen voor die categorie
      case 'categorieen':
        d.budgetten = d.budgetten.filter((b) => b.categorie_id !== id)
        d.inactieve_categorieen = d.inactieve_categorieen.filter((i) => i.categorie_id !== id)
        break
      // Spaardoel weg: ook de stortingen ervan
      case 'spaardoelen':
        this.verwijderStortingen(id)
        break
    }
    const lijst = this.lijst(tabel)
    // Daarna de rij zelf verwijderen
    const index = lijst.findIndex((r) => r.id === id)
    if (index >= 0) lijst.splice(index, 1)
    this.bewaar()
  }

  /** Verwijdert alle stortingen van één spaardoel. */
  private verwijderStortingen(spaardoelId: number): void {
    this.data.spaardoel_stortingen = this.data.spaardoel_stortingen.filter((s) => s.spaardoel_id !== spaardoelId)
  }

  /** Geeft een gebruiker een rol op een rekening, of verwijdert de toegang (rol null). */
  zetLid(rekening_id: number, gebruiker_id: number, rol: LidRol | null): void {
    const d = this.data
    // Eerst een eventuele bestaande rol weghalen, daarna (indien nodig) de nieuwe toevoegen
    d.rekening_leden = d.rekening_leden.filter((l) => !(l.rekening_id === rekening_id && l.gebruiker_id === gebruiker_id))
    if (rol) d.rekening_leden.push({ rekening_id, gebruiker_id, rol })
    this.bewaar()
  }

  /** Zet een categorie aan of uit voor één gebruiker (rij in inactieve_categorieen). */
  zetActief(gebruiker_id: number, categorie_id: number, actief: boolean): void {
    const d = this.data
    // Actief = geen rij; inactief = precies één rij
    d.inactieve_categorieen = d.inactieve_categorieen.filter((i) => !(i.gebruiker_id === gebruiker_id && i.categorie_id === categorie_id))
    if (!actief) d.inactieve_categorieen.push({ gebruiker_id, categorie_id })
    this.bewaar()
  }

  /** Verplaatst alle transacties van de ene categorie naar de andere (verwijderbeveiliging). */
  verplaatsTransacties(vanCategorie: number, naarCategorie: number): number {
    let aantal = 0
    for (const t of this.data.transacties) {
      if (t.categorie_id === vanCategorie) {
        t.categorie_id = naarCategorie
        aantal++
      }
    }
    this.bewaar()
    return aantal
  }

  /** Zet alles terug naar de startdata. */
  reset(): void {
    this.data = kopie(startdata)
    this.bewaar()
  }
}

/** Eén gedeelde instantie die alle pagina's gebruiken. */
export const opslag = new Opslag()

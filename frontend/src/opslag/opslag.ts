// Opslagklasse: de enige plek die data leest en schrijft.
// Alle data komt uit de online PostgreSQL-database op Supabase, via de REST-API (zie supabase.ts).
// Bij het openen van een pagina worden alle tabellen geladen en in het geheugen gezet (this.data),
// zodat de pagina's ze meteen kunnen lezen. Wijzigen is asynchroon (await): eerst naar de database,
// en pas als de database het aanvaardt, ook in het geheugen.
import type { Data, LidRol, Rij, TabelMetId } from '../models/types'
import { isData } from '../validatie/guards'
import { api, online } from './supabase'

/** Sortering per tabel bij het laden uit de database (koppeltabellen hebben geen id). */
const VOLGORDE: Record<keyof Data, string> = {
  gebruikers: 'id', rekeningen: 'id', rekening_leden: 'rekening_id,gebruiker_id', categorieen: 'id',
  inactieve_categorieen: 'gebruiker_id,categorie_id', transacties: 'id', budgetten: 'id',
  spaardoelen: 'id', spaardoel_stortingen: 'id',
}

export class Opslag {
  private data: Data

  private constructor(data: Data) {
    this.data = data
  }

  /** Laadt alle data uit de online database. Lukt dat niet, dan toont de pagina een foutmelding (zie main). */
  static async laad(): Promise<Opslag> {
    if (!online) throw new Error('Er is geen database ingesteld: VITE_SUPABASE_URL en VITE_SUPABASE_KEY ontbreken.')
    return new Opslag(await Opslag.leesDatabase())
  }

  /** Haalt alle 9 tabellen tegelijk op (SELECT * per tabel) en controleert ze met de type guards. */
  private static async leesDatabase(): Promise<Data> {
    const tabellen = Object.keys(VOLGORDE) as (keyof Data)[]
    const rijen = await Promise.all(tabellen.map((t) => api<unknown[]>(`${t}?select=*&order=${VOLGORDE[t]}`)))
    const json: unknown = Object.fromEntries(tabellen.map((t, i) => [t, rijen[i]]))
    if (!isData(json)) throw new Error('De database gaf gegevens in een onverwachte vorm terug.')
    return json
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

  /** INSERT: de database geeft de nieuwe rij terug, met het id dat ze zelf koos (GENERATED ALWAYS AS IDENTITY). */
  async voegToe<T extends TabelMetId>(tabel: T, rij: Omit<Rij<T>, 'id'>): Promise<Rij<T>> {
    const [nieuw] = await api<Rij<T>[]>(tabel, { method: 'POST', body: rij })
    this.lijst(tabel).push(nieuw)
    return nieuw
  }

  /** UPDATE ... WHERE id = ?: overschrijft de opgegeven velden. */
  async wijzig<T extends TabelMetId>(tabel: T, id: number, velden: Partial<Omit<Rij<T>, 'id'>>): Promise<void> {
    const rij = this.zoek(tabel, id)
    if (!rij) throw new Error(`Rij ${id} bestaat niet in ${tabel}`)
    await api(`${tabel}?id=eq.${id}`, { method: 'PATCH', body: velden })
    Object.assign(rij, velden)
  }

  /**
   * DELETE ... WHERE id = ?. In de database doen de ON DELETE CASCADE-regels de rest;
   * in het geheugen voeren we dezelfde regels hieronder zelf uit, zodat de pagina klopt zonder alles te herladen.
   */
  async verwijder<T extends TabelMetId>(tabel: T, id: number): Promise<void> {
    await api(`${tabel}?id=eq.${id}`, { method: 'DELETE' })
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
  }

  /** Verwijdert alle stortingen van één spaardoel (in het geheugen). */
  private verwijderStortingen(spaardoelId: number): void {
    this.data.spaardoel_stortingen = this.data.spaardoel_stortingen.filter((s) => s.spaardoel_id !== spaardoelId)
  }

  /** Geeft een gebruiker een rol op een rekening, of verwijdert de toegang (rol null). */
  async zetLid(rekening_id: number, gebruiker_id: number, rol: LidRol | null): Promise<void> {
    // Met rol: toevoegen of de bestaande rol overschrijven (upsert op de samengestelde sleutel); zonder rol: DELETE
    if (rol) await api('rekening_leden', { method: 'POST', body: { rekening_id, gebruiker_id, rol }, prefer: 'resolution=merge-duplicates' })
    else await api(`rekening_leden?rekening_id=eq.${rekening_id}&gebruiker_id=eq.${gebruiker_id}`, { method: 'DELETE' })
    const d = this.data
    d.rekening_leden = d.rekening_leden.filter((l) => !(l.rekening_id === rekening_id && l.gebruiker_id === gebruiker_id))
    if (rol) d.rekening_leden.push({ rekening_id, gebruiker_id, rol })
  }

  /** Zet een categorie aan of uit voor één gebruiker (rij in inactieve_categorieen: actief = geen rij). */
  async zetActief(gebruiker_id: number, categorie_id: number, actief: boolean): Promise<void> {
    if (actief) await api(`inactieve_categorieen?gebruiker_id=eq.${gebruiker_id}&categorie_id=eq.${categorie_id}`, { method: 'DELETE' })
    else await api('inactieve_categorieen', { method: 'POST', body: { gebruiker_id, categorie_id }, prefer: 'resolution=ignore-duplicates' })
    const d = this.data
    d.inactieve_categorieen = d.inactieve_categorieen.filter((i) => !(i.gebruiker_id === gebruiker_id && i.categorie_id === categorie_id))
    if (!actief) d.inactieve_categorieen.push({ gebruiker_id, categorie_id })
  }

  /** Verplaatst alle transacties van de ene categorie naar de andere (verwijderbeveiliging): één UPDATE. */
  async verplaatsTransacties(vanCategorie: number, naarCategorie: number): Promise<number> {
    await api(`transacties?categorie_id=eq.${vanCategorie}`, { method: 'PATCH', body: { categorie_id: naarCategorie } })
    let aantal = 0
    for (const t of this.data.transacties) {
      if (t.categorie_id === vanCategorie) {
        t.categorie_id = naarCategorie
        aantal++
      }
    }
    return aantal
  }

  /** Zet de testgegevens terug via de functie herstel_testdata() uit 05_supabase.sql. */
  async reset(): Promise<void> {
    await api('rpc/herstel_testdata', { method: 'POST', body: {} })
    this.data = await Opslag.leesDatabase()
  }
}

/** Eén gedeelde instantie die alle pagina's gebruiken. De pagina wacht tot de data uit de database geladen is. */
export const opslag = await laadOfToonFout()

/** Laadt de data; lukt dat niet, dan vervangt een duidelijke foutmelding de pagina en stopt het script. */
async function laadOfToonFout(): Promise<Opslag> {
  try {
    return await Opslag.laad()
  } catch (fout) {
    console.error(fout)
    const reden = fout instanceof Error ? fout.message : String(fout)
    document.body.innerHTML = `
      <main style="max-width:36rem;margin:15vh auto;padding:0 1rem;font-family:Inter,system-ui,sans-serif;color:#f4f1ec">
        <h1 style="font-family:Anton,Impact,sans-serif;font-size:3rem;text-transform:uppercase;line-height:1">Database niet bereikbaar</h1>
        <p style="margin-top:1rem;color:#a8a29e">De app haalt alle gegevens uit de online database, maar die kon niet geladen worden. Controleer je internetverbinding en probeer opnieuw.</p>
        <p style="margin-top:1rem;font-size:.875rem;color:#78716c">Reden: ${reden.replace(/</g, '&lt;')}</p>
        <button onclick="location.reload()" style="margin-top:1.5rem;padding:.75rem 1.25rem;border-radius:999px;background:#e8a54b;color:#0a0a0a;font-weight:600;border:0;cursor:pointer">Opnieuw proberen</button>
      </main>`
    throw fout
  }
}

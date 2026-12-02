// Opslagklasse: de enige plek die data leest en schrijft.
// Alle data komt uit de online PostgreSQL-database op Supabase, via de REST-API (zie supabase.ts).
// Bij het openen van een pagina worden alle tabellen geladen en in het geheugen gezet (this.data),
// zodat de pagina's ze meteen kunnen lezen. Wijzigen is asynchroon (await): eerst naar de database,
// en pas als de database het aanvaardt, ook in het geheugen.
import type { Data, LidRol, Rij, TabelMetId } from '../models/types' // types van de data, een rol, een rij en de tabelnamen met id
import { isData } from '../validatie/guards' // controleert of de JSON uit de database echt de vorm van Data heeft
import { api, online } from './supabase' // functie voor een verzoek naar de database, en of de database ingesteld is

const VOLGORDE: Record<keyof Data, string> = { // sortering per tabel bij het laden uit de database (koppeltabellen hebben geen id)
  gebruikers: 'id', rekeningen: 'id', rekening_leden: 'rekening_id,gebruiker_id', categorieen: 'id', // sorteren op id, koppeltabel op beide sleutels
  inactieve_categorieen: 'gebruiker_id,categorie_id', transacties: 'id', budgetten: 'id', // idem
  spaardoelen: 'id', spaardoel_stortingen: 'id', // idem
} // einde VOLGORDE

export class Opslag { // de klasse die alle data beheert
  private data: Data // alle tabellen in het geheugen; private = alleen deze klasse mag ze rechtstreeks aanpassen

  private constructor(data: Data) { // private: een Opslag maak je alleen via Opslag.laad()
    this.data = data // de geladen data bewaren
  } // einde constructor

  static async laad(): Promise<Opslag> { // laadt alle data uit de online database; lukt dat niet, dan toont de pagina een foutmelding (zie onderaan)
    if (!online) throw new Error('Er is geen database ingesteld: VITE_SUPABASE_URL en VITE_SUPABASE_KEY ontbreken.') // zonder URL en sleutel kan er niets geladen worden
    return new Opslag(await Opslag.leesDatabase()) // data ophalen en er een Opslag mee maken
  } // einde laad

  private static async leesDatabase(): Promise<Data> { // haalt alle 9 tabellen tegelijk op (SELECT * per tabel) en controleert ze met de type guards
    const tabellen = Object.keys(VOLGORDE) as (keyof Data)[] // de namen van alle tabellen
    const rijen = await Promise.all(tabellen.map((t) => api<unknown[]>(`${t}?select=*&order=${VOLGORDE[t]}`))) // per tabel een verzoek, allemaal tegelijk; wacht tot ze alle 9 klaar zijn
    const json: unknown = Object.fromEntries(tabellen.map((t, i) => [t, rijen[i]])) // samenvoegen tot één object { tabelnaam: rijen }
    if (!isData(json)) throw new Error('De database gaf gegevens in een onverwachte vorm terug.') // vorm controleren; klopt ze niet, dan een fout
    return json // nu weet TypeScript dat json van het type Data is
  } // einde leesDatabase

  get alles(): Readonly<Data> { // alleen-lezen toegang tot alle tabellen
    return this.data // Readonly: de pagina's kunnen de data lezen maar (volgens TypeScript) niet aanpassen
  } // einde alles

  lijst<T extends TabelMetId>(tabel: T): Rij<T>[] { // alle rijen van één tabel (dezelfde array, dus niet rechtstreeks aanpassen)
    return this.data[tabel] as Rij<T>[] // de array van die tabel teruggeven
  } // einde lijst

  zoek<T extends TabelMetId>(tabel: T, id: number): Rij<T> | undefined { // zoekt één rij op id, of undefined als die niet bestaat
    return this.lijst(tabel).find((rij) => rij.id === id) // de eerste rij met dat id
  } // einde zoek

  async voegToe<T extends TabelMetId>(tabel: T, rij: Omit<Rij<T>, 'id'>): Promise<Rij<T>> { // INSERT: de database geeft de nieuwe rij terug, met het id dat ze zelf koos (GENERATED ALWAYS AS IDENTITY)
    const [nieuw] = await api<Rij<T>[]>(tabel, { method: 'POST', body: rij }) // POST = INSERT; het antwoord is een lijst met de ene nieuwe rij
    this.lijst(tabel).push(nieuw) // de nieuwe rij (met id) ook in het geheugen toevoegen
    return nieuw // de nieuwe rij teruggeven
  } // einde voegToe

  async wijzig<T extends TabelMetId>(tabel: T, id: number, velden: Partial<Omit<Rij<T>, 'id'>>): Promise<void> { // UPDATE ... WHERE id = ?: overschrijft de opgegeven velden
    const rij = this.zoek(tabel, id) // de rij in het geheugen opzoeken
    if (!rij) throw new Error(`Rij ${id} bestaat niet in ${tabel}`) // bestaat ze niet, dan een fout
    await api(`${tabel}?id=eq.${id}`, { method: 'PATCH', body: velden }) // PATCH = UPDATE in de database, alleen de opgegeven velden
    Object.assign(rij, velden) // daarna dezelfde velden in het geheugen aanpassen
  } // einde wijzig

  async verwijder<T extends TabelMetId>(tabel: T, id: number): Promise<void> { // DELETE ... WHERE id = ?; in de database doen ON DELETE CASCADE-regels de rest, in het geheugen doen we die hieronder zelf (zodat de pagina klopt zonder alles te herladen)
    await api(`${tabel}?id=eq.${id}`, { method: 'DELETE' }) // DELETE in de database
    const d = this.data // korte naam voor de data in het geheugen
    switch (tabel) { // welke afhankelijke rijen moeten mee verdwijnen?
      case 'rekeningen': // rekening weg: ook haar transacties (in en uit), leden en spaardoelen met hun stortingen
        d.transacties = d.transacties.filter((t) => t.rekening_id !== id && t.naar_rekening_id !== id) // transacties van en naar deze rekening weg
        d.rekening_leden = d.rekening_leden.filter((l) => l.rekening_id !== id) // leden van deze rekening weg
        for (const doel of d.spaardoelen.filter((s) => s.rekening_id === id)) this.verwijderStortingen(doel.id) // stortingen van de spaardoelen op deze rekening weg
        d.spaardoelen = d.spaardoelen.filter((s) => s.rekening_id !== id) // en de spaardoelen zelf
        break // klaar met deze case
      case 'categorieen': // categorie weg: ook de budgetten en aan/uit-instellingen voor die categorie
        d.budgetten = d.budgetten.filter((b) => b.categorie_id !== id) // budgetten voor deze categorie weg
        d.inactieve_categorieen = d.inactieve_categorieen.filter((i) => i.categorie_id !== id) // aan/uit-instellingen voor deze categorie weg
        break // klaar met deze case
      case 'spaardoelen': // spaardoel weg: ook de stortingen ervan
        this.verwijderStortingen(id) // stortingen van dit spaardoel weg
        break // klaar met deze case
    } // einde switch
    const lijst = this.lijst(tabel) // de tabel waaruit de rij zelf weg moet
    const index = lijst.findIndex((r) => r.id === id) // plaats van de rij in de array (-1 als ze er niet in staat)
    if (index >= 0) lijst.splice(index, 1) // de rij zelf verwijderen
  } // einde verwijder

  private verwijderStortingen(spaardoelId: number): void { // verwijdert alle stortingen van één spaardoel (in het geheugen)
    this.data.spaardoel_stortingen = this.data.spaardoel_stortingen.filter((s) => s.spaardoel_id !== spaardoelId) // alleen de stortingen van andere spaardoelen houden
  } // einde verwijderStortingen

  async zetLid(rekening_id: number, gebruiker_id: number, rol: LidRol | null): Promise<void> { // geeft een gebruiker een rol op een rekening, of verwijdert de toegang (rol null)
    if (rol) await api('rekening_leden', { method: 'POST', body: { rekening_id, gebruiker_id, rol }, prefer: 'resolution=merge-duplicates' }) // met rol: toevoegen of de bestaande rol overschrijven (upsert op de samengestelde sleutel)
    else await api(`rekening_leden?rekening_id=eq.${rekening_id}&gebruiker_id=eq.${gebruiker_id}`, { method: 'DELETE' }) // zonder rol: de koppeling verwijderen
    const d = this.data // korte naam voor de data in het geheugen
    d.rekening_leden = d.rekening_leden.filter((l) => !(l.rekening_id === rekening_id && l.gebruiker_id === gebruiker_id)) // de oude koppeling in het geheugen weghalen
    if (rol) d.rekening_leden.push({ rekening_id, gebruiker_id, rol }) // en met rol de nieuwe koppeling toevoegen
  } // einde zetLid

  async zetActief(gebruiker_id: number, categorie_id: number, actief: boolean): Promise<void> { // zet een categorie aan of uit voor één gebruiker (rij in inactieve_categorieen: actief = geen rij)
    if (actief) await api(`inactieve_categorieen?gebruiker_id=eq.${gebruiker_id}&categorie_id=eq.${categorie_id}`, { method: 'DELETE' }) // aanzetten: de rij verwijderen
    else await api('inactieve_categorieen', { method: 'POST', body: { gebruiker_id, categorie_id }, prefer: 'resolution=ignore-duplicates' }) // uitzetten: een rij toevoegen (bestaat ze al, dan niets doen)
    const d = this.data // korte naam voor de data in het geheugen
    d.inactieve_categorieen = d.inactieve_categorieen.filter((i) => !(i.gebruiker_id === gebruiker_id && i.categorie_id === categorie_id)) // de rij in het geheugen weghalen
    if (!actief) d.inactieve_categorieen.push({ gebruiker_id, categorie_id }) // en bij uitzetten opnieuw toevoegen (zo staat ze er nooit dubbel)
  } // einde zetActief

  async verplaatsTransacties(vanCategorie: number, naarCategorie: number): Promise<number> { // verplaatst alle transacties van de ene categorie naar de andere (verwijderbeveiliging): één UPDATE; geeft het aantal terug
    await api(`transacties?categorie_id=eq.${vanCategorie}`, { method: 'PATCH', body: { categorie_id: naarCategorie } }) // UPDATE transacties SET categorie_id = naar WHERE categorie_id = van
    let aantal = 0 // teller voor het aantal verplaatste transacties
    for (const t of this.data.transacties) { // alle transacties in het geheugen overlopen
      if (t.categorie_id === vanCategorie) { // hoort deze bij de oude categorie?
        t.categorie_id = naarCategorie // dan naar de nieuwe categorie verplaatsen
        aantal++ // en tellen
      } // einde if
    } // einde for
    return aantal // het aantal verplaatste transacties teruggeven
  } // einde verplaatsTransacties

  async reset(): Promise<void> { // zet de testgegevens terug via de functie herstel_testdata() uit 05_supabase.sql
    await api('rpc/herstel_testdata', { method: 'POST', body: {} }) // de databasefunctie uitvoeren (rpc = remote procedure call)
    this.data = await Opslag.leesDatabase() // daarna alle data opnieuw laden
  } // einde reset
} // einde klasse Opslag

export const opslag = await laadOfToonFout() // één gedeelde instantie die alle pagina's gebruiken; de pagina wacht tot de data uit de database geladen is

async function laadOfToonFout(): Promise<Opslag> { // laadt de data; lukt dat niet, dan vervangt een duidelijke foutmelding de pagina en stopt het script
  try { // proberen te laden
    return await Opslag.laad() // gelukt: de opslag teruggeven
  } catch (fout) { // laden mislukt
    console.error(fout) // de fout in de console zetten (voor ontwikkelaars)
    const reden = fout instanceof Error ? fout.message : String(fout) // de reden als tekst
    document.body.innerHTML = `
      <main style="max-width:36rem;margin:15vh auto;padding:0 1rem;font-family:Inter,system-ui,sans-serif;color:#f4f1ec">
        <h1 style="font-family:Anton,Impact,sans-serif;font-size:3rem;text-transform:uppercase;line-height:1">Database niet bereikbaar</h1>
        <p style="margin-top:1rem;color:#a8a29e">De app haalt alle gegevens uit de online database, maar die kon niet geladen worden. Controleer je internetverbinding en probeer opnieuw.</p>
        <p style="margin-top:1rem;font-size:.875rem;color:#78716c">Reden: ${reden.replace(/</g, '&lt;')}</p>
        <button onclick="location.reload()" style="margin-top:1.5rem;padding:.75rem 1.25rem;border-radius:999px;background:#e8a54b;color:#0a0a0a;font-weight:600;border:0;cursor:pointer">Opnieuw proberen</button>
      </main>` // de hele pagina vervangen door een foutscherm met titel, uitleg, de reden (< onschadelijk gemaakt) en een knop die de pagina herlaadt; inline stijlen omdat de CSS misschien niet geladen is
    throw fout // de fout opnieuw gooien, zodat de rest van de paginacode niet uitgevoerd wordt
  } // einde try/catch
} // einde laadOfToonFout

// Categorieën: eigen categorieën beheren; de beheerder beheert ook de standaardcategorieën.
// Businessregel 4: een categorie met transacties kan pas weg als de transacties verplaatst zijn.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import type { Categorie, CategorieType } from '../models/types' // types van een categorie en van het categorietype
import { opslag } from '../opslag/opslag' // toegang tot de data
import { actieveCategorieenVan, isActief } from '../regels/berekeningen' // actieve categorieën en 'staat deze categorie aan?'
import { kanCategorieVerwijderen } from '../regels/controle' // businessregel 4: verwijderbeveiliging
import * as v from '../validatie/formulier' // validatie van formuliervelden
import { esc, meervoud } from '../ui/format' // tekst veilig maken en enkelvoud/meervoud
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { opties } from '../ui/onderdelen' // <option>-lijst voor een keuzelijst
import { toast, veilig } from '../ui/toast' // korte meldingen en veilig opslaan
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster' // vensters, velden en foutmeldingen

const gebruiker = startPagina({ pagina: 'categorieen', hoofdactie: { label: 'Categorie toevoegen', actie: () => formulier(null) } }) // lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina
const isBeheerder = gebruiker.rol === 'beheerder' // alleen de beheerder mag standaardcategorieën wijzigen of toevoegen

const KLEUREN = ['#E8A54B', '#F97316', '#EF4444', '#EC4899', '#A855F7', '#8B5CF6', '#3B82F6', '#06B6D4', '#14B8A6', '#22C55E', '#84CC16', '#EAB308'] // kleuren waaruit je kunt kiezen in het formulier

const magBeheren = (c: Categorie) => c.gebruiker_id === gebruiker.id || (c.gebruiker_id === null && isBeheerder) // eigen categorie, of standaardcategorie als je beheerder bent
const aantalTransacties = (id: number) => data.transacties.filter((t) => t.categorie_id === id).length // aantal transacties in een categorie (voor de tekst en de verwijderbeveiliging)

const actief = (c: Categorie) => isActief(c.id, gebruiker.id, data) // staat de categorie aan voor de aangemelde gebruiker?

function item(c: Categorie): string { // HTML voor één rij: schakelaar, kleur, naam, type, aantal transacties en (indien toegelaten) knoppen
  const n = aantalTransacties(c.id) // aantal transacties in deze categorie
  const aan = actief(c) // staat ze aan?
  return `
    <li class="flex items-center gap-3 border-b border-rand py-4 last:border-0 sm:gap-4">
      <button type="button" class="schakelaar" role="switch" aria-checked="${aan}" data-schakel="${c.id}"
        aria-label="${esc(c.naam)} ${aan ? 'uitzetten' : 'aanzetten'}" title="${aan ? 'Actief: staat in je keuzelijsten' : 'Uitgezet: verborgen in je keuzelijsten'}"></button>
      <span class="size-4 shrink-0 rounded-full transition-opacity ${aan ? '' : 'opacity-30'}" style="background:${c.kleur}"></span>
      <div class="min-w-0 flex-1 transition-opacity ${aan ? '' : 'opacity-50'}">
        <p class="truncate font-medium">${esc(c.naam)}</p>
        <p class="truncate text-xs text-gedempt">${aan ? '' : 'Uitgezet · '}${c.type === 'inkomst' ? 'Inkomst' : 'Uitgave'} · ${meervoud(n, 'transactie', 'transacties')}</p>
      </div>
      ${magBeheren(c) ? `
        <button type="button" class="knop-stil px-2.5" data-wijzig="${c.id}" aria-label="${esc(c.naam)} wijzigen" title="Wijzigen">${icoon('pencil')}</button>
        <button type="button" class="knop-stil px-2.5 hover:!text-fout" data-verwijder="${c.id}" aria-label="${esc(c.naam)} verwijderen">${icoon('trash-2')}</button>` : ''}
    </li>` // <li> met een aan/uit-schakelaar (role="switch", aria-checked = aan), een kleurbolletje en de naam (vervaagd als uitgezet), daaronder type en aantal transacties, en alleen als je mag beheren de knoppen Wijzigen en Verwijderen
} // einde item

function teken(): void { // tekent de lijsten met eigen en standaardcategorieën, gesorteerd op type en naam
  const sorteer = (a: Categorie, b: Categorie) => a.type.localeCompare(b.type) || a.naam.localeCompare(b.naam, 'nl') // eerst op type, bij gelijk type op naam (Nederlandse alfabetvolgorde)
  const eigen = data.categorieen.filter((c) => c.gebruiker_id === gebruiker.id).sort(sorteer) // eigen categorieën van de gebruiker
  const standaard = data.categorieen.filter((c) => c.gebruiker_id === null).sort(sorteer) // standaardcategorieën
  $('#eigen').innerHTML = eigen.length === 0 // geen eigen categorieën?
    ? '<li class="py-6 text-gedempt">Nog geen eigen categorieën. Voeg er een toe voor iets wat jij vaak koopt.</li>' // dan een uitleg tonen
    : eigen.map(item).join('') // anders één rij per categorie
  $('#standaard').innerHTML = standaard.map(item).join('') // één rij per standaardcategorie
  const telling = (lijst: Categorie[]) => lijst.length === 0 ? '' : `${lijst.filter(actief).length} van ${lijst.length} actief` // tekst 'x van y actief' (leeg bij een lege lijst)
  $('#telling-eigen').textContent = telling(eigen) // telling bij de eigen categorieën
  $('#telling-standaard').textContent = telling(standaard) // telling bij de standaardcategorieën
  $('#beheer-label').innerHTML = isBeheerder // label bij de standaardcategorieën:
    ? `<span class="badge-ok">${icoon('shield-check')}Jij beheert deze</span>` // beheerder: 'Jij beheert deze'
    : '<span class="badge-neutraal">Alleen de beheerder kan ze wijzigen</span>' // anders: uitleg dat alleen de beheerder ze kan wijzigen
  tekenIconen() // iconen in de nieuwe HTML tekenen
  activeerAnimaties() // animaties starten
} // einde teken

document.querySelector('#inhoud')!.addEventListener('click', (e) => { // één klikhandler voor alle rijen: aan/uit zetten, wijzigen of verwijderen
  const doel = e.target as HTMLElement // het aangeklikte element
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]') // Wijzigen-knop, of null
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]') // Verwijderen-knop, of null
  const schakel = doel.closest<HTMLElement>('[data-schakel]') // schakelaar, of null
  if (schakel) schakelCategorie(Number(schakel.dataset.schakel)) // schakelaar: categorie aan/uit zetten
  if (wijzig) formulier(opslag.zoek('categorieen', Number(wijzig.dataset.wijzig)) ?? null) // Wijzigen: formulier openen met die categorie
  if (verwijder) verwijderCategorie(Number(verwijder.dataset.verwijder)) // Verwijderen: categorie verwijderen
}) // einde klik-handler

async function schakelCategorie(id: number): Promise<void> { // aan/uit per gebruiker: uitgezette categorieën verdwijnen uit de keuzelijsten
  const c = opslag.zoek('categorieen', id) // de categorie opzoeken
  if (!c) return // niet gevonden: niets doen
  const aan = !actief(c) // de nieuwe toestand: het omgekeerde van nu
  if (!(await veilig(() => opslag.zetActief(gebruiker.id, c.id, aan)))) return // opslaan in de database; mislukt: stoppen
  document.querySelector(`[data-schakel="${c.id}"]`)?.setAttribute('aria-checked', String(aan)) // eerst de schakelaar laten schuiven (CSS-overgang) ...
  setTimeout(() => { // ... en na 0,3 s:
    teken() // de lijst (tellers, vervaagde rij) bijwerken
    document.querySelector<HTMLElement>(`[data-schakel="${c.id}"]`)?.focus() // de focus terug op dezelfde schakelaar zetten (voor toetsenbordgebruikers)
  }, 300) // einde setTimeout
  toast(aan ? `${c.naam} staat weer in je keuzelijsten` : `${c.naam} is uitgezet`) // melding tonen
} // einde schakelCategorie

async function verwijderCategorie(id: number): Promise<void> { // verwijdert een categorie; met transacties moeten die eerst naar een andere categorie (businessregel 4)
  const c = opslag.zoek('categorieen', id) // de categorie opzoeken
  if (!c || !magBeheren(c)) return // niet gevonden of geen rechten: niets doen
  const controle = kanCategorieVerwijderen(c.id, data) // businessregel 4 controleren

  if (controle.ok) { // geen transacties: gewoon bevestigen en verwijderen
    const ja = await bevestig({ // om bevestiging vragen:
      titel: 'Categorie verwijderen?', // titel
      tekst: `<strong class="text-tekst">${esc(c.naam)}</strong> wordt verwijderd, samen met de budgetten voor deze categorie.`, // uitleg (budgetten verdwijnen mee door ON DELETE CASCADE)
      knop: 'Verwijderen', // tekst op de knop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (!ja) return // geannuleerd
    if (!(await veilig(() => opslag.verwijder('categorieen', c.id)))) return // verwijderen; mislukt: stoppen
    toast('Categorie verwijderd') // melding
    teken() // lijst opnieuw tekenen
    return // klaar
  } // einde if

  const doelen = actieveCategorieenVan(gebruiker.id, data).filter((x) => // mogelijke doelen om de transacties naartoe te verplaatsen:
    x.id !== c.id && x.type === c.type && (c.gebruiker_id === null ? x.gebruiker_id === null : true)) // een andere categorie van hetzelfde type; een standaardcategorie kan alleen naar een andere standaardcategorie
  const venster = await bevestig({ // verwijderbeveiliging: eerst de transacties naar een andere categorie verplaatsen
    titel: 'Eerst transacties verplaatsen', // titel
    tekst: `${esc(controle.fout)} Kies hieronder waar ze naartoe gaan; daarna wordt <strong class="text-tekst">${esc(c.naam)}</strong> verwijderd.`, // uitleg met de foutboodschap van de regel
    extra: `<label class="veld"><span>Verplaats naar</span><select class="invoer" id="verplaats-naar">${opties(doelen, null, 'Kies een categorie')}</select></label>`, // keuzelijst met de mogelijke doelen
    knop: 'Verplaatsen en verwijderen', // tekst op de knop
    gevaarlijk: true, // rode knop
  }) // einde bevestig
  if (!venster) return // geannuleerd
  const naar = Number(venster.querySelector<HTMLSelectElement>('#verplaats-naar')!.value) // gekozen doelcategorie (0 als niets gekozen)
  if (!naar) { toast('Kies eerst een categorie om naar te verplaatsen.', 'fout'); return } // niets gekozen: foutmelding
  let aantal = 0 // aantal verplaatste transacties
  const gelukt = await veilig(async () => { // beide stappen samen, met foutmelding als iets mislukt:
    aantal = await opslag.verplaatsTransacties(c.id, naar) // transacties verplaatsen
    await opslag.verwijder('categorieen', c.id) // daarna de categorie verwijderen
  }) // einde veilig
  if (!gelukt) { teken(); return } // mislukt: lijst toch bijwerken (misschien is stap 1 wel gelukt)
  toast(`${meervoud(aantal, 'transactie', 'transacties')} verplaatst en categorie verwijderd`) // melding
  teken() // lijst opnieuw tekenen
} // einde verwijderCategorie

function formulier(bestaand: Categorie | null): void { // formulier om een categorie toe te voegen (bestaand = null) of te wijzigen
  const type: CategorieType = bestaand?.type ?? 'uitgave' // begintype: dat van de categorie, of 'uitgave'
  const kleur = bestaand?.kleur ?? KLEUREN[0] // beginkleur: die van de categorie, of de eerste kleur
  openFormulier({ // venster met formulier openen:
    titel: bestaand ? 'Categorie wijzigen' : 'Nieuwe categorie', // titel
    knop: bestaand ? 'Wijziging opslaan' : 'Categorie opslaan', // tekst op de opslaanknop
    velden: `
      ${veld('naam', 'Naam', `<input class="invoer" name="naam" maxlength="50" placeholder="bv. Reizen" value="${esc(bestaand?.naam ?? '')}" />`)}
      <div class="veld"><span>Type</span>
        <div class="segment" role="radiogroup" aria-label="Type categorie">
          ${(['uitgave', 'inkomst'] as const).map((t) => `<label><input type="radio" name="type" value="${t}" ${t === type ? 'checked' : ''} />${t === 'uitgave' ? 'Uitgave' : 'Inkomst'}</label>`).join('')}
        </div>
        <span class="veldfout" id="fout-type" role="alert"></span>
      </div>
      <fieldset class="veld">
        <legend class="mb-2 text-sm font-medium">Kleur</legend>
        <div class="flex flex-wrap gap-2.5">
          ${KLEUREN.map((k) => `
            <label class="cursor-pointer">
              <input type="radio" name="kleur" value="${k}" class="peer sr-only" ${k.toUpperCase() === kleur.toUpperCase() ? 'checked' : ''} />
              <span class="block size-9 rounded-full ring-offset-2 ring-offset-kaart transition peer-checked:ring-2 peer-checked:ring-tekst peer-focus-visible:ring-2 peer-focus-visible:ring-amber" style="background:${k}" title="${k}"></span>
            </label>`).join('')}
        </div>
        <span class="veldfout" id="fout-kleur" role="alert"></span>
      </fieldset>
      ${!bestaand && isBeheerder ? `
        <label class="flex items-center gap-3 rounded-xl border border-rand p-4 text-sm">
          <input type="checkbox" name="standaard" class="size-4 accent-amber" />
          <span>Standaardcategorie voor iedereen <span class="block text-gedempt">Alleen de beheerder kan dit</span></span>
        </label>` : ''}`, // velden: naam (max. 50 tekens), type als twee keuzerondjes (uitgave/inkomst), kleur als rondjes per KLEUREN-kleur (verborgen radio + gekleurd bolletje met ring als gekozen), en alleen voor een beheerder bij een nieuwe categorie een vinkje 'Standaardcategorie voor iedereen'
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'een naam', 50) // naam valideren (verplicht, max. 50 tekens)
      const t = waarde(form, 'type') as CategorieType // gekozen type
      const k = v.kleur(waarde(form, 'kleur') || kleur) // gekozen kleur valideren (niets gekozen: de beginkleur)
      if (!naam.ok) toonFout(form, 'naam', naam.fout) // fout bij de naam tonen
      if (!k.ok) toonFout(form, 'kleur', k.fout) // fout bij de kleur tonen
      if (!naam.ok || !k.ok) return false // een fout gevonden: venster blijft open

      const eigenaar = bestaand ? bestaand.gebruiker_id : (waarde(form, 'standaard') === 'on' ? null : gebruiker.id) // eigenaar: bij wijzigen ongewijzigd; nieuw: null (standaard, alleen beheerder) of de gebruiker zelf
      const dubbel = data.categorieen.some((c) => // bestaat de naam al bij dezelfde eigenaar? (zelfde regel als UNIQUE NULLS NOT DISTINCT (gebruiker_id, naam))
        c.id !== bestaand?.id && c.gebruiker_id === eigenaar && c.naam.toLowerCase() === naam.waarde.toLowerCase()) // de categorie zelf telt niet mee; hoofdletters maken niet uit
      if (dubbel) { toonFout(form, 'naam', 'Je hebt al een categorie met deze naam. Kies een andere naam.'); return false } // dubbele naam: fout en venster blijft open
      if (bestaand && t !== bestaand.type && aantalTransacties(bestaand.id) > 0) { // het type moet blijven passen bij de bestaande transacties
        toonFout(form, 'type', 'Deze categorie heeft al transacties, dus het type kan niet meer veranderen.') // fout bij het type
        return false // venster blijft open
      } // einde if

      if (bestaand) { // wijzigen:
        await opslag.wijzig('categorieen', bestaand.id, { naam: naam.waarde, type: t, kleur: k.waarde }) // naam, type en kleur bijwerken in de database
        toast('Categorie gewijzigd') // melding
      } else { // toevoegen:
        await opslag.voegToe('categorieen', { gebruiker_id: eigenaar, naam: naam.waarde, type: t, kleur: k.waarde }) // nieuwe rij in de database
        toast('Categorie toegevoegd') // melding
      } // einde if/else
      teken() // lijst opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde formulier

$('#nieuwe-categorie').addEventListener('click', () => formulier(null)) // knop 'Categorie toevoegen' bovenaan opent het formulier
teken() // eerste weergave van de pagina

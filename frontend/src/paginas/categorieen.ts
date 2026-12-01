// Categorieën: eigen categorieën beheren; de beheerder beheert ook de standaardcategorieën.
// Businessregel 4: een categorie met transacties kan pas weg als de transacties verplaatst zijn.
import '../style.css'
import type { Categorie, CategorieType } from '../models/types'
import { opslag } from '../opslag/opslag'
import { actieveCategorieenVan, isActief } from '../regels/berekeningen'
import { kanCategorieVerwijderen } from '../regels/controle'
import * as v from '../validatie/formulier'
import { esc, meervoud } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import { opties } from '../ui/onderdelen'
import { toast, veilig } from '../ui/toast'
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'categorieen', hoofdactie: { label: 'Categorie toevoegen', actie: () => formulier(null) } })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!
// Alleen de beheerder mag standaardcategorieën wijzigen of toevoegen
const isBeheerder = gebruiker.rol === 'beheerder'

/** Kleuren waaruit je kunt kiezen in het formulier. */
const KLEUREN = ['#E8A54B', '#F97316', '#EF4444', '#EC4899', '#A855F7', '#8B5CF6', '#3B82F6', '#06B6D4', '#14B8A6', '#22C55E', '#84CC16', '#EAB308']

/** Eigen categorie, of standaardcategorie als je beheerder bent. */
const magBeheren = (c: Categorie) => c.gebruiker_id === gebruiker.id || (c.gebruiker_id === null && isBeheerder)
/** Aantal transacties in een categorie (voor de tekst en de verwijderbeveiliging). */
const aantalTransacties = (id: number) => data.transacties.filter((t) => t.categorie_id === id).length

/** Staat de categorie aan voor de aangemelde gebruiker? */
const actief = (c: Categorie) => isActief(c.id, gebruiker.id, data)

/** HTML voor één rij: schakelaar, kleur, naam, type, aantal transacties en (indien toegelaten) knoppen. */
function item(c: Categorie): string {
  const n = aantalTransacties(c.id)
  const aan = actief(c)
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
    </li>`
}

/** Tekent de lijsten met eigen en standaardcategorieën, gesorteerd op type en naam. */
function teken(): void {
  const sorteer = (a: Categorie, b: Categorie) => a.type.localeCompare(b.type) || a.naam.localeCompare(b.naam, 'nl')
  const eigen = data.categorieen.filter((c) => c.gebruiker_id === gebruiker.id).sort(sorteer)
  const standaard = data.categorieen.filter((c) => c.gebruiker_id === null).sort(sorteer)
  $('#eigen').innerHTML = eigen.length === 0
    ? '<li class="py-6 text-gedempt">Nog geen eigen categorieën. Voeg er een toe voor iets wat jij vaak koopt.</li>'
    : eigen.map(item).join('')
  $('#standaard').innerHTML = standaard.map(item).join('')
  const telling = (lijst: Categorie[]) => lijst.length === 0 ? '' : `${lijst.filter(actief).length} van ${lijst.length} actief`
  $('#telling-eigen').textContent = telling(eigen)
  $('#telling-standaard').textContent = telling(standaard)
  $('#beheer-label').innerHTML = isBeheerder
    ? `<span class="badge-ok">${icoon('shield-check')}Jij beheert deze</span>`
    : '<span class="badge-neutraal">Alleen de beheerder kan ze wijzigen</span>'
  tekenIconen()
  activeerAnimaties()
}

// Eén klikhandler voor alle rijen: aan/uit zetten, wijzigen of verwijderen
document.querySelector('#inhoud')!.addEventListener('click', (e) => {
  const doel = e.target as HTMLElement
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]')
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]')
  const schakel = doel.closest<HTMLElement>('[data-schakel]')
  if (schakel) schakelCategorie(Number(schakel.dataset.schakel))
  if (wijzig) formulier(opslag.zoek('categorieen', Number(wijzig.dataset.wijzig)) ?? null)
  if (verwijder) verwijderCategorie(Number(verwijder.dataset.verwijder))
})

/** Aan/uit per gebruiker: uitgezette categorieën verdwijnen uit de keuzelijsten. */
async function schakelCategorie(id: number): Promise<void> {
  const c = opslag.zoek('categorieen', id)
  if (!c) return
  const aan = !actief(c)
  if (!(await veilig(() => opslag.zetActief(gebruiker.id, c.id, aan)))) return
  // Eerst de schakelaar laten schuiven, daarna de lijst (tellers, vervaagde rij) bijwerken
  document.querySelector(`[data-schakel="${c.id}"]`)?.setAttribute('aria-checked', String(aan))
  setTimeout(() => {
    teken()
    document.querySelector<HTMLElement>(`[data-schakel="${c.id}"]`)?.focus()
  }, 300)
  toast(aan ? `${c.naam} staat weer in je keuzelijsten` : `${c.naam} is uitgezet`)
}

/** Verwijdert een categorie; met transacties moeten die eerst naar een andere categorie (businessregel 4). */
async function verwijderCategorie(id: number): Promise<void> {
  const c = opslag.zoek('categorieen', id)
  if (!c || !magBeheren(c)) return
  const controle = kanCategorieVerwijderen(c.id, data)

  // Geen transacties: gewoon bevestigen en verwijderen
  if (controle.ok) {
    const ja = await bevestig({
      titel: 'Categorie verwijderen?',
      tekst: `<strong class="text-tekst">${esc(c.naam)}</strong> wordt verwijderd, samen met de budgetten voor deze categorie.`,
      knop: 'Verwijderen',
      gevaarlijk: true,
    })
    if (!ja) return
    if (!(await veilig(() => opslag.verwijder('categorieen', c.id)))) return
    toast('Categorie verwijderd')
    teken()
    return
  }

  // Verwijderbeveiliging: eerst de transacties naar een andere categorie verplaatsen
  const doelen = actieveCategorieenVan(gebruiker.id, data).filter((x) =>
    x.id !== c.id && x.type === c.type && (c.gebruiker_id === null ? x.gebruiker_id === null : true))
  // Mogelijke doelen: zelfde type; een standaardcategorie kan alleen naar een andere standaardcategorie
  const venster = await bevestig({
    titel: 'Eerst transacties verplaatsen',
    tekst: `${esc(controle.fout)} Kies hieronder waar ze naartoe gaan; daarna wordt <strong class="text-tekst">${esc(c.naam)}</strong> verwijderd.`,
    extra: `<label class="veld"><span>Verplaats naar</span><select class="invoer" id="verplaats-naar">${opties(doelen, null, 'Kies een categorie')}</select></label>`,
    knop: 'Verplaatsen en verwijderen',
    gevaarlijk: true,
  })
  if (!venster) return
  const naar = Number(venster.querySelector<HTMLSelectElement>('#verplaats-naar')!.value)
  if (!naar) { toast('Kies eerst een categorie om naar te verplaatsen.', 'fout'); return }
  let aantal = 0
  const gelukt = await veilig(async () => {
    aantal = await opslag.verplaatsTransacties(c.id, naar)
    await opslag.verwijder('categorieen', c.id)
  })
  if (!gelukt) { teken(); return }
  toast(`${meervoud(aantal, 'transactie', 'transacties')} verplaatst en categorie verwijderd`)
  teken()
}

/** Formulier om een categorie toe te voegen (bestaand = null) of te wijzigen. */
function formulier(bestaand: Categorie | null): void {
  const type: CategorieType = bestaand?.type ?? 'uitgave'
  const kleur = bestaand?.kleur ?? KLEUREN[0]
  openFormulier({
    titel: bestaand ? 'Categorie wijzigen' : 'Nieuwe categorie',
    knop: bestaand ? 'Wijziging opslaan' : 'Categorie opslaan',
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
        </label>` : ''}`,
    opslaan: async (form) => {
      wisFouten(form)
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'een naam', 50)
      const t = waarde(form, 'type') as CategorieType
      const k = v.kleur(waarde(form, 'kleur') || kleur)
      if (!naam.ok) toonFout(form, 'naam', naam.fout)
      if (!k.ok) toonFout(form, 'kleur', k.fout)
      if (!naam.ok || !k.ok) return false

      // null = standaardcategorie (alleen nieuw en alleen door de beheerder), anders van de gebruiker zelf
      const eigenaar = bestaand ? bestaand.gebruiker_id : (waarde(form, 'standaard') === 'on' ? null : gebruiker.id)
      // Zelfde regel als UNIQUE NULLS NOT DISTINCT (gebruiker_id, naam)
      const dubbel = data.categorieen.some((c) =>
        c.id !== bestaand?.id && c.gebruiker_id === eigenaar && c.naam.toLowerCase() === naam.waarde.toLowerCase())
      if (dubbel) { toonFout(form, 'naam', 'Je hebt al een categorie met deze naam. Kies een andere naam.'); return false }
      // Het type moet blijven passen bij de bestaande transacties
      if (bestaand && t !== bestaand.type && aantalTransacties(bestaand.id) > 0) {
        toonFout(form, 'type', 'Deze categorie heeft al transacties, dus het type kan niet meer veranderen.')
        return false
      }

      if (bestaand) {
        await opslag.wijzig('categorieen', bestaand.id, { naam: naam.waarde, type: t, kleur: k.waarde })
        toast('Categorie gewijzigd')
      } else {
        await opslag.voegToe('categorieen', { gebruiker_id: eigenaar, naam: naam.waarde, type: t, kleur: k.waarde })
        toast('Categorie toegevoegd')
      }
      teken()
      return true
    },
  })
}

// Startknop en eerste weergave
$('#nieuwe-categorie').addEventListener('click', () => formulier(null))
teken()

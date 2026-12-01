// Transacties: toevoegen, bekijken, wijzigen, verwijderen, zoeken en filteren.
import '../style.css'
import type { Transactie, TransactieSoort } from '../models/types'
import { opslag } from '../opslag/opslag'
import {
  actieveCategorieenVan, categorieenVan, magBewerken, maandVan, rekeningenVan, rolOp, rond, saldo, soortVan, vandaag,
} from '../regels/berekeningen'
import { controleerTransactie, controleerVerwijderTransactie, type NieuweTransactie } from '../regels/controle'
import * as v from '../validatie/formulier'
import { datum, esc, euro, maandNaam, meervoud } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import { leeg, opties } from '../ui/onderdelen'
import { toast, veilig } from '../ui/toast'
import { bevestig, openFormulier, toonFormulierFout, toonFout, veld, waarde, wisFouten } from '../ui/venster'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'transacties', hoofdactie: { label: 'Transactie toevoegen', actie: () => formulier(null) } })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

// Rekeningen die de gebruiker mag zien, en de rekeningen waarop de gebruiker mag schrijven
const mijnRekeningen = () => rekeningenVan(gebruiker.id, data)
const bewerkbareRekeningen = () => mijnRekeningen().filter((r) => magBewerken(rolOp(r.id, gebruiker.id, data)))
/** Naam van een rij (rekening, categorie, gebruiker) op id, of '—' als die niet bestaat. */
const naam = <T extends { id: number; naam: string }>(lijst: readonly T[], id: number | null) => lijst.find((x) => x.id === id)?.naam ?? '—'

// ---------- Filters ----------
/** Waarden uit het filterformulier; een lege tekst betekent: niet filteren. */
interface Filters { zoek: string; type: string; rekening: string; categorie: string; van: string; tot: string }
const filterForm = $<HTMLFormElement>('#filters')
const params = new URLSearchParams(location.search)

/** Vult de filterlijsten en neemt de filters over uit de URL (bv. vanuit Budgetten of Rekeningen). */
function vulFilterKeuzes(): void {
  const rek = filterForm.elements.namedItem('rekening') as HTMLSelectElement
  const cat = filterForm.elements.namedItem('categorie') as HTMLSelectElement
  rek.innerHTML = opties(mijnRekeningen(), Number(params.get('rekening')) || null, 'Alle rekeningen')
  cat.innerHTML = opties(categorieenVan(gebruiker.id, data), Number(params.get('categorie')) || null, 'Alle categorieën')
  for (const sleutel of ['zoek', 'type', 'van', 'tot'] as const) {
    const el = filterForm.elements.namedItem(sleutel) as HTMLInputElement
    el.value = params.get(sleutel) ?? ''
  }
}

/** Leest de huidige waarden van het filterformulier. */
const leesFilters = (): Filters => {
  const f = new FormData(filterForm)
  const get = (k: string) => String(f.get(k) ?? '')
  return { zoek: get('zoek').trim(), type: get('type'), rekening: get('rekening'), categorie: get('categorie'), van: get('van'), tot: get('tot') }
}

/** Transacties op rekeningen van de gebruiker die aan alle filters voldoen, nieuwste eerst. */
function gefilterd(f: Filters): Transactie[] {
  const toegang = new Set(mijnRekeningen().map((r) => r.id))
  const zoek = f.zoek.toLowerCase()
  return data.transacties
    .filter((t) => toegang.has(t.rekening_id) || (t.naar_rekening_id !== null && toegang.has(t.naar_rekening_id)))
    .filter((t) => !zoek || t.omschrijving.toLowerCase().includes(zoek))
    .filter((t) => !f.type || soortVan(t, data) === f.type)
    .filter((t) => !f.rekening || t.rekening_id === Number(f.rekening) || t.naar_rekening_id === Number(f.rekening))
    .filter((t) => !f.categorie || t.categorie_id === Number(f.categorie))
    .filter((t) => !f.van || t.datum >= f.van)
    .filter((t) => !f.tot || t.datum <= f.tot)
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.id - a.id)
}

/** Actieve filters als labels met een kruisje + "Alle filters wissen". */
function tekenChips(f: Filters): void {
  const TYPE: Record<string, string> = { uitgave: 'Uitgaven', inkomst: 'Inkomsten', overboeking: 'Overboekingen' }
  const chips: [keyof Filters, string][] = []
  if (f.zoek) chips.push(['zoek', `“${f.zoek}”`])
  if (f.type) chips.push(['type', TYPE[f.type]])
  if (f.rekening) chips.push(['rekening', naam(data.rekeningen, Number(f.rekening))])
  if (f.categorie) chips.push(['categorie', naam(data.categorieen, Number(f.categorie))])
  if (f.van) chips.push(['van', `Vanaf ${datum(f.van)}`])
  if (f.tot) chips.push(['tot', `Tot ${datum(f.tot)}`])
  $('#actieve-filters').innerHTML = chips.length === 0 ? '' : `
    <span class="label mr-1">Gefilterd op</span>
    ${chips.map(([k, tekst]) => `<span class="chip">${esc(tekst)}<button type="button" data-wis="${k}" aria-label="Filter ${esc(tekst)} wissen">${icoon('x')}</button></span>`).join('')}
    <button type="button" class="ml-1 text-sm text-amber underline-offset-4 hover:underline" data-wis-alles>Alle filters wissen</button>`
}

// Klik op een kruisje wist één filter; 'Alle filters wissen' zet het formulier terug
$('#actieve-filters').addEventListener('click', (e) => {
  const doel = e.target as HTMLElement
  const enkel = doel.closest<HTMLElement>('[data-wis]')
  if (enkel) (filterForm.elements.namedItem(enkel.dataset.wis!) as HTMLInputElement).value = ''
  else if (doel.closest('[data-wis-alles]')) filterForm.reset()
  else return
  teken()
})
// Filters werken meteen tijdens het typen; Enter mag de pagina niet herladen
filterForm.addEventListener('input', () => teken())
filterForm.addEventListener('submit', (e) => e.preventDefault())

// ---------- Lijst ----------
/** Teken (+/−), kleur en icoon per soort transactie. */
const SOORT: Record<TransactieSoort, { teken: string; kleur: string; icoon: string }> = {
  inkomst: { teken: '+', kleur: 'text-ok', icoon: 'arrow-down-left' },
  uitgave: { teken: '−', kleur: 'text-tekst', icoon: 'arrow-up-right' },
  overboeking: { teken: '', kleur: 'text-gedempt', icoon: 'arrow-left-right' },
}

/** HTML voor één transactie: inklapbare rij met details en (indien toegelaten) knoppen. */
function rij(t: Transactie): string {
  const soort = soortVan(t, data)
  const categorie = data.categorieen.find((c) => c.id === t.categorie_id)
  const mag = magBewerken(rolOp(t.rekening_id, gebruiker.id, data))
  const sub = soort === 'overboeking'
    ? `${esc(naam(data.rekeningen, t.rekening_id))} → ${esc(naam(data.rekeningen, t.naar_rekening_id))}`
    : `${esc(categorie?.naam ?? '')} · ${esc(naam(data.rekeningen, t.rekening_id))}`
  return `
    <details class="rij">
      <summary>
        <span class="relative grid size-10 shrink-0 place-items-center rounded-full bg-kaart-hoog [&_svg]:size-4 ${SOORT[soort].kleur}">
          ${icoon(SOORT[soort].icoon)}
          ${categorie ? `<span class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-kaart" style="background:${categorie.kleur}"></span>` : ''}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">${esc(t.omschrijving || '(geen omschrijving)')}</span>
          <span class="block truncate text-xs text-gedempt">${sub}</span>
        </span>
        <span class="hidden text-sm text-gedempt sm:block">${datum(t.datum)}</span>
        <span class="w-24 text-right font-semibold tabular-nums ${SOORT[soort].kleur}">${SOORT[soort].teken}${euro(t.bedrag)}</span>
        <i data-lucide="chevron-down" class="pijl"></i>
      </summary>
      <div class="rij-detail">
        <dl class="grid grid-cols-2 gap-4 rounded-2xl bg-achtergrond p-4 text-sm md:grid-cols-4">
          <div><dt class="label">Datum</dt><dd class="mt-1">${datum(t.datum)}</dd></div>
          <div><dt class="label">${soort === 'overboeking' ? 'Van' : 'Rekening'}</dt><dd class="mt-1">${esc(naam(data.rekeningen, t.rekening_id))}</dd></div>
          <div><dt class="label">${soort === 'overboeking' ? 'Naar' : 'Categorie'}</dt><dd class="mt-1">${esc(soort === 'overboeking' ? naam(data.rekeningen, t.naar_rekening_id) : categorie?.naam ?? '')}</dd></div>
          <div><dt class="label">Betaald door</dt><dd class="mt-1">${esc(naam(data.gebruikers, t.betaald_door))}</dd></div>
        </dl>
        ${mag ? `
        <div class="flex flex-wrap gap-2">
          <button type="button" class="knop-rand" data-wijzig="${t.id}">${icoon('pencil')}Wijzigen</button>
          <button type="button" class="knop-gevaar" data-verwijder="${t.id}">${icoon('trash-2')}Verwijderen</button>
        </div>` : `<p class="text-sm text-gedempt">Je hebt alleen leesrechten op deze rekening.</p>`}
      </div>
    </details>`
}

/** Past de filters toe, werkt de URL en de totalen bij en tekent de lijst. */
function teken(): void {
  const f = leesFilters()
  const lijst = gefilterd(f)
  tekenChips(f)
  // Filters in de URL bewaren, zodat herladen of een link dezelfde lijst toont
  history.replaceState(null, '', `?${new URLSearchParams(Object.entries(f).filter(([, w]) => w !== ''))}`)

  const inkomsten = rond(lijst.filter((t) => soortVan(t, data) === 'inkomst').reduce((s, t) => s + t.bedrag, 0))
  const uitgaven = rond(lijst.filter((t) => soortVan(t, data) === 'uitgave').reduce((s, t) => s + t.bedrag, 0))
  $('#aantal').textContent = `${meervoud(lijst.length, 'transactie', 'transacties')}`
  $('#som').innerHTML = `<span class="text-ok">+${euro(inkomsten)}</span> <span class="mx-2 text-rand-licht">/</span> <span>−${euro(uitgaven)}</span>`

  if (lijst.length === 0) {
    $('#lijst').innerHTML = leeg('Niets gevonden', 'Geen transacties die aan je filters voldoen. Pas de filters aan of wis ze.')
  } else {
    // Gegroepeerd per maand
    const groepen = new Map<string, Transactie[]>()
    for (const t of lijst) groepen.set(maandVan(t.datum), [...(groepen.get(maandVan(t.datum)) ?? []), t])
    $('#lijst').innerHTML = [...groepen].map(([m, rijen]) => `
      <section data-reveal>
        <h2 class="sticky top-0 z-10 bg-kaart/95 px-2 pt-5 pb-2 font-sans text-xs font-semibold tracking-[0.2em] text-gedempt backdrop-blur sm:px-4">${maandNaam(m)}</h2>
        ${rijen.map(rij).join('')}
      </section>`).join('')
  }
  tekenIconen($('#lijst'))
  tekenIconen($('#actieve-filters'))
  // Hele pagina: anders blijven de kop en de filters (ook data-reveal) onzichtbaar
  activeerAnimaties()
}

// Eén klikhandler voor alle rijen: wijzigen of verwijderen
$('#lijst').addEventListener('click', async (e) => {
  const doel = e.target as HTMLElement
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]')
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]')
  if (wijzig) formulier(opslag.zoek('transacties', Number(wijzig.dataset.wijzig)) ?? null)
  if (verwijder) {
    const t = opslag.zoek('transacties', Number(verwijder.dataset.verwijder))
    if (!t) return
    // Saldobewaking: een inkomst of inkomende overboeking verwijderen verlaagt het saldo
    const controle = controleerVerwijderTransactie(t.id, data)
    if (!controle.ok) { toast(controle.fout, 'fout'); return }
    const waarschuwing = controle.waarde.map((w) => `<br><br><strong class="text-opgelet">${esc(w.tekst)}</strong>`).join('')
    const ja = await bevestig({
      titel: 'Transactie verwijderen?',
      tekst: `“${esc(t.omschrijving)}” van ${euro(t.bedrag)} op ${datum(t.datum)} wordt definitief verwijderd.${waarschuwing}`,
      knop: 'Verwijderen',
      gevaarlijk: true,
    })
    if (!ja) return
    if (!(await veilig(() => opslag.verwijder('transacties', t.id)))) return
    toast('Transactie verwijderd')
    teken()
  }
})

// ---------- Formulier: toevoegen en wijzigen ----------
function formulier(bestaand: Transactie | null): void {
  const rekeningen = bewerkbareRekeningen()
  if (rekeningen.length === 0) {
    toast('Je hebt nog geen rekening waarop je transacties mag toevoegen.', 'fout')
    return
  }
  // Bij wijzigen blijft de oorspronkelijke betaler; standaard staat de soort op uitgave
  const betaler = bestaand?.betaald_door ?? gebruiker.id
  const soort: TransactieSoort = bestaand ? soortVan(bestaand, data) : 'uitgave'
  const segment = (['uitgave', 'inkomst', 'overboeking'] as const).map((s) => `
    <label><input type="radio" name="soort" value="${s}" ${s === soort ? 'checked' : ''} />${s === 'uitgave' ? 'Uitgave' : s === 'inkomst' ? 'Inkomst' : 'Overboeking'}</label>`).join('')

  openFormulier({
    titel: bestaand ? 'Transactie wijzigen' : 'Nieuwe transactie',
    ondertitel: bestaand ? undefined : 'Velden met een fout kleuren rood, met uitleg eronder.',
    knop: bestaand ? 'Wijziging opslaan' : 'Transactie opslaan',
    velden: `
      <div class="segment" role="radiogroup" aria-label="Soort transactie">${segment}</div>
      ${veld('bedrag', 'Bedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9 text-lg" name="bedrag" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.bedrag).replace('.', ',') : ''}" /></div>`)}
      ${veld('omschrijving', 'Omschrijving', `<input class="invoer" name="omschrijving" maxlength="200" placeholder="bv. Colruyt weekboodschappen" value="${esc(bestaand?.omschrijving ?? '')}" />`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('datum', 'Datum', `<input class="invoer" type="date" name="datum" max="${vandaag()}" value="${bestaand?.datum ?? vandaag()}" />`)}
        ${veld('rekening', 'Rekening', `<select class="invoer" name="rekening">${opties(rekeningen, bestaand?.rekening_id ?? rekeningen[0].id, 'Kies een rekening')}</select>`)}
      </div>
      <div data-alleen="categorie">${veld('categorie', 'Categorie', '<select class="invoer" name="categorie"></select>')}</div>
      <div data-alleen="overboeking">${veld('naar', 'Naar rekening', '<select class="invoer" name="naar"></select>')}</div>
      <div id="voorvertoning" class="flex flex-col gap-2" aria-live="polite"></div>`,
    bijOpenen: (form) => {
      // Toont categorie óf doelrekening afhankelijk van de soort, en vult de keuzelijsten opnieuw
      const vulKeuzes = () => {
        const s = waarde(form, 'soort') as TransactieSoort
        const isOver = s === 'overboeking'
        form.querySelector<HTMLElement>('[data-alleen="categorie"]')!.hidden = isOver
        form.querySelector<HTMLElement>('[data-alleen="overboeking"]')!.hidden = !isOver
        const cat = form.querySelector<HTMLSelectElement>('[name=categorie]')!
        const vorige = Number(cat.value) || bestaand?.categorie_id || null
        cat.innerHTML = opties(actieveCategorieenVan(betaler, data, bestaand?.categorie_id ?? null).filter((c) => c.type === s), vorige, 'Kies een categorie')
        const naar = form.querySelector<HTMLSelectElement>('[name=naar]')!
        const van = Number(waarde(form, 'rekening'))
        naar.innerHTML = opties(rekeningen.filter((r) => r.id !== van), Number(naar.value) || bestaand?.naar_rekening_id || null, 'Kies een rekening')
      }
      vulKeuzes()
      form.addEventListener('change', (e) => {
        if ((e.target as HTMLElement).matches('[name=soort], [name=rekening]')) vulKeuzes()
      })
      // Waarschuwen vóór het gebeurt: live voorvertoning tijdens het invullen
      form.addEventListener('input', () => { delete form.dataset.bevestigd; voorvertoning(form, bestaand, betaler) })
      form.addEventListener('change', () => voorvertoning(form, bestaand, betaler))
      voorvertoning(form, bestaand, betaler)
    },
    opslaan: async (form) => {
      wisFouten(form)
      const resultaat = leesTransactie(form, betaler, true)
      if (!resultaat) return false
      // Businessregels controleren: fout = niet opslaan
      const controle = controleerTransactie(resultaat, data, bestaand?.id ?? null)
      if (!controle.ok) { toonFormulierFout(form, controle.fout); return false }
      // Waarschuwingen? Eerst bevestigen.
      if (controle.waarde.length > 0 && form.dataset.bevestigd !== '1') {
        const ja = await bevestig({
          titel: 'Ben je zeker?',
          tekst: controle.waarde.map((w) => esc(w.tekst)).join('<br><br>'),
          knop: 'Toch opslaan',
        })
        if (!ja) return false
      }
      if (bestaand) {
        await opslag.wijzig('transacties', bestaand.id, resultaat)
        toast('Transactie gewijzigd')
      } else {
        await opslag.voegToe('transacties', resultaat)
        toast('Transactie toegevoegd')
      }
      teken()
      return true
    },
  })
}

/** Leest en valideert het formulier. Met toonFouten=false wordt alleen gekeken of het al compleet is. */
function leesTransactie(form: HTMLFormElement, betaler: number, toonFouten: boolean): NieuweTransactie | null {
  const soort = waarde(form, 'soort') as TransactieSoort
  const bedrag = v.bedrag(waarde(form, 'bedrag'))
  const omschrijving = v.verplichteTekst(waarde(form, 'omschrijving'), 'een omschrijving', 200)
  const dag = v.datumNietInToekomst(waarde(form, 'datum'))
  const rekening = v.keuze(waarde(form, 'rekening'), 'een rekening')
  const categorie = soort === 'overboeking' ? null : v.keuze(waarde(form, 'categorie'), 'een categorie')
  const naar = soort === 'overboeking' ? v.keuze(waarde(form, 'naar'), 'de rekening waar het geld naartoe gaat') : null

  const checks = [['bedrag', bedrag], ['omschrijving', omschrijving], ['datum', dag], ['rekening', rekening], ['categorie', categorie], ['naar', naar]] as const
  let ok = true
  for (const [naamVeld, r] of checks) {
    if (r && !r.ok) { ok = false; if (toonFouten) toonFout(form, naamVeld, r.fout) }
  }
  if (!ok || !bedrag.ok || !omschrijving.ok || !dag.ok || !rekening.ok) return null
  return {
    rekening_id: rekening.waarde,
    betaald_door: betaler,
    categorie_id: categorie?.ok ? categorie.waarde : null,
    naar_rekening_id: naar?.ok ? naar.waarde : null,
    bedrag: bedrag.waarde,
    datum: dag.waarde,
    omschrijving: omschrijving.waarde,
  }
}

/** Toont al tijdens het invullen wat er na opslaan gebeurt (saldo, budget, spaardoelen). */
function voorvertoning(form: HTMLFormElement, bestaand: Transactie | null, betaler: number): void {
  const plek = form.querySelector<HTMLElement>('#voorvertoning')!
  // Voor de voorvertoning mag de omschrijving nog leeg zijn
  const t = leesTransactie(form, betaler, false) ?? leesZonderOmschrijving(form, betaler)
  if (!t) { plek.innerHTML = ''; return }
  const controle = controleerTransactie(t, data, bestaand?.id ?? null)
  const rekening = data.rekeningen.find((r) => r.id === t.rekening_id)!
  // Saldo zonder deze transactie (bij wijzigen telt de oude versie niet mee)
  const nu = saldo(rekening, { ...data, transacties: data.transacties.filter((x) => x.id !== bestaand?.id) })
  const regels: string[] = []
  if (!controle.ok) {
    regels.push(regel('fout', 'circle-x', controle.fout))
  } else {
    const na = saldo(rekening, { ...data, transacties: [...data.transacties.filter((x) => x.id !== bestaand?.id), { ...t, id: -1 }] })
    regels.push(regel('info', 'landmark', `${rekening.naam}: ${euro(nu)} → <strong>${euro(na)}</strong>`))
    for (const w of controle.waarde) regels.push(regel(w.soort === 'budget-opgelet' ? 'opgelet' : 'fout', 'triangle-alert', esc(w.tekst)))
  }
  plek.innerHTML = regels.join('')
  tekenIconen(plek)
}

/** Leest het formulier alsof de lege omschrijving al ingevuld is (alleen voor de voorvertoning). */
function leesZonderOmschrijving(form: HTMLFormElement, betaler: number): NieuweTransactie | null {
  const veldOmschrijving = form.querySelector<HTMLInputElement>('[name=omschrijving]')!
  if (veldOmschrijving.value.trim()) return null
  veldOmschrijving.value = '…'
  const t = leesTransactie(form, betaler, false)
  veldOmschrijving.value = ''
  return t
}

/** HTML voor één regel in de voorvertoning, gekleurd volgens soort. */
function regel(soort: 'info' | 'opgelet' | 'fout', ic: string, html: string): string {
  const kleur = soort === 'fout' ? 'text-fout border-fout/30 bg-fout/8' : soort === 'opgelet' ? 'text-opgelet border-opgelet/30 bg-opgelet/8' : 'text-gedempt border-rand bg-achtergrond'
  return `<p class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${kleur} [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_strong]:text-tekst">${icoon(ic)}<span>${html}</span></p>`
}

// Start: filters uit de URL overnemen, lijst tekenen; ?nieuw=1 opent meteen het formulier
vulFilterKeuzes()
teken()
$('#nieuwe-transactie').addEventListener('click', () => formulier(null))
if (params.get('nieuw') === '1') formulier(null)

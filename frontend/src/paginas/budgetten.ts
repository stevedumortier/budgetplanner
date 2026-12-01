// Budgetten: maandbudget per categorie instellen, wijzigen, verwijderen en verbruik zien.
import '../style.css'
import type { Budget } from '../models/types'
import { opslag } from '../opslag/opslag'
import { actieveCategorieenVan, beschikbareMaanden, budgetVerbruik, maandVan, standaardMaand, vandaag } from '../regels/berekeningen'
import * as v from '../validatie/formulier'
import { esc, euro, euroRond, maandNaam, meervoud, procent } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import { balk, budgetBadge, budgetKleur, leeg, opties, vulMaanden } from '../ui/onderdelen'
import { toast, veilig } from '../ui/toast'
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'budgetten', hoofdactie: { label: 'Budget toevoegen', actie: () => formulier(null) } })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

/** Volgende maand ('YYYY-MM') om vooruit te plannen. */
function volgendeMaand(m: string): string {
  const [j, mm] = m.split('-').map(Number)
  return mm === 12 ? `${j + 1}-01` : `${j}-${String(mm + 1).padStart(2, '0')}`
}

// Gekozen maand: uit de URL (?maand=2026-11), anders de standaardmaand
let maand = new URLSearchParams(location.search).get('maand') ?? standaardMaand(gebruiker.id, data)
const keuze = $<HTMLSelectElement>('#maand-keuze')

/** Vult de maandkeuze: maanden met gegevens, volgende maand (vooruit plannen) en de gekozen maand. */
function vulKeuze(): void {
  const maanden = new Set(beschikbareMaanden(gebruiker.id, data))
  maanden.add(volgendeMaand(maandVan(vandaag())))
  maanden.add(maand)
  vulMaanden(keuze, [...maanden].sort().reverse(), maand)
}

// Andere maand gekozen: URL bijwerken (zonder herladen) en opnieuw tekenen
keuze.addEventListener('change', () => {
  maand = keuze.value
  history.replaceState(null, '', `?maand=${maand}`)
  teken()
})

/** Alleen actieve categorieën; bij wijzigen blijft de huidige categorie erin staan. */
const uitgaveCategorieen = (behoud: number | null = null) =>
  actieveCategorieenVan(gebruiker.id, data, behoud).filter((c) => c.type === 'uitgave')

/** Laatste dag van een maand, 'YYYY-MM-DD'. */
function laatsteDag(m: string): string {
  const [j, mm] = m.split('-').map(Number)
  return `${m}-${new Date(j, mm, 0).getDate()}`
}

/** "Nog € 45 over voor 12 dagen" – alleen voor de lopende maand. */
function dagenOver(m: string): number | null {
  const nu = vandaag()
  if (maandVan(nu) !== m) return null
  const [j, mm, d] = nu.split('-').map(Number)
  const laatste = new Date(j, mm, 0).getDate()
  return laatste - d + 1
}

/** Tekent de samenvatting en de budgetkaarten van de gekozen maand. */
function teken(): void {
  const budgetten = data.budgetten
    .filter((b) => b.gebruiker_id === gebruiker.id && maandVan(b.maand) === maand)
    .map((b) => ({ b, vb: budgetVerbruik(b, data), c: data.categorieen.find((c) => c.id === b.categorie_id)! }))
    // Hoogste verbruik eerst
    .sort((x, y) => y.vb.procent - x.vb.procent)

  // Drie samenvattende tegels: totaal budget, uitgegeven en aantal overschreden
  const totaal = budgetten.reduce((s, x) => s + x.b.limiet, 0)
  const uit = budgetten.reduce((s, x) => s + x.vb.uitgegeven, 0)
  const over = budgetten.filter((x) => x.vb.status === 'overschreden').length
  $('#samenvatting').innerHTML = [
    ['Budget', euroRond(totaal), meervoud(budgetten.length, 'categorie', 'categorieën')],
    ['Uitgegeven', euroRond(uit), totaal > 0 ? `${procent((uit / totaal) * 100)} van je budget` : '—'],
    ['Over budget', String(over), over === 0 ? 'alles onder controle' : meervoud(over, 'categorie', 'categorieën')],
  ].map(([label, getal, onder], i) => `
    <article class="kaart-klein md:p-6" data-reveal style="--d:${i}">
      <p class="label">${label}</p>
      <p class="mt-4 font-display text-3xl sm:text-4xl md:text-5xl ${label === 'Over budget' && over > 0 ? 'text-fout' : ''}">${getal}</p>
      <p class="mt-2 text-xs text-gedempt md:text-sm">${onder}</p>
    </article>`).join('')

  // Lijst met budgetkaarten, of een leeg scherm met een knop om te beginnen
  const dagen = dagenOver(maand)
  $('#lijst').innerHTML = budgetten.length === 0
    ? leeg(`Geen budgetten in ${maandNaam(maand)}`, 'Stel een limiet in per categorie. Vanaf 80 % waarschuwen we je.', { label: 'Budget toevoegen', id: 'leeg-toevoegen' })
    : budgetten.map(({ b, vb, c }, i) => `
      <article class="kaart flex flex-col gap-5" data-reveal style="--d:${i % 3}">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="size-3 rounded-full" style="background:${c.kleur}"></span>
            <h2 class="kaart-titel">${esc(c.naam)}</h2>
          </div>
          ${budgetBadge(vb.status)}
        </div>
        <div>
          <p class="font-display text-5xl leading-none">${euro(vb.uitgegeven)}</p>
          <p class="mt-2 text-sm text-gedempt">van ${euro(b.limiet)} · ${procent(vb.procent)}</p>
        </div>
        ${balk(vb.procent, budgetKleur(vb.status), `Budget ${c.naam}`)}
        <p class="text-sm">${vb.over >= 0
          ? `Nog <strong>${euro(vb.over)}</strong> over${dagen !== null ? ` voor ${meervoud(dagen, 'dag', 'dagen')}` : ''}`
          : `<span class="text-fout"><strong>${euro(-vb.over)}</strong> over je budget</span>`}</p>
        <div class="mt-auto flex flex-wrap gap-2 border-t border-rand pt-5">
          <a class="knop-stil" href="/transacties.html?categorie=${c.id}&van=${maand}-01&tot=${laatsteDag(maand)}&type=uitgave">Uitgaven bekijken</a>
          <span class="flex-1"></span>
          <button type="button" class="knop-rand" data-wijzig="${b.id}">${icoon('pencil')}Wijzigen</button>
          <button type="button" class="knop-gevaar" data-verwijder="${b.id}" aria-label="Budget ${esc(c.naam)} verwijderen">${icoon('trash-2')}</button>
        </div>
      </article>`).join('')
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null))
  tekenIconen()
  activeerAnimaties()
}

// Eén klikhandler voor alle kaarten (event delegation): wijzigen of verwijderen
$('#lijst').addEventListener('click', async (e) => {
  const doel = e.target as HTMLElement
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]')
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]')
  if (wijzig) formulier(opslag.zoek('budgetten', Number(wijzig.dataset.wijzig)) ?? null)
  if (verwijder) {
    const b = opslag.zoek('budgetten', Number(verwijder.dataset.verwijder))
    if (!b) return
    const c = data.categorieen.find((x) => x.id === b.categorie_id)
    const ja = await bevestig({
      titel: 'Budget verwijderen?',
      tekst: `Het budget ${esc(c?.naam ?? '')} voor ${maandNaam(b.maand)} wordt verwijderd. Je transacties blijven bestaan.`,
      knop: 'Verwijderen',
      gevaarlijk: true,
    })
    if (!ja) return
    if (!(await veilig(() => opslag.verwijder('budgetten', b.id)))) return
    toast('Budget verwijderd')
    teken()
  }
})

/** Formulier om een budget toe te voegen (bestaand = null) of te wijzigen. */
function formulier(bestaand: Budget | null): void {
  openFormulier({
    titel: bestaand ? 'Budget wijzigen' : 'Nieuw budget',
    ondertitel: 'Je budget telt de uitgaven die jij betaalt, op al je rekeningen.',
    knop: bestaand ? 'Wijziging opslaan' : 'Budget opslaan',
    velden: `
      ${veld('categorie', 'Categorie', `<select class="invoer" name="categorie">${opties(uitgaveCategorieen(bestaand?.categorie_id ?? null), bestaand?.categorie_id ?? null, 'Kies een categorie')}</select>`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('maand', 'Maand', `<input class="invoer" type="month" name="maand" value="${bestaand ? maandVan(bestaand.maand) : maand}" />`)}
        ${veld('limiet', 'Limiet', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="limiet" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.limiet).replace('.', ',') : ''}" /></div>`)}
      </div>`,
    opslaan: async (form) => {
      wisFouten(form)
      // Alle velden valideren en elke fout bij het juiste veld tonen
      const categorie = v.keuze(waarde(form, 'categorie'), 'een categorie')
      const m = v.maand(waarde(form, 'maand'))
      const limiet = v.bedrag(waarde(form, 'limiet'), 'een limiet')
      if (!categorie.ok) toonFout(form, 'categorie', categorie.fout)
      if (!m.ok) toonFout(form, 'maand', m.fout)
      if (!limiet.ok) toonFout(form, 'limiet', limiet.fout)
      if (!categorie.ok || !m.ok || !limiet.ok) return false

      // Zelfde regel als UNIQUE (gebruiker_id, categorie_id, maand) in de database
      const dubbel = data.budgetten.some((b) =>
        b.id !== bestaand?.id && b.gebruiker_id === gebruiker.id && b.categorie_id === categorie.waarde && b.maand === m.waarde)
      if (dubbel) {
        toonFout(form, 'categorie', `Je hebt al een budget voor deze categorie in ${maandNaam(m.waarde)}. Wijzig dat budget.`)
        return false
      }
      // Opslaan en naar de maand van het budget springen
      const rij = { gebruiker_id: gebruiker.id, categorie_id: categorie.waarde, maand: m.waarde, limiet: limiet.waarde }
      if (bestaand) { await opslag.wijzig('budgetten', bestaand.id, rij); toast('Budget gewijzigd') }
      else { await opslag.voegToe('budgetten', rij); toast('Budget toegevoegd') }
      maand = maandVan(m.waarde)
      history.replaceState(null, '', `?maand=${maand}`)
      vulKeuze()
      teken()
      return true
    },
  })
}

// Startknop en eerste weergave
$('#nieuw-budget').addEventListener('click', () => formulier(null))
vulKeuze()
teken()

// Budgetten: maandbudget per categorie instellen, wijzigen, verwijderen en verbruik zien.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import type { Budget } from '../models/types' // type van een budget
import { opslag } from '../opslag/opslag' // toegang tot de data
import { actieveCategorieenVan, beschikbareMaanden, budgetVerbruik, maandVan, standaardMaand, vandaag } from '../regels/berekeningen' // berekeningen voor categorieën, maanden en budgetverbruik
import * as v from '../validatie/formulier' // validatie van formuliervelden, als v.bedrag enz.
import { esc, euro, euroRond, maandNaam, meervoud, procent } from '../ui/format' // opmaak van tekst, bedragen, maanden en percentages
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { balk, budgetBadge, budgetKleur, leeg, opties, vulMaanden } from '../ui/onderdelen' // herbruikbare stukjes HTML
import { toast, veilig } from '../ui/toast' // korte meldingen en veilig opslaan
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster' // vensters, velden en foutmeldingen

const gebruiker = startPagina({ pagina: 'budgetten', hoofdactie: { label: 'Budget toevoegen', actie: () => formulier(null) } }) // lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina

function volgendeMaand(m: string): string { // volgende maand ('YYYY-MM') om vooruit te plannen
  const [j, mm] = m.split('-').map(Number) // jaar en maand als getallen
  return mm === 12 ? `${j + 1}-01` : `${j}-${String(mm + 1).padStart(2, '0')}` // december: januari van volgend jaar; anders maand + 1 (met voorloopnul)
} // einde volgendeMaand

let maand = new URLSearchParams(location.search).get('maand') ?? standaardMaand(gebruiker.id, data) // gekozen maand: uit de URL (?maand=2026-11), anders de standaardmaand
const keuze = $<HTMLSelectElement>('#maand-keuze') // de keuzelijst met maanden

function vulKeuze(): void { // vult de maandkeuze: maanden met gegevens, volgende maand (vooruit plannen) en de gekozen maand
  const maanden = new Set(beschikbareMaanden(gebruiker.id, data)) // maanden met transacties of budgetten (Set: geen dubbels)
  maanden.add(volgendeMaand(maandVan(vandaag()))) // volgende maand, om vooruit te plannen
  maanden.add(maand) // de gekozen maand staat er altijd in
  vulMaanden(keuze, [...maanden].sort().reverse(), maand) // de keuzelijst vullen, nieuwste eerst
} // einde vulKeuze

keuze.addEventListener('change', () => { // andere maand gekozen:
  maand = keuze.value // de nieuwe maand onthouden
  history.replaceState(null, '', `?maand=${maand}`) // URL bijwerken zonder herladen (zo blijft de keuze bij vernieuwen)
  teken() // de pagina opnieuw tekenen
}) // einde change-handler

const uitgaveCategorieen = (behoud: number | null = null) => // categorieën voor een budget: alleen actieve uitgavencategorieën
  actieveCategorieenVan(gebruiker.id, data, behoud).filter((c) => c.type === 'uitgave') // bij wijzigen blijft de huidige categorie (`behoud`) erin staan

function laatsteDag(m: string): string { // laatste dag van een maand, 'YYYY-MM-DD'
  const [j, mm] = m.split('-').map(Number) // jaar en maand als getallen
  return `${m}-${new Date(j, mm, 0).getDate()}` // dag 0 van de volgende maand = laatste dag van deze maand (Date telt maanden vanaf 0)
} // einde laatsteDag

function dagenOver(m: string): number | null { // aantal resterende dagen ("Nog € 45 over voor 12 dagen") – alleen voor de lopende maand
  const nu = vandaag() // datum van vandaag
  if (maandVan(nu) !== m) return null // niet de lopende maand: geen dagen tonen
  const [j, mm, d] = nu.split('-').map(Number) // jaar, maand en dag van vandaag
  const laatste = new Date(j, mm, 0).getDate() // laatste dag van deze maand
  return laatste - d + 1 // resterende dagen, vandaag inbegrepen
} // einde dagenOver

function teken(): void { // tekent de samenvatting en de budgetkaarten van de gekozen maand
  const budgetten = data.budgetten // alle budgetten
    .filter((b) => b.gebruiker_id === gebruiker.id && maandVan(b.maand) === maand) // alleen die van deze gebruiker in de gekozen maand
    .map((b) => ({ b, vb: budgetVerbruik(b, data), c: data.categorieen.find((c) => c.id === b.categorie_id)! })) // per budget ook het verbruik en de categorie
    .sort((x, y) => y.vb.procent - x.vb.procent) // hoogste verbruik eerst

  const totaal = budgetten.reduce((s, x) => s + x.b.limiet, 0) // som van alle limieten
  const uit = budgetten.reduce((s, x) => s + x.vb.uitgegeven, 0) // som van alle uitgaven
  const over = budgetten.filter((x) => x.vb.status === 'overschreden').length // aantal overschreden budgetten
  $('#samenvatting').innerHTML = [ // drie samenvattende tegels, elk als [label, getal, tekst eronder]:
    ['Budget', euroRond(totaal), meervoud(budgetten.length, 'categorie', 'categorieën')], // totaal budget en aantal categorieën
    ['Uitgegeven', euroRond(uit), totaal > 0 ? `${procent((uit / totaal) * 100)} van je budget` : '—'], // uitgegeven en percentage van het budget
    ['Over budget', String(over), over === 0 ? 'alles onder controle' : meervoud(over, 'categorie', 'categorieën')], // aantal overschreden budgetten
  ].map(([label, getal, onder], i) => `
    <article class="kaart-klein md:p-6" data-reveal style="--d:${i}">
      <p class="label">${label}</p>
      <p class="mt-4 font-display text-3xl sm:text-4xl md:text-5xl ${label === 'Over budget' && over > 0 ? 'text-fout' : ''}">${getal}</p>
      <p class="mt-2 text-xs text-gedempt md:text-sm">${onder}</p>
    </article>`).join('') // per tegel een kaartje met label, groot getal (rood als er budgetten overschreden zijn) en tekst eronder; --d = vertraging van de animatie

  const dagen = dagenOver(maand) // resterende dagen in de maand (of null)
  $('#lijst').innerHTML = budgetten.length === 0 // geen budgetten in deze maand?
    ? leeg(`Geen budgetten in ${maandNaam(maand)}`, 'Stel een limiet in per categorie. Vanaf 80 % waarschuwen we je.', { label: 'Budget toevoegen', id: 'leeg-toevoegen' }) // dan een leeg scherm met een knop om te beginnen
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
      </article>`).join('') // anders per budget een kaart: kleurbolletje en naam, statuslabel, uitgegeven bedrag van de limiet, voortgangsbalk, wat er nog over is (of hoeveel erover, in rood), een link naar de uitgaven van die maand, en knoppen Wijzigen en Verwijderen
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null)) // knop in het lege scherm opent het formulier
  tekenIconen() // iconen in de nieuwe HTML tekenen
  activeerAnimaties() // animaties van de nieuwe kaarten starten
} // einde teken

$('#lijst').addEventListener('click', async (e) => { // één klikhandler voor alle kaarten (event delegation): wijzigen of verwijderen
  const doel = e.target as HTMLElement // het aangeklikte element
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]') // de Wijzigen-knop waarop (of waarin) geklikt is, of null
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]') // de Verwijderen-knop, of null
  if (wijzig) formulier(opslag.zoek('budgetten', Number(wijzig.dataset.wijzig)) ?? null) // Wijzigen: het formulier openen met dat budget
  if (verwijder) { // Verwijderen:
    const b = opslag.zoek('budgetten', Number(verwijder.dataset.verwijder)) // het budget opzoeken
    if (!b) return // niet gevonden: niets doen
    const c = data.categorieen.find((x) => x.id === b.categorie_id) // de categorie van het budget (voor de naam)
    const ja = await bevestig({ // om bevestiging vragen:
      titel: 'Budget verwijderen?', // titel
      tekst: `Het budget ${esc(c?.naam ?? '')} voor ${maandNaam(b.maand)} wordt verwijderd. Je transacties blijven bestaan.`, // uitleg
      knop: 'Verwijderen', // tekst op de knop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (!ja) return // geannuleerd: stoppen
    if (!(await veilig(() => opslag.verwijder('budgetten', b.id)))) return // verwijderen in de database; mislukt: stoppen (melding staat al op het scherm)
    toast('Budget verwijderd') // melding tonen
    teken() // de pagina opnieuw tekenen
  } // einde if
}) // einde klik-handler

function formulier(bestaand: Budget | null): void { // formulier om een budget toe te voegen (bestaand = null) of te wijzigen
  openFormulier({ // venster met formulier openen:
    titel: bestaand ? 'Budget wijzigen' : 'Nieuw budget', // titel hangt af van toevoegen of wijzigen
    ondertitel: 'Je budget telt de uitgaven die jij betaalt, op al je rekeningen.', // uitleg onder de titel
    knop: bestaand ? 'Wijziging opslaan' : 'Budget opslaan', // tekst op de opslaanknop
    velden: `
      ${veld('categorie', 'Categorie', `<select class="invoer" name="categorie">${opties(uitgaveCategorieen(bestaand?.categorie_id ?? null), bestaand?.categorie_id ?? null, 'Kies een categorie')}</select>`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('maand', 'Maand', `<input class="invoer" type="month" name="maand" value="${bestaand ? maandVan(bestaand.maand) : maand}" />`)}
        ${veld('limiet', 'Limiet', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="limiet" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.limiet).replace('.', ',') : ''}" /></div>`)}
      </div>`, // velden: keuzelijst met uitgavencategorieën, en naast elkaar een maandveld en een limietveld met €-teken (bij wijzigen ingevuld, met komma als decimaalteken)
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const categorie = v.keuze(waarde(form, 'categorie'), 'een categorie') // categorie valideren
      const m = v.maand(waarde(form, 'maand')) // maand valideren
      const limiet = v.bedrag(waarde(form, 'limiet'), 'een limiet') // limiet valideren
      if (!categorie.ok) toonFout(form, 'categorie', categorie.fout) // elke fout bij het juiste veld tonen ...
      if (!m.ok) toonFout(form, 'maand', m.fout) // ...
      if (!limiet.ok) toonFout(form, 'limiet', limiet.fout) // ...
      if (!categorie.ok || !m.ok || !limiet.ok) return false // een fout gevonden: venster blijft open

      const dubbel = data.budgetten.some((b) => // bestaat er al een budget voor deze gebruiker, categorie en maand? (zelfde regel als UNIQUE (gebruiker_id, categorie_id, maand) in de database)
        b.id !== bestaand?.id && b.gebruiker_id === gebruiker.id && b.categorie_id === categorie.waarde && b.maand === m.waarde) // het budget zelf telt niet mee bij wijzigen
      if (dubbel) { // dubbel budget?
        toonFout(form, 'categorie', `Je hebt al een budget voor deze categorie in ${maandNaam(m.waarde)}. Wijzig dat budget.`) // foutmelding bij de categorie
        return false // venster blijft open
      } // einde if
      const rij = { gebruiker_id: gebruiker.id, categorie_id: categorie.waarde, maand: m.waarde, limiet: limiet.waarde } // de rij die opgeslagen wordt
      if (bestaand) { await opslag.wijzig('budgetten', bestaand.id, rij); toast('Budget gewijzigd') } // wijzigen in de database + melding
      else { await opslag.voegToe('budgetten', rij); toast('Budget toegevoegd') } // of toevoegen + melding
      maand = maandVan(m.waarde) // naar de maand van het budget springen
      history.replaceState(null, '', `?maand=${maand}`) // URL bijwerken
      vulKeuze() // maandkeuze opnieuw vullen (de maand kan nieuw zijn)
      teken() // pagina opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde formulier

$('#nieuw-budget').addEventListener('click', () => formulier(null)) // knop 'Budget toevoegen' bovenaan opent het formulier
vulKeuze() // eerste keer de maandkeuze vullen
teken() // eerste weergave van de pagina

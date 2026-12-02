// Kleine, herbruikbare stukjes HTML (zodat elke pagina dezelfde stijl gebruikt).
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import type { BudgetStatus, SpaardoelStatus } from '../regels/berekeningen' // mogelijke statussen van een budget en een spaardoel
import { esc, maandNaam } from './format' // tekst veilig maken voor HTML en maandnamen tonen
import { icoon } from './iconen' // HTML voor een icoon

const BUDGET: Record<BudgetStatus, { klasse: string; tekst: string; icoon: string; kleur: string }> = { // per budgetstatus: CSS-klasse, tekst, icoon en balkkleur (er staat altijd tekst bij, ook voor kleurenblinden)
  ok: { klasse: 'badge-ok', tekst: 'Op schema', icoon: 'circle-check', kleur: 'bg-ok' }, // groen: nog ruim binnen het budget
  opgelet: { klasse: 'badge-opgelet', tekst: 'Bijna op', icoon: 'triangle-alert', kleur: 'bg-opgelet' }, // oranje: budget bijna opgebruikt
  overschreden: { klasse: 'badge-fout', tekst: 'Over budget', icoon: 'circle-x', kleur: 'bg-fout' }, // rood: meer uitgegeven dan de limiet
} // einde BUDGET

export const budgetBadge = (status: BudgetStatus): string => // label met icoon en tekst voor de status van een budget
  `<span class="${BUDGET[status].klasse}">${icoon(BUDGET[status].icoon)}${BUDGET[status].tekst}</span>` // <span> met de juiste klasse, het icoon en de tekst

export const budgetKleur = (status: BudgetStatus): string => BUDGET[status].kleur // achtergrondklasse voor de voortgangsbalk van een budget

const DOEL: Record<SpaardoelStatus, { klasse: string; tekst: string; icoon: string; kleur: string }> = { // zelfde idee voor spaardoelen
  'op schema': { klasse: 'badge-ok', tekst: 'Op schema', icoon: 'circle-check', kleur: 'bg-amber' }, // er is genoeg gespaard voor de tijd die verstreken is
  achterstand: { klasse: 'badge-fout', tekst: 'Achterstand', icoon: 'triangle-alert', kleur: 'bg-fout' }, // er is te weinig gespaard voor de tijd die verstreken is
  gehaald: { klasse: 'badge-ok', tekst: 'Gehaald', icoon: 'check', kleur: 'bg-ok' }, // het doelbedrag is bereikt
} // einde DOEL

export const doelBadge = (status: SpaardoelStatus): string => // label met icoon en tekst voor de status van een spaardoel
  `<span class="${DOEL[status].klasse}">${icoon(DOEL[status].icoon)}${DOEL[status].tekst}</span>` // <span> met de juiste klasse, het icoon en de tekst

export const doelKleur = (status: SpaardoelStatus): string => DOEL[status].kleur // achtergrondklasse voor de voortgangsbalk van een spaardoel

export const balk = (procent: number, kleur: string, label: string): string => `
  <div class="balk" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(procent)}" aria-label="${esc(label)}">
    <!-- Start op 0; beweging.ts zet de breedte op data-breedte (begrensd tussen 0 en 100 %) -->
    <span class="${kleur}" style="width:0" data-breedte="${Math.min(100, Math.max(0, procent))}%"></span>
  </div>` // voortgangsbalk die zich vult zodra hij zichtbaar wordt: role="progressbar" en aria-waarden voor schermlezers, de gekleurde <span> begint op breedte 0

export function tegel(label: string, bedrag: number, onder: string, icoonNaam: string, vertraging = 0): string { // tegel met een groot getal dat oploopt
  return `
    <article class="kaart-klein tegel flex flex-col justify-between gap-6 md:p-6" data-reveal style="--d: ${vertraging}">
      <span class="tegel-lijn" aria-hidden="true"></span>
      <div class="flex items-center justify-between gap-2">
        <span class="label">${esc(label)}</span>
        <span class="text-gedempt [&_svg]:size-5">${icoon(icoonNaam)}</span>
      </div>
      <div>
        <p class="font-display text-[2rem] leading-none sm:text-4xl xl:text-5xl" data-teller="${bedrag}">€ 0</p>
        <p class="mt-2 text-xs text-gedempt md:text-sm">${onder}</p>
      </div>
    </article>` // kaartje dat verschijnt bij scrollen (data-reveal, --d = vertraging), met bovenaan label en icoon, en een groot bedrag dat van € 0 optelt tot data-teller, met een kleine tekst eronder
} // einde tegel

export function vulMaanden(select: HTMLSelectElement, maanden: string[], gekozen: string): void { // vult een <select> met maanden
  select.innerHTML = maanden.map((m) => `<option value="${m}" ${m === gekozen ? 'selected' : ''}>${maandNaam(m)}</option>`).join('') // één <option> per maand; de gekozen maand krijgt 'selected'
} // einde vulMaanden

export function leeg(titel: string, tekst: string, knop?: { label: string; id: string }): string { // leeg scherm: uitleg + één duidelijke knop
  return `
    <div class="col-span-full flex flex-col items-center gap-4 rounded-3xl border border-dashed border-rand-licht px-6 py-14 text-center">
      <h3 class="text-3xl">${esc(titel)}</h3>
      <p class="max-w-md text-gedempt">${tekst}</p>
      ${knop ? `<button type="button" class="knop-hoofd" id="${knop.id}">${icoon('plus')}${esc(knop.label)}</button>` : ''}
    </div>` // kader met stippellijn over de volle breedte, met een titel, uitleg en (alleen als `knop` meegegeven is) een knop met plusicoon
} // einde leeg

export function opties<T extends { id: number; naam: string }>(lijst: T[], gekozen: number | null, leegLabel: string): string { // opties voor een <select>, met een lege eerste keuze
  return `<option value="">${esc(leegLabel)}</option>` + // eerste keuze zonder waarde, bv. 'Alle rekeningen'
    lijst.map((x) => `<option value="${x.id}" ${x.id === gekozen ? 'selected' : ''}>${esc(x.naam)}</option>`).join('') // daarna één <option> per element; het gekozen id krijgt 'selected'
} // einde opties

export const REKENING_TYPE: Record<string, string> = { zicht: 'Zichtrekening', spaar: 'Spaarrekening', cash: 'Cash' } // leesbare naam per rekeningtype uit de database
export const REKENING_ICOON: Record<string, string> = { zicht: 'landmark', spaar: 'piggy-bank', cash: 'banknote' } // icoon per rekeningtype
export const ROL_TEKST: Record<string, string> = { eigenaar: 'Eigenaar', bewerker: 'Bewerker', lezer: 'Alleen lezen' } // leesbare naam per rol op een rekening

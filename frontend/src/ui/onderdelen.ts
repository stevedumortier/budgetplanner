// Kleine, herbruikbare stukjes HTML (zodat elke pagina dezelfde stijl gebruikt).
import type { BudgetStatus, SpaardoelStatus } from '../regels/berekeningen'
import { esc, maandNaam } from './format'
import { icoon } from './iconen'

/** Kleur betekent altijd hetzelfde, en er staat altijd tekst bij (ook voor kleurenblinden). */
const BUDGET: Record<BudgetStatus, { klasse: string; tekst: string; icoon: string; kleur: string }> = {
  ok: { klasse: 'badge-ok', tekst: 'Op schema', icoon: 'circle-check', kleur: 'bg-ok' },
  opgelet: { klasse: 'badge-opgelet', tekst: 'Bijna op', icoon: 'triangle-alert', kleur: 'bg-opgelet' },
  overschreden: { klasse: 'badge-fout', tekst: 'Over budget', icoon: 'circle-x', kleur: 'bg-fout' },
}

/** Label met icoon en tekst voor de status van een budget. */
export const budgetBadge = (status: BudgetStatus): string =>
  `<span class="${BUDGET[status].klasse}">${icoon(BUDGET[status].icoon)}${BUDGET[status].tekst}</span>`

/** Achtergrondklasse voor de voortgangsbalk van een budget. */
export const budgetKleur = (status: BudgetStatus): string => BUDGET[status].kleur

/** Zelfde idee voor spaardoelen. */
const DOEL: Record<SpaardoelStatus, { klasse: string; tekst: string; icoon: string; kleur: string }> = {
  'op schema': { klasse: 'badge-ok', tekst: 'Op schema', icoon: 'circle-check', kleur: 'bg-amber' },
  achterstand: { klasse: 'badge-fout', tekst: 'Achterstand', icoon: 'triangle-alert', kleur: 'bg-fout' },
  gehaald: { klasse: 'badge-ok', tekst: 'Gehaald', icoon: 'check', kleur: 'bg-ok' },
}

/** Label met icoon en tekst voor de status van een spaardoel. */
export const doelBadge = (status: SpaardoelStatus): string =>
  `<span class="${DOEL[status].klasse}">${icoon(DOEL[status].icoon)}${DOEL[status].tekst}</span>`

/** Achtergrondklasse voor de voortgangsbalk van een spaardoel. */
export const doelKleur = (status: SpaardoelStatus): string => DOEL[status].kleur

/** Voortgangsbalk die zich vult zodra hij zichtbaar wordt. */
export const balk = (procent: number, kleur: string, label: string): string => `
  <div class="balk" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(procent)}" aria-label="${esc(label)}">
    <!-- Start op 0; beweging.ts zet de breedte op data-breedte (begrensd tussen 0 en 100 %) -->
    <span class="${kleur}" style="width:0" data-breedte="${Math.min(100, Math.max(0, procent))}%"></span>
  </div>`

/** Tegel met een groot getal dat oploopt. */
export function tegel(label: string, bedrag: number, onder: string, icoonNaam: string, vertraging = 0): string {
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
    </article>`
}

/** Vult een <select> met maanden. */
export function vulMaanden(select: HTMLSelectElement, maanden: string[], gekozen: string): void {
  select.innerHTML = maanden.map((m) => `<option value="${m}" ${m === gekozen ? 'selected' : ''}>${maandNaam(m)}</option>`).join('')
}

/** Leeg scherm: uitleg + één duidelijke knop. */
export function leeg(titel: string, tekst: string, knop?: { label: string; id: string }): string {
  return `
    <div class="col-span-full flex flex-col items-center gap-4 rounded-3xl border border-dashed border-rand-licht px-6 py-14 text-center">
      <h3 class="text-3xl">${esc(titel)}</h3>
      <p class="max-w-md text-gedempt">${tekst}</p>
      ${knop ? `<button type="button" class="knop-hoofd" id="${knop.id}">${icoon('plus')}${esc(knop.label)}</button>` : ''}
    </div>`
}

/** Opties voor een <select>, met een lege eerste keuze. */
export function opties<T extends { id: number; naam: string }>(lijst: T[], gekozen: number | null, leegLabel: string): string {
  return `<option value="">${esc(leegLabel)}</option>` +
    lijst.map((x) => `<option value="${x.id}" ${x.id === gekozen ? 'selected' : ''}>${esc(x.naam)}</option>`).join('')
}

// Leesbare namen en iconen voor de waarden uit de database
export const REKENING_TYPE: Record<string, string> = { zicht: 'Zichtrekening', spaar: 'Spaarrekening', cash: 'Cash' }
export const REKENING_ICOON: Record<string, string> = { zicht: 'landmark', spaar: 'piggy-bank', cash: 'banknote' }
export const ROL_TEKST: Record<string, string> = { eigenaar: 'Eigenaar', bewerker: 'Bewerker', lezer: 'Alleen lezen' }

// Opmaak van bedragen, datums en tekst (Belgisch Nederlands).

const euroFormaat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }) // opmaak voor euro's met centen, Belgische schrijfwijze
const euroKort = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) // opmaak voor euro's zonder centen

export const euro = (x: number): string => euroFormaat.format(x) // bedrag met centen, bv. '€ 1.234,50'
export const euroRond = (x: number): string => euroKort.format(x) // bedrag zonder centen, bv. '€ 1.235' (voor grafieken en tegels)
export const procent = (x: number): string => `${Math.round(x)} %` // percentage afgerond op een geheel getal, bv. '75 %'

export const datum = (iso: string): string => // 'YYYY-MM-DD' -> '5 nov 2026'
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' }) // 12:00 's middags vermijdt dat de datum door tijdzones een dag verschuift

export const datumKort = (iso: string): string => // 'YYYY-MM-DD' -> '5 nov'
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' }) // dag en korte maandnaam, zonder jaar

export const maandNaam = (maand: string): string => // 'YYYY-MM' -> 'november 2026'
  new Date(`${maand.slice(0, 7)}-01T12:00:00`).toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' }) // eerste dag van de maand, getoond als volledige maandnaam en jaar

export const maandKort = (maand: string): string => // 'YYYY-MM' -> 'nov'
  new Date(`${maand.slice(0, 7)}-01T12:00:00`).toLocaleDateString('nl-BE', { month: 'short' }).replace('.', '') // korte maandnaam, zonder het punt dat sommige browsers toevoegen

export function esc(tekst: string): string { // tekst veilig in HTML zetten (geen HTML-injectie via namen of omschrijvingen)
  return tekst // de tekst, met daarna elk speciaal teken vervangen:
    .replaceAll('&', '&amp;') // & eerst, anders worden de vervangingen hieronder opnieuw vervangen
    .replaceAll('<', '&lt;') // < zou een HTML-tag kunnen openen
    .replaceAll('>', '&gt;') // > zou een HTML-tag kunnen sluiten
    .replaceAll('"', '&quot;') // " zou een attribuutwaarde kunnen afsluiten
    .replaceAll("'", '&#39;') // ' idem, voor attributen tussen enkele aanhalingstekens
} // einde esc

export const meervoud = (n: number, een: string, meer: string): string => `${n} ${n === 1 ? een : meer}` // getal met enkelvoud of meervoud: '1 transactie', '3 transacties'

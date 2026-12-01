// Opmaak van bedragen, datums en tekst (Belgisch Nederlands).

const euroFormaat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' })
const euroKort = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

/** '€ 1.234,50' */
export const euro = (x: number): string => euroFormaat.format(x)
/** '€ 1.235' (zonder centen, voor grafieken en tegels) */
export const euroRond = (x: number): string => euroKort.format(x)
export const procent = (x: number): string => `${Math.round(x)} %`

/**
 * 'YYYY-MM-DD' -> '5 nov 2026'. De tijd 12:00 vermijdt dat de datum door
 * tijdzones een dag verschuift.
 */
export const datum = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })

/** 'YYYY-MM-DD' -> '5 nov' */
export const datumKort = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })

/** 'YYYY-MM' -> 'november 2026' */
export const maandNaam = (maand: string): string =>
  new Date(`${maand.slice(0, 7)}-01T12:00:00`).toLocaleDateString('nl-BE', { month: 'long', year: 'numeric' })

/** 'YYYY-MM' -> 'nov' */
export const maandKort = (maand: string): string =>
  new Date(`${maand.slice(0, 7)}-01T12:00:00`).toLocaleDateString('nl-BE', { month: 'short' }).replace('.', '')

/** Tekst veilig in HTML zetten (geen HTML-injectie via namen of omschrijvingen). */
export function esc(tekst: string): string {
  return tekst
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** Getal met enkelvoud of meervoud: '1 transactie', '3 transacties'. */
export const meervoud = (n: number, een: string, meer: string): string => `${n} ${n === 1 ? een : meer}`

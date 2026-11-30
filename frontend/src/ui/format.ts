// Opmaak van bedragen, datums en tekst (Belgisch Nederlands).

const euroFormaat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' })
const euroKort = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

export const euro = (x: number): string => euroFormaat.format(x)
export const euroRond = (x: number): string => euroKort.format(x)
export const procent = (x: number): string => `${Math.round(x)} %`

export const datum = (iso: string): string =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' })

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

export const meervoud = (n: number, een: string, meer: string): string => `${n} ${n === 1 ? een : meer}`

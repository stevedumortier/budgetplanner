// Gesimuleerde aanmelding: we onthouden alleen welke testgebruiker gekozen is.
// Dit is GEEN echte beveiliging (zie opdracht 6.2).
import type { Gebruiker } from '../models/types'
import { opslag } from '../opslag/opslag'

const SLEUTEL = 'budgetplanner-gebruiker'

export function meldAan(gebruikerId: number): void {
  localStorage.setItem(SLEUTEL, String(gebruikerId))
}

export function meldAf(): void {
  localStorage.removeItem(SLEUTEL)
  location.href = '/index.html'
}

export function huidigeGebruiker(): Gebruiker | undefined {
  const id = Number(localStorage.getItem(SLEUTEL))
  return opslag.zoek('gebruikers', id)
}

/** Voor elke pagina behalve aanmelden: zonder gebruiker terug naar het aanmeldscherm. */
export function vereisGebruiker(): Gebruiker {
  const gebruiker = huidigeGebruiker()
  if (!gebruiker) {
    location.replace('/index.html')
    throw new Error('Niet aangemeld')
  }
  return gebruiker
}

// Gesimuleerde aanmelding: we onthouden alleen welke testgebruiker gekozen is.
// Dit is GEEN echte beveiliging (zie opdracht 6.2).
import type { Gebruiker } from '../models/types'
import { opslag } from '../opslag/opslag'

/** Sleutel in localStorage waaronder het id van de aangemelde gebruiker staat. */
const SLEUTEL = 'budgetplanner-gebruiker'

/** Onthoudt welke gebruiker aangemeld is. */
export function meldAan(gebruikerId: number): void {
  localStorage.setItem(SLEUTEL, String(gebruikerId))
}

/** Vergeet de gebruiker en gaat terug naar het aanmeldscherm. */
export function meldAf(): void {
  localStorage.removeItem(SLEUTEL)
  location.href = '/index.html'
}

/** De aangemelde gebruiker, of undefined als niemand (of een onbestaand id) aangemeld is. */
export function huidigeGebruiker(): Gebruiker | undefined {
  const id = Number(localStorage.getItem(SLEUTEL))
  return opslag.zoek('gebruikers', id)
}

/** Voor elke pagina behalve aanmelden: zonder gebruiker terug naar het aanmeldscherm. */
export function vereisGebruiker(): Gebruiker {
  const gebruiker = huidigeGebruiker()
  if (!gebruiker) {
    location.replace('/index.html')
    // Stopt de rest van de paginacode terwijl de browser doorstuurt
    throw new Error('Niet aangemeld')
  }
  return gebruiker
}

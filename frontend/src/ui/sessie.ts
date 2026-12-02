// Gesimuleerde aanmelding: we onthouden alleen welke testgebruiker gekozen is.
// Dit is GEEN echte beveiliging (zie opdracht 6.2).
import type { Gebruiker } from '../models/types' // type van een gebruiker (alleen voor TypeScript)
import { opslag } from '../opslag/opslag' // toegang tot de data, om de gebruiker op te zoeken

const SLEUTEL = 'budgetplanner-gebruiker' // sleutel in localStorage waaronder het id van de aangemelde gebruiker staat

export function meldAan(gebruikerId: number): void { // onthoudt welke gebruiker aangemeld is
  localStorage.setItem(SLEUTEL, String(gebruikerId)) // bewaart het id als tekst in de browser
} // einde meldAan

export function meldAf(): void { // vergeet de gebruiker en gaat terug naar het aanmeldscherm
  localStorage.removeItem(SLEUTEL) // wist het bewaarde id
  location.href = '/index.html' // stuurt de browser naar het aanmeldscherm
} // einde meldAf

export function huidigeGebruiker(): Gebruiker | undefined { // de aangemelde gebruiker, of undefined als niemand (of een onbestaand id) aangemeld is
  const id = Number(localStorage.getItem(SLEUTEL)) // leest het bewaarde id en zet het om naar een getal (0 als er niets is)
  return opslag.zoek('gebruikers', id) // zoekt de gebruiker met dat id op, of undefined
} // einde huidigeGebruiker

export function vereisGebruiker(): Gebruiker { // voor elke pagina behalve aanmelden: zonder gebruiker terug naar het aanmeldscherm
  const gebruiker = huidigeGebruiker() // wie is er aangemeld?
  if (!gebruiker) { // niemand aangemeld?
    location.replace('/index.html') // naar het aanmeldscherm (replace: de knop Terug komt niet terug op deze pagina)
    throw new Error('Niet aangemeld') // stopt de rest van de paginacode terwijl de browser doorstuurt
  } // einde if
  return gebruiker // de aangemelde gebruiker teruggeven
} // einde vereisGebruiker

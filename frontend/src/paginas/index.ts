// Aanmelden (gesimuleerd): naam Lotte of Jonas, wachtwoord "wachtwoord".
import '../style.css'
import { opslag } from '../opslag/opslag'
import { functieLijst, hero, proces, splitLetters, vulWoorden } from '../ui/beweging'
import { esc } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties } from '../ui/layout'
import { huidigeGebruiker, meldAan } from '../ui/sessie'
import { toonFout, wisFouten, waarde } from '../ui/venster'

/** Fictief testwachtwoord – staat bewust in de code, want aanmelden is gesimuleerd. */
const TESTWACHTWOORD = 'wachtwoord'

// Al aangemeld: meteen door naar het dashboard
if (huidigeGebruiker()) location.replace('/dashboard.html')

/** 'Lotte Peeters' -> 'Lotte': aanmelden gebeurt met de voornaam. */
const voornaam = (naam: string) => naam.split(' ')[0]

// Snelkeuze: klik op een account om de naam in te vullen
const accounts = document.querySelector<HTMLElement>('#accounts')!
accounts.innerHTML = opslag.lijst('gebruikers').map((g) => `
  <button type="button" class="kaart-klein flex items-center gap-3 text-left transition hover:border-amber" data-naam="${esc(voornaam(g.naam))}">
    <span class="grid size-11 place-items-center rounded-full bg-kaart-hoog font-display text-xl text-amber">${esc(g.naam[0])}</span>
    <span class="min-w-0">
      <span class="block font-semibold">${esc(voornaam(g.naam))}</span>
      <span class="flex items-center gap-1 text-xs text-gedempt [&_svg]:size-3.5">${icoon(g.rol === 'beheerder' ? 'shield-check' : 'user')}${g.rol === 'beheerder' ? 'Beheerder' : 'Gebruiker'}</span>
    </span>
  </button>`).join('')

const form = document.querySelector<HTMLFormElement>('#aanmeldformulier')!

accounts.addEventListener('click', (e) => {
  const knop = (e.target as HTMLElement).closest<HTMLElement>('[data-naam]')
  if (!knop) return
  form.querySelector<HTMLInputElement>('[name=naam]')!.value = knop.dataset.naam!
  form.querySelector<HTMLInputElement>('[name=wachtwoord]')!.focus()
})

// Aanmelden: naam en wachtwoord controleren, fouten tonen bij het juiste veld
form.addEventListener('submit', (e) => {
  e.preventDefault()
  wisFouten(form)
  const naam = waarde(form, 'naam').trim().toLowerCase()
  const wachtwoord = waarde(form, 'wachtwoord')
  let ok = true

  // Hoofdletters maken niet uit
  const gebruiker = opslag.lijst('gebruikers').find((g) => voornaam(g.naam).toLowerCase() === naam)
  if (naam === '') { toonFout(form, 'naam', 'Vul je naam in.'); ok = false }
  else if (!gebruiker) { toonFout(form, 'naam', 'Deze naam kennen we niet. Kies Lotte of Jonas.'); ok = false }
  if (wachtwoord === '') { toonFout(form, 'wachtwoord', 'Vul je wachtwoord in.'); ok = false }
  else if (wachtwoord !== TESTWACHTWOORD) { toonFout(form, 'wachtwoord', 'Dit wachtwoord klopt niet. Het testwachtwoord is "wachtwoord".'); ok = false }

  // Alles in orde: gebruiker onthouden en naar het dashboard
  if (!ok || !gebruiker) return
  meldAan(gebruiker.id)
  location.href = '/dashboard.html'
})

// Beweging: hero-letters, oplichtende tekst, lijst met voorbeelden, proceslijn en woordmerk
hero(document.querySelector<HTMLElement>('#hero-titel')!)
document.querySelectorAll<HTMLElement>('[data-vul]').forEach(vulWoorden)
document.querySelectorAll<HTMLElement>('[data-functies]').forEach(functieLijst)
document.querySelectorAll<HTMLElement>('[data-proces]').forEach(proces)
document.querySelectorAll<HTMLElement>('[data-woordmerk]').forEach((el) => splitLetters(el))

// Iconen tekenen en de scrollanimaties starten
tekenIconen()
activeerAnimaties()

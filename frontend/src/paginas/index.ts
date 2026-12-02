// Aanmelden (gesimuleerd): naam Lotte of Jonas, wachtwoord "wachtwoord".
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import { opslag } from '../opslag/opslag' // toegang tot de data (de lijst met gebruikers)
import { functieLijst, hero, proces, splitLetters, vulWoorden } from '../ui/beweging' // animaties van de startpagina
import { esc } from '../ui/format' // maakt tekst veilig voor HTML
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties } from '../ui/layout' // start de scrollanimaties
import { huidigeGebruiker, meldAan } from '../ui/sessie' // wie is aangemeld / iemand aanmelden
import { toonFout, wisFouten, waarde } from '../ui/venster' // foutmeldingen bij velden tonen en wissen, waarde van een veld lezen

const TESTWACHTWOORD = 'wachtwoord' // fictief testwachtwoord – staat bewust in de code, want aanmelden is gesimuleerd

if (huidigeGebruiker()) location.replace('/dashboard.html') // al aangemeld: meteen door naar het dashboard

const voornaam = (naam: string) => naam.split(' ')[0] // 'Lotte Peeters' -> 'Lotte': aanmelden gebeurt met de voornaam

const accounts = document.querySelector<HTMLElement>('#accounts')! // het vak met de snelkeuzeknoppen voor de testaccounts
accounts.innerHTML = opslag.lijst('gebruikers').map((g) => `
  <button type="button" class="kaart-klein flex items-center gap-3 text-left transition hover:border-amber" data-naam="${esc(voornaam(g.naam))}">
    <span class="grid size-11 place-items-center rounded-full bg-kaart-hoog font-display text-xl text-amber">${esc(g.naam[0])}</span>
    <span class="min-w-0">
      <span class="block font-semibold">${esc(voornaam(g.naam))}</span>
      <span class="flex items-center gap-1 text-xs text-gedempt [&_svg]:size-3.5">${icoon(g.rol === 'beheerder' ? 'shield-check' : 'user')}${g.rol === 'beheerder' ? 'Beheerder' : 'Gebruiker'}</span>
    </span>
  </button>`).join('') // één knop per gebruiker (beginletter, voornaam, rol met icoon); data-naam bewaart de voornaam; join('') plakt alle knoppen aan elkaar

const form = document.querySelector<HTMLFormElement>('#aanmeldformulier')! // het aanmeldformulier

accounts.addEventListener('click', (e) => { // klik op een account vult de naam in
  const knop = (e.target as HTMLElement).closest<HTMLElement>('[data-naam]') // de aangeklikte knop (ook als je op een stukje erin klikt)
  if (!knop) return // naast een knop geklikt: niets doen
  form.querySelector<HTMLInputElement>('[name=naam]')!.value = knop.dataset.naam! // de voornaam in het naamveld zetten
  form.querySelector<HTMLInputElement>('[name=wachtwoord]')!.focus() // de cursor in het wachtwoordveld zetten
}) // einde klik-handler

form.addEventListener('submit', (e) => { // bij het verzenden van het formulier: naam en wachtwoord controleren
  e.preventDefault() // de browser het formulier niet zelf laten versturen (geen herladen van de pagina)
  wisFouten(form) // oude foutmeldingen weghalen
  const naam = waarde(form, 'naam').trim().toLowerCase() // ingevulde naam, zonder spaties en in kleine letters (hoofdletters maken niet uit)
  const wachtwoord = waarde(form, 'wachtwoord') // ingevuld wachtwoord
  let ok = true // wordt false zodra een veld een fout heeft

  const gebruiker = opslag.lijst('gebruikers').find((g) => voornaam(g.naam).toLowerCase() === naam) // gebruiker met die voornaam zoeken (hoofdletters maken niet uit)
  if (naam === '') { toonFout(form, 'naam', 'Vul je naam in.'); ok = false } // naam leeg
  else if (!gebruiker) { toonFout(form, 'naam', 'Deze naam kennen we niet. Kies Lotte of Jonas.'); ok = false } // naam onbekend
  if (wachtwoord === '') { toonFout(form, 'wachtwoord', 'Vul je wachtwoord in.'); ok = false } // wachtwoord leeg
  else if (wachtwoord !== TESTWACHTWOORD) { toonFout(form, 'wachtwoord', 'Dit wachtwoord klopt niet. Het testwachtwoord is "wachtwoord".'); ok = false } // wachtwoord fout

  if (!ok || !gebruiker) return // een fout gevonden: stoppen, de meldingen staan al bij de velden
  meldAan(gebruiker.id) // alles in orde: gebruiker onthouden
  location.href = '/dashboard.html' // en naar het dashboard gaan
}) // einde submit-handler

hero(document.querySelector<HTMLElement>('#hero-titel')!) // beweging: de letters van de grote titel laten verschijnen
document.querySelectorAll<HTMLElement>('[data-vul]').forEach(vulWoorden) // tekst die woord per woord oplicht bij het scrollen
document.querySelectorAll<HTMLElement>('[data-functies]').forEach(functieLijst) // lijst met voorbeelden van functies
document.querySelectorAll<HTMLElement>('[data-proces]').forEach(proces) // proceslijn die zich vult bij het scrollen
document.querySelectorAll<HTMLElement>('[data-woordmerk]').forEach((el) => splitLetters(el)) // woordmerk in losse letters splitsen voor de animatie

tekenIconen() // alle iconen op de pagina tekenen
activeerAnimaties() // de scrollanimaties starten

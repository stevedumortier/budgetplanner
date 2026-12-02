// Gedeelde lay-out: zijbalk (tablet/desktop), onderbalk + plusknop (gsm),
// schuivende markering onder het actieve menu-item en scrollanimaties.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import type { Gebruiker } from '../models/types' // type van een gebruiker
import { animeerTitels, geenBeweging } from './beweging' // titelanimatie en de controle 'wil de gebruiker minder beweging?'
import { opslag } from '../opslag/opslag' // toegang tot de data (voor 'Testdata herstellen')
import { esc } from './format' // maakt tekst veilig voor HTML
import { icoon, tekenIconen } from './iconen' // iconen in HTML zetten en tekenen
import { meldAf, vereisGebruiker } from './sessie' // afmelden en de aangemelde gebruiker opvragen
import { veilig } from './toast' // voert een opslagactie uit met foutmelding bij mislukken
import { bevestig } from './venster' // bevestigingsvenster

export type PaginaNaam = 'dashboard' | 'transacties' | 'budgetten' | 'rekeningen' | 'categorieen' | 'spaardoelen' // naam van elke pagina; is ook de bestandsnaam (bv. 'budgetten' -> /budgetten.html)

const MENU: { naam: PaginaNaam; label: string; kort: string; icoon: string }[] = [ // menu-items: `label` in de zijbalk, `kort` in de smalle onderbalk op gsm
  { naam: 'dashboard', label: 'Dashboard', kort: 'Overzicht', icoon: 'layout-dashboard' }, // dashboard
  { naam: 'transacties', label: 'Transacties', kort: 'Transacties', icoon: 'arrow-left-right' }, // transacties
  { naam: 'budgetten', label: 'Budgetten', kort: 'Budgetten', icoon: 'wallet' }, // budgetten
  { naam: 'spaardoelen', label: 'Spaardoelen', kort: 'Sparen', icoon: 'target' }, // spaardoelen
  { naam: 'rekeningen', label: 'Rekeningen', kort: 'Rekeningen', icoon: 'landmark' }, // rekeningen
  { naam: 'categorieen', label: 'Categorieën', kort: 'Categorie', icoon: 'tags' }, // categorieën
] // einde MENU

interface LayoutOpties { // instellingen voor startPagina
  pagina: PaginaNaam // welke pagina dit is (om het juiste menu-item te markeren)
  hoofdactie?: { label: string; actie: () => void } // hoofdactie van de pagina: de amber plusknop op gsm doet hetzelfde als de knop rechtsboven
} // einde LayoutOpties

export function startPagina(opties: LayoutOpties): Gebruiker { // bouwt de lay-out rond de <main> van de pagina en geeft de aangemelde gebruiker terug
  const gebruiker = vereisGebruiker() // de aangemelde gebruiker (zonder: terug naar het aanmeldscherm)
  const shell = document.querySelector<HTMLElement>('.app-shell')! // de container van de hele app in de HTML

  shell.insertAdjacentHTML('afterbegin', mobielKop(gebruiker)) // kopbalk voor gsm vooraan invoegen
  shell.insertAdjacentHTML('afterbegin', zijbalk(opties.pagina, gebruiker)) // zijbalk daarvoor invoegen
  shell.insertAdjacentHTML('beforeend', onderbalk(opties.pagina)) // onderbalk voor gsm achteraan invoegen
  shell.insertAdjacentHTML('afterbegin', '<div class="scroll-voortgang" aria-hidden="true"></div>') // voortgangsbalk bovenaan die toont hoe ver je gescrold hebt

  if (opties.hoofdactie) { // heeft de pagina een hoofdactie?
    const fab = document.createElement('button') // dan een zwevende plusknop (fab) maken, alleen zichtbaar op gsm
    fab.className = 'fab' // CSS-klasse voor de opmaak en de plaats
    fab.type = 'button' // gewone knop (geen formulier verzenden)
    fab.setAttribute('aria-label', opties.hoofdactie.label) // naam van de knop voor schermlezers (de knop toont alleen een icoon)
    fab.innerHTML = icoon('plus') // plusicoon in de knop
    fab.addEventListener('click', opties.hoofdactie.actie) // klik voert de hoofdactie uit
    shell.append(fab) // knop aan de pagina toevoegen
  } // einde if

  document.querySelectorAll('[data-afmelden]').forEach((knop) => knop.addEventListener('click', meldAf)) // afmeldknoppen, zowel in de zijbalk (tablet/desktop) als in de kopbalk op gsm
  document.querySelectorAll('[data-reset]').forEach((knop) => knop.addEventListener('click', async () => { // knoppen 'Testdata herstellen':
    const ja = await bevestig({ // eerst om bevestiging vragen
      titel: 'Testdata herstellen?', // titel van het venster
      tekst: 'Alle wijzigingen worden gewist en de originele testgegevens komen terug.', // uitleg
      knop: 'Herstellen', // tekst op de bevestigknop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (ja) { // bevestigd?
      if (await veilig(() => opslag.reset())) location.reload() // testdata terugzetten en, als dat lukt, de pagina herladen
    } // einde if
  })) // einde klik-handler en forEach

  tekenIconen() // alle iconen op de pagina tekenen
  koppelMarkering('.nav-lijst', '.nav-item', '.nav-markering', 'verticaal') // markering onder het actieve item in de zijbalk plaatsen
  koppelMarkering('.onderbalk-lijst', '.onder-item', '.onder-markering', 'horizontaal') // idem in de onderbalk op gsm
  return gebruiker // de aangemelde gebruiker teruggeven aan de pagina
} // einde startPagina

function zijbalk(actief: PaginaNaam, gebruiker: Gebruiker): string { // zijbalk (tablet/desktop): logo, menu, aangemelde gebruiker en knoppen
  return `
    <aside class="zijbalk" aria-label="Hoofdmenu">
      <a href="/dashboard.html" class="logo">Cent<em>jes</em></a>
      <p class="mt-2 text-xs text-gedempt">jouw budgetplanner</p>
      <nav class="nav-lijst">
        <span class="nav-markering" aria-hidden="true"></span>
        ${MENU.map((m) => `
          <a href="/${m.naam}.html" class="nav-item" ${m.naam === actief ? 'aria-current="page"' : ''}>
            ${icoon(m.icoon)}<span>${m.label}</span>
          </a>`).join('')}
      </nav>
      <div class="mt-auto flex flex-col gap-3 border-t border-rand pt-6">
        <div class="flex items-center gap-3">
          <span class="grid size-10 place-items-center rounded-full bg-kaart-hoog font-display text-lg text-amber">${esc(gebruiker.naam[0])}</span>
          <div class="min-w-0">
            <p class="truncate text-sm font-semibold">${esc(gebruiker.naam)}</p>
            <p class="text-xs text-gedempt">${gebruiker.rol === 'beheerder' ? 'Beheerder' : 'Gebruiker'}</p>
          </div>
        </div>
        <button type="button" class="knop-stil justify-start" data-afmelden>${icoon('log-out')}Afmelden</button>
        <button type="button" class="knop-stil justify-start text-xs" data-reset>${icoon('rotate-ccw')}Testdata herstellen</button>
      </div>
    </aside>` // <aside> met het logo Centjes, het menu (één link per MENU-item; de actieve pagina krijgt aria-current="page" en een schuivende markering), onderaan de beginletter, naam en rol van de gebruiker, en de knoppen Afmelden en Testdata herstellen
} // einde zijbalk

function mobielKop(gebruiker: Gebruiker): string { // kopbalk op gsm: de zijbalk is daar verborgen, dus afmelden en testdata herstellen staan hier
  return `
    <header class="mobiel-kop">
      <a href="/dashboard.html" class="logo text-3xl">Cent<em>jes</em></a>
      <div class="flex items-center gap-1">
        <span class="grid size-9 place-items-center rounded-full bg-kaart-hoog font-display text-base text-amber" title="${esc(gebruiker.naam)}" aria-hidden="true">${esc(gebruiker.naam[0])}</span>
        <button type="button" class="knop-stil size-10 !p-0" data-reset aria-label="Testdata herstellen" title="Testdata herstellen">${icoon('rotate-ccw')}</button>
        <button type="button" class="knop-rand !px-4 !py-2" data-afmelden>${icoon('log-out')}Afmelden</button>
      </div>
    </header>` // <header> met het logo, de beginletter van de gebruiker (volledige naam als tooltip), een icoonknop Testdata herstellen en de knop Afmelden
} // einde mobielKop

function onderbalk(actief: PaginaNaam): string { // onderbalk op gsm met dezelfde menu-items (korte labels)
  return `
    <nav class="onderbalk" aria-label="Hoofdmenu">
      <div class="onderbalk-lijst">
        <span class="onder-markering" aria-hidden="true"></span>
        ${MENU.map((m) => `
          <a href="/${m.naam}.html" class="onder-item" ${m.naam === actief ? 'aria-current="page"' : ''}>
            ${icoon(m.icoon)}<span>${m.kort}</span>
          </a>`).join('')}
      </div>
    </nav>` // <nav> met een markering en één link per MENU-item (icoon + kort label); de actieve pagina krijgt aria-current="page"
} // einde onderbalk

function koppelMarkering(lijstSel: string, itemSel: string, markeringSel: string, richting: 'verticaal' | 'horizontaal'): void { // schuivende markering: staat onder het actieve item en volgt de muis
  const lijst = document.querySelector<HTMLElement>(lijstSel) // de lijst met menu-items
  const markering = document.querySelector<HTMLElement>(markeringSel) // het element dat als markering dient
  if (!lijst || !markering) return // ontbreekt een van beide, dan niets doen
  const items = [...lijst.querySelectorAll<HTMLElement>(itemSel)] // alle menu-items als array
  const actief = items.find((i) => i.getAttribute('aria-current') === 'page') // het item van de huidige pagina

  const zet = (item: HTMLElement | undefined) => { // zet de markering op de plaats en grootte van een item
    if (!item) { markering.style.opacity = '0'; return } // geen item: markering verbergen
    markering.style.opacity = '1' // markering tonen
    if (richting === 'verticaal') { // zijbalk: items staan onder elkaar
      markering.style.top = `${item.offsetTop}px` // zelfde hoogte als het item
      markering.style.height = `${item.offsetHeight}px` // even hoog als het item
    } else { // onderbalk: items staan naast elkaar
      markering.style.left = `${item.offsetLeft + item.offsetWidth * 0.25}px` // een kwart van de breedte naar rechts ...
      markering.style.width = `${item.offsetWidth * 0.5}px` // ... en half zo breed: gecentreerd onder het item
    } // einde if/else
  } // einde zet
  zet(actief) // markering meteen onder het actieve item zetten
  if (richting === 'verticaal') { // alleen in de zijbalk:
    items.forEach((i) => { // voor elk menu-item:
      i.addEventListener('mouseenter', () => { // muis over het item:
        zet(i) // markering naar dit item schuiven
        items.forEach((x) => x.classList.toggle('!text-black', x === i)) // tekst van dit item zwart (op de lichte markering), de rest niet
        actief?.classList.toggle('!text-gedempt', i !== actief) // het actieve item gedempt zolang de muis op een ander item staat
      }) // einde mouseenter
    }) // einde forEach
    lijst.addEventListener('mouseleave', () => { // muis verlaat de lijst:
      zet(actief) // markering springt terug naar het actieve item
      items.forEach((x) => x.classList.remove('!text-black', '!text-gedempt')) // tijdelijke kleuren weghalen
    }) // einde mouseleave
  } // einde if
  window.addEventListener('resize', () => zet(actief)) // na herschalen verschuiven de items: markering opnieuw plaatsen
} // einde koppelMarkering

// ---------- Scrollanimaties ----------

const observer = 'IntersectionObserver' in window // houdt bij wanneer elementen in beeld komen (null in oude browsers zonder IntersectionObserver)
  ? new IntersectionObserver((entries) => { // ondersteund: observer maken die deze functie oproept bij elke verandering
    for (const e of entries) { // elk element waarvan de zichtbaarheid veranderde
      if (!e.isIntersecting) continue // niet in beeld: overslaan
      e.target.classList.add('zichtbaar') // in beeld: tonen (CSS-animatie)
      if (e.target instanceof HTMLElement) { startTellers(e.target); vulBalken(e.target) } // en de tellers en balken erin starten
      observer?.unobserve(e.target) // elk element maar één keer animeren
    } // einde for
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }) // pas als 12 % zichtbaar is en minstens 40 px boven de onderrand
  : null // niet ondersteund: geen observer

let paginaGeladen = false // false zolang de pagina nog opgebouwd wordt (het script van de pagina loopt nog)
requestAnimationFrame(() => { paginaGeladen = true }) // bij het eerste getekende frame is de opbouw klaar

export function activeerAnimaties(root: ParentNode = document): void { // elementen met data-reveal schuiven in beeld zodra ze zichtbaar worden
  animeerTitels() // titels letter per letter laten verschijnen
  root.querySelectorAll<HTMLElement>('[data-reveal]:not(.zichtbaar)').forEach((el) => { // elk element met data-reveal dat nog niet zichtbaar is:
    if (!paginaGeladen && el.getBoundingClientRect().top < innerHeight) { // tijdens het laden en al in beeld?
      el.classList.add('direct', 'zichtbaar') // meteen tonen zonder fade (de paginaovergang zorgt al voor de fade)
      startTellers(el) // tellers erin starten
      vulBalken(el) // balken erin vullen
      return // klaar met dit element
    } // einde if
    if (observer) observer.observe(el) // anders wachten tot het element in beeld komt
    else { el.classList.add('zichtbaar'); startTellers(el); vulBalken(el) } // of zonder observer meteen tonen
  }) // einde forEach
  root.querySelectorAll<HTMLElement>('[data-breedte]').forEach((balk) => { // balken buiten een data-reveal-blok (of in een blok dat al zichtbaar is):
    const blok = balk.closest('[data-reveal]') // het data-reveal-blok rond de balk, als dat er is
    if (!blok || blok.classList.contains('zichtbaar')) vulBalken(balk) // meteen vullen
  }) // einde forEach
} // einde activeerAnimaties

function vulBalken(root: HTMLElement): void { // balken vullen pas als hun blok in beeld komt, kort na elkaar
  const balken = root.matches('[data-breedte]') ? [root] : [...root.querySelectorAll<HTMLElement>('[data-breedte]')] // root zelf als het een balk is, anders alle balken erin
  requestAnimationFrame(() => balken.forEach((balk, i) => { // een frame wachten: zo start de overgang vanaf 0 en niet meteen op de eindbreedte
    balk.style.transitionDelay = `${150 + i * 90}ms` // elke volgende balk start 90 ms later
    balk.style.width = balk.dataset.breedte! // de eindbreedte instellen; CSS laat de breedte vloeiend groeien
  })) // einde forEach en requestAnimationFrame
} // einde vulBalken

function startTellers(root: HTMLElement): void { // tellers lopen op naar hun waarde (data-teller="1234.5")
  const tellers = root.matches('[data-teller]') ? [root] : [...root.querySelectorAll<HTMLElement>('[data-teller]')] // root zelf als het een teller is, anders alle tellers erin
  for (const el of tellers) { // elke teller:
    if (el.dataset.geteld) continue // elke teller maar één keer laten lopen
    el.dataset.geteld = '1' // onthouden dat deze teller gestart is
    const doel = Number(el.dataset.teller) // het eindgetal
    const formaat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) // opmaak als euro zonder centen
    if (geenBeweging()) { el.textContent = formaat.format(doel); continue } // gebruiker wil geen beweging: meteen het eindgetal tonen
    const start = performance.now() // starttijd van de animatie
    const duur = 1400 // animatie van 1,4 s
    const stap = (nu: number) => { // wordt elk frame opgeroepen met de huidige tijd
      const t = Math.min(1, (nu - start) / duur) // voortgang van 0 tot 1
      const zacht = 1 - Math.pow(1 - t, 4) // ease-out: snel starten, zacht eindigen
      el.textContent = formaat.format(doel * zacht) // het tussengetal tonen
      if (t < 1) requestAnimationFrame(stap) // nog niet klaar: volgend frame opnieuw
    } // einde stap
    requestAnimationFrame(stap) // de animatie starten
  } // einde for
} // einde startTellers

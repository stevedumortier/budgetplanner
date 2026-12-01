// Gedeelde lay-out: zijbalk (tablet/desktop), onderbalk + plusknop (gsm),
// schuivende markering onder het actieve menu-item en scrollanimaties.
import type { Gebruiker } from '../models/types'
import { animeerTitels, geenBeweging } from './beweging'
import { opslag } from '../opslag/opslag'
import { esc } from './format'
import { icoon, tekenIconen } from './iconen'
import { meldAf, vereisGebruiker } from './sessie'
import { toast } from './toast'
import { bevestig } from './venster'

/** Naam van elke pagina; is ook de bestandsnaam (bv. 'budgetten' -> /budgetten.html). */
export type PaginaNaam = 'dashboard' | 'transacties' | 'budgetten' | 'rekeningen' | 'categorieen' | 'spaardoelen'

/** Menu-items: `label` in de zijbalk, `kort` in de smalle onderbalk op gsm. */
const MENU: { naam: PaginaNaam; label: string; kort: string; icoon: string }[] = [
  { naam: 'dashboard', label: 'Dashboard', kort: 'Overzicht', icoon: 'layout-dashboard' },
  { naam: 'transacties', label: 'Transacties', kort: 'Transacties', icoon: 'arrow-left-right' },
  { naam: 'budgetten', label: 'Budgetten', kort: 'Budgetten', icoon: 'wallet' },
  { naam: 'spaardoelen', label: 'Spaardoelen', kort: 'Sparen', icoon: 'target' },
  { naam: 'rekeningen', label: 'Rekeningen', kort: 'Rekeningen', icoon: 'landmark' },
  { naam: 'categorieen', label: 'Categorieën', kort: 'Categorie', icoon: 'tags' },
]

interface LayoutOpties {
  pagina: PaginaNaam
  /** Hoofdactie van de pagina: de amber plusknop op gsm doet hetzelfde als de knop rechtsboven. */
  hoofdactie?: { label: string; actie: () => void }
}

/** Bouwt de lay-out rond de <main> van de pagina en geeft de aangemelde gebruiker terug. */
export function startPagina(opties: LayoutOpties): Gebruiker {
  const gebruiker = vereisGebruiker()
  const shell = document.querySelector<HTMLElement>('.app-shell')!

  // Vaste onderdelen rond de inhoud van de pagina, plus de voortgangsbalk bovenaan
  shell.insertAdjacentHTML('afterbegin', mobielKop(gebruiker))
  shell.insertAdjacentHTML('afterbegin', zijbalk(opties.pagina, gebruiker))
  shell.insertAdjacentHTML('beforeend', onderbalk(opties.pagina))
  shell.insertAdjacentHTML('afterbegin', '<div class="scroll-voortgang" aria-hidden="true"></div>')

  // Zwevende plusknop (fab) voor de hoofdactie, alleen zichtbaar op gsm
  if (opties.hoofdactie) {
    const fab = document.createElement('button')
    fab.className = 'fab'
    fab.type = 'button'
    fab.setAttribute('aria-label', opties.hoofdactie.label)
    fab.innerHTML = icoon('plus')
    fab.addEventListener('click', opties.hoofdactie.actie)
    shell.append(fab)
  }

  // Zowel in de zijbalk (tablet/desktop) als in de kopbalk op gsm
  document.querySelectorAll('[data-afmelden]').forEach((knop) => knop.addEventListener('click', meldAf))
  // 'Testdata herstellen': na bevestiging alles terugzetten en de pagina herladen
  document.querySelectorAll('[data-reset]').forEach((knop) => knop.addEventListener('click', async () => {
    const ja = await bevestig({
      titel: 'Testdata herstellen?',
      tekst: 'Alle wijzigingen worden gewist en de originele testgegevens komen terug.',
      knop: 'Herstellen',
      gevaarlijk: true,
    })
    if (ja) {
      opslag.reset()
      location.reload()
    }
  }))

  // Iconen tekenen en de markeringen onder het actieve menu-item plaatsen
  tekenIconen()
  koppelMarkering('.nav-lijst', '.nav-item', '.nav-markering', 'verticaal')
  koppelMarkering('.onderbalk-lijst', '.onder-item', '.onder-markering', 'horizontaal')

  // Melden als de opgeslagen data onleesbaar was en vervangen werd
  if (opslag.hersteld) toast('De opgeslagen gegevens waren beschadigd. De testgegevens zijn hersteld.', 'info')
  return gebruiker
}

/** Zijbalk (tablet/desktop): logo, menu, aangemelde gebruiker en knoppen. */
function zijbalk(actief: PaginaNaam, gebruiker: Gebruiker): string {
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
    </aside>`
}

/** Kopbalk op gsm: de zijbalk is daar verborgen, dus afmelden en testdata herstellen staan hier. */
function mobielKop(gebruiker: Gebruiker): string {
  return `
    <header class="mobiel-kop">
      <a href="/dashboard.html" class="logo text-3xl">Cent<em>jes</em></a>
      <div class="flex items-center gap-1">
        <span class="grid size-9 place-items-center rounded-full bg-kaart-hoog font-display text-base text-amber" title="${esc(gebruiker.naam)}" aria-hidden="true">${esc(gebruiker.naam[0])}</span>
        <button type="button" class="knop-stil size-10 !p-0" data-reset aria-label="Testdata herstellen" title="Testdata herstellen">${icoon('rotate-ccw')}</button>
        <button type="button" class="knop-rand !px-4 !py-2" data-afmelden>${icoon('log-out')}Afmelden</button>
      </div>
    </header>`
}

/** Onderbalk op gsm met dezelfde menu-items (korte labels). */
function onderbalk(actief: PaginaNaam): string {
  return `
    <nav class="onderbalk" aria-label="Hoofdmenu">
      <div class="onderbalk-lijst">
        <span class="onder-markering" aria-hidden="true"></span>
        ${MENU.map((m) => `
          <a href="/${m.naam}.html" class="onder-item" ${m.naam === actief ? 'aria-current="page"' : ''}>
            ${icoon(m.icoon)}<span>${m.kort}</span>
          </a>`).join('')}
      </div>
    </nav>`
}

/** Schuivende markering: staat onder het actieve item en volgt de muis. */
function koppelMarkering(lijstSel: string, itemSel: string, markeringSel: string, richting: 'verticaal' | 'horizontaal'): void {
  const lijst = document.querySelector<HTMLElement>(lijstSel)
  const markering = document.querySelector<HTMLElement>(markeringSel)
  if (!lijst || !markering) return
  const items = [...lijst.querySelectorAll<HTMLElement>(itemSel)]
  const actief = items.find((i) => i.getAttribute('aria-current') === 'page')

  // Zet de markering op de plaats en grootte van een item (verbergen als er geen is)
  const zet = (item: HTMLElement | undefined) => {
    if (!item) { markering.style.opacity = '0'; return }
    markering.style.opacity = '1'
    if (richting === 'verticaal') {
      markering.style.top = `${item.offsetTop}px`
      markering.style.height = `${item.offsetHeight}px`
    } else {
      markering.style.left = `${item.offsetLeft + item.offsetWidth * 0.25}px`
      markering.style.width = `${item.offsetWidth * 0.5}px`
    }
  }
  zet(actief)
  if (richting === 'verticaal') {
    // Zijbalk: de markering volgt de muis en springt terug naar het actieve item
    items.forEach((i) => {
      i.addEventListener('mouseenter', () => {
        zet(i)
        items.forEach((x) => x.classList.toggle('!text-black', x === i))
        actief?.classList.toggle('!text-gedempt', i !== actief)
      })
    })
    lijst.addEventListener('mouseleave', () => {
      zet(actief)
      items.forEach((x) => x.classList.remove('!text-black', '!text-gedempt'))
    })
  }
  // Na herschalen verschuiven de items: markering opnieuw plaatsen
  window.addEventListener('resize', () => zet(actief))
}

// ---------- Scrollanimaties ----------

/**
 * Houdt bij wanneer elementen in beeld komen: dan worden ze getoond en starten
 * hun tellers en balken. Elk element wordt maar één keer geanimeerd (unobserve).
 * null in oude browsers zonder IntersectionObserver.
 */
const observer = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      e.target.classList.add('zichtbaar')
      if (e.target instanceof HTMLElement) { startTellers(e.target); vulBalken(e.target) }
      observer?.unobserve(e.target)
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' })
  : null

/** false zolang de pagina nog opgebouwd wordt (het script van de pagina loopt nog). */
let paginaGeladen = false
requestAnimationFrame(() => { paginaGeladen = true })

/** Elementen met data-reveal schuiven in beeld zodra ze zichtbaar worden. */
export function activeerAnimaties(root: ParentNode = document): void {
  animeerTitels()
  root.querySelectorAll<HTMLElement>('[data-reveal]:not(.zichtbaar)').forEach((el) => {
    // Tijdens het laden: wat al in beeld staat meteen tonen. De paginaovergang zorgt voor de fade, geen tweede fade erna.
    if (!paginaGeladen && el.getBoundingClientRect().top < innerHeight) {
      el.classList.add('direct', 'zichtbaar')
      startTellers(el)
      vulBalken(el)
      return
    }
    // Anders wachten tot het element in beeld komt (of meteen tonen zonder observer)
    if (observer) observer.observe(el)
    else { el.classList.add('zichtbaar'); startTellers(el); vulBalken(el) }
  })
  // Balken buiten een data-reveal-blok (of in een blok dat al zichtbaar is) meteen vullen
  root.querySelectorAll<HTMLElement>('[data-breedte]').forEach((balk) => {
    const blok = balk.closest('[data-reveal]')
    if (!blok || blok.classList.contains('zichtbaar')) vulBalken(balk)
  })
}

/** Balken vullen pas als hun blok in beeld komt, kort na elkaar. */
function vulBalken(root: HTMLElement): void {
  const balken = root.matches('[data-breedte]') ? [root] : [...root.querySelectorAll<HTMLElement>('[data-breedte]')]
  // Een frame wachten: zo start de overgang vanaf 0 en niet meteen op de eindbreedte
  requestAnimationFrame(() => balken.forEach((balk, i) => {
    balk.style.transitionDelay = `${150 + i * 90}ms`
    balk.style.width = balk.dataset.breedte!
  }))
}

/** Tellers lopen op naar hun waarde (data-teller="1234.5"). */
function startTellers(root: HTMLElement): void {
  const tellers = root.matches('[data-teller]') ? [root] : [...root.querySelectorAll<HTMLElement>('[data-teller]')]
  for (const el of tellers) {
    // Elke teller maar één keer laten lopen
    if (el.dataset.geteld) continue
    el.dataset.geteld = '1'
    const doel = Number(el.dataset.teller)
    const formaat = new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
    if (geenBeweging()) { el.textContent = formaat.format(doel); continue }
    const start = performance.now()
    // Animatie van 1,4 s met een ease-out (snel starten, zacht eindigen)
    const duur = 1400
    const stap = (nu: number) => {
      const t = Math.min(1, (nu - start) / duur)
      const zacht = 1 - Math.pow(1 - t, 4)
      el.textContent = formaat.format(doel * zacht)
      if (t < 1) requestAnimationFrame(stap)
    }
    requestAnimationFrame(stap)
  }
}

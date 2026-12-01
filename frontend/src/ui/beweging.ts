// Beweging in Finestar-stijl, zonder animatiebibliotheek:
// titels die letter per letter uit een masker schuiven, een hero-woord dat even "doortelt",
// tekst die woord per woord oplicht tijdens het scrollen, een proceslijn die zich tekent
// en een lijst met een voorbeeldvenster dat meewisselt.
// Alles respecteert prefers-reduced-motion; alle scrollwerk loopt via één passieve listener.

/** true als de gebruiker in het besturingssysteem minder beweging gevraagd heeft. */
export const geenBeweging = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------- Letters splitsen ----------

/**
 * Splitst de tekst van een titel in woorden (masker) en letters (bewegen), met behoud van <em>/<span>-opmaak.
 * Schermlezers lezen de oorspronkelijke tekst via aria-label.
 */
export function splitLetters(el: HTMLElement): HTMLElement[] {
  // Al eerder gesplitst: de bestaande letters teruggeven
  if (el.dataset.gesplitst) return [...el.querySelectorAll<HTMLElement>('.letter')]
  el.dataset.gesplitst = '1'

  // Alle tekens met de opmaak (em/span) waarin ze stonden
  const tekens: { teken: string; omhulsel: Element | null }[] = []
  for (const knoop of [...el.childNodes]) {
    const omhulsel = knoop instanceof Element ? knoop : null
    for (const teken of knoop.textContent ?? '') tekens.push({ teken, omhulsel })
  }
  const label = tekens.map((t) => t.teken).join('').replace(/\s+/g, ' ').trim()
  el.setAttribute('aria-label', label)

  // Nieuwe opbouw: woord-spans met daarin letter-spans; verborgen voor schermlezers (die lezen aria-label)
  const binnen = document.createElement('span')
  binnen.setAttribute('aria-hidden', 'true')
  const letters: HTMLElement[] = []
  let woord: HTMLElement | null = null
  let groep: Element | null = null
  let groepBron: Element | null = null

  for (const { teken, omhulsel } of tekens) {
    // Spatie: huidig woord afsluiten
    if (/\s/.test(teken)) {
      if (woord) binnen.append(' ')
      woord = null
      continue
    }
    // Eerste letter van een nieuw woord
    if (!woord) {
      woord = document.createElement('span')
      woord.className = 'woord'
      binnen.append(woord)
      groep = null
    }
    // Opeenvolgende tekens met hetzelfde omhulsel komen in één kloon (bv. <em>)
    if (omhulsel !== groepBron || !groep) {
      groepBron = omhulsel
      if (omhulsel) {
        groep = omhulsel.cloneNode(false) as Element
        groep.removeAttribute('id')
        woord.append(groep)
      } else {
        groep = woord
      }
    }
    const letter = document.createElement('span')
    letter.className = 'letter'
    letter.textContent = teken
    // --t = volgnummer, gebruikt in CSS voor de vertraging per letter
    letter.style.setProperty('--t', String(letters.length))
    groep.append(letter)
    letters.push(letter)
  }
  el.replaceChildren(binnen)
  return letters
}

/** Paginatitels (.titel) schuiven letter per letter in beeld. */
export function animeerTitels(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('.titel:not([data-gesplitst])').forEach((titel) => splitLetters(titel))
}

// ---------- Hero ----------

/** Tekens die kort getoond worden tijdens het 'doortellen'. */
const SCRAMBLE = '0123456789€%'
/** Parallax per letter: elke letter schuift met een eigen snelheid omhoog, zodat het woord bij het scrollen uiteenvalt. */
const SNELHEID = [-0.1, -0.32, -0.18, -0.4, -0.14, -0.28, -0.22]

/** Hero-woord: letters schuiven op uit een masker, tellen kort door als een teller en vallen uiteen bij het scrollen. */
export function hero(titel: HTMLElement): void {
  const letters = splitLetters(titel)
  titel.classList.add('hero-letters')
  const begin = performance.now()
  if (geenBeweging()) { titel.classList.add('klaar'); return }

  // Na de opkomst mag het masker weg, anders knipt het de parallax af
  const laatste = letters.at(-1)
  laatste?.addEventListener('animationend', () => titel.classList.add('klaar'), { once: true })

  // Doortellen: pas als het lettertype geladen is (anders meten we verkeerde breedtes)
  document.fonts.ready.then(() => {
    // Lettertype kwam te laat: dan het doortellen overslaan
    if (performance.now() - begin > 500) return
    for (const [i, letter] of letters.entries()) {
      const echt = letter.textContent!
      // Breedte vastzetten zodat het woord niet verspringt terwijl de tekens wisselen
      letter.style.width = `${letter.getBoundingClientRect().width}px`
      const stop = begin + 250 + i * 70 + 380
      const tik = () => {
        if (performance.now() >= stop) {
          letter.textContent = echt
          letter.style.width = ''
          return
        }
        letter.textContent = SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]
        setTimeout(tik, 55)
      }
      tik()
    }
  })

  opScroll(() => {
    const rect = titel.getBoundingClientRect()
    // Alleen rekenen als de titel (ongeveer) in beeld is; verschuiving groeit met de scrollafstand
    if (rect.bottom < -200 || rect.top > innerHeight) return
    const afstand = Math.min(scrollY, innerHeight)
    letters.forEach((letter, i) => {
      letter.style.translate = `0 ${(SNELHEID[i % SNELHEID.length] * afstand).toFixed(1)}px`
    })
  })
}

// ---------- Woorden die oplichten tijdens het scrollen ----------

/** Tekst met data-vul licht woord per woord op naarmate je verder scrolt. */
export function vulWoorden(el: HTMLElement): void {
  const woorden: HTMLElement[] = []
  for (const knoop of [...el.childNodes]) {
    const omhulsel = knoop instanceof Element ? knoop : null
    // Tekst opsplitsen in woorden (spaties blijven bewaard), met behoud van opmaak zoals <em>
    const delen = (knoop.textContent ?? '').split(/(\s+)/)
    const fragment = document.createDocumentFragment()
    for (const deel of delen) {
      if (deel === '') continue
      if (/^\s+$/.test(deel)) { fragment.append(' '); continue }
      const w = document.createElement('span')
      w.className = 'vul-woord'
      w.textContent = deel
      if (omhulsel) {
        const kloon = omhulsel.cloneNode(false) as Element
        kloon.append(w)
        fragment.append(kloon)
      } else fragment.append(w)
      woorden.push(w)
    }
    knoop.replaceWith(fragment)
  }
  if (geenBeweging()) { woorden.forEach((w) => w.classList.add('aan')); return }

  // Alleen de DOM aanpassen als het aantal oplichtende woorden verandert
  let vorige = -1
  opScroll(() => {
    const rect = el.getBoundingClientRect()
    // 0 als de tekst onderaan binnenkomt, 1 als hij tot boven het midden is gescrold
    const p = (innerHeight * 0.85 - rect.top) / (rect.height + innerHeight * 0.35)
    const aantal = Math.round(Math.min(1, Math.max(0, p)) * woorden.length)
    if (aantal === vorige) return
    vorige = aantal
    woorden.forEach((w, i) => w.classList.toggle('aan', i < aantal))
  })
}

// ---------- Proceslijn ----------

/** Een verticale lijn die zich tekent tijdens het scrollen; stappen lichten op als de lijn ze bereikt. */
export function proces(el: HTMLElement): void {
  const lijn = el.querySelector<HTMLElement>('.proces-vulling')
  const stappen = [...el.querySelectorAll<HTMLElement>('.proces-stap')]
  if (!lijn) return
  if (geenBeweging()) {
    lijn.style.transform = 'none'
    stappen.forEach((s) => s.classList.add('actief'))
    return
  }
  opScroll(() => {
    const rect = el.getBoundingClientRect()
    // De lijn is gevuld tot op 60 % van de schermhoogte
    const punt = innerHeight * 0.6
    const p = Math.min(1, Math.max(0, (punt - rect.top) / rect.height))
    lijn.style.transform = `scaleY(${p.toFixed(4)})`
    for (const stap of stappen) stap.classList.toggle('actief', stap.getBoundingClientRect().top + 12 < punt)
  })
}

// ---------- Lijst met voorbeeldvenster ----------

/** Typografische lijst: het actieve item krijgt een amber streep, het voorbeeld ernaast wisselt mee via een masker. */
export function functieLijst(el: HTMLElement): void {
  const items = [...el.querySelectorAll<HTMLButtonElement>('.functie')]
  const vensters = [...el.querySelectorAll<HTMLElement>('.voorbeeld')]
  let actief = -1
  // Maakt item i actief en toont het bijhorende voorbeeld; de andere worden onbereikbaar (inert)
  const zet = (i: number) => {
    if (i === actief) return
    actief = i
    items.forEach((item, j) => item.setAttribute('aria-pressed', String(j === i)))
    vensters.forEach((v, j) => {
      v.classList.toggle('actief', j === i)
      v.toggleAttribute('inert', j !== i)
    })
  }
  items.forEach((item, i) => {
    // Muis: bij hover; toetsenbord: bij focus; aanraakscherm: bij tikken
    item.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') zet(i) })
    item.addEventListener('focus', () => zet(i))
    item.addEventListener('click', () => zet(i))
  })
  zet(0)
}

// ---------- Eén gedeelde scrolllus ----------

/** Alle functies die bij scrollen moeten lopen, en of er al een frame gepland is. */
const taken: (() => void)[] = []
let gepland = false

/** Voert alle scrolltaken uit (één keer per frame). */
function draai(): void {
  gepland = false
  for (const taak of taken) taak()
}

/** Plant een uitvoering voor het volgende frame, als dat nog niet gebeurd is. */
function plan(): void {
  if (gepland) return
  gepland = true
  requestAnimationFrame(draai)
}

/** Voert een taak uit bij scrollen en herschalen, hoogstens één keer per frame. */
export function opScroll(taak: () => void): void {
  if (taken.length === 0) {
    // De listeners worden pas toegevoegd bij de eerste taak
    addEventListener('scroll', plan, { passive: true })
    addEventListener('resize', plan, { passive: true })
  }
  taken.push(taak)
  // Meteen één keer uitvoeren voor de beginpositie
  plan()
}

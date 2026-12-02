// Beweging in Finestar-stijl, zonder animatiebibliotheek:
// titels die letter per letter uit een masker schuiven, een hero-woord dat even "doortelt",
// tekst die woord per woord oplicht tijdens het scrollen, een proceslijn die zich tekent
// en een lijst met een voorbeeldvenster dat meewisselt.
// Alles respecteert prefers-reduced-motion; alle scrollwerk loopt via één passieve listener.

export const geenBeweging = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches // true als de gebruiker in het besturingssysteem minder beweging gevraagd heeft

// ---------- Letters splitsen ----------

export function splitLetters(el: HTMLElement): HTMLElement[] { // splitst de tekst van een titel in woorden (masker) en letters (bewegen), met behoud van <em>/<span>-opmaak
  if (el.dataset.gesplitst) return [...el.querySelectorAll<HTMLElement>('.letter')] // al eerder gesplitst: de bestaande letters teruggeven
  el.dataset.gesplitst = '1' // onthouden dat deze titel gesplitst is

  const tekens: { teken: string; omhulsel: Element | null }[] = [] // alle tekens, met de opmaak (em/span) waarin ze stonden
  for (const knoop of [...el.childNodes]) { // elk kind van de titel (tekst of element)
    const omhulsel = knoop instanceof Element ? knoop : null // een element (bv. <em>) of null voor gewone tekst
    for (const teken of knoop.textContent ?? '') tekens.push({ teken, omhulsel }) // elk teken met zijn omhulsel bewaren
  } // einde for
  const label = tekens.map((t) => t.teken).join('').replace(/\s+/g, ' ').trim() // de volledige tekst, met enkele spaties
  el.setAttribute('aria-label', label) // schermlezers lezen de oorspronkelijke tekst via aria-label

  const binnen = document.createElement('span') // nieuwe opbouw: woord-spans met daarin letter-spans
  binnen.setAttribute('aria-hidden', 'true') // verborgen voor schermlezers (die lezen aria-label)
  const letters: HTMLElement[] = [] // alle letter-spans, in volgorde
  let woord: HTMLElement | null = null // het woord-span waaraan we nu letters toevoegen
  let groep: Element | null = null // het element waarin de volgende letter komt (woord of kloon van <em>)
  let groepBron: Element | null = null // het oorspronkelijke omhulsel van die groep

  for (const { teken, omhulsel } of tekens) { // elk teken overlopen
    if (/\s/.test(teken)) { // spatie: huidig woord afsluiten
      if (woord) binnen.append(' ') // een gewone spatie tussen de woorden zetten
      woord = null // het volgende teken begint een nieuw woord
      continue // verder met het volgende teken
    } // einde if
    if (!woord) { // eerste letter van een nieuw woord:
      woord = document.createElement('span') // nieuw woord-span
      woord.className = 'woord' // CSS-klasse: dit is het masker waaruit de letters schuiven
      binnen.append(woord) // toevoegen aan de nieuwe opbouw
      groep = null // nog geen groep in dit woord
    } // einde if
    if (omhulsel !== groepBron || !groep) { // ander omhulsel dan het vorige teken (of nog geen groep)?
      groepBron = omhulsel // het nieuwe omhulsel onthouden
      if (omhulsel) { // het teken stond in een element (bv. <em>):
        groep = omhulsel.cloneNode(false) as Element // een lege kopie van dat element maken, zodat de opmaak behouden blijft
        groep.removeAttribute('id') // een id mag maar één keer voorkomen op de pagina
        woord.append(groep) // de kopie in het woord zetten
      } else { // gewone tekst:
        groep = woord // letters komen rechtstreeks in het woord
      } // einde if/else
    } // einde if
    const letter = document.createElement('span') // nieuw letter-span
    letter.className = 'letter' // CSS-klasse voor de animatie
    letter.textContent = teken // het teken erin zetten
    letter.style.setProperty('--t', String(letters.length)) // --t = volgnummer, gebruikt in CSS voor de vertraging per letter
    groep.append(letter) // de letter in de groep zetten
    letters.push(letter) // en in de lijst met letters
  } // einde for
  el.replaceChildren(binnen) // de oude inhoud van de titel vervangen door de nieuwe opbouw
  return letters // de letters teruggeven
} // einde splitLetters

export function animeerTitels(root: ParentNode = document): void { // paginatitels (.titel) schuiven letter per letter in beeld
  root.querySelectorAll<HTMLElement>('.titel:not([data-gesplitst])').forEach((titel) => splitLetters(titel)) // elke titel die nog niet gesplitst is splitsen
} // einde animeerTitels

// ---------- Hero ----------

const SCRAMBLE = '0123456789€%' // tekens die kort getoond worden tijdens het 'doortellen'
const SNELHEID = [-0.1, -0.32, -0.18, -0.4, -0.14, -0.28, -0.22] // parallax per letter: elke letter schuift met een eigen snelheid omhoog, zodat het woord bij het scrollen uiteenvalt

export function hero(titel: HTMLElement): void { // hero-woord: letters schuiven op uit een masker, tellen kort door als een teller en vallen uiteen bij het scrollen
  const letters = splitLetters(titel) // de titel in letters splitsen
  titel.classList.add('hero-letters') // CSS-klasse voor de hero-animatie
  const begin = performance.now() // tijdstip waarop de animatie begint
  if (geenBeweging()) { titel.classList.add('klaar'); return } // geen beweging gewenst: meteen de eindtoestand tonen

  const laatste = letters.at(-1) // de laatste letter
  laatste?.addEventListener('animationend', () => titel.classList.add('klaar'), { once: true }) // na de opkomst van de laatste letter mag het masker weg, anders knipt het de parallax af

  document.fonts.ready.then(() => { // doortellen: pas als het lettertype geladen is (anders meten we verkeerde breedtes)
    if (performance.now() - begin > 500) return // lettertype kwam te laat: dan het doortellen overslaan
    for (const [i, letter] of letters.entries()) { // elke letter met zijn volgnummer i
      const echt = letter.textContent! // de echte letter, om op het einde terug te zetten
      letter.style.width = `${letter.getBoundingClientRect().width}px` // breedte vastzetten zodat het woord niet verspringt terwijl de tekens wisselen
      const stop = begin + 250 + i * 70 + 380 // tijdstip waarop deze letter stopt met doortellen (elke letter 70 ms later)
      const tik = () => { // één stap van het doortellen
        if (performance.now() >= stop) { // tijd om te stoppen?
          letter.textContent = echt // de echte letter terugzetten
          letter.style.width = '' // de vaste breedte weghalen
          return // klaar met deze letter
        } // einde if
        letter.textContent = SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)] // een willekeurig cijfer of teken tonen
        setTimeout(tik, 55) // na 55 ms de volgende stap
      } // einde tik
      tik() // het doortellen starten
    } // einde for
  }) // einde then

  opScroll(() => { // bij elke scroll:
    const rect = titel.getBoundingClientRect() // positie van de titel op het scherm
    if (rect.bottom < -200 || rect.top > innerHeight) return // alleen rekenen als de titel (ongeveer) in beeld is
    const afstand = Math.min(scrollY, innerHeight) // gescrolde afstand, maximaal één schermhoogte
    letters.forEach((letter, i) => { // elke letter:
      letter.style.translate = `0 ${(SNELHEID[i % SNELHEID.length] * afstand).toFixed(1)}px` // verticaal verschuiven met zijn eigen snelheid; groeit met de scrollafstand
    }) // einde forEach
  }) // einde opScroll
} // einde hero

// ---------- Woorden die oplichten tijdens het scrollen ----------

export function vulWoorden(el: HTMLElement): void { // tekst met data-vul licht woord per woord op naarmate je verder scrolt
  const woorden: HTMLElement[] = [] // alle woord-spans, in volgorde
  for (const knoop of [...el.childNodes]) { // elk kind van het element (tekst of bv. <em>)
    const omhulsel = knoop instanceof Element ? knoop : null // het element rond de tekst, of null voor gewone tekst
    const delen = (knoop.textContent ?? '').split(/(\s+)/) // tekst opsplitsen in woorden; door de haakjes blijven de spaties als aparte delen bewaard
    const fragment = document.createDocumentFragment() // tijdelijke container voor de nieuwe elementen
    for (const deel of delen) { // elk woord of elke spatie:
      if (deel === '') continue // lege stukjes overslaan
      if (/^\s+$/.test(deel)) { fragment.append(' '); continue } // spatie: één gewone spatie toevoegen
      const w = document.createElement('span') // nieuw span voor het woord
      w.className = 'vul-woord' // CSS-klasse: gedempt tot het oplicht
      w.textContent = deel // het woord erin zetten
      if (omhulsel) { // stond het woord in een element (bv. <em>)?
        const kloon = omhulsel.cloneNode(false) as Element // dan een lege kopie van dat element maken (opmaak behouden)
        kloon.append(w) // het woord erin zetten
        fragment.append(kloon) // en de kopie in het fragment
      } else fragment.append(w) // anders het woord rechtstreeks in het fragment
      woorden.push(w) // het woord in de lijst zetten
    } // einde for
    knoop.replaceWith(fragment) // de oude tekst vervangen door de woord-spans
  } // einde for
  if (geenBeweging()) { woorden.forEach((w) => w.classList.add('aan')); return } // geen beweging gewenst: alle woorden meteen oplichten

  let vorige = -1 // het vorige aantal oplichtende woorden; alleen de DOM aanpassen als dat verandert
  opScroll(() => { // bij elke scroll:
    const rect = el.getBoundingClientRect() // positie van de tekst op het scherm
    const p = (innerHeight * 0.85 - rect.top) / (rect.height + innerHeight * 0.35) // voortgang: 0 als de tekst onderaan binnenkomt, 1 als hij tot boven het midden is gescrold
    const aantal = Math.round(Math.min(1, Math.max(0, p)) * woorden.length) // voortgang begrensd tussen 0 en 1, omgerekend naar een aantal woorden
    if (aantal === vorige) return // niets veranderd: niets doen
    vorige = aantal // nieuw aantal onthouden
    woorden.forEach((w, i) => w.classList.toggle('aan', i < aantal)) // de eerste `aantal` woorden oplichten, de rest niet
  }) // einde opScroll
} // einde vulWoorden

// ---------- Proceslijn ----------

export function proces(el: HTMLElement): void { // een verticale lijn die zich tekent tijdens het scrollen; stappen lichten op als de lijn ze bereikt
  const lijn = el.querySelector<HTMLElement>('.proces-vulling') // de gekleurde vulling van de lijn
  const stappen = [...el.querySelectorAll<HTMLElement>('.proces-stap')] // alle stappen langs de lijn
  if (!lijn) return // geen lijn gevonden: niets doen
  if (geenBeweging()) { // geen beweging gewenst:
    lijn.style.transform = 'none' // de lijn meteen volledig tonen
    stappen.forEach((s) => s.classList.add('actief')) // alle stappen meteen actief
    return // klaar
  } // einde if
  opScroll(() => { // bij elke scroll:
    const rect = el.getBoundingClientRect() // positie van het proces op het scherm
    const punt = innerHeight * 0.6 // de lijn is gevuld tot op 60 % van de schermhoogte
    const p = Math.min(1, Math.max(0, (punt - rect.top) / rect.height)) // welk deel van de lijn boven dat punt ligt (0 tot 1)
    lijn.style.transform = `scaleY(${p.toFixed(4)})` // de vulling verticaal schalen tot dat deel
    for (const stap of stappen) stap.classList.toggle('actief', stap.getBoundingClientRect().top + 12 < punt) // een stap is actief zodra de lijn hem bereikt heeft
  }) // einde opScroll
} // einde proces

// ---------- Lijst met voorbeeldvenster ----------

export function functieLijst(el: HTMLElement): void { // typografische lijst: het actieve item krijgt een amber streep, het voorbeeld ernaast wisselt mee via een masker
  const items = [...el.querySelectorAll<HTMLButtonElement>('.functie')] // de knoppen in de lijst
  const vensters = [...el.querySelectorAll<HTMLElement>('.voorbeeld')] // de bijhorende voorbeeldvensters
  let actief = -1 // index van het actieve item (-1 = nog geen)
  const zet = (i: number) => { // maakt item i actief en toont het bijhorende voorbeeld
    if (i === actief) return // al actief: niets doen
    actief = i // nieuw actief item onthouden
    items.forEach((item, j) => item.setAttribute('aria-pressed', String(j === i))) // alleen het actieve item 'ingedrukt' (ook voor schermlezers)
    vensters.forEach((v, j) => { // elk voorbeeldvenster:
      v.classList.toggle('actief', j === i) // alleen het bijhorende venster tonen
      v.toggleAttribute('inert', j !== i) // de andere onbereikbaar maken (geen focus, niet klikbaar)
    }) // einde forEach
  } // einde zet
  items.forEach((item, i) => { // elk item:
    item.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') zet(i) }) // muis: actief bij hover
    item.addEventListener('focus', () => zet(i)) // toetsenbord: actief bij focus
    item.addEventListener('click', () => zet(i)) // aanraakscherm: actief bij tikken
  }) // einde forEach
  zet(0) // het eerste item is standaard actief
} // einde functieLijst

// ---------- Eén gedeelde scrolllus ----------

const taken: (() => void)[] = [] // alle functies die bij scrollen moeten lopen
let gepland = false // of er al een frame gepland is

function draai(): void { // voert alle scrolltaken uit (één keer per frame)
  gepland = false // vanaf nu mag er een nieuw frame gepland worden
  for (const taak of taken) taak() // elke taak uitvoeren
} // einde draai

function plan(): void { // plant een uitvoering voor het volgende frame, als dat nog niet gebeurd is
  if (gepland) return // al gepland: niets doen
  gepland = true // onthouden dat er een frame gepland is
  requestAnimationFrame(draai) // draai() uitvoeren vlak voor het volgende frame
} // einde plan

export function opScroll(taak: () => void): void { // voert een taak uit bij scrollen en herschalen, hoogstens één keer per frame
  if (taken.length === 0) { // eerste taak? dan pas de listeners toevoegen
    addEventListener('scroll', plan, { passive: true }) // bij scrollen een frame plannen; passive: scrollen wordt nooit tegengehouden
    addEventListener('resize', plan, { passive: true }) // idem bij herschalen van het venster
  } // einde if
  taken.push(taak) // de taak toevoegen aan de lijst
  plan() // meteen één keer uitvoeren voor de beginpositie
} // einde opScroll

// Vensters (native <dialog>) voor formulieren en bevestigingen.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import { esc } from './format' // maakt tekst veilig voor HTML
import { icoon, tekenIconen } from './iconen' // iconen in HTML zetten en tekenen

interface FormulierVenster { // instellingen voor een formuliervenster
  titel: string // titel bovenaan het venster
  ondertitel?: string // optionele uitleg onder de titel
  velden: string // HTML van de velden
  knop: string // tekst op de opslaanknop
  opslaan: (form: HTMLFormElement) => boolean | Promise<boolean> // wordt opgeroepen bij opslaan; geef true terug om het venster te sluiten
  bijOpenen?: (form: HTMLFormElement) => void // optioneel: na het openen, bv. om live waarschuwingen te koppelen
} // einde FormulierVenster

function maakVenster(html: string): HTMLDialogElement { // maakt een modaal <dialog> met de gegeven inhoud, toont het en ruimt het op na het sluiten
  const dialog = document.createElement('dialog') // nieuw <dialog>-element
  dialog.className = 'venster' // CSS-klasse voor de opmaak
  dialog.innerHTML = html // de inhoud erin zetten
  document.body.append(dialog) // aan de pagina toevoegen
  tekenIconen(dialog) // iconen in het venster tekenen
  dialog.addEventListener('close', () => dialog.remove()) // na het sluiten het element weer uit de pagina halen
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() }) // klik op de achtergrond (buiten de inhoud) sluit het venster
  dialog.querySelectorAll('[data-sluit]').forEach((k) => k.addEventListener('click', () => dialog.close())) // knoppen met data-sluit (kruisje, Annuleren) sluiten het venster
  dialog.showModal() // tonen als modaal venster (de rest van de pagina is niet klikbaar)
  return dialog // het venster teruggeven
} // einde maakVenster

const kop = (titel: string, ondertitel?: string) => `
  <header class="venster-kop">
    <div>
      <h2 class="text-3xl">${esc(titel)}</h2>
      ${ondertitel ? `<p class="mt-2 text-sm text-gedempt">${esc(ondertitel)}</p>` : ''}
    </div>
    <button type="button" class="knop-stil -mr-2 -mt-1" data-sluit aria-label="Sluiten">${icoon('x')}</button>
  </header>` // kop van een venster: titel, ondertitel (alleen als die er is) en een kruisje dat het venster sluit (data-sluit)

export function openFormulier(opties: FormulierVenster): void { // opent een venster met een formulier; bij verzenden wordt `opslaan` opgeroepen
  const dialog = maakVenster(`
    <form novalidate>
      ${kop(opties.titel, opties.ondertitel)}
      <div class="venster-inhoud">${opties.velden}</div>
      <footer class="venster-voet">
        <button type="button" class="knop-rand" data-sluit>Annuleren</button>
        <button type="submit" class="knop-hoofd">${icoon('check')}${esc(opties.knop)}</button>
      </footer>
    </form>`) // venster met een formulier (novalidate: wij valideren zelf), de kop, de velden en onderaan Annuleren en de opslaanknop
  const form = dialog.querySelector('form')! // het formulier in het venster
  tekenIconen(form) // iconen in het formulier tekenen
  opties.bijOpenen?.(form) // bijOpenen uitvoeren, als die meegegeven is
  form.querySelector<HTMLElement>('input:not([type=hidden]):not([type=radio]), select')?.focus() // focus op het eerste invulveld, zodat je meteen kunt typen
  form.addEventListener('submit', async (e) => { // bij verzenden van het formulier:
    e.preventDefault() // niet echt verzenden (geen server): zelf valideren en opslaan
    try { // opslaan kan mislukken (bv. database niet bereikbaar)
      if (await opties.opslaan(form)) dialog.close() // opslaan uitvoeren; gelukt (true) = venster sluiten
    } catch (fout) { // opslaan gooide een fout
      console.error(fout) // de fout in de console zetten (voor ontwikkelaars)
      toonFormulierFout(form, `Opslaan mislukt: ${fout instanceof Error ? fout.message : String(fout)} Probeer het opnieuw.`) // en onderaan het formulier tonen; het venster blijft open
    } // einde try/catch
  }) // einde submit-handler
} // einde openFormulier

interface Bevestiging { // instellingen voor een bevestigingsvenster
  titel: string // titel van het venster
  tekst: string // uitleg (mag HTML bevatten)
  knop: string // tekst op de bevestigknop
  gevaarlijk?: boolean // true geeft een rode knop (bv. verwijderen)
  extra?: string // extra HTML, bv. een keuzelijst
} // einde Bevestiging

export function bevestig(opties: Bevestiging): Promise<HTMLDialogElement | null> { // vraagt bevestiging; geeft het venster terug (of null bij annuleren) zodat extra velden leesbaar zijn
  return new Promise((klaar) => { // een Promise die pas klaar is als de gebruiker gekozen heeft
    let gekozen = false // onthoudt of op de bevestigknop geklikt is; elke andere manier van sluiten = annuleren
    const dialog = maakVenster(`
      ${kop(opties.titel)}
      <div class="venster-inhoud">
        <p class="text-gedempt">${opties.tekst}</p>
        ${opties.extra ?? ''}
      </div>
      <footer class="venster-voet">
        <button type="button" class="knop-rand" data-sluit>Annuleren</button>
        <button type="button" class="${opties.gevaarlijk ? 'knop-gevaar' : 'knop-hoofd'}" data-ja>${esc(opties.knop)}</button>
      </footer>`) // venster met de kop, de uitleg, eventuele extra HTML en onderaan Annuleren en de bevestigknop (rood als gevaarlijk)
    dialog.querySelector('[data-ja]')!.addEventListener('click', () => { // klik op de bevestigknop:
      gekozen = true // onthouden dat er bevestigd is
      klaar(dialog) // de Promise afronden met het venster (om extra velden te lezen)
      dialog.close() // het venster sluiten
    }) // einde klik-handler
    dialog.addEventListener('close', () => { if (!gekozen) klaar(null) }) // op een andere manier gesloten: de Promise afronden met null (= geannuleerd)
  }) // einde Promise
} // einde bevestig

// ---------- Hulpjes voor velden en foutmeldingen ----------

export function veld(naam: string, label: string, invoer: string, hint = ''): string { // HTML voor een veld met label en plaats voor een foutmelding
  return `
    <label class="veld" data-veld="${naam}">
      <span>${esc(label)}</span>
      ${invoer}
      ${hint ? `<span class="hint">${hint}</span>` : ''}
      <span class="veldfout" id="fout-${naam}" role="alert"></span>
    </label>` // <label> met de labeltekst, het invoerelement, een optionele hint en een lege plek (id fout-naam) waar toonFout de foutmelding zet
} // einde veld

export function toonFout(form: HTMLFormElement, naam: string, fout: string): void { // toont een foutmelding onder een veld en markeert het veld als ongeldig (ook voor schermlezers)
  const invoer = form.querySelector<HTMLElement>(`[name="${naam}"]`) // het invoerveld met die naam
  const plek = form.querySelector<HTMLElement>(`#fout-${naam}`) // de plek voor de foutmelding onder dat veld
  invoer?.setAttribute('aria-invalid', 'true') // markeert het veld als ongeldig (rode rand via CSS, en schermlezers melden het)
  invoer?.setAttribute('aria-describedby', `fout-${naam}`) // koppelt de foutmelding aan het veld voor schermlezers
  if (plek) plek.textContent = fout // de foutmelding tonen
} // einde toonFout

export function wisFouten(form: HTMLFormElement): void { // haalt alle foutmeldingen uit het formulier weg (vóór een nieuwe controle)
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid')) // geen enkel veld meer als ongeldig gemarkeerd
  form.querySelectorAll('.veldfout').forEach((el) => { el.textContent = '' }) // alle foutmeldingen onder de velden leegmaken
  form.querySelector('[data-formulierfout]')?.remove() // de algemene foutmelding onderaan weghalen
} // einde wisFouten

export function toonFormulierFout(form: HTMLFormElement, fout: string): void { // toont één algemene foutmelding onderaan het formulier (bv. een geschonden businessregel)
  form.querySelector('[data-formulierfout]')?.remove() // een vorige algemene foutmelding eerst weghalen
  const el = document.createElement('div') // nieuw element voor de melding
  el.className = 'melding-fout text-sm' // opmaak van een foutmelding
  el.setAttribute('data-formulierfout', '') // kenmerk om de melding later terug te vinden en te verwijderen
  el.setAttribute('role', 'alert') // schermlezers lezen de melding meteen voor
  el.innerHTML = `<span class="text-fout">${icoon('triangle-alert')}</span><span>${esc(fout)}</span>` // rood waarschuwingsicoon + de tekst
  form.querySelector('.venster-inhoud')!.append(el) // onderaan de inhoud van het venster toevoegen
  tekenIconen(el) // het icoon tekenen
  el.scrollIntoView({ block: 'nearest' }) // zo nodig scrollen zodat de melding zichtbaar is
} // einde toonFormulierFout

export const waarde = (form: HTMLFormElement, naam: string): string => // leest de waarde van een formulierveld als tekst
  (new FormData(form).get(naam) as string | null) ?? '' // '' als het veld ontbreekt

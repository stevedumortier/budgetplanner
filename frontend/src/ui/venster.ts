// Vensters (native <dialog>) voor formulieren en bevestigingen.
import { esc } from './format'
import { icoon, tekenIconen } from './iconen'

/** Instellingen voor een formuliervenster. */
interface FormulierVenster {
  titel: string
  ondertitel?: string
  /** HTML van de velden */
  velden: string
  knop: string
  /** Wordt opgeroepen bij opslaan. Geef true terug om het venster te sluiten. */
  opslaan: (form: HTMLFormElement) => boolean | Promise<boolean>
  /** Na het openen, bv. om live waarschuwingen te koppelen */
  bijOpenen?: (form: HTMLFormElement) => void
}

/** Maakt een modaal <dialog> met de gegeven inhoud, toont het en ruimt het op na het sluiten. */
function maakVenster(html: string): HTMLDialogElement {
  const dialog = document.createElement('dialog')
  dialog.className = 'venster'
  dialog.innerHTML = html
  document.body.append(dialog)
  tekenIconen(dialog)
  dialog.addEventListener('close', () => dialog.remove())
  // Klik op de achtergrond sluit het venster
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close() })
  // Knoppen met data-sluit (kruisje, Annuleren) sluiten het venster
  dialog.querySelectorAll('[data-sluit]').forEach((k) => k.addEventListener('click', () => dialog.close()))
  dialog.showModal()
  return dialog
}

/** Kop van een venster: titel, optionele ondertitel en sluitknop. */
const kop = (titel: string, ondertitel?: string) => `
  <header class="venster-kop">
    <div>
      <h2 class="text-3xl">${esc(titel)}</h2>
      ${ondertitel ? `<p class="mt-2 text-sm text-gedempt">${esc(ondertitel)}</p>` : ''}
    </div>
    <button type="button" class="knop-stil -mr-2 -mt-1" data-sluit aria-label="Sluiten">${icoon('x')}</button>
  </header>`

/** Opent een venster met een formulier; bij verzenden wordt `opslaan` opgeroepen. */
export function openFormulier(opties: FormulierVenster): void {
  const dialog = maakVenster(`
    <form novalidate>
      ${kop(opties.titel, opties.ondertitel)}
      <div class="venster-inhoud">${opties.velden}</div>
      <footer class="venster-voet">
        <button type="button" class="knop-rand" data-sluit>Annuleren</button>
        <button type="submit" class="knop-hoofd">${icoon('check')}${esc(opties.knop)}</button>
      </footer>
    </form>`)
  const form = dialog.querySelector('form')!
  tekenIconen(form)
  opties.bijOpenen?.(form)
  // Focus op het eerste invulveld, zodat je meteen kunt typen
  form.querySelector<HTMLElement>('input:not([type=hidden]):not([type=radio]), select')?.focus()
  form.addEventListener('submit', async (e) => {
    // Niet echt verzenden (geen server): zelf valideren en opslaan
    e.preventDefault()
    try {
      if (await opties.opslaan(form)) dialog.close()
    } catch (fout) {
      console.error(fout)
      toonFormulierFout(form, `Opslaan mislukt: ${fout instanceof Error ? fout.message : String(fout)} Probeer het opnieuw.`)
    }
  })
}

/** Instellingen voor een bevestigingsvenster; `gevaarlijk` geeft een rode knop. */
interface Bevestiging {
  titel: string
  tekst: string
  knop: string
  gevaarlijk?: boolean
  /** Extra HTML, bv. een keuzelijst */
  extra?: string
}

/** Vraagt bevestiging. Geeft het venster terug (of null bij annuleren) zodat extra velden leesbaar zijn. */
export function bevestig(opties: Bevestiging): Promise<HTMLDialogElement | null> {
  return new Promise((klaar) => {
    // Onthoudt of op de bevestigknop geklikt is; elke andere manier van sluiten = annuleren
    let gekozen = false
    const dialog = maakVenster(`
      ${kop(opties.titel)}
      <div class="venster-inhoud">
        <p class="text-gedempt">${opties.tekst}</p>
        ${opties.extra ?? ''}
      </div>
      <footer class="venster-voet">
        <button type="button" class="knop-rand" data-sluit>Annuleren</button>
        <button type="button" class="${opties.gevaarlijk ? 'knop-gevaar' : 'knop-hoofd'}" data-ja>${esc(opties.knop)}</button>
      </footer>`)
    dialog.querySelector('[data-ja]')!.addEventListener('click', () => {
      gekozen = true
      klaar(dialog)
      dialog.close()
    })
    dialog.addEventListener('close', () => { if (!gekozen) klaar(null) })
  })
}

// ---------- Hulpjes voor velden en foutmeldingen ----------

/** HTML voor een veld met label en plaats voor een foutmelding. */
export function veld(naam: string, label: string, invoer: string, hint = ''): string {
  return `
    <label class="veld" data-veld="${naam}">
      <span>${esc(label)}</span>
      ${invoer}
      ${hint ? `<span class="hint">${hint}</span>` : ''}
      <span class="veldfout" id="fout-${naam}" role="alert"></span>
    </label>`
}

/** Toont een foutmelding onder een veld en markeert het veld als ongeldig (ook voor schermlezers). */
export function toonFout(form: HTMLFormElement, naam: string, fout: string): void {
  const invoer = form.querySelector<HTMLElement>(`[name="${naam}"]`)
  const plek = form.querySelector<HTMLElement>(`#fout-${naam}`)
  invoer?.setAttribute('aria-invalid', 'true')
  invoer?.setAttribute('aria-describedby', `fout-${naam}`)
  if (plek) plek.textContent = fout
}

/** Haalt alle foutmeldingen uit het formulier weg (vóór een nieuwe controle). */
export function wisFouten(form: HTMLFormElement): void {
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'))
  form.querySelectorAll('.veldfout').forEach((el) => { el.textContent = '' })
  form.querySelector('[data-formulierfout]')?.remove()
}

/** Toont één algemene foutmelding onderaan het formulier (bv. een geschonden businessregel). */
export function toonFormulierFout(form: HTMLFormElement, fout: string): void {
  form.querySelector('[data-formulierfout]')?.remove()
  const el = document.createElement('div')
  el.className = 'melding-fout text-sm'
  el.setAttribute('data-formulierfout', '')
  el.setAttribute('role', 'alert')
  el.innerHTML = `<span class="text-fout">${icoon('triangle-alert')}</span><span>${esc(fout)}</span>`
  form.querySelector('.venster-inhoud')!.append(el)
  tekenIconen(el)
  el.scrollIntoView({ block: 'nearest' })
}

/** Leest de waarde van een formulierveld als tekst ('' als het veld ontbreekt). */
export const waarde = (form: HTMLFormElement, naam: string): string =>
  (new FormData(form).get(naam) as string | null) ?? ''

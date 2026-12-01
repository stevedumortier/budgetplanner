// Korte melding rechtsonder (desktop) of boven de onderbalk (gsm).
import { esc } from './format'
import { icoon, tekenIconen } from './iconen'

/** Soort melding: bepaalt icoon en kleur. */
type Soort = 'gelukt' | 'fout' | 'info'

const ICOON: Record<Soort, string> = { gelukt: 'circle-check', fout: 'circle-x', info: 'info' }
const KLEUR: Record<Soort, string> = { gelukt: 'text-ok', fout: 'text-fout', info: 'text-amber' }

/**
 * De container voor alle meldingen; wordt bij de eerste melding aangemaakt.
 * aria-live laat schermlezers de melding voorlezen.
 */
function houder(): HTMLElement {
  let el = document.querySelector<HTMLElement>('.toasts')
  if (!el) {
    el = document.createElement('div')
    el.className = 'toasts'
    el.setAttribute('role', 'status')
    el.setAttribute('aria-live', 'polite')
    document.body.append(el)
  }
  return el
}

/** Toont een melding die na ongeveer 4 seconden vanzelf verdwijnt. */
export function toast(tekst: string, soort: Soort = 'gelukt'): void {
  const el = document.createElement('div')
  el.className = 'toast'
  el.innerHTML = `<span class="${KLEUR[soort]}">${icoon(ICOON[soort])}</span><span>${esc(tekst)}</span>`
  houder().append(el)
  tekenIconen(el)
  setTimeout(() => {
    // Uitfaden via CSS-animatie, daarna het element weghalen
    el.classList.add('weg')
    el.addEventListener('animationend', () => el.remove(), { once: true })
    // Zonder animatie (reduced motion) toch verwijderen
    setTimeout(() => el.remove(), 400)
  }, 3800)
}

/**
 * Voert een opslagactie uit (bv. verwijderen) en toont een foutmelding als ze mislukt,
 * bv. omdat de online database niet bereikbaar is. Geeft true terug als het gelukt is.
 */
export async function veilig(actie: () => Promise<unknown>): Promise<boolean> {
  try {
    await actie()
    return true
  } catch (fout) {
    console.error(fout)
    toast(`Opslaan mislukt: ${fout instanceof Error ? fout.message : String(fout)}`, 'fout')
    return false
  }
}

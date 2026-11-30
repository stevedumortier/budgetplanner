// Korte melding rechtsonder (desktop) of boven de onderbalk (gsm).
import { esc } from './format'
import { icoon, tekenIconen } from './iconen'

type Soort = 'gelukt' | 'fout' | 'info'

const ICOON: Record<Soort, string> = { gelukt: 'circle-check', fout: 'circle-x', info: 'info' }
const KLEUR: Record<Soort, string> = { gelukt: 'text-ok', fout: 'text-fout', info: 'text-amber' }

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

export function toast(tekst: string, soort: Soort = 'gelukt'): void {
  const el = document.createElement('div')
  el.className = 'toast'
  el.innerHTML = `<span class="${KLEUR[soort]}">${icoon(ICOON[soort])}</span><span>${esc(tekst)}</span>`
  houder().append(el)
  tekenIconen(el)
  setTimeout(() => {
    el.classList.add('weg')
    el.addEventListener('animationend', () => el.remove(), { once: true })
    // Zonder animatie (reduced motion) toch verwijderen
    setTimeout(() => el.remove(), 400)
  }, 3800)
}

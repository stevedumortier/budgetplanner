// Korte melding rechtsonder (desktop) of boven de onderbalk (gsm).
import { esc } from './format' // maakt tekst veilig voor HTML
import { icoon, tekenIconen } from './iconen' // HTML voor een icoon en de functie die iconen tekent

type Soort = 'gelukt' | 'fout' | 'info' // soort melding: bepaalt icoon en kleur

const ICOON: Record<Soort, string> = { gelukt: 'circle-check', fout: 'circle-x', info: 'info' } // welk icoon bij welke soort hoort
const KLEUR: Record<Soort, string> = { gelukt: 'text-ok', fout: 'text-fout', info: 'text-amber' } // welke tekstkleur (CSS-klasse) bij welke soort hoort

function houder(): HTMLElement { // de container voor alle meldingen; wordt bij de eerste melding aangemaakt
  let el = document.querySelector<HTMLElement>('.toasts') // zoekt de container op de pagina
  if (!el) { // bestaat die nog niet?
    el = document.createElement('div') // dan een nieuw <div> maken
    el.className = 'toasts' // CSS-klasse voor de plaats op het scherm
    el.setAttribute('role', 'status') // voor schermlezers: dit is een statusmelding
    el.setAttribute('aria-live', 'polite') // schermlezers lezen nieuwe meldingen voor zodra ze klaar zijn met spreken
    document.body.append(el) // de container onderaan de pagina toevoegen
  } // einde if
  return el // de (bestaande of nieuwe) container teruggeven
} // einde houder

export function toast(tekst: string, soort: Soort = 'gelukt'): void { // toont een melding die na ongeveer 4 seconden vanzelf verdwijnt
  const el = document.createElement('div') // nieuw element voor deze melding
  el.className = 'toast' // CSS-klasse met de opmaak en de inschuifanimatie
  el.innerHTML = `<span class="${KLEUR[soort]}">${icoon(ICOON[soort])}</span><span>${esc(tekst)}</span>` // gekleurd icoon + de (veilig gemaakte) tekst
  houder().append(el) // de melding in de container zetten
  tekenIconen(el) // het icoon in de melding omzetten naar SVG
  setTimeout(() => { // na 3,8 seconden:
    el.classList.add('weg') // uitfaden via CSS-animatie
    el.addEventListener('animationend', () => el.remove(), { once: true }) // na de animatie het element weghalen
    setTimeout(() => el.remove(), 400) // zonder animatie (reduced motion) toch verwijderen na 0,4 seconden
  }, 3800) // wachttijd in milliseconden
} // einde toast

export async function veilig(actie: () => Promise<unknown>): Promise<boolean> { // voert een opslagactie uit en toont een foutmelding als ze mislukt (bv. database niet bereikbaar); true als het gelukt is
  try { // probeer de actie uit te voeren
    await actie() // wacht tot de actie klaar is
    return true // gelukt
  } catch (fout) { // de actie gooide een fout
    console.error(fout) // de fout in de console zetten (voor ontwikkelaars)
    toast(`Opslaan mislukt: ${fout instanceof Error ? fout.message : String(fout)}`, 'fout') // en een rode melding tonen aan de gebruiker
    return false // mislukt
  } // einde try/catch
} // einde veilig

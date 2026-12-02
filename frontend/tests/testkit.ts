// Mini-testkit zonder externe bibliotheek: test(), gelijk() en een overzicht.
// Elke test heeft vaste invoer en een verwachte uitkomst (issue #31).
import type { Data, Result } from '../src/models/types' // types van de dataset en van een resultaat (gelukt/fout)

export interface Uitslag { // resultaat van één test
  groep: string // naam van de groep waarin de test zit
  naam: string // naam van de test
  geslaagd: boolean // true als de test geslaagd is
  detail: string // de foutboodschap als de test mislukt, anders leeg
} // einde Uitslag

export const uitslagen: Uitslag[] = [] // alle uitslagen, in volgorde van uitvoeren (run.ts toont ze)
let huidigeGroep = '' // groep waarin de tests op dit moment uitgevoerd worden

export function groep(naam: string, tests: () => void): void { // groepeert tests, bv. per businessregel
  huidigeGroep = naam // onthoudt de naam van de groep voor de tests hierin
  tests() // voert alle tests van deze groep uit
} // einde groep

export function test(naam: string, uitvoeren: () => void): void { // voert één test uit: geslaagd als er geen fout gegooid wordt
  try { // probeer de test
    uitvoeren() // de test uitvoeren
    uitslagen.push({ groep: huidigeGroep, naam, geslaagd: true, detail: '' }) // geen fout: geslaagd noteren
  } catch (fout) { // de test gooide een fout
    const detail = fout instanceof Error ? fout.message : String(fout) // de foutboodschap als tekst
    uitslagen.push({ groep: huidigeGroep, naam, geslaagd: false, detail }) // mislukt noteren, met de reden
  } // einde try/catch
} // einde test

export function gelijk(echt: unknown, verwacht: unknown, wat = 'waarde'): void { // vergelijkt via JSON, zodat ook arrays en objecten op inhoud vergeleken worden
  if (JSON.stringify(echt) !== JSON.stringify(verwacht)) { // verschillen de echte en de verwachte waarde?
    throw new Error(`${wat}: verwacht ${JSON.stringify(verwacht)}, kreeg ${JSON.stringify(echt)}`) // dan faalt de test met beide waarden in de boodschap
  } // einde if
} // einde gelijk

export function gelukt<T>(r: Result<T>): T { // het resultaat moet gelukt zijn; geeft de waarde terug
  if (!r.ok) throw new Error(`verwacht gelukt, kreeg fout "${r.fout}"`) // was het een fout, dan faalt de test
  return r.waarde // de gecontroleerde waarde teruggeven
} // einde gelukt

export function fout<T>(r: Result<T>, stukje: string): void { // het resultaat moet een fout zijn die `stukje` bevat
  if (r.ok) throw new Error(`verwacht een fout met "${stukje}", maar het lukte (${JSON.stringify(r.waarde)})`) // gelukt terwijl een fout verwacht werd: test faalt
  if (!r.fout.includes(stukje)) throw new Error(`verwacht een fout met "${stukje}", kreeg "${r.fout}"`) // wel een fout, maar met een andere boodschap: test faalt
} // einde fout

export function maakData(deel: Partial<Data> = {}): Data { // lege dataset; vul alleen de tabellen die een test nodig heeft
  return { // een Data-object met alle tabellen:
    gebruikers: [], rekeningen: [], rekening_leden: [], categorieen: [], inactieve_categorieen: [], // lege tabellen ...
    transacties: [], budgetten: [], spaardoelen: [], spaardoel_stortingen: [], // ... nog meer lege tabellen
    ...deel, // en de meegegeven tabellen overschrijven de lege
  } // einde object
} // einde maakData

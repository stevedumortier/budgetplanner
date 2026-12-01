// Mini-testkit zonder externe bibliotheek: test(), gelijk() en een overzicht.
// Elke test heeft vaste invoer en een verwachte uitkomst (issue #31).
import type { Data, Result } from '../src/models/types'

/** Resultaat van één test; `detail` bevat de foutboodschap als de test mislukt. */
export interface Uitslag {
  groep: string
  naam: string
  geslaagd: boolean
  detail: string
}

/** Alle uitslagen, in volgorde van uitvoeren (run.ts toont ze). */
export const uitslagen: Uitslag[] = []
let huidigeGroep = ''

/** Groepeert tests, bv. per businessregel. */
export function groep(naam: string, tests: () => void): void {
  huidigeGroep = naam
  tests()
}

/** Voert één test uit: geslaagd als er geen fout gegooid wordt. */
export function test(naam: string, uitvoeren: () => void): void {
  try {
    uitvoeren()
    uitslagen.push({ groep: huidigeGroep, naam, geslaagd: true, detail: '' })
  } catch (fout) {
    const detail = fout instanceof Error ? fout.message : String(fout)
    uitslagen.push({ groep: huidigeGroep, naam, geslaagd: false, detail })
  }
}

/** Vergelijkt via JSON, zodat ook arrays en objecten op inhoud vergeleken worden. */
export function gelijk(echt: unknown, verwacht: unknown, wat = 'waarde'): void {
  if (JSON.stringify(echt) !== JSON.stringify(verwacht)) {
    throw new Error(`${wat}: verwacht ${JSON.stringify(verwacht)}, kreeg ${JSON.stringify(echt)}`)
  }
}

/** Het resultaat moet gelukt zijn; geeft de waarde terug. */
export function gelukt<T>(r: Result<T>): T {
  if (!r.ok) throw new Error(`verwacht gelukt, kreeg fout "${r.fout}"`)
  return r.waarde
}

/** Het resultaat moet een fout zijn die `stukje` bevat. */
export function fout<T>(r: Result<T>, stukje: string): void {
  if (r.ok) throw new Error(`verwacht een fout met "${stukje}", maar het lukte (${JSON.stringify(r.waarde)})`)
  if (!r.fout.includes(stukje)) throw new Error(`verwacht een fout met "${stukje}", kreeg "${r.fout}"`)
}

/** Lege dataset; vul alleen de tabellen die een test nodig heeft. */
export function maakData(deel: Partial<Data> = {}): Data {
  return {
    gebruikers: [], rekeningen: [], rekening_leden: [], categorieen: [], inactieve_categorieen: [],
    transacties: [], budgetten: [], spaardoelen: [], spaardoel_stortingen: [],
    ...deel,
  }
}

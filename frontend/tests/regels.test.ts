// Testfuncties voor de businessregels (src/regels). Per regel: normaal, grens en fout.
import type { Data, Transactie } from '../src/models/types'
import { startdata } from '../src/opslag/startdata'
import {
  actieveCategorieenVan, budgetStatus, budgetVerbruik, gereserveerd, resterendeMaanden, saldo, spaardoelPlanning, vrijSaldo,
} from '../src/regels/berekeningen'
import {
  controleerTransactie, controleerVerwijderRekening, controleerVerwijderTransactie, kanCategorieVerwijderen, type NieuweTransactie,
} from '../src/regels/controle'
import { fout, gelijk, gelukt, groep, maakData, test } from './testkit'

// ---------------------------------------------------------------------
// Vaste testdata: 1 gebruiker, een zichtrekening (€ 100), een spaarrekening (€ 1000)
// met € 750 gereserveerd, een categorie Boodschappen met budget € 100 (al € 70 uitgegeven).
// ---------------------------------------------------------------------
function basis(): Data {
  return maakData({
    gebruikers: [{ id: 1, naam: 'Test', email: 't@test.be', rol: 'gebruiker', aangemaakt_op: '2026-11-01T00:00:00.000Z' }],
    rekeningen: [
      { id: 1, naam: 'Zicht', type: 'zicht', beginsaldo: 100, aangemaakt_op: '2026-11-01T00:00:00.000Z' },
      { id: 2, naam: 'Spaar', type: 'spaar', beginsaldo: 1000, aangemaakt_op: '2026-11-01T00:00:00.000Z' },
      { id: 3, naam: 'Alleen lezen', type: 'zicht', beginsaldo: 500, aangemaakt_op: '2026-11-01T00:00:00.000Z' },
    ],
    rekening_leden: [
      { rekening_id: 1, gebruiker_id: 1, rol: 'eigenaar' },
      { rekening_id: 2, gebruiker_id: 1, rol: 'eigenaar' },
      { rekening_id: 3, gebruiker_id: 1, rol: 'lezer' },
    ],
    categorieen: [
      { id: 1, gebruiker_id: null, naam: 'Boodschappen', type: 'uitgave', kleur: '#F59E0B' },
      { id: 2, gebruiker_id: null, naam: 'Loon', type: 'inkomst', kleur: '#22C55E' },
      { id: 3, gebruiker_id: 99, naam: 'Van iemand anders', type: 'uitgave', kleur: '#000000' },
    ],
    transacties: [
      { id: 1, rekening_id: 2, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 70, datum: '2026-11-05', omschrijving: 'Eerder' },
    ],
    budgetten: [{ id: 1, gebruiker_id: 1, categorie_id: 1, maand: '2026-11-01', limiet: 100 }],
    spaardoelen: [{ id: 1, gebruiker_id: 1, rekening_id: 2, naam: 'Doel', doelbedrag: 900, deadline: '2027-04-30', aangemaakt_op: '2026-11-01T00:00:00.000Z' }],
    spaardoel_stortingen: [
      { id: 1, spaardoel_id: 1, bedrag: 400, datum: '2026-11-01' },
      { id: 2, spaardoel_id: 1, bedrag: 350, datum: '2026-11-02' },
    ],
  })
}

/** Een uitgave in november van gebruiker 1. */
const uitgave = (bedrag: number, rekening_id = 1, categorie_id = 1): NieuweTransactie => ({
  rekening_id, betaald_door: 1, categorie_id, naar_rekening_id: null, bedrag, datum: '2026-11-20', omschrijving: 'Test',
})
/** Alleen de soorten waarschuwingen van een gelukte controle, bv. ['budget-opgelet']. */
const soorten = (r: ReturnType<typeof controleerTransactie>) => gelukt(r).map((w) => w.soort)

// ---------------------------------------------------------------------
groep('Businessregel 1: budgetwaarschuwing (80 % / 100 %)', () => {
  test('normaal: € 50 van € 100 is ok', () => gelijk(budgetStatus(50, 100), 'ok'))
  test('grens: € 79,99 van € 100 is nog ok', () => gelijk(budgetStatus(79.99, 100), 'ok'))
  test('grens: precies 80 % is opgelet', () => gelijk(budgetStatus(80, 100), 'opgelet'))
  test('grens: precies 100 % is opgelet, nog niet overschreden', () => gelijk(budgetStatus(100, 100), 'opgelet'))
  test('fout: € 100,01 van € 100 is overschreden', () => gelijk(budgetStatus(100.01, 100), 'overschreden'))
  test('uitgave van € 5 (75 %) geeft geen waarschuwing', () => gelijk(soorten(controleerTransactie(uitgave(5, 2), basis())), []))
  test('uitgave van € 10 (80 %) geeft waarschuwing "opgelet"', () =>
    gelijk(soorten(controleerTransactie(uitgave(10, 2), basis())), ['budget-opgelet']))
  test('uitgave van € 40 (110 %) vraagt bevestiging "overschreden"', () =>
    gelijk(soorten(controleerTransactie(uitgave(40, 2), basis())), ['budget-overschreden']))
  test('inkomst telt niet voor een budget', () => {
    const inkomst = { ...uitgave(500, 2), categorie_id: 2 }
    gelijk(soorten(controleerTransactie(inkomst, basis())), [])
  })
  test('uitgave in een andere maand telt niet voor het novemberbudget', () =>
    gelijk(soorten(controleerTransactie({ ...uitgave(40, 2), datum: '2026-10-20' }, basis())), []))
})

// ---------------------------------------------------------------------
groep('Businessregel 2: saldobewaking', () => {
  test('normaal: € 30 uitgeven van € 100 lukt', () => gelukt(controleerTransactie(uitgave(30), basis())))
  test('grens: precies het saldo (€ 100) uitgeven lukt, saldo wordt € 0', () => {
    const d = basis()
    d.budgetten = []
    gelukt(controleerTransactie(uitgave(100), d))
  })
  test('fout: € 100,01 uitgeven van € 100 wordt geweigerd', () =>
    fout(controleerTransactie(uitgave(100.01), basis()), 'mag niet onder nul'))
  test('fout: overboeking van € 1000,01 van de spaarrekening wordt geweigerd', () =>
    fout(controleerTransactie({ ...uitgave(1000.01, 2), categorie_id: null, naar_rekening_id: 1 }, basis()), 'mag niet onder nul'))
  test('wijzigen: een uitgave van € 80 verhogen naar € 100 lukt (de oude telt niet mee)', () => {
    const d = basis()
    d.budgetten = []
    const oud: Transactie = { id: 50, ...uitgave(80) }
    d.transacties.push(oud)
    gelukt(controleerTransactie(uitgave(100), d, 50))
  })
  test('fout: een lezer mag geen transactie toevoegen', () =>
    fout(controleerTransactie(uitgave(5, 3), basis()), 'geen transacties toevoegen'))
  test('fout: overboeking naar dezelfde rekening', () =>
    fout(controleerTransactie({ ...uitgave(5), categorie_id: null, naar_rekening_id: 1 }, basis()), 'andere rekening'))
  test('fout: categorie van een andere gebruiker', () =>
    fout(controleerTransactie(uitgave(5, 1, 3), basis()), 'van iemand anders'))
})

// ---------------------------------------------------------------------
// Businessregel 2 geldt voor ELKE wijziging, niet alleen bij een nieuwe transactie
// ---------------------------------------------------------------------
groep('Businessregel 2: saldobewaking bij wijzigen en verwijderen', () => {
  /** basis() + een loon van € 200 (id 10) op de spaarrekening: saldo spaar wordt € 1130. */
  const metLoon = (): Data => {
    const d = basis()
    d.budgetten = []
    d.transacties.push({ id: 10, rekening_id: 2, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 200, datum: '2026-11-10', omschrijving: 'Loon' })
    return d
  }
  test('normaal: een uitgave verwijderen lukt altijd (saldo stijgt)', () => gelukt(controleerVerwijderTransactie(1, basis())))
  test('fout: een inkomst verwijderen waardoor het saldo onder nul gaat', () => {
    const d = metLoon()
    d.transacties.push({ id: 11, ...uitgave(1100, 2) }) // spaar: 1130 − 1100 = € 30
    fout(controleerVerwijderTransactie(10, d), 'mag niet onder nul')
  })
  test('waarschuwing: een inkomst verwijderen waardoor het saldo onder het gereserveerde bedrag (€ 750) zakt', () => {
    const d = metLoon()
    d.transacties.push({ id: 11, ...uitgave(300, 2) }) // spaar: 1130 − 300 = € 830, na verwijderen € 630
    gelijk(soorten(controleerVerwijderTransactie(10, d)), ['spaardoel'])
  })
  test('grens: een inkomst verwijderen die precies op het gereserveerde bedrag uitkomt, geeft geen waarschuwing', () => {
    const d = metLoon()
    d.transacties.push({ id: 11, ...uitgave(180, 2) }) // spaar: 1130 − 180 = € 950, na verwijderen € 750
    gelijk(soorten(controleerVerwijderTransactie(10, d)), [])
  })
  test('fout: wijzigen verplaatst een inkomst naar een andere rekening en de OUDE rekening gaat onder nul', () => {
    const d = metLoon()
    d.transacties.push({ id: 11, ...uitgave(1100, 2) })
    const verplaatst: NieuweTransactie = { rekening_id: 1, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 200, datum: '2026-11-10', omschrijving: 'Loon' }
    fout(controleerTransactie(verplaatst, d, 10), 'Spaar')
  })
  test('grens: een uitgave verlagen op een rekening die al negatief staat, lukt (saldo stijgt)', () => {
    const d = basis()
    d.budgetten = []
    d.rekeningen[0].beginsaldo = -50 // zichtrekening mag negatief beginnen
    d.transacties.push({ id: 20, ...uitgave(30) })
    gelukt(controleerTransactie(uitgave(10), d, 20))
  })
  test('fout: een rekening verwijderen waardoor een ANDERE rekening onder nul gaat (cascade)', () => {
    const d = basis()
    d.budgetten = []
    d.transacties.push(
      { id: 30, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 50, datum: '2026-11-11', omschrijving: 'Naar spaar' },
      { id: 31, ...uitgave(950, 2) }, // spaar: 1000 − 70 + 50 − 950 = € 30
    )
    fout(controleerVerwijderRekening(1, d), 'mag niet onder nul')
  })
  test('startdata: alle 4 keer "Cash afhalen" verwijderen kan niet, de portemonnee zou −€ 16,90 staan', () => {
    let d: Data = structuredClone(startdata)
    for (const id of [11, 33, 57]) {
      gelukt(controleerVerwijderTransactie(id, d))
      d = { ...d, transacties: d.transacties.filter((t) => t.id !== id) }
    }
    fout(controleerVerwijderTransactie(81, d), 'mag niet onder nul')
  })
})

// ---------------------------------------------------------------------
groep('Gereserveerd geld beschermen', () => {
  test('gereserveerd = som van de stortingen (€ 400 + € 350)', () => gelijk(gereserveerd(2, basis()), 750))
  test('vrij saldo = € 930 saldo − € 750 gereserveerd', () => gelijk(vrijSaldo(basis().rekeningen[1], basis()), 180))
  test('normaal: € 150 uitgeven laat € 780 over (> € 750): geen waarschuwing', () => {
    const d = basis()
    d.budgetten = []
    gelijk(soorten(controleerTransactie(uitgave(150, 2), d)), [])
  })
  test('grens: € 180 uitgeven laat precies € 750 over: geen waarschuwing', () => {
    const d = basis()
    d.budgetten = []
    gelijk(soorten(controleerTransactie(uitgave(180, 2), d)), [])
  })
  test('waarschuwing: € 180,01 uitgeven spreekt het spaardoel aan', () => {
    const d = basis()
    d.budgetten = []
    gelijk(soorten(controleerTransactie(uitgave(180.01, 2), d)), ['spaardoel'])
  })
})

// ---------------------------------------------------------------------
groep('Businessregel 3: spaardoelplanning', () => {
  const doel = basis().spaardoelen[0]
  test('normaal: (€ 900 − € 750) / 5 maanden = € 30 per maand, op schema', () => {
    const p = spaardoelPlanning(doel, basis(), '2026-11-30')
    gelijk([p.status, p.resterendeMaanden, p.perMaand], ['op schema', 5, 30])
  })
  test('grens: deadline in de huidige maand telt als 1 maand', () => gelijk(resterendeMaanden('2026-11-30', '2026-11-01'), 1))
  test('grens: precies het doelbedrag gespaard is "gehaald"', () => {
    const d = basis()
    d.spaardoel_stortingen.push({ id: 3, spaardoel_id: 1, bedrag: 150, datum: '2026-11-03' })
    gelijk(spaardoelPlanning(doel, d, '2026-11-30').status, 'gehaald')
  })
  test('fout: deadline voorbij en niet gehaald is "achterstand"', () =>
    gelijk(spaardoelPlanning(doel, basis(), '2027-05-01').status, 'achterstand'))
  test('zonder stortingen: € 0 gespaard, 0 %', () => {
    const p = spaardoelPlanning(doel, maakData(), '2026-11-30')
    gelijk([p.gespaard, p.procent, p.perMaand], [0, 0, 180])
  })
})

// ---------------------------------------------------------------------
groep('Businessregel 4: verwijderbeveiliging categorie', () => {
  test('normaal: categorie zonder transacties mag weg', () => gelukt(kanCategorieVerwijderen(2, basis())))
  test('grens: 1 transactie → enkelvoud in de melding', () => fout(kanCategorieVerwijderen(1, basis()), 'nog 1 transactie.'))
  test('fout: 3 transacties → melding met het aantal', () => {
    const d = basis()
    d.transacties.push({ id: 2, ...uitgave(1) }, { id: 3, ...uitgave(1) })
    fout(kanCategorieVerwijderen(1, d), 'nog 3 transacties')
  })
})

// ---------------------------------------------------------------------
groep('Categorieën aan/uit per gebruiker', () => {
  test('uitgezette categorie staat niet in de keuzelijst', () => {
    const d = basis()
    d.inactieve_categorieen.push({ gebruiker_id: 1, categorie_id: 1 })
    gelijk(actieveCategorieenVan(1, d).map((c) => c.naam), ['Loon'])
  })
  test('de huidige categorie blijft staan bij wijzigen (behoud)', () => {
    const d = basis()
    d.inactieve_categorieen.push({ gebruiker_id: 1, categorie_id: 1 })
    gelijk(actieveCategorieenVan(1, d, 1).map((c) => c.naam), ['Boodschappen', 'Loon'])
  })
  test('uitzetten door gebruiker 2 verandert niets voor gebruiker 1', () => {
    const d = basis()
    d.inactieve_categorieen.push({ gebruiker_id: 2, categorie_id: 1 })
    gelijk(actieveCategorieenVan(1, d).length, 2)
  })
})

// ---------------------------------------------------------------------
// Zelfde uitkomsten als de demo-query's in database/03_queries.sql (testrapport 1.4)
// ---------------------------------------------------------------------
groep('Frontend rekent zoals de database (startdata = 02_testdata.sql)', () => {
  const d = startdata
  // Rekening uit de startdata opzoeken op id
  const rekening = (id: number) => d.rekeningen.find((r) => r.id === id)!
  test('Q4: saldo gedeelde rekening = € 240,55', () => gelijk(saldo(rekening(5), d), 240.55))
  test('Q4: saldo portemonnee = € 183,10', () => gelijk(saldo(rekening(6), d), 183.1))
  test('Q9: spaar Jonas € 1800 − € 1150 = € 650 vrij', () =>
    gelijk([saldo(rekening(4), d), gereserveerd(4, d), vrijSaldo(rekening(4), d)], [1800, 1150, 650]))
  test('Q2: 13 budgetten op 80 % of meer', () =>
    gelijk(d.budgetten.filter((b) => budgetVerbruik(b, d).status !== 'ok').length, 13))
  test('Q3: 2 budgetten zonder uitgaven', () =>
    gelijk(d.budgetten.filter((b) => budgetVerbruik(b, d).uitgegeven === 0).length, 2))
  test('Q7: Barcelona € 110/maand, Rijbewijs achterstand, Nieuwe fiets gehaald, Noodfonds € 0', () => {
    const p = (naam: string) => spaardoelPlanning(d.spaardoelen.find((s) => s.naam === naam)!, d, '2026-11-30')
    gelijk(
      [p('Citytrip Barcelona').perMaand, p('Rijbewijs').status, p('Nieuwe fiets').status, p('Noodfonds').gespaard],
      [110, 'achterstand', 'gehaald', 0],
    )
  })
})

// Testfuncties voor de businessregels (src/regels). Per regel: normaal, grens en fout.
import type { Data, Transactie } from '../src/models/types' // types van de dataset en van een transactie
import { startdata } from '../src/opslag/startdata' // de voorbeelddata (gelijk aan 02_testdata.sql)
import { // de berekeningen die getest worden:
  actieveCategorieenVan, budgetStatus, budgetVerbruik, gereserveerd, resterendeMaanden, saldo, spaardoelPlanning, vrijSaldo, // categorieën, budgetten, saldi en spaardoelen
} from '../src/regels/berekeningen' // uit het bestand met de berekeningen
import { // de controles die getest worden:
  controleerTransactie, controleerVerwijderRekening, controleerVerwijderTransactie, kanCategorieVerwijderen, type NieuweTransactie, // regels bij opslaan en verwijderen
} from '../src/regels/controle' // uit het bestand met de businessregels
import { fout, gelijk, gelukt, groep, maakData, test } from './testkit' // hulpfuncties van onze mini-testkit

// ---------------------------------------------------------------------
// Vaste testdata: 1 gebruiker, een zichtrekening (€ 100), een spaarrekening (€ 1000)
// met € 750 gereserveerd, een categorie Boodschappen met budget € 100 (al € 70 uitgegeven).
// ---------------------------------------------------------------------
function basis(): Data { // maakt telkens een nieuwe kopie van de vaste testdata (zo beïnvloeden tests elkaar niet)
  return maakData({ // dataset met deze tabellen (de rest blijft leeg):
    gebruikers: [{ id: 1, naam: 'Test', email: 't@test.be', rol: 'gebruiker', aangemaakt_op: '2026-11-01T00:00:00.000Z' }], // één gewone gebruiker
    rekeningen: [ // drie rekeningen:
      { id: 1, naam: 'Zicht', type: 'zicht', beginsaldo: 100, aangemaakt_op: '2026-11-01T00:00:00.000Z' }, // zichtrekening met € 100
      { id: 2, naam: 'Spaar', type: 'spaar', beginsaldo: 1000, aangemaakt_op: '2026-11-01T00:00:00.000Z' }, // spaarrekening met € 1000
      { id: 3, naam: 'Alleen lezen', type: 'zicht', beginsaldo: 500, aangemaakt_op: '2026-11-01T00:00:00.000Z' }, // rekening waarop de gebruiker alleen lezer is
    ], // einde rekeningen
    rekening_leden: [ // rollen van de gebruiker:
      { rekening_id: 1, gebruiker_id: 1, rol: 'eigenaar' }, // eigenaar van Zicht
      { rekening_id: 2, gebruiker_id: 1, rol: 'eigenaar' }, // eigenaar van Spaar
      { rekening_id: 3, gebruiker_id: 1, rol: 'lezer' }, // lezer van 'Alleen lezen'
    ], // einde rekening_leden
    categorieen: [ // drie categorieën:
      { id: 1, gebruiker_id: null, naam: 'Boodschappen', type: 'uitgave', kleur: '#F59E0B' }, // standaard uitgavencategorie
      { id: 2, gebruiker_id: null, naam: 'Loon', type: 'inkomst', kleur: '#22C55E' }, // standaard inkomstencategorie
      { id: 3, gebruiker_id: 99, naam: 'Van iemand anders', type: 'uitgave', kleur: '#000000' }, // eigen categorie van een andere gebruiker
    ], // einde categorieen
    transacties: [ // één bestaande transactie:
      { id: 1, rekening_id: 2, betaald_door: 1, categorie_id: 1, naar_rekening_id: null, bedrag: 70, datum: '2026-11-05', omschrijving: 'Eerder' }, // € 70 boodschappen in november, van de spaarrekening
    ], // einde transacties
    budgetten: [{ id: 1, gebruiker_id: 1, categorie_id: 1, maand: '2026-11-01', limiet: 100 }], // budget Boodschappen in november: € 100
    spaardoelen: [{ id: 1, gebruiker_id: 1, rekening_id: 2, naam: 'Doel', doelbedrag: 900, deadline: '2027-04-30', aangemaakt_op: '2026-11-01T00:00:00.000Z' }], // spaardoel van € 900 op de spaarrekening
    spaardoel_stortingen: [ // twee stortingen naar dat doel:
      { id: 1, spaardoel_id: 1, bedrag: 400, datum: '2026-11-01' }, // € 400
      { id: 2, spaardoel_id: 1, bedrag: 350, datum: '2026-11-02' }, // € 350 (samen € 750 gereserveerd)
    ], // einde spaardoel_stortingen
  }) // einde maakData
} // einde basis

const uitgave = (bedrag: number, rekening_id = 1, categorie_id = 1): NieuweTransactie => ({ // een uitgave in november van gebruiker 1
  rekening_id, betaald_door: 1, categorie_id, naar_rekening_id: null, bedrag, datum: '2026-11-20', omschrijving: 'Test', // standaard op Zicht en in Boodschappen
}) // einde uitgave
const soorten = (r: ReturnType<typeof controleerTransactie>) => gelukt(r).map((w) => w.soort) // alleen de soorten waarschuwingen van een gelukte controle, bv. ['budget-opgelet']

// ---------------------------------------------------------------------
groep('Businessregel 1: budgetwaarschuwing (80 % / 100 %)', () => { // tests voor de budgetwaarschuwing
  test('normaal: € 50 van € 100 is ok', () => gelijk(budgetStatus(50, 100), 'ok')) // 50 % is onder de grens
  test('grens: € 79,99 van € 100 is nog ok', () => gelijk(budgetStatus(79.99, 100), 'ok')) // net onder 80 %
  test('grens: precies 80 % is opgelet', () => gelijk(budgetStatus(80, 100), 'opgelet')) // precies op de grens
  test('grens: precies 100 % is opgelet, nog niet overschreden', () => gelijk(budgetStatus(100, 100), 'opgelet')) // precies op de limiet
  test('fout: € 100,01 van € 100 is overschreden', () => gelijk(budgetStatus(100.01, 100), 'overschreden')) // één cent erover
  test('uitgave van € 5 (75 %) geeft geen waarschuwing', () => gelijk(soorten(controleerTransactie(uitgave(5, 2), basis())), [])) // € 70 + € 5 = 75 %
  test('uitgave van € 10 (80 %) geeft waarschuwing "opgelet"', () => // € 70 + € 10 = 80 %
    gelijk(soorten(controleerTransactie(uitgave(10, 2), basis())), ['budget-opgelet'])) // verwacht: waarschuwing 'bijna op'
  test('uitgave van € 40 (110 %) vraagt bevestiging "overschreden"', () => // € 70 + € 40 = 110 %
    gelijk(soorten(controleerTransactie(uitgave(40, 2), basis())), ['budget-overschreden'])) // verwacht: waarschuwing 'overschreden'
  test('inkomst telt niet voor een budget', () => { // een inkomst in categorie Loon:
    const inkomst = { ...uitgave(500, 2), categorie_id: 2 } // € 500 loon op de spaarrekening
    gelijk(soorten(controleerTransactie(inkomst, basis())), []) // verwacht: geen waarschuwingen
  }) // einde test
  test('uitgave in een andere maand telt niet voor het novemberbudget', () => // € 40 in oktober
    gelijk(soorten(controleerTransactie({ ...uitgave(40, 2), datum: '2026-10-20' }, basis())), [])) // verwacht: geen waarschuwing (geen budget in oktober)
}) // einde groep

// ---------------------------------------------------------------------
groep('Businessregel 2: saldobewaking', () => { // tests voor de saldobewaking
  test('normaal: € 30 uitgeven van € 100 lukt', () => gelukt(controleerTransactie(uitgave(30), basis()))) // saldo blijft positief
  test('grens: precies het saldo (€ 100) uitgeven lukt, saldo wordt € 0', () => { // saldo precies 0:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget, zodat er geen budgetwaarschuwing tussen komt
    gelukt(controleerTransactie(uitgave(100), d)) // verwacht: gelukt
  }) // einde test
  test('fout: € 100,01 uitgeven van € 100 wordt geweigerd', () => // één cent te veel
    fout(controleerTransactie(uitgave(100.01), basis()), 'mag niet onder nul')) // verwacht: geweigerd
  test('fout: overboeking van € 1000,01 van de spaarrekening wordt geweigerd', () => // meer dan het saldo van Spaar (€ 930)
    fout(controleerTransactie({ ...uitgave(1000.01, 2), categorie_id: null, naar_rekening_id: 1 }, basis()), 'mag niet onder nul')) // verwacht: geweigerd
  test('wijzigen: een uitgave van € 80 verhogen naar € 100 lukt (de oude telt niet mee)', () => { // bij wijzigen telt de oude versie niet:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    const oud: Transactie = { id: 50, ...uitgave(80) } // bestaande uitgave van € 80 op Zicht
    d.transacties.push(oud) // toevoegen aan de data
    gelukt(controleerTransactie(uitgave(100), d, 50)) // die wijzigen naar € 100: saldo wordt € 0, dus gelukt
  }) // einde test
  test('fout: een lezer mag geen transactie toevoegen', () => // op rekening 3 (lezer)
    fout(controleerTransactie(uitgave(5, 3), basis()), 'geen transacties toevoegen')) // verwacht: geweigerd
  test('fout: overboeking naar dezelfde rekening', () => // van Zicht naar Zicht
    fout(controleerTransactie({ ...uitgave(5), categorie_id: null, naar_rekening_id: 1 }, basis()), 'andere rekening')) // verwacht: geweigerd
  test('fout: categorie van een andere gebruiker', () => // categorie 3 is van gebruiker 99
    fout(controleerTransactie(uitgave(5, 1, 3), basis()), 'van iemand anders')) // verwacht: geweigerd
}) // einde groep

// ---------------------------------------------------------------------
// Businessregel 2 geldt voor ELKE wijziging, niet alleen bij een nieuwe transactie
// ---------------------------------------------------------------------
groep('Businessregel 2: saldobewaking bij wijzigen en verwijderen', () => { // tests voor de saldobewaking bij wijzigen en verwijderen
  const metLoon = (): Data => { // basis() + een loon van € 200 (id 10) op de spaarrekening: saldo spaar wordt € 1130
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    d.transacties.push({ id: 10, rekening_id: 2, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 200, datum: '2026-11-10', omschrijving: 'Loon' }) // € 200 loon op Spaar
    return d // de aangepaste data
  } // einde metLoon
  test('normaal: een uitgave verwijderen lukt altijd (saldo stijgt)', () => gelukt(controleerVerwijderTransactie(1, basis()))) // uitgave weg = saldo omhoog
  test('fout: een inkomst verwijderen waardoor het saldo onder nul gaat', () => { // inkomst weg = saldo omlaag:
    const d = metLoon() // data met loon
    d.transacties.push({ id: 11, ...uitgave(1100, 2) }) // spaar: 1130 − 1100 = € 30
    fout(controleerVerwijderTransactie(10, d), 'mag niet onder nul') // loon verwijderen: € 30 − € 200 < 0, dus geweigerd
  }) // einde test
  test('waarschuwing: een inkomst verwijderen waardoor het saldo onder het gereserveerde bedrag (€ 750) zakt', () => { // onder het gereserveerde bedrag:
    const d = metLoon() // data met loon
    d.transacties.push({ id: 11, ...uitgave(300, 2) }) // spaar: 1130 − 300 = € 830, na verwijderen € 630
    gelijk(soorten(controleerVerwijderTransactie(10, d)), ['spaardoel']) // verwacht: waarschuwing over het spaardoel
  }) // einde test
  test('grens: een inkomst verwijderen die precies op het gereserveerde bedrag uitkomt, geeft geen waarschuwing', () => { // precies op het gereserveerde bedrag:
    const d = metLoon() // data met loon
    d.transacties.push({ id: 11, ...uitgave(180, 2) }) // spaar: 1130 − 180 = € 950, na verwijderen € 750
    gelijk(soorten(controleerVerwijderTransactie(10, d)), []) // verwacht: geen waarschuwing
  }) // einde test
  test('fout: wijzigen verplaatst een inkomst naar een andere rekening en de OUDE rekening gaat onder nul', () => { // de oude rekening daalt bij wijzigen:
    const d = metLoon() // data met loon
    d.transacties.push({ id: 11, ...uitgave(1100, 2) }) // spaar: € 30
    const verplaatst: NieuweTransactie = { rekening_id: 1, betaald_door: 1, categorie_id: 2, naar_rekening_id: null, bedrag: 200, datum: '2026-11-10', omschrijving: 'Loon' } // hetzelfde loon, maar nu op Zicht
    fout(controleerTransactie(verplaatst, d, 10), 'Spaar') // Spaar zou € 30 − € 200 worden: geweigerd, met de naam van de rekening in de melding
  }) // einde test
  test('grens: een uitgave verlagen op een rekening die al negatief staat, lukt (saldo stijgt)', () => { // saldo stijgt, ook al blijft het negatief:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    d.rekeningen[0].beginsaldo = -50 // zichtrekening mag negatief beginnen
    d.transacties.push({ id: 20, ...uitgave(30) }) // uitgave van € 30: saldo € −80
    gelukt(controleerTransactie(uitgave(10), d, 20)) // verlagen naar € 10: saldo € −60, stijgt dus, verwacht gelukt
  }) // einde test
  test('fout: een rekening verwijderen waardoor een ANDERE rekening onder nul gaat (cascade)', () => { // cascade bij verwijderen van een rekening:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    d.transacties.push( // twee transacties toevoegen:
      { id: 30, rekening_id: 1, betaald_door: 1, categorie_id: null, naar_rekening_id: 2, bedrag: 50, datum: '2026-11-11', omschrijving: 'Naar spaar' }, // overboeking van € 50 van Zicht naar Spaar
      { id: 31, ...uitgave(950, 2) }, // spaar: 1000 − 70 + 50 − 950 = € 30
    ) // einde push
    fout(controleerVerwijderRekening(1, d), 'mag niet onder nul') // Zicht verwijderen: de overboeking van € 50 verdwijnt, Spaar wordt € −20, dus geweigerd
  }) // einde test
  test('startdata: alle 4 keer "Cash afhalen" verwijderen kan niet, de portemonnee zou −€ 16,90 staan', () => { // test op de echte startdata:
    let d: Data = structuredClone(startdata) // diepe kopie, zodat de startdata zelf niet verandert
    for (const id of [11, 33, 57]) { // de eerste drie keer 'Cash afhalen':
      gelukt(controleerVerwijderTransactie(id, d)) // verwijderen mag nog
      d = { ...d, transacties: d.transacties.filter((t) => t.id !== id) } // en echt weghalen uit de kopie
    } // einde for
    fout(controleerVerwijderTransactie(81, d), 'mag niet onder nul') // de vierde keer: portemonnee onder nul, dus geweigerd
  }) // einde test
}) // einde groep

// ---------------------------------------------------------------------
groep('Gereserveerd geld beschermen', () => { // tests voor gereserveerd geld
  test('gereserveerd = som van de stortingen (€ 400 + € 350)', () => gelijk(gereserveerd(2, basis()), 750)) // € 750 gereserveerd op Spaar
  test('vrij saldo = € 930 saldo − € 750 gereserveerd', () => gelijk(vrijSaldo(basis().rekeningen[1], basis()), 180)) // € 180 vrij
  test('normaal: € 150 uitgeven laat € 780 over (> € 750): geen waarschuwing', () => { // ruim boven het gereserveerde bedrag:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    gelijk(soorten(controleerTransactie(uitgave(150, 2), d)), []) // verwacht: geen waarschuwing
  }) // einde test
  test('grens: € 180 uitgeven laat precies € 750 over: geen waarschuwing', () => { // precies op het gereserveerde bedrag:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    gelijk(soorten(controleerTransactie(uitgave(180, 2), d)), []) // verwacht: geen waarschuwing
  }) // einde test
  test('waarschuwing: € 180,01 uitgeven spreekt het spaardoel aan', () => { // één cent eronder:
    const d = basis() // verse testdata
    d.budgetten = [] // zonder budget
    gelijk(soorten(controleerTransactie(uitgave(180.01, 2), d)), ['spaardoel']) // verwacht: waarschuwing over het spaardoel
  }) // einde test
}) // einde groep

// ---------------------------------------------------------------------
groep('Businessregel 3: spaardoelplanning', () => { // tests voor de spaardoelplanning
  const doel = basis().spaardoelen[0] // het spaardoel van € 900 met deadline 30 april 2027
  test('normaal: (€ 900 − € 750) / 5 maanden = € 30 per maand, op schema', () => { // normaal geval op 30 november 2026:
    const p = spaardoelPlanning(doel, basis(), '2026-11-30') // planning berekenen
    gelijk([p.status, p.resterendeMaanden, p.perMaand], ['op schema', 5, 30]) // verwacht: op schema, 5 maanden, € 30 per maand
  }) // einde test
  test('grens: deadline in de huidige maand telt als 1 maand', () => gelijk(resterendeMaanden('2026-11-30', '2026-11-01'), 1)) // nooit 0 maanden (geen deling door 0)
  test('grens: precies het doelbedrag gespaard is "gehaald"', () => { // precies € 900:
    const d = basis() // verse testdata
    d.spaardoel_stortingen.push({ id: 3, spaardoel_id: 1, bedrag: 150, datum: '2026-11-03' }) // € 750 + € 150 = € 900
    gelijk(spaardoelPlanning(doel, d, '2026-11-30').status, 'gehaald') // verwacht: gehaald
  }) // einde test
  test('fout: deadline voorbij en niet gehaald is "achterstand"', () => // op 1 mei 2027, na de deadline
    gelijk(spaardoelPlanning(doel, basis(), '2027-05-01').status, 'achterstand')) // verwacht: achterstand
  test('zonder stortingen: € 0 gespaard, 0 %', () => { // lege dataset, dus geen stortingen:
    const p = spaardoelPlanning(doel, maakData(), '2026-11-30') // planning berekenen
    gelijk([p.gespaard, p.procent, p.perMaand], [0, 0, 180]) // verwacht: € 0, 0 %, € 900 / 5 = € 180 per maand
  }) // einde test
}) // einde groep

// ---------------------------------------------------------------------
groep('Businessregel 4: verwijderbeveiliging categorie', () => { // tests voor de verwijderbeveiliging
  test('normaal: categorie zonder transacties mag weg', () => gelukt(kanCategorieVerwijderen(2, basis()))) // Loon heeft geen transacties
  test('grens: 1 transactie → enkelvoud in de melding', () => fout(kanCategorieVerwijderen(1, basis()), 'nog 1 transactie.')) // Boodschappen heeft er één
  test('fout: 3 transacties → melding met het aantal', () => { // meervoud:
    const d = basis() // verse testdata
    d.transacties.push({ id: 2, ...uitgave(1) }, { id: 3, ...uitgave(1) }) // twee extra uitgaven in Boodschappen
    fout(kanCategorieVerwijderen(1, d), 'nog 3 transacties') // verwacht: melding met 3 transacties
  }) // einde test
}) // einde groep

// ---------------------------------------------------------------------
groep('Categorieën aan/uit per gebruiker', () => { // tests voor het aan- en uitzetten van categorieën
  test('uitgezette categorie staat niet in de keuzelijst', () => { // Boodschappen uitgezet:
    const d = basis() // verse testdata
    d.inactieve_categorieen.push({ gebruiker_id: 1, categorie_id: 1 }) // gebruiker 1 zet Boodschappen uit
    gelijk(actieveCategorieenVan(1, d).map((c) => c.naam), ['Loon']) // verwacht: alleen Loon blijft (categorie 3 is van iemand anders)
  }) // einde test
  test('de huidige categorie blijft staan bij wijzigen (behoud)', () => { // met behoud:
    const d = basis() // verse testdata
    d.inactieve_categorieen.push({ gebruiker_id: 1, categorie_id: 1 }) // Boodschappen uitgezet
    gelijk(actieveCategorieenVan(1, d, 1).map((c) => c.naam), ['Boodschappen', 'Loon']) // maar behoud = 1, dus Boodschappen blijft erin
  }) // einde test
  test('uitzetten door gebruiker 2 verandert niets voor gebruiker 1', () => { // instellingen zijn per gebruiker:
    const d = basis() // verse testdata
    d.inactieve_categorieen.push({ gebruiker_id: 2, categorie_id: 1 }) // gebruiker 2 zet Boodschappen uit
    gelijk(actieveCategorieenVan(1, d).length, 2) // voor gebruiker 1 blijven beide standaardcategorieën actief
  }) // einde test
}) // einde groep

// ---------------------------------------------------------------------
// Zelfde uitkomsten als de demo-query's in database/03_queries.sql (testrapport 1.4)
// ---------------------------------------------------------------------
groep('Frontend rekent zoals de database (startdata = 02_testdata.sql)', () => { // vergelijkt met de uitkomsten van de SQL-query's
  const d = startdata // de startdata
  const rekening = (id: number) => d.rekeningen.find((r) => r.id === id)! // rekening uit de startdata opzoeken op id
  test('Q4: saldo gedeelde rekening = € 240,55', () => gelijk(saldo(rekening(5), d), 240.55)) // query 4 voor rekening 5
  test('Q4: saldo portemonnee = € 183,10', () => gelijk(saldo(rekening(6), d), 183.1)) // query 4 voor rekening 6
  test('Q9: spaar Jonas € 1800 − € 1150 = € 650 vrij', () => // query 9 voor rekening 4:
    gelijk([saldo(rekening(4), d), gereserveerd(4, d), vrijSaldo(rekening(4), d)], [1800, 1150, 650])) // saldo, gereserveerd en vrij saldo
  test('Q2: 13 budgetten op 80 % of meer', () => // query 2:
    gelijk(d.budgetten.filter((b) => budgetVerbruik(b, d).status !== 'ok').length, 13)) // aantal budgetten met status opgelet of overschreden
  test('Q3: 2 budgetten zonder uitgaven', () => // query 3:
    gelijk(d.budgetten.filter((b) => budgetVerbruik(b, d).uitgegeven === 0).length, 2)) // aantal budgetten met € 0 uitgegeven
  test('Q7: Barcelona € 110/maand, Rijbewijs achterstand, Nieuwe fiets gehaald, Noodfonds € 0', () => { // query 7:
    const p = (naam: string) => spaardoelPlanning(d.spaardoelen.find((s) => s.naam === naam)!, d, '2026-11-30') // planning van een spaardoel op naam, op 30 november 2026
    gelijk( // vergelijken:
      [p('Citytrip Barcelona').perMaand, p('Rijbewijs').status, p('Nieuwe fiets').status, p('Noodfonds').gespaard], // de berekende waarden
      [110, 'achterstand', 'gehaald', 0], // de verwachte waarden
    ) // einde gelijk
  }) // einde test
}) // einde groep

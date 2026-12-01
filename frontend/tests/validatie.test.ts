// Testfuncties voor de validatie (src/validatie): geldige en ongeldige invoer.
import { vandaag } from '../src/regels/berekeningen'
import { startdata } from '../src/opslag/startdata'
import { isData, isTransactie } from '../src/validatie/guards'
import * as v from '../src/validatie/formulier'
import { fout, gelijk, gelukt, groep, test } from './testkit'

// Elke test: invoer -> verwachte waarde (gelijk/gelukt) of verwachte foutboodschap (fout)
groep('Validatie: bedrag (> 0, max. 2 decimalen)', () => {
  test('geldig: "12,50" met komma wordt 12.5', () => gelijk(gelukt(v.bedrag('12,50')), 12.5))
  test('geldig: "0.01" is het kleinste bedrag', () => gelijk(gelukt(v.bedrag('0.01')), 0.01))
  test('ongeldig: leeg', () => fout(v.bedrag('  '), 'Vul een bedrag in'))
  test('ongeldig: 0', () => fout(v.bedrag('0'), 'groter zijn dan 0'))
  test('ongeldig: negatief', () => fout(v.bedrag('-5'), 'alleen cijfers'))
  test('ongeldig: 3 decimalen', () => fout(v.bedrag('12,345'), 'maximaal 2 cijfers'))
  test('ongeldig: tekst', () => fout(v.bedrag('twaalf'), 'alleen cijfers'))
  test('ongeldig: wetenschappelijke notatie "1e3"', () => fout(v.bedrag('1e3'), 'alleen cijfers'))
})

groep('Validatie: beginsaldo', () => {
  test('geldig: leeg wordt 0', () => gelijk(gelukt(v.beginsaldo('', 'spaar')), 0))
  test('geldig: negatief bij een zichtrekening', () => gelijk(gelukt(v.beginsaldo('-50', 'zicht')), -50))
  test('ongeldig: negatief bij een spaarrekening', () => fout(v.beginsaldo('-50', 'spaar'), 'niet negatief'))
})

groep('Validatie: datums', () => {
  test('geldig: transactie in het verleden', () => gelukt(v.datumNietInToekomst('2020-01-01')))
  test('grens: transactie vandaag', () => gelukt(v.datumNietInToekomst(vandaag())))
  test('ongeldig: transactie in de toekomst', () => fout(v.datumNietInToekomst('2999-01-01'), 'toekomst'))
  test('ongeldig: geen datum', () => fout(v.datumNietInToekomst(''), 'Kies een datum'))
  test('ongeldig: maand 13', () => fout(v.datumNietInToekomst('2026-13-45'), 'Kies een datum'))
  test('geldig: deadline in de toekomst', () => gelukt(v.deadlineInToekomst('2999-01-01')))
  test('grens: deadline vandaag is te vroeg', () => fout(v.deadlineInToekomst(vandaag()), 'toekomst'))
})

groep('Validatie: tekst, keuze, kleur, maand', () => {
  test('geldig: spaties rond de tekst worden weggehaald', () => gelijk(gelukt(v.verplichteTekst('  Colruyt ', 'een omschrijving')), 'Colruyt'))
  test('ongeldig: alleen spaties', () => fout(v.verplichteTekst('   ', 'een omschrijving'), 'Vul een omschrijving in.'))
  test('grens: precies 50 tekens mag, 51 niet', () => {
    gelukt(v.verplichteTekst('x'.repeat(50), 'een naam', 50))
    fout(v.verplichteTekst('x'.repeat(51), 'een naam', 50), 'maximaal 50')
  })
  test('ongeldig: geen keuze in een keuzelijst', () => fout(v.keuze('', 'een rekening'), 'Kies een rekening'))
  test('geldig: kleur wordt in hoofdletters bewaard', () => gelijk(gelukt(v.kleur('#e8a54b')), '#E8A54B'))
  test('ongeldig: kleur zonder hexcode', () => fout(v.kleur('rood'), 'Kies een kleur'))
  test('geldig: maand wordt de eerste dag van de maand', () => gelijk(gelukt(v.maand('2026-11')), '2026-11-01'))
})

groep('Type guards voor de JSON uit localStorage', () => {
  test('de startdata is geldige Data', () => gelijk(isData(JSON.parse(JSON.stringify(startdata))), true))
  test('een leeg object is geen Data', () => gelijk(isData({}), false))
  test('kapotte JSON-structuur (tabel is geen lijst) wordt afgewezen', () =>
    gelijk(isData({ ...startdata, transacties: 'kapot' }), false))
  test('transactie met bedrag als tekst wordt afgewezen', () =>
    gelijk(isTransactie({ ...startdata.transacties[0], bedrag: '12' }), false))
  test('transactie met ongeldige datum wordt afgewezen', () =>
    gelijk(isTransactie({ ...startdata.transacties[0], datum: '20/11/2026' }), false))
})

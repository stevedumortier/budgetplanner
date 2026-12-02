// Testfuncties voor de validatie (src/validatie): geldige en ongeldige invoer.
// Elke test: invoer -> verwachte waarde (gelijk/gelukt) of verwachte foutboodschap (fout).
import { vandaag } from '../src/regels/berekeningen' // datum van vandaag, voor de grensgevallen
import { startdata } from '../src/opslag/startdata' // de voorbeelddata, om de type guards op te testen
import { isData, isTransactie } from '../src/validatie/guards' // de type guards die getest worden
import * as v from '../src/validatie/formulier' // alle validatiefuncties van formuliervelden, als v.bedrag enz.
import { fout, gelijk, gelukt, groep, test } from './testkit' // hulpfuncties van onze mini-testkit

groep('Validatie: bedrag (> 0, max. 2 decimalen)', () => { // tests voor v.bedrag
  test('geldig: "12,50" met komma wordt 12.5', () => gelijk(gelukt(v.bedrag('12,50')), 12.5)) // komma wordt als decimaalteken aanvaard
  test('geldig: "0.01" is het kleinste bedrag', () => gelijk(gelukt(v.bedrag('0.01')), 0.01)) // één cent is net geldig
  test('ongeldig: leeg', () => fout(v.bedrag('  '), 'Vul een bedrag in')) // alleen spaties = niets ingevuld
  test('ongeldig: 0', () => fout(v.bedrag('0'), 'groter zijn dan 0')) // nul is geen geldig bedrag
  test('ongeldig: negatief', () => fout(v.bedrag('-5'), 'alleen cijfers')) // minteken is niet toegelaten
  test('ongeldig: 3 decimalen', () => fout(v.bedrag('12,345'), 'maximaal 2 cijfers')) // meer dan centen kan niet
  test('ongeldig: tekst', () => fout(v.bedrag('twaalf'), 'alleen cijfers')) // woorden zijn geen bedrag
  test('ongeldig: wetenschappelijke notatie "1e3"', () => fout(v.bedrag('1e3'), 'alleen cijfers')) // Number() zou 1000 maken; wij weigeren het
}) // einde groep

groep('Validatie: beginsaldo', () => { // tests voor v.beginsaldo
  test('geldig: leeg wordt 0', () => gelijk(gelukt(v.beginsaldo('', 'spaar')), 0)) // niets ingevuld betekent beginsaldo 0
  test('geldig: negatief bij een zichtrekening', () => gelijk(gelukt(v.beginsaldo('-50', 'zicht')), -50)) // zichtrekening mag in het rood beginnen
  test('ongeldig: negatief bij een spaarrekening', () => fout(v.beginsaldo('-50', 'spaar'), 'niet negatief')) // spaarrekening niet
}) // einde groep

groep('Validatie: datums', () => { // tests voor de datumvelden
  test('geldig: transactie in het verleden', () => gelukt(v.datumNietInToekomst('2020-01-01'))) // datum in het verleden mag
  test('grens: transactie vandaag', () => gelukt(v.datumNietInToekomst(vandaag()))) // vandaag mag ook nog
  test('ongeldig: transactie in de toekomst', () => fout(v.datumNietInToekomst('2999-01-01'), 'toekomst')) // toekomst mag niet
  test('ongeldig: geen datum', () => fout(v.datumNietInToekomst(''), 'Kies een datum')) // leeg veld
  test('ongeldig: maand 13', () => fout(v.datumNietInToekomst('2026-13-45'), 'Kies een datum')) // juiste vorm, maar geen bestaande datum
  test('geldig: deadline in de toekomst', () => gelukt(v.deadlineInToekomst('2999-01-01'))) // deadline moet in de toekomst liggen
  test('grens: deadline vandaag is te vroeg', () => fout(v.deadlineInToekomst(vandaag()), 'toekomst')) // vandaag telt niet als toekomst
}) // einde groep

groep('Validatie: tekst, keuze, kleur, maand', () => { // tests voor de overige velden
  test('geldig: spaties rond de tekst worden weggehaald', () => gelijk(gelukt(v.verplichteTekst('  Colruyt ', 'een omschrijving')), 'Colruyt')) // trim() haalt spaties vooraan en achteraan weg
  test('ongeldig: alleen spaties', () => fout(v.verplichteTekst('   ', 'een omschrijving'), 'Vul een omschrijving in.')) // alleen spaties telt als leeg
  test('grens: precies 50 tekens mag, 51 niet', () => { // test op de maximumlengte:
    gelukt(v.verplichteTekst('x'.repeat(50), 'een naam', 50)) // 50 tekens is precies het maximum: geldig
    fout(v.verplichteTekst('x'.repeat(51), 'een naam', 50), 'maximaal 50') // één teken te veel: ongeldig
  }) // einde test
  test('ongeldig: geen keuze in een keuzelijst', () => fout(v.keuze('', 'een rekening'), 'Kies een rekening')) // lege <select>-waarde
  test('geldig: kleur wordt in hoofdletters bewaard', () => gelijk(gelukt(v.kleur('#e8a54b')), '#E8A54B')) // kleine letters worden hoofdletters
  test('ongeldig: kleur zonder hexcode', () => fout(v.kleur('rood'), 'Kies een kleur')) // een kleurnaam is geen hexcode
  test('geldig: maand wordt de eerste dag van de maand', () => gelijk(gelukt(v.maand('2026-11')), '2026-11-01')) // 'YYYY-MM' wordt 'YYYY-MM-01'
}) // einde groep

groep('Type guards voor de JSON uit localStorage', () => { // tests voor de type guards
  test('de startdata is geldige Data', () => gelijk(isData(JSON.parse(JSON.stringify(startdata))), true)) // via JSON heen en terug, zoals bij opslaan en inlezen
  test('een leeg object is geen Data', () => gelijk(isData({}), false)) // alle tabellen ontbreken
  test('kapotte JSON-structuur (tabel is geen lijst) wordt afgewezen', () => // een tabel die tekst is in plaats van een lijst
    gelijk(isData({ ...startdata, transacties: 'kapot' }), false)) // moet afgewezen worden
  test('transactie met bedrag als tekst wordt afgewezen', () => // bedrag '12' in plaats van het getal 12
    gelijk(isTransactie({ ...startdata.transacties[0], bedrag: '12' }), false)) // moet afgewezen worden
  test('transactie met ongeldige datum wordt afgewezen', () => // datum in Belgische schrijfwijze in plaats van 'YYYY-MM-DD'
    gelijk(isTransactie({ ...startdata.transacties[0], datum: '20/11/2026' }), false)) // moet afgewezen worden
}) // einde groep

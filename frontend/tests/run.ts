// Voert alle testfuncties uit en toont het resultaat.
// Starten met:  npm test
import './regels.test' // laadt de tests van de rekenregels (ze registreren zichzelf bij het laden)
import './validatie.test' // laadt de tests van de validatie
import { uitslagen } from './testkit' // lijst met de uitslag van elke uitgevoerde test

let vorigeGroep = '' // onthoudt de groep van de vorige test, om te weten wanneer een nieuwe groep begint
for (const u of uitslagen) { // overloopt alle testuitslagen
  if (u.groep !== vorigeGroep) { // begint er een nieuwe groep?
    console.log(`\n${u.groep}`) // dan eerst de naam van de groep als kopregel tonen
    vorigeGroep = u.groep // en deze groep onthouden
  } // einde if
  console.log(`  ${u.geslaagd ? 'OK  ' : 'FOUT'}  ${u.naam}${u.detail ? `\n        → ${u.detail}` : ''}`) // toont OK of FOUT, de naam van de test en eventueel wat er misliep
} // einde for

const mislukt = uitslagen.filter((u) => !u.geslaagd).length // aantal mislukte tests
console.log(`\n${uitslagen.length - mislukt} van ${uitslagen.length} tests geslaagd`) // samenvatting onderaan
if (mislukt > 0) throw new Error(`${mislukt} test(s) mislukt`) // een mislukte test laat het commando falen (exitcode 1)

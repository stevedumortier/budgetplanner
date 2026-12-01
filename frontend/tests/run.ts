// Voert alle testfuncties uit en toont het resultaat.
// Starten met:  npm test
import './regels.test'
import './validatie.test'
import { uitslagen } from './testkit'

// Uitslagen tonen, met een kopregel telkens een nieuwe groep begint
let vorigeGroep = ''
for (const u of uitslagen) {
  if (u.groep !== vorigeGroep) {
    console.log(`\n${u.groep}`)
    vorigeGroep = u.groep
  }
  console.log(`  ${u.geslaagd ? 'OK  ' : 'FOUT'}  ${u.naam}${u.detail ? `\n        → ${u.detail}` : ''}`)
}

const mislukt = uitslagen.filter((u) => !u.geslaagd).length
console.log(`\n${uitslagen.length - mislukt} van ${uitslagen.length} tests geslaagd`)
// Een mislukte test laat het commando falen (exitcode 1)
if (mislukt > 0) throw new Error(`${mislukt} test(s) mislukt`)

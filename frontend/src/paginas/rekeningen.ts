// Rekeningen: beheren met beginsaldo, delen met andere gebruikers, saldo en vrij saldo zien.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import type { LidRol, Rekening, RekeningType } from '../models/types' // types van een rol, een rekening en een rekeningtype
import { opslag } from '../opslag/opslag' // toegang tot de data
import { gereserveerd, rekeningenVan, rolOp, saldo, vrijSaldo } from '../regels/berekeningen' // berekeningen van saldi en rechten
import { controleerVerwijderRekening, isEigenaar } from '../regels/controle' // saldobewaking bij verwijderen en 'is eigenaar?'
import * as v from '../validatie/formulier' // validatie van formuliervelden
import { esc, euro, meervoud } from '../ui/format' // tekst veilig maken, bedragen en enkelvoud/meervoud
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { leeg, REKENING_ICOON, REKENING_TYPE, ROL_TEKST } from '../ui/onderdelen' // leeg scherm en leesbare namen/iconen
import { toast, veilig } from '../ui/toast' // korte meldingen en veilig opslaan
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster' // vensters, velden en foutmeldingen

const gebruiker = startPagina({ pagina: 'rekeningen', hoofdactie: { label: 'Rekening toevoegen', actie: () => formulier(null) } }) // lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina

function teken(): void { // tekent het totaal over alle rekeningen en één kaart per rekening
  const rekeningen = rekeningenVan(gebruiker.id, data) // de rekeningen van de gebruiker
  const totaal = rekeningen.reduce((s, r) => s + saldo(r, data), 0) // som van alle saldi
  const vast = rekeningen.reduce((s, r) => s + gereserveerd(r.id, data), 0) // deel van het totaal dat voor spaardoelen gereserveerd is

  $('#totaal').innerHTML = `
    <article class="kaart grid gap-6 md:grid-cols-3 md:items-end" data-reveal>
      <div class="md:col-span-1">
        <p class="label">Totaal saldo</p>
        <p class="mt-3 font-display text-6xl leading-none md:text-7xl" data-teller="${totaal}">€ 0</p>
      </div>
      <div><p class="label">Gereserveerd voor spaardoelen</p><p class="mt-2 font-display text-3xl text-amber">${euro(vast)}</p></div>
      <div><p class="label">Vrij te besteden</p><p class="mt-2 font-display text-3xl">${euro(totaal - vast)}</p></div>
    </article>` // kaart met drie kolommen: totaal saldo (telt op van € 0), gereserveerd voor spaardoelen en vrij te besteden

  $('#lijst').innerHTML = rekeningen.length === 0 // geen rekeningen?
    ? leeg('Nog geen rekeningen', 'Begin met je zichtrekening. Daarna voeg je je eerste transactie en budget toe.', { label: 'Rekening toevoegen', id: 'leeg-toevoegen' }) // dan een leeg scherm met een knop
    : rekeningen.map((r, i) => kaart(r, i)).join('') // anders één kaart per rekening
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null)) // knop in het lege scherm opent het formulier
  tekenIconen() // iconen in de nieuwe HTML tekenen
  activeerAnimaties() // animaties starten
} // einde teken

function kaart(r: Rekening, i: number): string { // HTML voor één rekening: saldo, beginsaldo, gereserveerd, vrij saldo, leden en knoppen
  const rol = rolOp(r.id, gebruiker.id, data)! // rol van de gebruiker op deze rekening (bestaat zeker: het is een van zijn rekeningen)
  const s = saldo(r, data) // huidig saldo
  const vast = gereserveerd(r.id, data) // gereserveerd voor spaardoelen
  const leden = data.rekening_leden.filter((l) => l.rekening_id === r.id) // alle gebruikers met toegang tot deze rekening
  const eigenaar = rol === 'eigenaar' // alleen de eigenaar ziet de knoppen om te delen, wijzigen en verwijderen
  return `
    <article class="kaart flex flex-col gap-6" data-reveal style="--d:${i % 3}">
      <div class="flex items-start justify-between gap-3">
        <span class="grid size-12 place-items-center rounded-2xl bg-kaart-hoog text-amber [&_svg]:size-6">${icoon(REKENING_ICOON[r.type])}</span>
        <span class="badge-neutraal">${ROL_TEKST[rol]}</span>
      </div>
      <div>
        <p class="label">${REKENING_TYPE[r.type]}</p>
        <h2 class="mt-1 kaart-titel">${esc(r.naam)}</h2>
      </div>
      <p class="font-display text-5xl leading-none ${s < 0 ? 'text-fout' : ''}">${euro(s)}</p>
      <dl class="grid grid-cols-3 gap-3 rounded-2xl bg-achtergrond p-4 text-sm">
        <div><dt class="label !tracking-widest">Begin</dt><dd class="mt-1">${euro(r.beginsaldo)}</dd></div>
        <div><dt class="label !tracking-widest">Gereserv.</dt><dd class="mt-1 ${vast > 0 ? 'text-amber' : ''}">${euro(vast)}</dd></div>
        <div><dt class="label !tracking-widest">Vrij</dt><dd class="mt-1">${euro(vrijSaldo(r, data))}</dd></div>
      </dl>
      <div class="flex items-center gap-2 text-sm text-gedempt [&_svg]:size-4">
        ${icoon(leden.length > 1 ? 'users' : 'user')}
        ${leden.map((l) => `${esc(data.gebruikers.find((g) => g.id === l.gebruiker_id)?.naam.split(' ')[0] ?? '')} <span class="text-xs">(${l.rol})</span>`).join(', ')}
      </div>
      <div class="mt-auto flex flex-wrap gap-2 border-t border-rand pt-5">
        <a class="knop-stil" href="/transacties.html?rekening=${r.id}">Transacties</a>
        <span class="flex-1"></span>
        ${eigenaar ? `
          <button type="button" class="knop-rand" data-delen="${r.id}">${icoon('users')}Delen</button>
          <button type="button" class="knop-rand" data-wijzig="${r.id}" aria-label="${esc(r.naam)} wijzigen">${icoon('pencil')}</button>
          <button type="button" class="knop-gevaar" data-verwijder="${r.id}" aria-label="${esc(r.naam)} verwijderen">${icoon('trash-2')}</button>` : ''}
      </div>
    </article>` // kaart met: icoon van het type en de rol van de gebruiker, type en naam, het saldo (rood als negatief), een rij met beginsaldo / gereserveerd / vrij saldo, de leden met hun rol, een link naar de transacties van deze rekening, en alleen voor de eigenaar de knoppen Delen, Wijzigen en Verwijderen
} // einde kaart

$('#lijst').addEventListener('click', async (e) => { // één klikhandler voor alle kaarten: wijzigen, delen of verwijderen
  const doel = e.target as HTMLElement // het aangeklikte element
  const id = (attr: string) => Number(doel.closest<HTMLElement>(`[data-${attr}]`)?.dataset[attr]) // leest het rekening-id uit het data-attribuut van de aangeklikte knop
  if (doel.closest('[data-wijzig]')) formulier(opslag.zoek('rekeningen', id('wijzig')) ?? null) // Wijzigen: formulier openen met die rekening
  if (doel.closest('[data-delen]')) delen(id('delen')) // Delen: venster om rollen te geven
  if (doel.closest('[data-verwijder]')) { // Verwijderen:
    const r = opslag.zoek('rekeningen', id('verwijder')) // de rekening opzoeken
    if (!r || !isEigenaar(r.id, gebruiker.id, data)) return // niet gevonden of geen eigenaar: niets doen
    const controle = controleerVerwijderRekening(r.id, data) // saldobewaking: door de cascade verdwijnen ook overboekingen naar ANDERE rekeningen
    if (!controle.ok) { toast(controle.fout, 'fout'); return } // een andere rekening zou onder nul gaan: fout tonen en stoppen
    const waarschuwing = controle.waarde.map((w) => `<br><br><strong class="text-opgelet">${esc(w.tekst)}</strong>`).join('') // eventuele waarschuwingen (spaardoelen) als extra tekst
    const transacties = data.transacties.filter((t) => t.rekening_id === r.id || t.naar_rekening_id === r.id).length // aantal transacties dat mee verdwijnt (zelfde gevolgen als ON DELETE CASCADE in de database)
    const doelen = data.spaardoelen.filter((s) => s.rekening_id === r.id).length // aantal spaardoelen dat mee verdwijnt
    const ja = await bevestig({ // om bevestiging vragen:
      titel: 'Rekening verwijderen?', // titel
      tekst: `<strong class="text-tekst">${esc(r.naam)}</strong> wordt verwijderd, samen met ${meervoud(transacties, 'transactie', 'transacties')} en ${meervoud(doelen, 'spaardoel', 'spaardoelen')}. Dit kan je niet ongedaan maken.${waarschuwing}`, // uitleg met wat er mee verdwijnt, plus de waarschuwingen
      knop: 'Definitief verwijderen', // tekst op de knop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (!ja) return // geannuleerd
    if (!(await veilig(() => opslag.verwijder('rekeningen', r.id)))) return // verwijderen; mislukt: stoppen
    toast('Rekening verwijderd') // melding
    teken() // pagina opnieuw tekenen
  } // einde if
}) // einde klik-handler

function formulier(bestaand: Rekening | null): void { // formulier om een rekening toe te voegen (bestaand = null) of te wijzigen
  const type: RekeningType = bestaand?.type ?? 'zicht' // begintype: dat van de rekening, of 'zicht'
  openFormulier({ // venster met formulier openen:
    titel: bestaand ? 'Rekening wijzigen' : 'Nieuwe rekening', // titel
    ondertitel: bestaand ? undefined : 'Je wordt automatisch eigenaar. Daarna kan je de rekening delen.', // uitleg, alleen bij een nieuwe rekening
    knop: bestaand ? 'Wijziging opslaan' : 'Rekening opslaan', // tekst op de opslaanknop
    velden: `
      ${veld('naam', 'Naam', `<input class="invoer" name="naam" maxlength="100" placeholder="bv. Zichtrekening KBC" value="${esc(bestaand?.naam ?? '')}" />`)}
      <div class="veld"><span>Type</span>
        <div class="segment" role="radiogroup" aria-label="Type rekening">
          ${(['zicht', 'spaar', 'cash'] as const).map((t) => `<label><input type="radio" name="type" value="${t}" ${t === type ? 'checked' : ''} />${REKENING_TYPE[t]}</label>`).join('')}
        </div>
      </div>
      ${veld('beginsaldo', 'Beginsaldo', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="beginsaldo" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.beginsaldo).replace('.', ',') : ''}" /></div>`,
        'Het bedrag dat op de rekening stond toen je begon. Alleen een zichtrekening mag negatief zijn.')}`, // velden: naam (max. 100 tekens), type als drie keuzerondjes (zicht/spaar/cash), en beginsaldo met €-teken en een hint eronder
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'een naam voor de rekening') // naam valideren
      const t = waarde(form, 'type') as RekeningType // gekozen type
      const begin = v.beginsaldo(waarde(form, 'beginsaldo'), t) // beginsaldo valideren (negatief alleen bij zicht)
      if (!naam.ok) toonFout(form, 'naam', naam.fout) // fout bij de naam tonen
      if (!begin.ok) toonFout(form, 'beginsaldo', begin.fout) // fout bij het beginsaldo tonen
      if (!naam.ok || !begin.ok) return false // een fout gevonden: venster blijft open

      if (bestaand) { // wijzigen:
        const proef = { ...bestaand, type: t, beginsaldo: begin.waarde } // de rekening zoals ze na de wijziging zou zijn
        if (t !== 'zicht' && saldo(proef, data) < 0) { // saldobewaking: een spaar-/cashrekening mag door de wijziging niet negatief worden
          toonFout(form, 'beginsaldo', `Met dit beginsaldo zou het saldo ${euro(saldo(proef, data))} zijn. Een ${REKENING_TYPE[t].toLowerCase()} mag niet negatief staan.`) // fout met het toekomstige saldo
          return false // venster blijft open
        } // einde if
        await opslag.wijzig('rekeningen', bestaand.id, { naam: naam.waarde, type: t, beginsaldo: begin.waarde }) // wijzigen in de database
        toast('Rekening gewijzigd') // melding
      } else { // toevoegen:
        const nieuw = await opslag.voegToe('rekeningen', { naam: naam.waarde, type: t, beginsaldo: begin.waarde, aangemaakt_op: new Date().toISOString() }) // nieuwe rekening in de database (met tijdstip van aanmaken)
        await opslag.zetLid(nieuw.id, gebruiker.id, 'eigenaar') // de maker wordt automatisch eigenaar
        toast('Rekening toegevoegd') // melding
      } // einde if/else
      teken() // pagina opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde formulier

function delen(rekeningId: number): void { // delen: andere gebruikers een rol geven (veel-op-veel via rekening_leden)
  const r = opslag.zoek('rekeningen', rekeningId) // de rekening opzoeken
  if (!r) return // niet gevonden: niets doen
  const anderen = data.gebruikers.filter((g) => g.id !== gebruiker.id) // alle andere gebruikers: één keuzelijst per gebruiker
  openFormulier({ // venster met formulier openen:
    titel: 'Rekening delen', // titel
    ondertitel: `${r.naam} · jij blijft eigenaar.`, // naam van de rekening onder de titel
    knop: 'Opslaan', // tekst op de opslaanknop
    velden: anderen.map((g) => { // per andere gebruiker een veld:
      const huidig = rolOp(r.id, g.id, data) ?? '' // huidige rol van die gebruiker ('' = geen toegang)
      return veld(`rol-${g.id}`, g.naam, `
        <select class="invoer" name="rol-${g.id}">
          <option value="" ${huidig === '' ? 'selected' : ''}>Geen toegang</option>
          <option value="lezer" ${huidig === 'lezer' ? 'selected' : ''}>Lezer – mag alleen bekijken</option>
          <option value="bewerker" ${huidig === 'bewerker' ? 'selected' : ''}>Bewerker – mag transacties beheren</option>
          <option value="eigenaar" ${huidig === 'eigenaar' ? 'selected' : ''}>Eigenaar – mag alles</option>
        </select>`) // keuzelijst met de vier mogelijkheden; de huidige rol is vooraf gekozen
    }).join(''), // de velden aan elkaar plakken
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      for (const g of anderen) { // eerst alles controleren:
        const rol = waarde(form, `rol-${g.id}`) as LidRol | '' // gekozen rol
        const heeftBetaald = data.transacties.some((t) => t.rekening_id === r.id && t.betaald_door === g.id) // betaalde deze gebruiker al transacties op deze rekening? (moet toegang houden, zoals RESTRICT op betaald_door)
        if (rol === '' && heeftBetaald) { // toegang weghalen terwijl er transacties van die gebruiker zijn?
          toonFout(form, `rol-${g.id}`, `${g.naam.split(' ')[0]} betaalde al transacties op deze rekening. Geef minstens leesrechten.`) // fout bij dat veld
          return false // venster blijft open
        } // einde if
      } // einde for
      for (const g of anderen) await opslag.zetLid(r.id, g.id, (waarde(form, `rol-${g.id}`) || null) as LidRol | null) // alles in orde: rollen opslaan (lege keuze = toegang weghalen)
      toast('Toegang bijgewerkt') // melding
      teken() // pagina opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde delen

$('#nieuwe-rekening').addEventListener('click', () => formulier(null)) // knop 'Rekening toevoegen' bovenaan opent het formulier
teken() // eerste weergave van de pagina

// Rekeningen: beheren met beginsaldo, delen met andere gebruikers, saldo en vrij saldo zien.
import '../style.css'
import type { LidRol, Rekening, RekeningType } from '../models/types'
import { opslag } from '../opslag/opslag'
import { gereserveerd, rekeningenVan, rolOp, saldo, vrijSaldo } from '../regels/berekeningen'
import { controleerVerwijderRekening, isEigenaar } from '../regels/controle'
import * as v from '../validatie/formulier'
import { esc, euro, meervoud } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import { leeg, REKENING_ICOON, REKENING_TYPE, ROL_TEKST } from '../ui/onderdelen'
import { toast, veilig } from '../ui/toast'
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'rekeningen', hoofdactie: { label: 'Rekening toevoegen', actie: () => formulier(null) } })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

/** Tekent het totaal over alle rekeningen en één kaart per rekening. */
function teken(): void {
  const rekeningen = rekeningenVan(gebruiker.id, data)
  const totaal = rekeningen.reduce((s, r) => s + saldo(r, data), 0)
  // Deel van het totaal dat voor spaardoelen gereserveerd is
  const vast = rekeningen.reduce((s, r) => s + gereserveerd(r.id, data), 0)

  $('#totaal').innerHTML = `
    <article class="kaart grid gap-6 md:grid-cols-3 md:items-end" data-reveal>
      <div class="md:col-span-1">
        <p class="label">Totaal saldo</p>
        <p class="mt-3 font-display text-6xl leading-none md:text-7xl" data-teller="${totaal}">€ 0</p>
      </div>
      <div><p class="label">Gereserveerd voor spaardoelen</p><p class="mt-2 font-display text-3xl text-amber">${euro(vast)}</p></div>
      <div><p class="label">Vrij te besteden</p><p class="mt-2 font-display text-3xl">${euro(totaal - vast)}</p></div>
    </article>`

  $('#lijst').innerHTML = rekeningen.length === 0
    ? leeg('Nog geen rekeningen', 'Begin met je zichtrekening. Daarna voeg je je eerste transactie en budget toe.', { label: 'Rekening toevoegen', id: 'leeg-toevoegen' })
    : rekeningen.map((r, i) => kaart(r, i)).join('')
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null))
  tekenIconen()
  activeerAnimaties()
}

/** HTML voor één rekening: saldo, beginsaldo, gereserveerd, vrij saldo, leden en knoppen. */
function kaart(r: Rekening, i: number): string {
  const rol = rolOp(r.id, gebruiker.id, data)!
  const s = saldo(r, data)
  const vast = gereserveerd(r.id, data)
  const leden = data.rekening_leden.filter((l) => l.rekening_id === r.id)
  // Alleen de eigenaar ziet de knoppen om te delen, wijzigen en verwijderen
  const eigenaar = rol === 'eigenaar'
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
    </article>`
}

// Eén klikhandler voor alle kaarten: wijzigen, delen of verwijderen
$('#lijst').addEventListener('click', async (e) => {
  const doel = e.target as HTMLElement
  // Leest het rekening-id uit het data-attribuut van de aangeklikte knop
  const id = (attr: string) => Number(doel.closest<HTMLElement>(`[data-${attr}]`)?.dataset[attr])
  if (doel.closest('[data-wijzig]')) formulier(opslag.zoek('rekeningen', id('wijzig')) ?? null)
  if (doel.closest('[data-delen]')) delen(id('delen'))
  if (doel.closest('[data-verwijder]')) {
    const r = opslag.zoek('rekeningen', id('verwijder'))
    if (!r || !isEigenaar(r.id, gebruiker.id, data)) return
    // Saldobewaking: door de cascade verdwijnen ook overboekingen naar ANDERE rekeningen
    const controle = controleerVerwijderRekening(r.id, data)
    if (!controle.ok) { toast(controle.fout, 'fout'); return }
    const waarschuwing = controle.waarde.map((w) => `<br><br><strong class="text-opgelet">${esc(w.tekst)}</strong>`).join('')
    // Zelfde gevolgen als ON DELETE CASCADE in de database
    const transacties = data.transacties.filter((t) => t.rekening_id === r.id || t.naar_rekening_id === r.id).length
    const doelen = data.spaardoelen.filter((s) => s.rekening_id === r.id).length
    const ja = await bevestig({
      titel: 'Rekening verwijderen?',
      tekst: `<strong class="text-tekst">${esc(r.naam)}</strong> wordt verwijderd, samen met ${meervoud(transacties, 'transactie', 'transacties')} en ${meervoud(doelen, 'spaardoel', 'spaardoelen')}. Dit kan je niet ongedaan maken.${waarschuwing}`,
      knop: 'Definitief verwijderen',
      gevaarlijk: true,
    })
    if (!ja) return
    if (!(await veilig(() => opslag.verwijder('rekeningen', r.id)))) return
    toast('Rekening verwijderd')
    teken()
  }
})

/** Formulier om een rekening toe te voegen (bestaand = null) of te wijzigen. */
function formulier(bestaand: Rekening | null): void {
  const type: RekeningType = bestaand?.type ?? 'zicht'
  openFormulier({
    titel: bestaand ? 'Rekening wijzigen' : 'Nieuwe rekening',
    ondertitel: bestaand ? undefined : 'Je wordt automatisch eigenaar. Daarna kan je de rekening delen.',
    knop: bestaand ? 'Wijziging opslaan' : 'Rekening opslaan',
    velden: `
      ${veld('naam', 'Naam', `<input class="invoer" name="naam" maxlength="100" placeholder="bv. Zichtrekening KBC" value="${esc(bestaand?.naam ?? '')}" />`)}
      <div class="veld"><span>Type</span>
        <div class="segment" role="radiogroup" aria-label="Type rekening">
          ${(['zicht', 'spaar', 'cash'] as const).map((t) => `<label><input type="radio" name="type" value="${t}" ${t === type ? 'checked' : ''} />${REKENING_TYPE[t]}</label>`).join('')}
        </div>
      </div>
      ${veld('beginsaldo', 'Beginsaldo', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="beginsaldo" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.beginsaldo).replace('.', ',') : ''}" /></div>`,
        'Het bedrag dat op de rekening stond toen je begon. Alleen een zichtrekening mag negatief zijn.')}`,
    opslaan: async (form) => {
      wisFouten(form)
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'een naam voor de rekening')
      const t = waarde(form, 'type') as RekeningType
      const begin = v.beginsaldo(waarde(form, 'beginsaldo'), t)
      if (!naam.ok) toonFout(form, 'naam', naam.fout)
      if (!begin.ok) toonFout(form, 'beginsaldo', begin.fout)
      if (!naam.ok || !begin.ok) return false

      if (bestaand) {
        // Saldobewaking: een spaar-/cashrekening mag door de wijziging niet negatief worden
        const proef = { ...bestaand, type: t, beginsaldo: begin.waarde }
        if (t !== 'zicht' && saldo(proef, data) < 0) {
          toonFout(form, 'beginsaldo', `Met dit beginsaldo zou het saldo ${euro(saldo(proef, data))} zijn. Een ${REKENING_TYPE[t].toLowerCase()} mag niet negatief staan.`)
          return false
        }
        await opslag.wijzig('rekeningen', bestaand.id, { naam: naam.waarde, type: t, beginsaldo: begin.waarde })
        toast('Rekening gewijzigd')
      } else {
        // Nieuwe rekening: de maker wordt automatisch eigenaar
        const nieuw = await opslag.voegToe('rekeningen', { naam: naam.waarde, type: t, beginsaldo: begin.waarde, aangemaakt_op: new Date().toISOString() })
        await opslag.zetLid(nieuw.id, gebruiker.id, 'eigenaar')
        toast('Rekening toegevoegd')
      }
      teken()
      return true
    },
  })
}

/** Delen: andere gebruikers een rol geven (veel-op-veel via rekening_leden). */
function delen(rekeningId: number): void {
  const r = opslag.zoek('rekeningen', rekeningId)
  if (!r) return
  // Eén keuzelijst per andere gebruiker, met de huidige rol vooraf gekozen
  const anderen = data.gebruikers.filter((g) => g.id !== gebruiker.id)
  openFormulier({
    titel: 'Rekening delen',
    ondertitel: `${r.naam} · jij blijft eigenaar.`,
    knop: 'Opslaan',
    velden: anderen.map((g) => {
      const huidig = rolOp(r.id, g.id, data) ?? ''
      return veld(`rol-${g.id}`, g.naam, `
        <select class="invoer" name="rol-${g.id}">
          <option value="" ${huidig === '' ? 'selected' : ''}>Geen toegang</option>
          <option value="lezer" ${huidig === 'lezer' ? 'selected' : ''}>Lezer – mag alleen bekijken</option>
          <option value="bewerker" ${huidig === 'bewerker' ? 'selected' : ''}>Bewerker – mag transacties beheren</option>
          <option value="eigenaar" ${huidig === 'eigenaar' ? 'selected' : ''}>Eigenaar – mag alles</option>
        </select>`)
    }).join(''),
    opslaan: async (form) => {
      for (const g of anderen) {
        const rol = waarde(form, `rol-${g.id}`) as LidRol | ''
        // Wie transacties betaalde op deze rekening, moet toegang houden (zoals RESTRICT op betaald_door)
        const heeftBetaald = data.transacties.some((t) => t.rekening_id === r.id && t.betaald_door === g.id)
        if (rol === '' && heeftBetaald) {
          toonFout(form, `rol-${g.id}`, `${g.naam.split(' ')[0]} betaalde al transacties op deze rekening. Geef minstens leesrechten.`)
          return false
        }
      }
      // Alles in orde: rollen opslaan (lege keuze = toegang weghalen)
      for (const g of anderen) await opslag.zetLid(r.id, g.id, (waarde(form, `rol-${g.id}`) || null) as LidRol | null)
      toast('Toegang bijgewerkt')
      teken()
      return true
    },
  })
}

// Startknop en eerste weergave
$('#nieuwe-rekening').addEventListener('click', () => formulier(null))
teken()

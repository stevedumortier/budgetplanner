// Spaardoelen: doel met bedrag, deadline en rekening; stortingen toevoegen; voortgang en maandbedrag zien.
import '../style.css'
import type { Spaardoel } from '../models/types'
import { opslag } from '../opslag/opslag'
import { magBewerken, rekeningenVan, rolOp, rond, spaardoelPlanning, vrijSaldo } from '../regels/berekeningen'
import { controleerTransactie } from '../regels/controle'
import * as v from '../validatie/formulier'
import { datum, esc, euro, euroRond, meervoud, procent } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import { balk, doelBadge, doelKleur, leeg, opties } from '../ui/onderdelen'
import { toast, veilig } from '../ui/toast'
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster'
import { vandaag } from '../regels/berekeningen'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'spaardoelen', hoofdactie: { label: 'Spaardoel toevoegen', actie: () => formulier(null) } })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

/** Spaardoelen van de gebruiker, eerstvolgende deadline eerst. */
const mijnDoelen = () => data.spaardoelen.filter((s) => s.gebruiker_id === gebruiker.id).sort((a, b) => a.deadline.localeCompare(b.deadline))
/** Rekeningen waarop de gebruiker mag schrijven (eigenaar of bewerker). */
const spaarRekeningen = () => rekeningenVan(gebruiker.id, data).filter((r) => magBewerken(rolOp(r.id, gebruiker.id, data)))

/** Tekent de samenvatting en één grote kaart per spaardoel, met de lijst van stortingen. */
function teken(): void {
  const doelen = mijnDoelen().map((doel) => ({ doel, p: spaardoelPlanning(doel, data) }))
  const gespaard = doelen.reduce((s, d) => s + d.p.gespaard, 0)
  const doelTotaal = doelen.reduce((s, d) => s + d.doel.doelbedrag, 0)
  const perMaand = doelen.reduce((s, d) => s + (d.p.perMaand ?? 0), 0)

  $('#samenvatting').innerHTML = [
    ['Gespaard', euroRond(gespaard), doelTotaal > 0 ? `${procent((gespaard / doelTotaal) * 100)} van ${euroRond(doelTotaal)}` : '—'],
    ['Per maand nodig', euroRond(perMaand), 'voor alle lopende doelen'],
    ['Doelen', String(doelen.length), `${doelen.filter((d) => d.p.status === 'gehaald').length} gehaald`],
  ].map(([label, getal, onder], i) => `
    <article class="kaart-klein md:p-6" data-reveal style="--d:${i}">
      <p class="label">${label}</p>
      <p class="mt-4 font-display text-3xl sm:text-4xl md:text-5xl">${getal}</p>
      <p class="mt-2 text-xs text-gedempt md:text-sm">${onder}</p>
    </article>`).join('')

  // Kaarten stapelen tijdens het scrollen (stapel-kaart, --i = volgorde)
  $('#lijst').innerHTML = doelen.length === 0
    ? leeg('Nog geen spaardoelen', 'Kies iets waarvoor je spaart, een bedrag en een deadline. Wij rekenen uit hoeveel je per maand opzij moet zetten.', { label: 'Spaardoel toevoegen', id: 'leeg-toevoegen' })
    : doelen.map(({ doel, p }, i) => {
      const rekening = data.rekeningen.find((r) => r.id === doel.rekening_id)
      const stortingen = data.spaardoel_stortingen.filter((s) => s.spaardoel_id === doel.id).sort((a, b) => b.datum.localeCompare(a.datum))
      return `
      <article class="stapel-kaart kaart overflow-hidden !p-0 shadow-[0_-20px_40px_-10px_rgba(0,0,0,0.8)]" style="--i:${i}" data-reveal>
        <div class="grid gap-8 p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div class="flex min-w-0 flex-col gap-6">
            <div class="flex flex-wrap items-center gap-3">
              <span class="font-display text-xl text-gedempt">${String(i + 1).padStart(2, '0')}</span>
              ${doelBadge(p.status)}
              <span class="badge-neutraal">${icoon('piggy-bank')}${esc(rekening?.naam ?? '')}</span>
            </div>
            <h2 class="text-5xl break-words lg:text-7xl">${esc(doel.naam)}</h2>
            ${balk(p.procent, doelKleur(p.status), `Spaardoel ${doel.naam}`)}
            <dl class="grid grid-cols-2 gap-5 text-sm xl:grid-cols-4">
              <div><dt class="label">Gespaard</dt><dd class="mt-1 font-display text-2xl">${euro(p.gespaard)}</dd></div>
              <div><dt class="label">Doel</dt><dd class="mt-1 font-display text-2xl">${euro(doel.doelbedrag)}</dd></div>
              <div><dt class="label">Deadline</dt><dd class="mt-1 font-display text-2xl">${datum(doel.deadline)}</dd></div>
              <div><dt class="label">Nog nodig</dt><dd class="mt-1 font-display text-2xl">${euro(Math.max(0, rond(doel.doelbedrag - p.gespaard)))}</dd></div>
            </dl>
          </div>
          <div class="flex flex-col justify-between gap-6 rounded-2xl bg-achtergrond p-6 lg:w-64">
            <div>
              <p class="label">${p.status === 'op schema' ? 'Spaar per maand' : p.status === 'gehaald' ? 'Proficiat' : 'Deadline voorbij'}</p>
              <p class="mt-3 font-display text-5xl leading-none ${p.status === 'achterstand' ? 'text-fout' : 'text-amber'}">
                ${p.perMaand !== null ? euroRond(p.perMaand) : p.status === 'gehaald' ? procent(p.procent) : euroRond(doel.doelbedrag - p.gespaard)}
              </p>
              <p class="mt-2 text-sm text-gedempt">${p.perMaand !== null
                ? `nog ${meervoud(p.resterendeMaanden!, 'maand', 'maanden')} tot ${datum(doel.deadline)}`
                : p.status === 'gehaald' ? 'Je doel is bereikt.' : 'ontbreekt nog. Kies een nieuwe deadline.'}</p>
            </div>
            <button type="button" class="knop-rand w-full" data-storting="${doel.id}" ${p.status === 'gehaald' ? 'disabled' : ''}>${icoon('plus')}Storting toevoegen</button>
          </div>
        </div>
        <details class="border-t border-rand">
          <summary class="flex cursor-pointer list-none items-center gap-3 px-6 py-4 text-sm text-gedempt hover:text-tekst md:px-10">
            ${meervoud(stortingen.length, 'storting', 'stortingen')}
            <i data-lucide="chevron-down" class="size-4"></i>
            <span class="flex-1"></span>
            <button type="button" class="knop-stil" data-wijzig="${doel.id}">${icoon('pencil')}Wijzigen</button>
            <button type="button" class="knop-stil hover:!text-fout" data-verwijder="${doel.id}" aria-label="${esc(doel.naam)} verwijderen">${icoon('trash-2')}</button>
          </summary>
          <ul class="grid gap-2 px-6 pb-6 sm:grid-cols-2 md:px-10 lg:grid-cols-4">
            ${stortingen.map((s) => `<li class="flex justify-between rounded-xl bg-achtergrond px-4 py-3 text-sm"><span class="text-gedempt">${datum(s.datum)}</span><span class="font-medium">${euro(s.bedrag)}</span></li>`).join('') || '<li class="text-sm text-gedempt">Nog geen stortingen.</li>'}
          </ul>
        </details>
      </article>`
    }).join('')
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null))
  tekenIconen()
  activeerAnimaties()
}

// Eén klikhandler voor alle kaarten: wijzigen, storting toevoegen of verwijderen
$('#lijst').addEventListener('click', async (e) => {
  const doel = e.target as HTMLElement
  const knop = doel.closest<HTMLElement>('[data-wijzig], [data-verwijder], [data-storting]')
  if (!knop) return
  e.preventDefault() // knoppen in <summary> mogen de details niet openklappen
  const s = opslag.zoek('spaardoelen', Number(knop.dataset.wijzig ?? knop.dataset.verwijder ?? knop.dataset.storting))
  if (!s) return
  if (knop.dataset.wijzig) formulier(s)
  if (knop.dataset.storting) storting(s)
  if (knop.dataset.verwijder) {
    const aantal = data.spaardoel_stortingen.filter((x) => x.spaardoel_id === s.id).length
    const ja = await bevestig({
      titel: 'Spaardoel verwijderen?',
      tekst: `<strong class="text-tekst">${esc(s.naam)}</strong> en ${meervoud(aantal, 'storting', 'stortingen')} worden verwijderd. Het geld blijft op je rekening staan, maar is niet meer gereserveerd.`,
      knop: 'Verwijderen',
      gevaarlijk: true,
    })
    if (!ja) return
    if (!(await veilig(() => opslag.verwijder('spaardoelen', s.id)))) return
    toast('Spaardoel verwijderd')
    teken()
  }
})

/** Formulier om een spaardoel toe te voegen (bestaand = null) of te wijzigen. */
function formulier(bestaand: Spaardoel | null): void {
  const rekeningen = spaarRekeningen()
  // Standaardrekening: de huidige, anders de eerste spaarrekening, anders de eerste rekening
  const standaard = bestaand?.rekening_id ?? rekeningen.find((r) => r.type === 'spaar')?.id ?? rekeningen[0]?.id ?? null
  openFormulier({
    titel: bestaand ? 'Spaardoel wijzigen' : 'Nieuw spaardoel',
    ondertitel: 'Wij berekenen hoeveel je per maand moet sparen om je deadline te halen.',
    knop: bestaand ? 'Wijziging opslaan' : 'Spaardoel opslaan',
    velden: `
      ${veld('naam', 'Waarvoor spaar je?', `<input class="invoer" name="naam" maxlength="100" placeholder="bv. Rijbewijs" value="${esc(bestaand?.naam ?? '')}" />`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('doelbedrag', 'Doelbedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="doelbedrag" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.doelbedrag).replace('.', ',') : ''}" /></div>`)}
        ${veld('deadline', 'Deadline', `<input class="invoer" type="date" name="deadline" min="${vandaag()}" value="${bestaand?.deadline ?? ''}" />`)}
      </div>
      ${veld('rekening', 'Op welke rekening spaar je?', `<select class="invoer" name="rekening">${opties(rekeningen, standaard, 'Kies een rekening')}</select>`,
        'Stortingen reserveren een deel van het saldo van deze rekening.')}
      <p id="plan" class="hidden rounded-xl border border-rand bg-achtergrond px-4 py-3 text-sm"></p>`,
    bijOpenen: (form) => {
      const plan = form.querySelector<HTMLElement>('#plan')!
      // Live berekening van het maandbedrag zodra doelbedrag en deadline geldig zijn
      const toon = () => {
        const b = v.bedrag(waarde(form, 'doelbedrag'))
        const d = v.deadlineInToekomst(waarde(form, 'deadline'))
        if (!b.ok || !d.ok) { plan.hidden = true; return }
        const proef = { ...(bestaand ?? { id: -1, gebruiker_id: gebruiker.id, rekening_id: 0, naam: '', aangemaakt_op: '' }), doelbedrag: b.waarde, deadline: d.waarde }
        const p = spaardoelPlanning(proef, data)
        plan.hidden = false
        plan.innerHTML = p.perMaand !== null
          ? `Spaar <strong class="text-amber">${euro(p.perMaand)}</strong> per maand, ${meervoud(p.resterendeMaanden!, 'maand', 'maanden')} lang.`
          : 'Met de huidige stortingen is dit doel al gehaald.'
      }
      form.addEventListener('input', toon)
      toon()
    },
    opslaan: async (form) => {
      wisFouten(form)
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'waarvoor je spaart')
      const bedrag = v.bedrag(waarde(form, 'doelbedrag'), 'een doelbedrag')
      // Bij wijzigen mag een al verstreken deadline blijven staan (doel met achterstand)
      const deadline = bestaand && waarde(form, 'deadline') === bestaand.deadline
        ? v.datumNietInToekomst(bestaand.deadline).ok ? { ok: true as const, waarde: bestaand.deadline } : v.deadlineInToekomst(waarde(form, 'deadline'))
        : v.deadlineInToekomst(waarde(form, 'deadline'))
      const rekening = v.keuze(waarde(form, 'rekening'), 'een rekening')
      if (!naam.ok) toonFout(form, 'naam', naam.fout)
      if (!bedrag.ok) toonFout(form, 'doelbedrag', bedrag.fout)
      if (!deadline.ok) toonFout(form, 'deadline', deadline.fout)
      if (!rekening.ok) toonFout(form, 'rekening', rekening.fout)
      if (!naam.ok || !bedrag.ok || !deadline.ok || !rekening.ok) return false

      // Bij een nieuw doel komen ook de eigenaar en de aanmaakdatum erbij
      const rij = { naam: naam.waarde, doelbedrag: bedrag.waarde, deadline: deadline.waarde, rekening_id: rekening.waarde }
      if (bestaand) { await opslag.wijzig('spaardoelen', bestaand.id, rij); toast('Spaardoel gewijzigd') }
      else { await opslag.voegToe('spaardoelen', { ...rij, gebruiker_id: gebruiker.id, aangemaakt_op: new Date().toISOString() }); toast('Spaardoel toegevoegd') }
      teken()
      return true
    },
  })
}

/** Formulier om geld aan een spaardoel toe te wijzen, eventueel met een overboeking vanaf een andere rekening. */
function storting(doel: Spaardoel): void {
  const rekening = data.rekeningen.find((r) => r.id === doel.rekening_id)!
  const p = spaardoelPlanning(doel, data)
  const vrij = vrijSaldo(rekening, data)
  // Voorgesteld bedrag: het maandbedrag, of bij achterstand alles wat nog ontbreekt
  const voorstel = p.perMaand ?? (p.status === 'achterstand' ? rond(doel.doelbedrag - p.gespaard) : null)
  // Van welke rekening komt het geld? De spaarrekening zelf (alleen reserveren) of een andere rekening (overboeking + storting)
  const bronnen = spaarRekeningen()
  const bronTekst = (id: number): string => {
    const r = bronnen.find((x) => x.id === id)
    if (!r) return ''
    return r.id === rekening.id
      ? `Het geld staat al op ${esc(r.naam)} (${euro(vrij)} vrij) en wordt gereserveerd.`
      : `Er wordt eerst een overboeking van ${esc(r.naam)} naar ${esc(rekening.naam)} geboekt (${euro(vrijSaldo(r, data))} vrij).`
  }
  openFormulier({
    titel: 'Storting toevoegen',
    ondertitel: `${doel.naam} · wordt gespaard op ${rekening.naam}.`,
    knop: 'Storting opslaan',
    velden: `
      ${veld('bron', 'Van rekening', `<select class="invoer" name="bron">${opties(bronnen.map((r) => ({ ...r, naam: r.id === rekening.id ? `${r.naam} (spaarrekening van dit doel)` : r.naam })), rekening.id, 'Kies een rekening')}</select>`,
        `<span data-bron-uitleg>${bronTekst(rekening.id)}</span>`)}
      ${veld('bedrag', 'Bedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9 text-lg" name="bedrag" inputmode="decimal" placeholder="0,00" value="${voorstel !== null ? String(voorstel).replace('.', ',') : ''}" /></div>`,
        p.perMaand !== null ? `Voorstel: ${euro(p.perMaand)}, je maandbedrag.` : voorstel !== null ? `Voorstel: ${euro(voorstel)}, wat nog ontbreekt.` : '')}
      ${veld('datum', 'Datum', `<input class="invoer" type="date" name="datum" max="${vandaag()}" value="${vandaag()}" />`)}`,
    bijOpenen: (form) => {
      // Uitleg onder de keuzelijst aanpassen aan de gekozen bronrekening
      form.querySelector('[name=bron]')!.addEventListener('change', () => {
        form.querySelector('[data-bron-uitleg]')!.innerHTML = bronTekst(Number(waarde(form, 'bron')))
      })
    },
    opslaan: async (form) => {
      wisFouten(form)
      const bron = v.keuze(waarde(form, 'bron'), 'de rekening waar het geld vandaan komt')
      const bedrag = v.bedrag(waarde(form, 'bedrag'))
      const dag = v.datumNietInToekomst(waarde(form, 'datum'))
      if (!bron.ok) toonFout(form, 'bron', bron.fout)
      if (!bedrag.ok) toonFout(form, 'bedrag', bedrag.fout)
      if (!dag.ok) toonFout(form, 'datum', dag.fout)
      if (!bron.ok || !bedrag.ok || !dag.ok) return false

      if (bron.waarde === rekening.id) {
        // Je kan niet meer reserveren dan er vrij op de rekening staat
        if (bedrag.waarde > vrij) {
          toonFout(form, 'bedrag', `Op ${rekening.naam} staat maar ${euro(vrij)} vrij. Kies een andere rekening om het geld van over te boeken.`)
          return false
        }
      } else {
        // Overboeking naar de spaarrekening: dezelfde controles als bij een gewone transactie (saldo, rechten, gereserveerd geld)
        const overboeking = {
          rekening_id: bron.waarde, naar_rekening_id: rekening.id, categorie_id: null, betaald_door: gebruiker.id,
          bedrag: bedrag.waarde, datum: dag.waarde, omschrijving: `Storting spaardoel ${doel.naam}`,
        }
        const controle = controleerTransactie(overboeking, data)
        if (!controle.ok) { toonFout(form, 'bedrag', controle.fout); return false }
        if (controle.waarde.length > 0) {
          const ja = await bevestig({ titel: 'Ben je zeker?', tekst: controle.waarde.map((w) => esc(w.tekst)).join('<br><br>'), knop: 'Toch storten' })
          if (!ja) return false
        }
        await opslag.voegToe('transacties', overboeking)
      }
      // De storting zelf: reserveert het bedrag op de spaarrekening
      await opslag.voegToe('spaardoel_stortingen', { spaardoel_id: doel.id, bedrag: bedrag.waarde, datum: dag.waarde })
      const na = spaardoelPlanning(doel, data)
      toast(na.status === 'gehaald' ? `Doel ${doel.naam} gehaald!` : `${euro(bedrag.waarde)} gestort voor ${doel.naam}`)
      teken()
      return true
    },
  })
}

// Startknop en eerste weergave
$('#nieuw-doel').addEventListener('click', () => formulier(null))
teken()

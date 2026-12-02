// Spaardoelen: doel met bedrag, deadline en rekening; stortingen toevoegen; voortgang en maandbedrag zien.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import type { Spaardoel } from '../models/types' // type van een spaardoel
import { opslag } from '../opslag/opslag' // toegang tot de data
import { magBewerken, rekeningenVan, rolOp, rond, spaardoelPlanning, vrijSaldo } from '../regels/berekeningen' // rechten, rekeningen, afronden, spaardoelplanning en vrij saldo
import { controleerTransactie } from '../regels/controle' // businessregels voor een transactie (voor de overboeking bij een storting)
import * as v from '../validatie/formulier' // validatie van formuliervelden
import { datum, esc, euro, euroRond, meervoud, procent } from '../ui/format' // opmaak van datums, tekst, bedragen en percentages
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { balk, doelBadge, doelKleur, leeg, opties } from '../ui/onderdelen' // herbruikbare stukjes HTML
import { toast, veilig } from '../ui/toast' // korte meldingen en veilig opslaan
import { bevestig, openFormulier, toonFout, veld, waarde, wisFouten } from '../ui/venster' // vensters, velden en foutmeldingen
import { vandaag } from '../regels/berekeningen' // datum van vandaag

const gebruiker = startPagina({ pagina: 'spaardoelen', hoofdactie: { label: 'Spaardoel toevoegen', actie: () => formulier(null) } }) // lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina

const mijnDoelen = () => data.spaardoelen.filter((s) => s.gebruiker_id === gebruiker.id).sort((a, b) => a.deadline.localeCompare(b.deadline)) // spaardoelen van de gebruiker, eerstvolgende deadline eerst
const spaarRekeningen = () => rekeningenVan(gebruiker.id, data).filter((r) => magBewerken(rolOp(r.id, gebruiker.id, data))) // rekeningen waarop de gebruiker mag schrijven (eigenaar of bewerker)

function teken(): void { // tekent de samenvatting en één grote kaart per spaardoel, met de lijst van stortingen
  const doelen = mijnDoelen().map((doel) => ({ doel, p: spaardoelPlanning(doel, data) })) // elk spaardoel met zijn planning
  const gespaard = doelen.reduce((s, d) => s + d.p.gespaard, 0) // totaal gespaard
  const doelTotaal = doelen.reduce((s, d) => s + d.doel.doelbedrag, 0) // som van alle doelbedragen
  const perMaand = doelen.reduce((s, d) => s + (d.p.perMaand ?? 0), 0) // totaal dat per maand nodig is voor alle lopende doelen

  $('#samenvatting').innerHTML = [ // drie samenvattende tegels, elk als [label, getal, tekst eronder]:
    ['Gespaard', euroRond(gespaard), doelTotaal > 0 ? `${procent((gespaard / doelTotaal) * 100)} van ${euroRond(doelTotaal)}` : '—'], // totaal gespaard en percentage
    ['Per maand nodig', euroRond(perMaand), 'voor alle lopende doelen'], // maandbedrag voor alle doelen samen
    ['Doelen', String(doelen.length), `${doelen.filter((d) => d.p.status === 'gehaald').length} gehaald`], // aantal doelen en hoeveel er gehaald zijn
  ].map(([label, getal, onder], i) => `
    <article class="kaart-klein md:p-6" data-reveal style="--d:${i}">
      <p class="label">${label}</p>
      <p class="mt-4 font-display text-3xl sm:text-4xl md:text-5xl">${getal}</p>
      <p class="mt-2 text-xs text-gedempt md:text-sm">${onder}</p>
    </article>`).join('') // per tegel een kaartje met label, groot getal en tekst eronder; --d = vertraging van de animatie

  $('#lijst').innerHTML = doelen.length === 0 // geen spaardoelen?
    ? leeg('Nog geen spaardoelen', 'Kies iets waarvoor je spaart, een bedrag en een deadline. Wij rekenen uit hoeveel je per maand opzij moet zetten.', { label: 'Spaardoel toevoegen', id: 'leeg-toevoegen' }) // dan een leeg scherm met een knop
    : doelen.map(({ doel, p }, i) => { // anders per spaardoel een kaart (stapelen tijdens het scrollen: stapel-kaart, --i = volgorde)
      const rekening = data.rekeningen.find((r) => r.id === doel.rekening_id) // de rekening van het spaardoel
      const stortingen = data.spaardoel_stortingen.filter((s) => s.spaardoel_id === doel.id).sort((a, b) => b.datum.localeCompare(a.datum)) // de stortingen, nieuwste eerst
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
      </article>` // grote kaart: volgnummer, statuslabel en rekening; de naam; een voortgangsbalk; gespaard / doel / deadline / nog nodig; rechts een vak met het maandbedrag (of 'Proficiat' / 'Deadline voorbij') en de knop Storting toevoegen (uitgeschakeld als gehaald); onderaan een uitklapbare lijst met de stortingen en de knoppen Wijzigen en Verwijderen
    }).join('') // de kaarten aan elkaar plakken
  document.querySelector('#leeg-toevoegen')?.addEventListener('click', () => formulier(null)) // knop in het lege scherm opent het formulier
  tekenIconen() // iconen in de nieuwe HTML tekenen
  activeerAnimaties() // animaties starten
} // einde teken

$('#lijst').addEventListener('click', async (e) => { // één klikhandler voor alle kaarten: wijzigen, storting toevoegen of verwijderen
  const doel = e.target as HTMLElement // het aangeklikte element
  const knop = doel.closest<HTMLElement>('[data-wijzig], [data-verwijder], [data-storting]') // de aangeklikte knop, of null
  if (!knop) return // niet op een knop geklikt: niets doen
  e.preventDefault() // knoppen in <summary> mogen de details niet openklappen
  const s = opslag.zoek('spaardoelen', Number(knop.dataset.wijzig ?? knop.dataset.verwijder ?? knop.dataset.storting)) // het spaardoel van de knop opzoeken
  if (!s) return // niet gevonden: niets doen
  if (knop.dataset.wijzig) formulier(s) // Wijzigen: formulier openen
  if (knop.dataset.storting) storting(s) // Storting toevoegen: stortingsformulier openen
  if (knop.dataset.verwijder) { // Verwijderen:
    const aantal = data.spaardoel_stortingen.filter((x) => x.spaardoel_id === s.id).length // aantal stortingen dat mee verdwijnt
    const ja = await bevestig({ // om bevestiging vragen:
      titel: 'Spaardoel verwijderen?', // titel
      tekst: `<strong class="text-tekst">${esc(s.naam)}</strong> en ${meervoud(aantal, 'storting', 'stortingen')} worden verwijderd. Het geld blijft op je rekening staan, maar is niet meer gereserveerd.`, // uitleg
      knop: 'Verwijderen', // tekst op de knop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (!ja) return // geannuleerd
    if (!(await veilig(() => opslag.verwijder('spaardoelen', s.id)))) return // verwijderen; mislukt: stoppen
    toast('Spaardoel verwijderd') // melding
    teken() // pagina opnieuw tekenen
  } // einde if
}) // einde klik-handler

function formulier(bestaand: Spaardoel | null): void { // formulier om een spaardoel toe te voegen (bestaand = null) of te wijzigen
  const rekeningen = spaarRekeningen() // rekeningen waarop gespaard kan worden
  const standaard = bestaand?.rekening_id ?? rekeningen.find((r) => r.type === 'spaar')?.id ?? rekeningen[0]?.id ?? null // standaardrekening: de huidige, anders de eerste spaarrekening, anders de eerste rekening
  openFormulier({ // venster met formulier openen:
    titel: bestaand ? 'Spaardoel wijzigen' : 'Nieuw spaardoel', // titel
    ondertitel: 'Wij berekenen hoeveel je per maand moet sparen om je deadline te halen.', // uitleg onder de titel
    knop: bestaand ? 'Wijziging opslaan' : 'Spaardoel opslaan', // tekst op de opslaanknop
    velden: `
      ${veld('naam', 'Waarvoor spaar je?', `<input class="invoer" name="naam" maxlength="100" placeholder="bv. Rijbewijs" value="${esc(bestaand?.naam ?? '')}" />`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('doelbedrag', 'Doelbedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9" name="doelbedrag" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.doelbedrag).replace('.', ',') : ''}" /></div>`)}
        ${veld('deadline', 'Deadline', `<input class="invoer" type="date" name="deadline" min="${vandaag()}" value="${bestaand?.deadline ?? ''}" />`)}
      </div>
      ${veld('rekening', 'Op welke rekening spaar je?', `<select class="invoer" name="rekening">${opties(rekeningen, standaard, 'Kies een rekening')}</select>`,
        'Stortingen reserveren een deel van het saldo van deze rekening.')}
      <p id="plan" class="hidden rounded-xl border border-rand bg-achtergrond px-4 py-3 text-sm"></p>`, // velden: naam, doelbedrag met €-teken en deadline (niet vóór vandaag) naast elkaar, de rekening met een hint, en een (verborgen) vak #plan voor de live berekening
    bijOpenen: (form) => { // na het openen:
      const plan = form.querySelector<HTMLElement>('#plan')! // het vak voor de live berekening
      const toon = () => { // live berekening van het maandbedrag zodra doelbedrag en deadline geldig zijn
        const b = v.bedrag(waarde(form, 'doelbedrag')) // doelbedrag valideren
        const d = v.deadlineInToekomst(waarde(form, 'deadline')) // deadline valideren
        if (!b.ok || !d.ok) { plan.hidden = true; return } // een van beide ongeldig: vak verbergen
        const proef = { ...(bestaand ?? { id: -1, gebruiker_id: gebruiker.id, rekening_id: 0, naam: '', aangemaakt_op: '' }), doelbedrag: b.waarde, deadline: d.waarde } // tijdelijk spaardoel met de ingevulde waarden (nieuw: id -1, dus nog geen stortingen)
        const p = spaardoelPlanning(proef, data) // planning van dat tijdelijke doel
        plan.hidden = false // vak tonen
        plan.innerHTML = p.perMaand !== null // is er nog een maandbedrag nodig?
          ? `Spaar <strong class="text-amber">${euro(p.perMaand)}</strong> per maand, ${meervoud(p.resterendeMaanden!, 'maand', 'maanden')} lang.` // ja: bedrag per maand en hoeveel maanden
          : 'Met de huidige stortingen is dit doel al gehaald.' // nee: het doel is al gehaald
      } // einde toon
      form.addEventListener('input', toon) // bij elke invoer opnieuw berekenen
      toon() // meteen een eerste keer (bij wijzigen zijn de velden al ingevuld)
    }, // einde bijOpenen
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const naam = v.verplichteTekst(waarde(form, 'naam'), 'waarvoor je spaart') // naam valideren
      const bedrag = v.bedrag(waarde(form, 'doelbedrag'), 'een doelbedrag') // doelbedrag valideren
      const deadline = bestaand && waarde(form, 'deadline') === bestaand.deadline // bij wijzigen met ongewijzigde deadline:
        ? v.datumNietInToekomst(bestaand.deadline).ok ? { ok: true as const, waarde: bestaand.deadline } : v.deadlineInToekomst(waarde(form, 'deadline')) // een al verstreken deadline mag blijven staan (doel met achterstand)
        : v.deadlineInToekomst(waarde(form, 'deadline')) // anders moet de deadline in de toekomst liggen
      const rekening = v.keuze(waarde(form, 'rekening'), 'een rekening') // rekening valideren
      if (!naam.ok) toonFout(form, 'naam', naam.fout) // elke fout bij het juiste veld tonen ...
      if (!bedrag.ok) toonFout(form, 'doelbedrag', bedrag.fout) // ...
      if (!deadline.ok) toonFout(form, 'deadline', deadline.fout) // ...
      if (!rekening.ok) toonFout(form, 'rekening', rekening.fout) // ...
      if (!naam.ok || !bedrag.ok || !deadline.ok || !rekening.ok) return false // een fout gevonden: venster blijft open

      const rij = { naam: naam.waarde, doelbedrag: bedrag.waarde, deadline: deadline.waarde, rekening_id: rekening.waarde } // de velden die opgeslagen worden
      if (bestaand) { await opslag.wijzig('spaardoelen', bestaand.id, rij); toast('Spaardoel gewijzigd') } // wijzigen + melding
      else { await opslag.voegToe('spaardoelen', { ...rij, gebruiker_id: gebruiker.id, aangemaakt_op: new Date().toISOString() }); toast('Spaardoel toegevoegd') } // nieuw doel: ook de eigenaar en de aanmaakdatum erbij + melding
      teken() // pagina opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde formulier

function storting(doel: Spaardoel): void { // formulier om geld aan een spaardoel toe te wijzen, eventueel met een overboeking vanaf een andere rekening
  const rekening = data.rekeningen.find((r) => r.id === doel.rekening_id)! // de rekening waarop het doel gespaard wordt
  const p = spaardoelPlanning(doel, data) // huidige planning van het doel
  const vrij = vrijSaldo(rekening, data) // vrij saldo op die rekening
  const voorstel = p.perMaand ?? (p.status === 'achterstand' ? rond(doel.doelbedrag - p.gespaard) : null) // voorgesteld bedrag: het maandbedrag, of bij achterstand alles wat nog ontbreekt
  const bronnen = spaarRekeningen() // van welke rekening komt het geld? de spaarrekening zelf (alleen reserveren) of een andere (overboeking + storting)
  const bronTekst = (id: number): string => { // uitleg bij de gekozen bronrekening
    const r = bronnen.find((x) => x.id === id) // de gekozen rekening
    if (!r) return '' // niets gekozen: geen uitleg
    return r.id === rekening.id // is het de rekening van het doel zelf?
      ? `Het geld staat al op ${esc(r.naam)} (${euro(vrij)} vrij) en wordt gereserveerd.` // ja: het geld wordt alleen gereserveerd
      : `Er wordt eerst een overboeking van ${esc(r.naam)} naar ${esc(rekening.naam)} geboekt (${euro(vrijSaldo(r, data))} vrij).` // nee: eerst een overboeking
  } // einde bronTekst
  openFormulier({ // venster met formulier openen:
    titel: 'Storting toevoegen', // titel
    ondertitel: `${doel.naam} · wordt gespaard op ${rekening.naam}.`, // naam van het doel en de rekening
    knop: 'Storting opslaan', // tekst op de opslaanknop
    velden: `
      ${veld('bron', 'Van rekening', `<select class="invoer" name="bron">${opties(bronnen.map((r) => ({ ...r, naam: r.id === rekening.id ? `${r.naam} (spaarrekening van dit doel)` : r.naam })), rekening.id, 'Kies een rekening')}</select>`,
        `<span data-bron-uitleg>${bronTekst(rekening.id)}</span>`)}
      ${veld('bedrag', 'Bedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9 text-lg" name="bedrag" inputmode="decimal" placeholder="0,00" value="${voorstel !== null ? String(voorstel).replace('.', ',') : ''}" /></div>`,
        p.perMaand !== null ? `Voorstel: ${euro(p.perMaand)}, je maandbedrag.` : voorstel !== null ? `Voorstel: ${euro(voorstel)}, wat nog ontbreekt.` : '')}
      ${veld('datum', 'Datum', `<input class="invoer" type="date" name="datum" max="${vandaag()}" value="${vandaag()}" />`)}`, // velden: bronrekening (de eigen spaarrekening staat vooraf gekozen en is gemarkeerd) met uitleg, bedrag met het voorstel ingevuld en als hint, en de datum (standaard vandaag, niet in de toekomst)
    bijOpenen: (form) => { // na het openen:
      form.querySelector('[name=bron]')!.addEventListener('change', () => { // bij een andere bronrekening:
        form.querySelector('[data-bron-uitleg]')!.innerHTML = bronTekst(Number(waarde(form, 'bron'))) // de uitleg onder de keuzelijst aanpassen
      }) // einde change-handler
    }, // einde bijOpenen
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const bron = v.keuze(waarde(form, 'bron'), 'de rekening waar het geld vandaan komt') // bronrekening valideren
      const bedrag = v.bedrag(waarde(form, 'bedrag')) // bedrag valideren
      const dag = v.datumNietInToekomst(waarde(form, 'datum')) // datum valideren
      if (!bron.ok) toonFout(form, 'bron', bron.fout) // elke fout bij het juiste veld tonen ...
      if (!bedrag.ok) toonFout(form, 'bedrag', bedrag.fout) // ...
      if (!dag.ok) toonFout(form, 'datum', dag.fout) // ...
      if (!bron.ok || !bedrag.ok || !dag.ok) return false // een fout gevonden: venster blijft open

      if (bron.waarde === rekening.id) { // geld komt van de spaarrekening zelf:
        if (bedrag.waarde > vrij) { // je kan niet meer reserveren dan er vrij op de rekening staat
          toonFout(form, 'bedrag', `Op ${rekening.naam} staat maar ${euro(vrij)} vrij. Kies een andere rekening om het geld van over te boeken.`) // fout bij het bedrag
          return false // venster blijft open
        } // einde if
      } else { // geld komt van een andere rekening:
        const overboeking = { // overboeking naar de spaarrekening:
          rekening_id: bron.waarde, naar_rekening_id: rekening.id, categorie_id: null, betaald_door: gebruiker.id, // van de bron naar de spaarrekening, zonder categorie, door de gebruiker
          bedrag: bedrag.waarde, datum: dag.waarde, omschrijving: `Storting spaardoel ${doel.naam}`, // bedrag, datum en omschrijving
        } // einde overboeking
        const controle = controleerTransactie(overboeking, data) // dezelfde controles als bij een gewone transactie (saldo, rechten, gereserveerd geld)
        if (!controle.ok) { toonFout(form, 'bedrag', controle.fout); return false } // geweigerd: fout bij het bedrag, venster blijft open
        if (controle.waarde.length > 0) { // waarschuwingen?
          const ja = await bevestig({ titel: 'Ben je zeker?', tekst: controle.waarde.map((w) => esc(w.tekst)).join('<br><br>'), knop: 'Toch storten' }) // om bevestiging vragen met alle waarschuwingen
          if (!ja) return false // geannuleerd: venster blijft open
        } // einde if
        await opslag.voegToe('transacties', overboeking) // de overboeking opslaan
      } // einde if/else
      await opslag.voegToe('spaardoel_stortingen', { spaardoel_id: doel.id, bedrag: bedrag.waarde, datum: dag.waarde }) // de storting zelf: reserveert het bedrag op de spaarrekening
      const na = spaardoelPlanning(doel, data) // planning na de storting
      toast(na.status === 'gehaald' ? `Doel ${doel.naam} gehaald!` : `${euro(bedrag.waarde)} gestort voor ${doel.naam}`) // melding: gehaald, of hoeveel er gestort is
      teken() // pagina opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde storting

$('#nieuw-doel').addEventListener('click', () => formulier(null)) // knop 'Spaardoel toevoegen' bovenaan opent het formulier
teken() // eerste weergave van de pagina

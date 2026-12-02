// Transacties: toevoegen, bekijken, wijzigen, verwijderen, zoeken en filteren.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import type { Transactie, TransactieSoort } from '../models/types' // types van een transactie en van de soort
import { opslag } from '../opslag/opslag' // toegang tot de data
import { // berekeningen:
  actieveCategorieenVan, categorieenVan, magBewerken, maandVan, rekeningenVan, rolOp, rond, saldo, soortVan, vandaag, // categorieën, rechten, maand, rekeningen, rol, afronden, saldo, soort en vandaag
} from '../regels/berekeningen' // uit het bestand met de berekeningen
import { controleerTransactie, controleerVerwijderTransactie, type NieuweTransactie } from '../regels/controle' // businessregels bij opslaan en verwijderen
import * as v from '../validatie/formulier' // validatie van formuliervelden
import { datum, esc, euro, maandNaam, meervoud } from '../ui/format' // opmaak van datums, tekst, bedragen en maanden
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { leeg, opties } from '../ui/onderdelen' // leeg scherm en <option>-lijsten
import { toast, veilig } from '../ui/toast' // korte meldingen en veilig opslaan
import { bevestig, openFormulier, toonFormulierFout, toonFout, veld, waarde, wisFouten } from '../ui/venster' // vensters, velden en foutmeldingen

const gebruiker = startPagina({ pagina: 'transacties', hoofdactie: { label: 'Transactie toevoegen', actie: () => formulier(null) } }) // lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina

const mijnRekeningen = () => rekeningenVan(gebruiker.id, data) // rekeningen die de gebruiker mag zien
const bewerkbareRekeningen = () => mijnRekeningen().filter((r) => magBewerken(rolOp(r.id, gebruiker.id, data))) // rekeningen waarop de gebruiker mag schrijven
const naam = <T extends { id: number; naam: string }>(lijst: readonly T[], id: number | null) => lijst.find((x) => x.id === id)?.naam ?? '—' // naam van een rij (rekening, categorie, gebruiker) op id, of '—' als die niet bestaat

// ---------- Filters ----------
interface Filters { zoek: string; type: string; rekening: string; categorie: string; van: string; tot: string } // waarden uit het filterformulier; een lege tekst betekent: niet filteren
const filterForm = $<HTMLFormElement>('#filters') // het filterformulier
const params = new URLSearchParams(location.search) // de parameters uit de URL

function vulFilterKeuzes(): void { // vult de filterlijsten en neemt de filters over uit de URL (bv. vanuit Budgetten of Rekeningen)
  const rek = filterForm.elements.namedItem('rekening') as HTMLSelectElement // keuzelijst rekening
  const cat = filterForm.elements.namedItem('categorie') as HTMLSelectElement // keuzelijst categorie
  rek.innerHTML = opties(mijnRekeningen(), Number(params.get('rekening')) || null, 'Alle rekeningen') // rekeningen invullen; de rekening uit de URL is vooraf gekozen
  cat.innerHTML = opties(categorieenVan(gebruiker.id, data), Number(params.get('categorie')) || null, 'Alle categorieën') // categorieën invullen; de categorie uit de URL is vooraf gekozen
  for (const sleutel of ['zoek', 'type', 'van', 'tot'] as const) { // de andere filtervelden:
    const el = filterForm.elements.namedItem(sleutel) as HTMLInputElement // het veld
    el.value = params.get(sleutel) ?? '' // waarde uit de URL, of leeg
  } // einde for
} // einde vulFilterKeuzes

const leesFilters = (): Filters => { // leest de huidige waarden van het filterformulier
  const f = new FormData(filterForm) // alle velden van het formulier
  const get = (k: string) => String(f.get(k) ?? '') // waarde van één veld als tekst
  return { zoek: get('zoek').trim(), type: get('type'), rekening: get('rekening'), categorie: get('categorie'), van: get('van'), tot: get('tot') } // alle filters samen (zoektekst zonder spaties rond)
} // einde leesFilters

function gefilterd(f: Filters): Transactie[] { // transacties op rekeningen van de gebruiker die aan alle filters voldoen, nieuwste eerst
  const toegang = new Set(mijnRekeningen().map((r) => r.id)) // id's van de rekeningen van de gebruiker
  const zoek = f.zoek.toLowerCase() // zoektekst in kleine letters (hoofdletters maken niet uit)
  return data.transacties // alle transacties:
    .filter((t) => toegang.has(t.rekening_id) || (t.naar_rekening_id !== null && toegang.has(t.naar_rekening_id))) // alleen van of naar een rekening van de gebruiker
    .filter((t) => !zoek || t.omschrijving.toLowerCase().includes(zoek)) // omschrijving bevat de zoektekst
    .filter((t) => !f.type || soortVan(t, data) === f.type) // gekozen soort
    .filter((t) => !f.rekening || t.rekening_id === Number(f.rekening) || t.naar_rekening_id === Number(f.rekening)) // gekozen rekening (van of naar)
    .filter((t) => !f.categorie || t.categorie_id === Number(f.categorie)) // gekozen categorie
    .filter((t) => !f.van || t.datum >= f.van) // vanaf de begindatum
    .filter((t) => !f.tot || t.datum <= f.tot) // tot en met de einddatum
    .sort((a, b) => b.datum.localeCompare(a.datum) || b.id - a.id) // nieuwste datum eerst; bij dezelfde datum de laatst toegevoegde eerst
} // einde gefilterd

function tekenChips(f: Filters): void { // actieve filters als labels met een kruisje + "Alle filters wissen"
  const TYPE: Record<string, string> = { uitgave: 'Uitgaven', inkomst: 'Inkomsten', overboeking: 'Overboekingen' } // leesbare naam per soort
  const chips: [keyof Filters, string][] = [] // lijst van [filternaam, tekst op het label]
  if (f.zoek) chips.push(['zoek', `“${f.zoek}”`]) // zoektekst tussen aanhalingstekens
  if (f.type) chips.push(['type', TYPE[f.type]]) // gekozen soort
  if (f.rekening) chips.push(['rekening', naam(data.rekeningen, Number(f.rekening))]) // naam van de gekozen rekening
  if (f.categorie) chips.push(['categorie', naam(data.categorieen, Number(f.categorie))]) // naam van de gekozen categorie
  if (f.van) chips.push(['van', `Vanaf ${datum(f.van)}`]) // begindatum
  if (f.tot) chips.push(['tot', `Tot ${datum(f.tot)}`]) // einddatum
  $('#actieve-filters').innerHTML = chips.length === 0 ? '' : `
    <span class="label mr-1">Gefilterd op</span>
    ${chips.map(([k, tekst]) => `<span class="chip">${esc(tekst)}<button type="button" data-wis="${k}" aria-label="Filter ${esc(tekst)} wissen">${icoon('x')}</button></span>`).join('')}
    <button type="button" class="ml-1 text-sm text-amber underline-offset-4 hover:underline" data-wis-alles>Alle filters wissen</button>` // geen filters: leeg; anders 'Gefilterd op', per filter een label met kruisje (data-wis = welk filter) en een knop 'Alle filters wissen'
} // einde tekenChips

$('#actieve-filters').addEventListener('click', (e) => { // klik op een kruisje wist één filter; 'Alle filters wissen' zet het formulier terug
  const doel = e.target as HTMLElement // het aangeklikte element
  const enkel = doel.closest<HTMLElement>('[data-wis]') // het kruisje van één filter, of null
  if (enkel) (filterForm.elements.namedItem(enkel.dataset.wis!) as HTMLInputElement).value = '' // dat filterveld leegmaken
  else if (doel.closest('[data-wis-alles]')) filterForm.reset() // of alle filters terugzetten
  else return // ergens anders geklikt: niets doen
  teken() // lijst opnieuw tekenen
}) // einde klik-handler
filterForm.addEventListener('input', () => teken()) // filters werken meteen tijdens het typen
filterForm.addEventListener('submit', (e) => e.preventDefault()) // Enter mag de pagina niet herladen

// ---------- Lijst ----------
const SOORT: Record<TransactieSoort, { teken: string; kleur: string; icoon: string }> = { // teken (+/−), kleur en icoon per soort transactie
  inkomst: { teken: '+', kleur: 'text-ok', icoon: 'arrow-down-left' }, // inkomst: groen, met plus
  uitgave: { teken: '−', kleur: 'text-tekst', icoon: 'arrow-up-right' }, // uitgave: gewone tekstkleur, met min
  overboeking: { teken: '', kleur: 'text-gedempt', icoon: 'arrow-left-right' }, // overboeking: gedempt, zonder teken
} // einde SOORT

function rij(t: Transactie): string { // HTML voor één transactie: inklapbare rij met details en (indien toegelaten) knoppen
  const soort = soortVan(t, data) // inkomst, uitgave of overboeking
  const categorie = data.categorieen.find((c) => c.id === t.categorie_id) // de categorie (undefined bij een overboeking)
  const mag = magBewerken(rolOp(t.rekening_id, gebruiker.id, data)) // mag de gebruiker deze transactie wijzigen?
  const sub = soort === 'overboeking' // tweede regel onder de omschrijving:
    ? `${esc(naam(data.rekeningen, t.rekening_id))} → ${esc(naam(data.rekeningen, t.naar_rekening_id))}` // overboeking: van-rekening → naar-rekening
    : `${esc(categorie?.naam ?? '')} · ${esc(naam(data.rekeningen, t.rekening_id))}` // anders: categorie · rekening
  return `
    <details class="rij">
      <summary>
        <span class="relative grid size-10 shrink-0 place-items-center rounded-full bg-kaart-hoog [&_svg]:size-4 ${SOORT[soort].kleur}">
          ${icoon(SOORT[soort].icoon)}
          ${categorie ? `<span class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-kaart" style="background:${categorie.kleur}"></span>` : ''}
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">${esc(t.omschrijving || '(geen omschrijving)')}</span>
          <span class="block truncate text-xs text-gedempt">${sub}</span>
        </span>
        <span class="hidden text-sm text-gedempt sm:block">${datum(t.datum)}</span>
        <span class="w-24 text-right font-semibold tabular-nums ${SOORT[soort].kleur}">${SOORT[soort].teken}${euro(t.bedrag)}</span>
        <i data-lucide="chevron-down" class="pijl"></i>
      </summary>
      <div class="rij-detail">
        <dl class="grid grid-cols-2 gap-4 rounded-2xl bg-achtergrond p-4 text-sm md:grid-cols-4">
          <div><dt class="label">Datum</dt><dd class="mt-1">${datum(t.datum)}</dd></div>
          <div><dt class="label">${soort === 'overboeking' ? 'Van' : 'Rekening'}</dt><dd class="mt-1">${esc(naam(data.rekeningen, t.rekening_id))}</dd></div>
          <div><dt class="label">${soort === 'overboeking' ? 'Naar' : 'Categorie'}</dt><dd class="mt-1">${esc(soort === 'overboeking' ? naam(data.rekeningen, t.naar_rekening_id) : categorie?.naam ?? '')}</dd></div>
          <div><dt class="label">Betaald door</dt><dd class="mt-1">${esc(naam(data.gebruikers, t.betaald_door))}</dd></div>
        </dl>
        ${mag ? `
        <div class="flex flex-wrap gap-2">
          <button type="button" class="knop-rand" data-wijzig="${t.id}">${icoon('pencil')}Wijzigen</button>
          <button type="button" class="knop-gevaar" data-verwijder="${t.id}">${icoon('trash-2')}Verwijderen</button>
        </div>` : `<p class="text-sm text-gedempt">Je hebt alleen leesrechten op deze rekening.</p>`}
      </div>
    </details>` // <details>: de zichtbare rij (<summary>) toont het icoon van de soort met een kleurstip van de categorie, de omschrijving en de tweede regel, de datum (niet op gsm), het bedrag met + of − en een pijltje; uitgeklapt verschijnen datum, rekening, categorie of doelrekening en betaler, plus de knoppen Wijzigen en Verwijderen (of de melding dat je alleen leesrechten hebt)
} // einde rij

function teken(): void { // past de filters toe, werkt de URL en de totalen bij en tekent de lijst
  const f = leesFilters() // huidige filters
  const lijst = gefilterd(f) // transacties die eraan voldoen
  tekenChips(f) // labels van de actieve filters tekenen
  history.replaceState(null, '', `?${new URLSearchParams(Object.entries(f).filter(([, w]) => w !== ''))}`) // filters in de URL bewaren (alleen de ingevulde), zodat herladen of een link dezelfde lijst toont

  const inkomsten = rond(lijst.filter((t) => soortVan(t, data) === 'inkomst').reduce((s, t) => s + t.bedrag, 0)) // som van de inkomsten in de lijst
  const uitgaven = rond(lijst.filter((t) => soortVan(t, data) === 'uitgave').reduce((s, t) => s + t.bedrag, 0)) // som van de uitgaven in de lijst
  $('#aantal').textContent = `${meervoud(lijst.length, 'transactie', 'transacties')}` // aantal transacties tonen
  $('#som').innerHTML = `<span class="text-ok">+${euro(inkomsten)}</span> <span class="mx-2 text-rand-licht">/</span> <span>−${euro(uitgaven)}</span>` // totalen tonen: +inkomsten / −uitgaven

  if (lijst.length === 0) { // niets gevonden?
    $('#lijst').innerHTML = leeg('Niets gevonden', 'Geen transacties die aan je filters voldoen. Pas de filters aan of wis ze.') // leeg scherm met uitleg
  } else { // wel transacties:
    const groepen = new Map<string, Transactie[]>() // gegroepeerd per maand: { 'YYYY-MM': transacties }
    for (const t of lijst) groepen.set(maandVan(t.datum), [...(groepen.get(maandVan(t.datum)) ?? []), t]) // elke transactie bij haar maand zetten (de volgorde blijft nieuwste eerst)
    $('#lijst').innerHTML = [...groepen].map(([m, rijen]) => `
      <section data-reveal>
        <h2 class="sticky top-0 z-10 bg-kaart/95 px-2 pt-5 pb-2 font-sans text-xs font-semibold tracking-[0.2em] text-gedempt backdrop-blur sm:px-4">${maandNaam(m)}</h2>
        ${rijen.map(rij).join('')}
      </section>`).join('') // per maand een <section> met de maandnaam als kop die bovenaan blijft plakken tijdens het scrollen, en daaronder de rijen
  } // einde if/else
  tekenIconen($('#lijst')) // iconen in de lijst tekenen
  tekenIconen($('#actieve-filters')) // iconen in de filterlabels tekenen
  activeerAnimaties() // hele pagina: anders blijven de kop en de filters (ook data-reveal) onzichtbaar
} // einde teken

$('#lijst').addEventListener('click', async (e) => { // één klikhandler voor alle rijen: wijzigen of verwijderen
  const doel = e.target as HTMLElement // het aangeklikte element
  const wijzig = doel.closest<HTMLElement>('[data-wijzig]') // Wijzigen-knop, of null
  const verwijder = doel.closest<HTMLElement>('[data-verwijder]') // Verwijderen-knop, of null
  if (wijzig) formulier(opslag.zoek('transacties', Number(wijzig.dataset.wijzig)) ?? null) // Wijzigen: formulier openen met die transactie
  if (verwijder) { // Verwijderen:
    const t = opslag.zoek('transacties', Number(verwijder.dataset.verwijder)) // de transactie opzoeken
    if (!t) return // niet gevonden: niets doen
    const controle = controleerVerwijderTransactie(t.id, data) // saldobewaking: een inkomst of inkomende overboeking verwijderen verlaagt het saldo
    if (!controle.ok) { toast(controle.fout, 'fout'); return } // saldo zou onder nul gaan: fout tonen en stoppen
    const waarschuwing = controle.waarde.map((w) => `<br><br><strong class="text-opgelet">${esc(w.tekst)}</strong>`).join('') // eventuele waarschuwingen als extra tekst
    const ja = await bevestig({ // om bevestiging vragen:
      titel: 'Transactie verwijderen?', // titel
      tekst: `“${esc(t.omschrijving)}” van ${euro(t.bedrag)} op ${datum(t.datum)} wordt definitief verwijderd.${waarschuwing}`, // uitleg met omschrijving, bedrag en datum, plus de waarschuwingen
      knop: 'Verwijderen', // tekst op de knop
      gevaarlijk: true, // rode knop
    }) // einde bevestig
    if (!ja) return // geannuleerd
    if (!(await veilig(() => opslag.verwijder('transacties', t.id)))) return // verwijderen; mislukt: stoppen
    toast('Transactie verwijderd') // melding
    teken() // lijst opnieuw tekenen
  } // einde if
}) // einde klik-handler

// ---------- Formulier: toevoegen en wijzigen ----------
function formulier(bestaand: Transactie | null): void { // formulier om een transactie toe te voegen (bestaand = null) of te wijzigen
  const rekeningen = bewerkbareRekeningen() // rekeningen waarop de gebruiker mag schrijven
  if (rekeningen.length === 0) { // geen enkele?
    toast('Je hebt nog geen rekening waarop je transacties mag toevoegen.', 'fout') // dan een foutmelding
    return // en geen formulier openen
  } // einde if
  const betaler = bestaand?.betaald_door ?? gebruiker.id // bij wijzigen blijft de oorspronkelijke betaler, anders de aangemelde gebruiker
  const soort: TransactieSoort = bestaand ? soortVan(bestaand, data) : 'uitgave' // beginsoort: die van de transactie, of standaard uitgave
  const segment = (['uitgave', 'inkomst', 'overboeking'] as const).map((s) => `
    <label><input type="radio" name="soort" value="${s}" ${s === soort ? 'checked' : ''} />${s === 'uitgave' ? 'Uitgave' : s === 'inkomst' ? 'Inkomst' : 'Overboeking'}</label>`).join('') // drie keuzerondjes voor de soort; de beginsoort is aangevinkt

  openFormulier({ // venster met formulier openen:
    titel: bestaand ? 'Transactie wijzigen' : 'Nieuwe transactie', // titel
    ondertitel: bestaand ? undefined : 'Velden met een fout kleuren rood, met uitleg eronder.', // uitleg, alleen bij een nieuwe transactie
    knop: bestaand ? 'Wijziging opslaan' : 'Transactie opslaan', // tekst op de opslaanknop
    velden: `
      <div class="segment" role="radiogroup" aria-label="Soort transactie">${segment}</div>
      ${veld('bedrag', 'Bedrag', `<div class="relative"><span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-gedempt">€</span><input class="invoer pl-9 text-lg" name="bedrag" inputmode="decimal" placeholder="0,00" value="${bestaand ? String(bestaand.bedrag).replace('.', ',') : ''}" /></div>`)}
      ${veld('omschrijving', 'Omschrijving', `<input class="invoer" name="omschrijving" maxlength="200" placeholder="bv. Colruyt weekboodschappen" value="${esc(bestaand?.omschrijving ?? '')}" />`)}
      <div class="grid gap-5 sm:grid-cols-2">
        ${veld('datum', 'Datum', `<input class="invoer" type="date" name="datum" max="${vandaag()}" value="${bestaand?.datum ?? vandaag()}" />`)}
        ${veld('rekening', 'Rekening', `<select class="invoer" name="rekening">${opties(rekeningen, bestaand?.rekening_id ?? rekeningen[0].id, 'Kies een rekening')}</select>`)}
      </div>
      <div data-alleen="categorie">${veld('categorie', 'Categorie', '<select class="invoer" name="categorie"></select>')}</div>
      <div data-alleen="overboeking">${veld('naar', 'Naar rekening', '<select class="invoer" name="naar"></select>')}</div>
      <div id="voorvertoning" class="flex flex-col gap-2" aria-live="polite"></div>`, // velden: soort, bedrag met €-teken, omschrijving (max. 200 tekens), datum (niet in de toekomst) en rekening naast elkaar, een categorie (bij inkomst/uitgave) of doelrekening (bij overboeking) die bijOpenen vult, en een vak voor de live voorvertoning (aria-live: schermlezers lezen wijzigingen voor)
    bijOpenen: (form) => { // na het openen:
      const vulKeuzes = () => { // toont categorie óf doelrekening afhankelijk van de soort, en vult de keuzelijsten opnieuw
        const s = waarde(form, 'soort') as TransactieSoort // gekozen soort
        const isOver = s === 'overboeking' // is het een overboeking?
        form.querySelector<HTMLElement>('[data-alleen="categorie"]')!.hidden = isOver // categorie verbergen bij een overboeking
        form.querySelector<HTMLElement>('[data-alleen="overboeking"]')!.hidden = !isOver // doelrekening alleen tonen bij een overboeking
        const cat = form.querySelector<HTMLSelectElement>('[name=categorie]')! // de keuzelijst categorie
        const vorige = Number(cat.value) || bestaand?.categorie_id || null // de categorie die al gekozen was (om ze te behouden)
        cat.innerHTML = opties(actieveCategorieenVan(betaler, data, bestaand?.categorie_id ?? null).filter((c) => c.type === s), vorige, 'Kies een categorie') // alleen actieve categorieën van de gekozen soort
        const naar = form.querySelector<HTMLSelectElement>('[name=naar]')! // de keuzelijst doelrekening
        const van = Number(waarde(form, 'rekening')) // de gekozen van-rekening
        naar.innerHTML = opties(rekeningen.filter((r) => r.id !== van), Number(naar.value) || bestaand?.naar_rekening_id || null, 'Kies een rekening') // alle bewerkbare rekeningen behalve de van-rekening
      } // einde vulKeuzes
      vulKeuzes() // meteen een eerste keer vullen
      form.addEventListener('change', (e) => { // bij een wijziging in het formulier:
        if ((e.target as HTMLElement).matches('[name=soort], [name=rekening]')) vulKeuzes() // andere soort of rekening: keuzelijsten opnieuw vullen
      }) // einde change-handler
      form.addEventListener('input', () => { delete form.dataset.bevestigd; voorvertoning(form, bestaand, betaler) }) // waarschuwen vóór het gebeurt: live voorvertoning tijdens het invullen
      form.addEventListener('change', () => voorvertoning(form, bestaand, betaler)) // ook bij keuzelijsten en datumvelden
      voorvertoning(form, bestaand, betaler) // meteen een eerste keer
    }, // einde bijOpenen
    opslaan: async (form) => { // wordt opgeroepen bij opslaan:
      wisFouten(form) // oude foutmeldingen weghalen
      const resultaat = leesTransactie(form, betaler, true) // formulier lezen en valideren, met foutmeldingen bij de velden
      if (!resultaat) return false // een fout gevonden: venster blijft open
      const controle = controleerTransactie(resultaat, data, bestaand?.id ?? null) // businessregels controleren
      if (!controle.ok) { toonFormulierFout(form, controle.fout); return false } // fout = niet opslaan: melding onderaan het formulier
      if (controle.waarde.length > 0 && form.dataset.bevestigd !== '1') { // waarschuwingen? eerst bevestigen
        const ja = await bevestig({ // bevestigingsvenster:
          titel: 'Ben je zeker?', // titel
          tekst: controle.waarde.map((w) => esc(w.tekst)).join('<br><br>'), // alle waarschuwingen onder elkaar
          knop: 'Toch opslaan', // tekst op de knop
        }) // einde bevestig
        if (!ja) return false // geannuleerd: venster blijft open
      } // einde if
      if (bestaand) { // wijzigen:
        await opslag.wijzig('transacties', bestaand.id, resultaat) // in de database bijwerken
        toast('Transactie gewijzigd') // melding
      } else { // toevoegen:
        await opslag.voegToe('transacties', resultaat) // in de database toevoegen
        toast('Transactie toegevoegd') // melding
      } // einde if/else
      teken() // lijst opnieuw tekenen
      return true // gelukt: venster sluiten
    }, // einde opslaan
  }) // einde openFormulier
} // einde formulier

function leesTransactie(form: HTMLFormElement, betaler: number, toonFouten: boolean): NieuweTransactie | null { // leest en valideert het formulier; met toonFouten=false wordt alleen gekeken of het al compleet is
  const soort = waarde(form, 'soort') as TransactieSoort // gekozen soort
  const bedrag = v.bedrag(waarde(form, 'bedrag')) // bedrag valideren
  const omschrijving = v.verplichteTekst(waarde(form, 'omschrijving'), 'een omschrijving', 200) // omschrijving valideren (max. 200 tekens)
  const dag = v.datumNietInToekomst(waarde(form, 'datum')) // datum valideren
  const rekening = v.keuze(waarde(form, 'rekening'), 'een rekening') // rekening valideren
  const categorie = soort === 'overboeking' ? null : v.keuze(waarde(form, 'categorie'), 'een categorie') // categorie valideren (niet bij een overboeking)
  const naar = soort === 'overboeking' ? v.keuze(waarde(form, 'naar'), 'de rekening waar het geld naartoe gaat') : null // doelrekening valideren (alleen bij een overboeking)

  const checks = [['bedrag', bedrag], ['omschrijving', omschrijving], ['datum', dag], ['rekening', rekening], ['categorie', categorie], ['naar', naar]] as const // alle resultaten met hun veldnaam
  let ok = true // wordt false bij de eerste fout
  for (const [naamVeld, r] of checks) { // elk resultaat:
    if (r && !r.ok) { ok = false; if (toonFouten) toonFout(form, naamVeld, r.fout) } // fout: onthouden en (indien gevraagd) bij het veld tonen
  } // einde for
  if (!ok || !bedrag.ok || !omschrijving.ok || !dag.ok || !rekening.ok) return null // niet in orde: null (de extra controles zijn er voor TypeScript)
  return { // de transactie zoals ze opgeslagen wordt:
    rekening_id: rekening.waarde, // gekozen rekening
    betaald_door: betaler, // betaler
    categorie_id: categorie?.ok ? categorie.waarde : null, // categorie, of null bij een overboeking
    naar_rekening_id: naar?.ok ? naar.waarde : null, // doelrekening, of null als het geen overboeking is
    bedrag: bedrag.waarde, // bedrag
    datum: dag.waarde, // datum
    omschrijving: omschrijving.waarde, // omschrijving
  } // einde object
} // einde leesTransactie

function voorvertoning(form: HTMLFormElement, bestaand: Transactie | null, betaler: number): void { // toont al tijdens het invullen wat er na opslaan gebeurt (saldo, budget, spaardoelen)
  const plek = form.querySelector<HTMLElement>('#voorvertoning')! // het vak voor de voorvertoning
  const t = leesTransactie(form, betaler, false) ?? leesZonderOmschrijving(form, betaler) // formulier lezen zonder foutmeldingen; voor de voorvertoning mag de omschrijving nog leeg zijn
  if (!t) { plek.innerHTML = ''; return } // nog niet compleet: vak leegmaken
  const controle = controleerTransactie(t, data, bestaand?.id ?? null) // businessregels controleren
  const rekening = data.rekeningen.find((r) => r.id === t.rekening_id)! // de gekozen rekening
  const nu = saldo(rekening, { ...data, transacties: data.transacties.filter((x) => x.id !== bestaand?.id) }) // saldo zonder deze transactie (bij wijzigen telt de oude versie niet mee)
  const regels: string[] = [] // HTML-regels van de voorvertoning
  if (!controle.ok) { // geweigerd?
    regels.push(regel('fout', 'circle-x', controle.fout)) // dan de foutmelding tonen
  } else { // toegelaten:
    const na = saldo(rekening, { ...data, transacties: [...data.transacties.filter((x) => x.id !== bestaand?.id), { ...t, id: -1 }] }) // saldo na het opslaan
    regels.push(regel('info', 'landmark', `${rekening.naam}: ${euro(nu)} → <strong>${euro(na)}</strong>`)) // saldo nu → saldo daarna
    for (const w of controle.waarde) regels.push(regel(w.soort === 'budget-opgelet' ? 'opgelet' : 'fout', 'triangle-alert', esc(w.tekst))) // elke waarschuwing (oranje bij 'bijna op', anders rood)
  } // einde if/else
  plek.innerHTML = regels.join('') // de regels in het vak zetten
  tekenIconen(plek) // iconen tekenen
} // einde voorvertoning

function leesZonderOmschrijving(form: HTMLFormElement, betaler: number): NieuweTransactie | null { // leest het formulier alsof de lege omschrijving al ingevuld is (alleen voor de voorvertoning)
  const veldOmschrijving = form.querySelector<HTMLInputElement>('[name=omschrijving]')! // het veld omschrijving
  if (veldOmschrijving.value.trim()) return null // al ingevuld: dan lag het probleem elders, niets te doen
  veldOmschrijving.value = '…' // tijdelijk een omschrijving invullen
  const t = leesTransactie(form, betaler, false) // formulier lezen
  veldOmschrijving.value = '' // het veld weer leegmaken
  return t // de gelezen transactie (of null)
} // einde leesZonderOmschrijving

function regel(soort: 'info' | 'opgelet' | 'fout', ic: string, html: string): string { // HTML voor één regel in de voorvertoning, gekleurd volgens soort
  const kleur = soort === 'fout' ? 'text-fout border-fout/30 bg-fout/8' : soort === 'opgelet' ? 'text-opgelet border-opgelet/30 bg-opgelet/8' : 'text-gedempt border-rand bg-achtergrond' // rood, oranje of neutraal
  return `<p class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-sm ${kleur} [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_strong]:text-tekst">${icoon(ic)}<span>${html}</span></p>` // kadertje met icoon en tekst
} // einde regel

vulFilterKeuzes() // start: filters uit de URL overnemen
teken() // lijst tekenen
$('#nieuwe-transactie').addEventListener('click', () => formulier(null)) // knop 'Transactie toevoegen' bovenaan opent het formulier
if (params.get('nieuw') === '1') formulier(null) // ?nieuw=1 in de URL opent meteen het formulier

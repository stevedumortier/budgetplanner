// Dashboard: kerncijfers, grafieken, budgetten, rekeningen en spaardoelen van de aangemelde gebruiker.
// Regels binnen een HTML-sjabloon (tussen backticks) kunnen geen //-comment krijgen: die zou in de HTML terechtkomen.
// Hun uitleg staat daarom achter de regel waar het sjabloon sluit.
import '../style.css' // de stijlen laden (Vite voegt ze toe aan de pagina)
import { // uit Chart.js alleen de onderdelen die we gebruiken:
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, LinearScale, Tooltip, // staafdiagram, donut, assen, tooltip en de Chart-klasse
} from 'chart.js' // de grafiekbibliotheek
import { opslag } from '../opslag/opslag' // toegang tot de data
import { // berekeningen:
  beschikbareMaanden, budgetVerbruik, gereserveerd, rekeningenVan, rolOp, saldo, spaardoelPlanning, // maanden, budgetverbruik, gereserveerd bedrag, rekeningen, rol, saldo, spaardoelplanning
  standaardMaand, totalenPerMaand, uitgavenPerCategorie, // standaardmaand en statistieken
} from '../regels/berekeningen' // uit het bestand met de berekeningen
import { esc, euro, euroRond, maandKort, maandNaam, procent } from '../ui/format' // opmaak van tekst, bedragen, maanden en percentages
import { icoon, tekenIconen } from '../ui/iconen' // iconen in HTML zetten en tekenen
import { activeerAnimaties, startPagina } from '../ui/layout' // lay-out opbouwen en animaties starten
import { // herbruikbare stukjes HTML:
  balk, budgetBadge, budgetKleur, doelBadge, doelKleur, REKENING_ICOON, REKENING_TYPE, ROL_TEKST, tegel, vulMaanden, // balken, labels, kleuren, leesbare namen, tegels en maandkeuze
} from '../ui/onderdelen' // uit het bestand met de onderdelen

Chart.register(BarController, BarElement, CategoryScale, LinearScale, DoughnutController, ArcElement, Tooltip) // Chart.js: alleen de onderdelen registreren die we gebruiken (kleinere bundel)
Chart.defaults.color = '#9a958d' // standaard tekstkleur in de grafieken (huisstijl)
Chart.defaults.font.family = 'Inter, system-ui, sans-serif' // standaard lettertype in de grafieken
Chart.defaults.borderColor = '#262626' // standaard kleur van rasterlijnen en randen

const gebruiker = startPagina({ pagina: 'dashboard' }) // lay-out opbouwen (menu) en de aangemelde gebruiker ophalen
const data = opslag.alles // alle data (alleen-lezen)
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)! // kort voor querySelector; het element bestaat zeker in de HTML van deze pagina

const params = new URLSearchParams(location.search) // de parameters uit de URL
let maand = params.get('maand') ?? standaardMaand(gebruiker.id, data) // gekozen maand: uit de URL (?maand=2026-11), anders de standaardmaand

$('#voornaam').textContent = gebruiker.naam.split(' ')[0] // voornaam in de begroeting zetten
const keuze = $<HTMLSelectElement>('#maand-keuze') // de keuzelijst met maanden
vulMaanden(keuze, beschikbareMaanden(gebruiker.id, data), maand) // de keuzelijst vullen met alle maanden met gegevens
keuze.addEventListener('change', () => { // andere maand gekozen:
  maand = keuze.value // de nieuwe maand onthouden
  history.replaceState(null, '', `?maand=${maand}`) // URL bijwerken zonder herladen
  teken() // alles opnieuw tekenen
}) // einde change-handler

let staafGrafiek: Chart | undefined // de huidige staafgrafiek, bewaard om ze op te ruimen voor we een nieuwe tekenen
let donutGrafiek: Chart | undefined // idem voor de donutgrafiek

function teken(): void { // tekent het volledige dashboard voor de gekozen maand
  $('#maand-label').textContent = maandNaam(maand) // naam van de gekozen maand in de titel
  const rekeningen = rekeningenVan(gebruiker.id, data) // de rekeningen van de gebruiker
  const budgetten = data.budgetten // budgetten van deze maand:
    .filter((b) => b.gebruiker_id === gebruiker.id && b.maand.startsWith(maand)) // alleen die van deze gebruiker in deze maand
    .map((b) => ({ budget: b, verbruik: budgetVerbruik(b, data), categorie: data.categorieen.find((c) => c.id === b.categorie_id)! })) // met hun verbruik en categorie
    .sort((a, b) => b.verbruik.procent - a.verbruik.procent) // hoogste verbruik eerst
  const doelen = data.spaardoelen // spaardoelen van de gebruiker:
    .filter((s) => s.gebruiker_id === gebruiker.id) // alleen die van deze gebruiker
    .map((doel) => ({ doel, planning: spaardoelPlanning(doel, data) })) // met hun planning

  // ---------- Wat aandacht vraagt (bovenaan) ----------
  const meldingen: string[] = [] // HTML van de meldingen
  for (const { budget, verbruik, categorie } of budgetten) { // elk budget:
    if (verbruik.status === 'overschreden') { // overschreden?
      meldingen.push(melding('fout', `Budget ${categorie.naam} is overschreden`, // rode melding met titel ...
        `${euro(verbruik.uitgegeven)} uitgegeven van ${euro(budget.limiet)} · ${euro(-verbruik.over)} te veel.`, // ... uitleg met de bedragen ...
        `/budgetten.html?maand=${maand}`, 'Bekijk budget')) // ... en een knop naar de budgetten van deze maand
    } // einde if
  } // einde for
  const bijnaOp = budgetten.filter((b) => b.verbruik.status === 'opgelet') // budgetten die bijna op zijn (>= 80 %)
  if (bijnaOp.length > 0) { // zijn die er?
    meldingen.push(melding('opgelet', `${bijnaOp.length === 1 ? '1 budget is' : `${bijnaOp.length} budgetten zijn`} bijna op`, // dan één oranje melding met het aantal ...
      bijnaOp.map((b) => `${b.categorie.naam} (${procent(b.verbruik.procent)})`).join(' · '), // ... de categorieën met hun percentage ...
      `/budgetten.html?maand=${maand}`, 'Bekijk budgetten')) // ... en een knop naar de budgetten
  } // einde if
  for (const { doel, planning } of doelen) { // elk spaardoel:
    if (planning.status === 'achterstand') { // deadline voorbij en niet gehaald?
      meldingen.push(melding('fout', `Spaardoel ${doel.naam} heeft achterstand`, // rode melding met titel ...
        `De deadline is voorbij en er ontbreekt nog ${euro(doel.doelbedrag - planning.gespaard)}.`, // ... hoeveel er nog ontbreekt ...
        '/spaardoelen.html', 'Bekijk spaardoel')) // ... en een knop naar de spaardoelen
    } // einde if
  } // einde for
  $('#meldingen').innerHTML = meldingen.join('') // alle meldingen op de pagina zetten

  // ---------- Kerncijfers ----------
  const totaalSaldo = rekeningen.reduce((som, r) => som + saldo(r, data), 0) // som van de saldi van alle rekeningen
  const totalen = totalenPerMaand(gebruiker.id, data) // inkomsten en uitgaven per maand
  const dezeMaand = totalen.find((t) => t.maand === maand) ?? { maand, inkomsten: 0, uitgaven: 0 } // totalen van de gekozen maand (of nullen)
  const gespaard = doelen.reduce((som, d) => som + d.planning.gespaard, 0) // totaal gespaard voor alle spaardoelen
  const doelTotaal = doelen.reduce((som, d) => som + d.doel.doelbedrag, 0) // som van alle doelbedragen
  const verschil = dezeMaand.inkomsten - dezeMaand.uitgaven // positief = er bleef geld over deze maand
  $('#tegels').innerHTML = [ // vier tegels met de kerncijfers:
    tegel('Saldo', totaalSaldo, `over ${rekeningen.length} rekeningen`, 'landmark', 0), // totaal saldo
    tegel('Inkomsten', dezeMaand.inkomsten, `in ${maandNaam(maand)}`, 'arrow-down-left', 1), // inkomsten van de maand
    tegel('Uitgaven', dezeMaand.uitgaven, // uitgaven van de maand, met eronder:
      verschil >= 0 ? `<span class="text-ok">${euroRond(verschil)} over</span> deze maand` : `<span class="text-fout">${euroRond(-verschil)} tekort</span> deze maand`, // hoeveel er over is (groen) of tekort (rood)
      'arrow-up-right', 2), // icoon en animatievertraging
    tegel('Gespaard', gespaard, doelTotaal > 0 ? `${procent((gespaard / doelTotaal) * 100)} van ${euroRond(doelTotaal)}` : 'nog geen spaardoelen', 'piggy-bank', 3), // totaal gespaard en percentage van alle doelen
  ].join('') // de tegels aan elkaar plakken

  // ---------- Grafiek: inkomsten vs uitgaven ----------
  staafGrafiek?.destroy() // de oude staafgrafiek opruimen (als die er is)
  staafGrafiek = new Chart($<HTMLCanvasElement>('#grafiek-maanden'), { // nieuwe staafgrafiek op het canvas tekenen
    type: 'bar', // staafdiagram
    data: { // de gegevens:
      labels: totalen.map((t) => maandKort(t.maand)), // korte maandnaam onder elke groep staven
      datasets: [ // twee reeksen staven:
        { label: 'Inkomsten', data: totalen.map((t) => t.inkomsten), backgroundColor: totalen.map((t) => t.maand === maand ? '#f4f1ec' : '#5a5650'), borderRadius: 8, maxBarThickness: 36 }, // inkomsten; de gekozen maand krijgt een lichtere kleur
        { label: 'Uitgaven', data: totalen.map((t) => t.uitgaven), backgroundColor: totalen.map((t) => t.maand === maand ? '#e8a54b' : '#6b5232'), borderRadius: 8, maxBarThickness: 36 }, // uitgaven; de gekozen maand in amber
      ], // einde datasets
    }, // einde data
    options: { // instellingen:
      responsive: true, // meeschalen met de breedte van het scherm
      maintainAspectRatio: false, // de hoogte komt uit de CSS, niet uit een vaste verhouding
      animation: { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 }, // animatie van 0,9 s, of geen als de gebruiker minder beweging wil
      plugins: { // extra's:
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${euro(Number(c.raw))}` } }, // tooltip toont 'Inkomsten: € 1.650,00'
      }, // einde plugins
      scales: { // assen:
        x: { grid: { display: false } }, // horizontale as zonder rasterlijnen
        y: { ticks: { callback: (v) => euroRond(Number(v)) }, grid: { color: '#1f1f1f' } }, // verticale as met bedragen in euro en donkere rasterlijnen
      }, // einde scales
      onClick: (_e, elementen) => { // klikken op een staaf kiest die maand:
        const index = elementen[0]?.index // index van de aangeklikte staaf (undefined als je naast een staaf klikt)
        if (index === undefined) return // naast een staaf: niets doen
        maand = totalen[index].maand // de maand van die staaf kiezen
        keuze.value = maand // de keuzelijst bijwerken
        history.replaceState(null, '', `?maand=${maand}`) // URL bijwerken
        teken() // alles opnieuw tekenen
      }, // einde onClick
    }, // einde options
  }) // einde new Chart

  // ---------- Grafiek: uitgaven per categorie ----------
  const perCategorie = Object.entries(uitgavenPerCategorie(gebruiker.id, maand, data)) // uitgaven per categorie als lijst [id, bedrag]
    .map(([id, bedrag]) => ({ categorie: data.categorieen.find((c) => c.id === Number(id))!, bedrag })) // met de categorie erbij
    .sort((a, b) => b.bedrag - a.bedrag) // grootste eerst
  const totaalUit = perCategorie.reduce((som, x) => som + x.bedrag, 0) // totaal van alle uitgaven
  $('#donut-totaal').textContent = euroRond(totaalUit) // totaal in het midden van de donut
  donutGrafiek?.destroy() // de oude donutgrafiek opruimen
  donutGrafiek = new Chart($<HTMLCanvasElement>('#grafiek-categorie'), { // nieuwe donutgrafiek tekenen
    type: 'doughnut', // donutdiagram
    data: { // de gegevens:
      labels: perCategorie.map((x) => x.categorie.naam), // naam per stuk
      datasets: [{ data: perCategorie.map((x) => x.bedrag), backgroundColor: perCategorie.map((x) => x.categorie.kleur), borderColor: '#131313', borderWidth: 3, hoverOffset: 6 }], // bedrag per stuk, in de kleur van de categorie, met donkere rand; schuift 6 px uit bij hover
    }, // einde data
    options: { // instellingen:
      cutout: '72%', // gat in het midden: 72 % van de straal
      animation: { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 }, // animatie van 0,9 s, of geen
      plugins: { tooltip: { callbacks: { label: (c) => `${c.label}: ${euro(Number(c.raw))}` } } }, // tooltip toont 'Boodschappen: € 82,40'
    }, // einde options
  }) // einde new Chart
  $('#donut-legende').innerHTML = perCategorie.length === 0 // geen uitgaven?
    ? '<li class="text-gedempt">Geen uitgaven in deze maand.</li>' // dan een korte uitleg
    : perCategorie.slice(0, 6).map((x) => `
      <li class="flex items-center gap-3">
        <span class="stip" style="background:${x.categorie.kleur}"></span>
        <span class="flex-1 truncate">${esc(x.categorie.naam)}</span>
        <span class="text-gedempt">${procent((x.bedrag / totaalUit) * 100)}</span>
        <span class="w-20 text-right font-medium">${euro(x.bedrag)}</span>
      </li>`).join('') // anders een legende met de top 6: kleurstip, naam, percentage van het totaal en bedrag

  // ---------- Budgetten ----------
  $('#budgetten-lijst').innerHTML = budgetten.length === 0 // geen budgetten deze maand?
    ? `<li class="text-gedempt">Nog geen budgetten voor ${maandNaam(maand)}. <a class="text-amber underline" href="/budgetten.html?maand=${maand}">Stel er een in</a>.</li>` // dan een uitleg met een link naar Budgetten
    : budgetten.slice(0, 5).map(({ budget, verbruik, categorie }) => `
      <li>
        <div class="mb-2 flex items-center justify-between gap-3">
          <span class="flex items-center gap-2 font-medium"><span class="stip" style="background:${categorie.kleur}"></span>${esc(categorie.naam)}</span>
          ${budgetBadge(verbruik.status)}
        </div>
        ${balk(verbruik.procent, budgetKleur(verbruik.status), `Budget ${categorie.naam}`)}
        <p class="mt-2 text-sm text-gedempt">${euro(verbruik.uitgegeven)} van ${euro(budget.limiet)} · ${procent(verbruik.procent)}
          · ${verbruik.over >= 0 ? `nog ${euro(verbruik.over)} over` : `<span class="text-fout">${euro(-verbruik.over)} erover</span>`}</p>
      </li>`).join('') // anders de top 5: kleurstip en naam, statuslabel, voortgangsbalk, en uitgegeven van limiet met wat er nog over is (of erover, in rood)

  // ---------- Rekeningen ----------
  $('#rekeningen-lijst').innerHTML = rekeningen.map((r) => { // één rij per rekening:
    const voorDoelen = gereserveerd(r.id, data) // bedrag op deze rekening dat voor spaardoelen gereserveerd is
    return `
      <li class="flex items-center gap-4 py-4">
        <span class="grid size-11 shrink-0 place-items-center rounded-full bg-kaart-hoog text-amber [&_svg]:size-5">${icoon(REKENING_ICOON[r.type])}</span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-medium">${esc(r.naam)}</p>
          <p class="text-xs text-gedempt">${REKENING_TYPE[r.type]} · ${ROL_TEKST[rolOp(r.id, gebruiker.id, data)!]}${voorDoelen > 0 ? ` · ${euro(voorDoelen)} gereserveerd` : ''}</p>
        </div>
        <p class="font-display text-2xl">${euro(saldo(r, data))}</p>
      </li>` // icoon van het rekeningtype, naam, type en rol (en het gereserveerde bedrag als dat er is), en rechts het saldo
  }).join('') // de rijen aan elkaar plakken

  // ---------- Spaardoelen ----------
  $('#spaardoelen-lijst').innerHTML = doelen.length === 0 // geen spaardoelen?
    ? '<li class="text-gedempt">Nog geen spaardoelen.</li>' // dan een korte uitleg
    : doelen.map(({ doel, planning }) => `
      <li class="kaart-klein flex flex-col gap-4 bg-achtergrond">
        <div class="flex items-start justify-between gap-3">
          <p class="font-display text-2xl uppercase">${esc(doel.naam)}</p>
          ${doelBadge(planning.status)}
        </div>
        ${balk(planning.procent, doelKleur(planning.status), `Spaardoel ${doel.naam}`)}
        <div class="flex items-end justify-between gap-3 text-sm">
          <span class="text-gedempt">${euro(planning.gespaard)} van ${euro(doel.doelbedrag)}</span>
          <span class="font-medium">${planning.perMaand !== null ? `Spaar ${euro(planning.perMaand)} per maand` : planning.status === 'gehaald' ? 'Doel bereikt' : 'Deadline voorbij'}</span>
        </div>
      </li>`).join('') // anders per spaardoel een kaartje: naam en statuslabel, voortgangsbalk, gespaard van doelbedrag, en het bedrag per maand (of 'Doel bereikt' / 'Deadline voorbij')

  tekenIconen() // iconen in de nieuwe HTML tekenen
  activeerAnimaties() // animaties starten
} // einde teken

function melding(soort: 'fout' | 'opgelet', titel: string, tekst: string, link: string, knop: string): string { // HTML voor een melding bovenaan het dashboard, met een knop naar de juiste pagina
  return `
    <div class="melding-${soort}" data-reveal>
      <span class="grid size-10 shrink-0 place-items-center rounded-full ${soort === 'fout' ? 'bg-fout/15 text-fout' : 'bg-opgelet/15 text-opgelet'} [&_svg]:size-5">${icoon('triangle-alert')}</span>
      <div class="flex-1">
        <p class="font-semibold">${esc(titel)}</p>
        <p class="text-sm text-gedempt">${esc(tekst)}</p>
      </div>
      <a href="${link}" class="knop-rand shrink-0">${esc(knop)}${icoon('arrow-right')}</a>
    </div>` // kader in de kleur van de soort (rood of oranje) met een waarschuwingsicoon, titel en uitleg, en rechts een link-knop met pijl
} // einde melding

teken() // eerste weergave van het dashboard

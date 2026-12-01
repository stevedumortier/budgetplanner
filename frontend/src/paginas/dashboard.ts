// Dashboard: kerncijfers, grafieken, budgetten, rekeningen en spaardoelen van de aangemelde gebruiker.
import '../style.css'
import {
  ArcElement, BarController, BarElement, CategoryScale, Chart, DoughnutController, LinearScale, Tooltip,
} from 'chart.js'
import { opslag } from '../opslag/opslag'
import {
  beschikbareMaanden, budgetVerbruik, gereserveerd, rekeningenVan, rolOp, saldo, spaardoelPlanning,
  standaardMaand, totalenPerMaand, uitgavenPerCategorie,
} from '../regels/berekeningen'
import { esc, euro, euroRond, maandKort, maandNaam, procent } from '../ui/format'
import { icoon, tekenIconen } from '../ui/iconen'
import { activeerAnimaties, startPagina } from '../ui/layout'
import {
  balk, budgetBadge, budgetKleur, doelBadge, doelKleur, REKENING_ICOON, REKENING_TYPE, ROL_TEKST, tegel, vulMaanden,
} from '../ui/onderdelen'

// Chart.js: alleen de onderdelen registreren die we gebruiken (kleinere bundel), plus kleuren in de huisstijl
Chart.register(BarController, BarElement, CategoryScale, LinearScale, DoughnutController, ArcElement, Tooltip)
Chart.defaults.color = '#9a958d'
Chart.defaults.font.family = 'Inter, system-ui, sans-serif'
Chart.defaults.borderColor = '#262626'

// Lay-out opbouwen (menu, plusknop) en de aangemelde gebruiker ophalen
const gebruiker = startPagina({ pagina: 'dashboard' })
// Alle data (alleen-lezen); wijzigen gebeurt via opslag.voegToe/wijzig/verwijder
const data = opslag.alles
/** Kort voor querySelector; het element bestaat zeker in de HTML van deze pagina. */
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!

const params = new URLSearchParams(location.search)
// Gekozen maand: uit de URL (?maand=2026-11), anders de standaardmaand
let maand = params.get('maand') ?? standaardMaand(gebruiker.id, data)

$('#voornaam').textContent = gebruiker.naam.split(' ')[0]
const keuze = $<HTMLSelectElement>('#maand-keuze')
vulMaanden(keuze, beschikbareMaanden(gebruiker.id, data), maand)
// Andere maand gekozen: URL bijwerken (zonder herladen) en alles opnieuw tekenen
keuze.addEventListener('change', () => {
  maand = keuze.value
  history.replaceState(null, '', `?maand=${maand}`)
  teken()
})

// Bewaard zodat we de oude grafiek kunnen opruimen voor we een nieuwe tekenen
let staafGrafiek: Chart | undefined
let donutGrafiek: Chart | undefined

/** Tekent het volledige dashboard voor de gekozen maand. */
function teken(): void {
  $('#maand-label').textContent = maandNaam(maand)
  const rekeningen = rekeningenVan(gebruiker.id, data)
  // Budgetten van deze maand, hoogste verbruik eerst
  const budgetten = data.budgetten
    .filter((b) => b.gebruiker_id === gebruiker.id && b.maand.startsWith(maand))
    .map((b) => ({ budget: b, verbruik: budgetVerbruik(b, data), categorie: data.categorieen.find((c) => c.id === b.categorie_id)! }))
    .sort((a, b) => b.verbruik.procent - a.verbruik.procent)
  // Spaardoelen van de gebruiker met hun planning
  const doelen = data.spaardoelen
    .filter((s) => s.gebruiker_id === gebruiker.id)
    .map((doel) => ({ doel, planning: spaardoelPlanning(doel, data) }))

  // ---------- Wat aandacht vraagt (bovenaan) ----------
  const meldingen: string[] = []
  for (const { budget, verbruik, categorie } of budgetten) {
    if (verbruik.status === 'overschreden') {
      meldingen.push(melding('fout', `Budget ${categorie.naam} is overschreden`,
        `${euro(verbruik.uitgegeven)} uitgegeven van ${euro(budget.limiet)} · ${euro(-verbruik.over)} te veel.`,
        `/budgetten.html?maand=${maand}`, 'Bekijk budget'))
    }
  }
  const bijnaOp = budgetten.filter((b) => b.verbruik.status === 'opgelet')
  if (bijnaOp.length > 0) {
    meldingen.push(melding('opgelet', `${bijnaOp.length === 1 ? '1 budget is' : `${bijnaOp.length} budgetten zijn`} bijna op`,
      bijnaOp.map((b) => `${b.categorie.naam} (${procent(b.verbruik.procent)})`).join(' · '),
      `/budgetten.html?maand=${maand}`, 'Bekijk budgetten'))
  }
  for (const { doel, planning } of doelen) {
    if (planning.status === 'achterstand') {
      meldingen.push(melding('fout', `Spaardoel ${doel.naam} heeft achterstand`,
        `De deadline is voorbij en er ontbreekt nog ${euro(doel.doelbedrag - planning.gespaard)}.`,
        '/spaardoelen.html', 'Bekijk spaardoel'))
    }
  }
  $('#meldingen').innerHTML = meldingen.join('')

  // ---------- Kerncijfers ----------
  const totaalSaldo = rekeningen.reduce((som, r) => som + saldo(r, data), 0)
  const totalen = totalenPerMaand(gebruiker.id, data)
  const dezeMaand = totalen.find((t) => t.maand === maand) ?? { maand, inkomsten: 0, uitgaven: 0 }
  const gespaard = doelen.reduce((som, d) => som + d.planning.gespaard, 0)
  const doelTotaal = doelen.reduce((som, d) => som + d.doel.doelbedrag, 0)
  // Positief = er bleef geld over deze maand
  const verschil = dezeMaand.inkomsten - dezeMaand.uitgaven
  $('#tegels').innerHTML = [
    tegel('Saldo', totaalSaldo, `over ${rekeningen.length} rekeningen`, 'landmark', 0),
    tegel('Inkomsten', dezeMaand.inkomsten, `in ${maandNaam(maand)}`, 'arrow-down-left', 1),
    tegel('Uitgaven', dezeMaand.uitgaven,
      verschil >= 0 ? `<span class="text-ok">${euroRond(verschil)} over</span> deze maand` : `<span class="text-fout">${euroRond(-verschil)} tekort</span> deze maand`,
      'arrow-up-right', 2),
    tegel('Gespaard', gespaard, doelTotaal > 0 ? `${procent((gespaard / doelTotaal) * 100)} van ${euroRond(doelTotaal)}` : 'nog geen spaardoelen', 'piggy-bank', 3),
  ].join('')

  // ---------- Grafiek: inkomsten vs uitgaven ----------
  // De gekozen maand krijgt een lichtere kleur; klikken op een staaf kiest die maand
  staafGrafiek?.destroy()
  staafGrafiek = new Chart($<HTMLCanvasElement>('#grafiek-maanden'), {
    type: 'bar',
    data: {
      labels: totalen.map((t) => maandKort(t.maand)),
      datasets: [
        { label: 'Inkomsten', data: totalen.map((t) => t.inkomsten), backgroundColor: totalen.map((t) => t.maand === maand ? '#f4f1ec' : '#5a5650'), borderRadius: 8, maxBarThickness: 36 },
        { label: 'Uitgaven', data: totalen.map((t) => t.uitgaven), backgroundColor: totalen.map((t) => t.maand === maand ? '#e8a54b' : '#6b5232'), borderRadius: 8, maxBarThickness: 36 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 },
      plugins: {
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${euro(Number(c.raw))}` } },
      },
      scales: {
        x: { grid: { display: false } },
        y: { ticks: { callback: (v) => euroRond(Number(v)) }, grid: { color: '#1f1f1f' } },
      },
      onClick: (_e, elementen) => {
        const index = elementen[0]?.index
        if (index === undefined) return
        maand = totalen[index].maand
        keuze.value = maand
        history.replaceState(null, '', `?maand=${maand}`)
        teken()
      },
    },
  })

  // ---------- Grafiek: uitgaven per categorie ----------
  // Uitgaven per categorie, grootste eerst; de legende toont de top 6
  const perCategorie = Object.entries(uitgavenPerCategorie(gebruiker.id, maand, data))
    .map(([id, bedrag]) => ({ categorie: data.categorieen.find((c) => c.id === Number(id))!, bedrag }))
    .sort((a, b) => b.bedrag - a.bedrag)
  const totaalUit = perCategorie.reduce((som, x) => som + x.bedrag, 0)
  $('#donut-totaal').textContent = euroRond(totaalUit)
  donutGrafiek?.destroy()
  donutGrafiek = new Chart($<HTMLCanvasElement>('#grafiek-categorie'), {
    type: 'doughnut',
    data: {
      labels: perCategorie.map((x) => x.categorie.naam),
      datasets: [{ data: perCategorie.map((x) => x.bedrag), backgroundColor: perCategorie.map((x) => x.categorie.kleur), borderColor: '#131313', borderWidth: 3, hoverOffset: 6 }],
    },
    options: {
      cutout: '72%',
      animation: { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900 },
      plugins: { tooltip: { callbacks: { label: (c) => `${c.label}: ${euro(Number(c.raw))}` } } },
    },
  })
  $('#donut-legende').innerHTML = perCategorie.length === 0
    ? '<li class="text-gedempt">Geen uitgaven in deze maand.</li>'
    : perCategorie.slice(0, 6).map((x) => `
      <li class="flex items-center gap-3">
        <span class="stip" style="background:${x.categorie.kleur}"></span>
        <span class="flex-1 truncate">${esc(x.categorie.naam)}</span>
        <span class="text-gedempt">${procent((x.bedrag / totaalUit) * 100)}</span>
        <span class="w-20 text-right font-medium">${euro(x.bedrag)}</span>
      </li>`).join('')

  // ---------- Budgetten ----------
  $('#budgetten-lijst').innerHTML = budgetten.length === 0
    ? `<li class="text-gedempt">Nog geen budgetten voor ${maandNaam(maand)}. <a class="text-amber underline" href="/budgetten.html?maand=${maand}">Stel er een in</a>.</li>`
    : budgetten.slice(0, 5).map(({ budget, verbruik, categorie }) => `
      <li>
        <div class="mb-2 flex items-center justify-between gap-3">
          <span class="flex items-center gap-2 font-medium"><span class="stip" style="background:${categorie.kleur}"></span>${esc(categorie.naam)}</span>
          ${budgetBadge(verbruik.status)}
        </div>
        ${balk(verbruik.procent, budgetKleur(verbruik.status), `Budget ${categorie.naam}`)}
        <p class="mt-2 text-sm text-gedempt">${euro(verbruik.uitgegeven)} van ${euro(budget.limiet)} · ${procent(verbruik.procent)}
          · ${verbruik.over >= 0 ? `nog ${euro(verbruik.over)} over` : `<span class="text-fout">${euro(-verbruik.over)} erover</span>`}</p>
      </li>`).join('')

  // ---------- Rekeningen ----------
  $('#rekeningen-lijst').innerHTML = rekeningen.map((r) => {
    // Bedrag op deze rekening dat voor spaardoelen gereserveerd is
    const voorDoelen = gereserveerd(r.id, data)
    return `
      <li class="flex items-center gap-4 py-4">
        <span class="grid size-11 shrink-0 place-items-center rounded-full bg-kaart-hoog text-amber [&_svg]:size-5">${icoon(REKENING_ICOON[r.type])}</span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-medium">${esc(r.naam)}</p>
          <p class="text-xs text-gedempt">${REKENING_TYPE[r.type]} · ${ROL_TEKST[rolOp(r.id, gebruiker.id, data)!]}${voorDoelen > 0 ? ` · ${euro(voorDoelen)} gereserveerd` : ''}</p>
        </div>
        <p class="font-display text-2xl">${euro(saldo(r, data))}</p>
      </li>`
  }).join('')

  // ---------- Spaardoelen ----------
  $('#spaardoelen-lijst').innerHTML = doelen.length === 0
    ? '<li class="text-gedempt">Nog geen spaardoelen.</li>'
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
      </li>`).join('')

  tekenIconen()
  activeerAnimaties()
}

/** HTML voor een melding bovenaan het dashboard, met een knop naar de juiste pagina. */
function melding(soort: 'fout' | 'opgelet', titel: string, tekst: string, link: string, knop: string): string {
  return `
    <div class="melding-${soort}" data-reveal>
      <span class="grid size-10 shrink-0 place-items-center rounded-full ${soort === 'fout' ? 'bg-fout/15 text-fout' : 'bg-opgelet/15 text-opgelet'} [&_svg]:size-5">${icoon('triangle-alert')}</span>
      <div class="flex-1">
        <p class="font-semibold">${esc(titel)}</p>
        <p class="text-sm text-gedempt">${esc(tekst)}</p>
      </div>
      <a href="${link}" class="knop-rand shrink-0">${esc(knop)}${icoon('arrow-right')}</a>
    </div>`
}

teken()

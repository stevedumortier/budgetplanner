// Verbinding met de online database op Supabase.
// Supabase maakt van elke tabel automatisch een REST-API (PostgREST), zodat geen eigen backend nodig is:
//   GET    /rest/v1/transacties?select=*      = SELECT * FROM transacties
//   POST   /rest/v1/transacties               = INSERT INTO transacties ...
//   PATCH  /rest/v1/transacties?id=eq.5       = UPDATE transacties SET ... WHERE id = 5
//   DELETE /rest/v1/transacties?id=eq.5       = DELETE FROM transacties WHERE id = 5
//
// De URL en de publieke sleutel komen uit omgevingsvariabelen (frontend/.env.local en de instellingen
// van Netlify), niet uit de code. Zonder die variabelen toont de app de foutmelding "Database niet bereikbaar".

const DATABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined // adres van het Supabase-project, of undefined als het niet ingesteld is
const PUBLIEKE_SLEUTEL = import.meta.env.VITE_SUPABASE_KEY as string | undefined // publieke (anon) sleutel van het project, of undefined

export const online = Boolean(DATABASE_URL && PUBLIEKE_SLEUTEL) // true als de app met de online database werkt (beide variabelen ingevuld)

export async function api<T = unknown>(pad: string, opties: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> { // voert één verzoek uit op de REST-API; geeft de rijen terug of gooit een Error met de foutmelding van de database
  const headers: Record<string, string> = { // HTTP-headers die met elk verzoek meegaan
    apikey: PUBLIEKE_SLEUTEL!, // de publieke sleutel: zo weet Supabase over welk project het gaat
    'Content-Type': 'application/json', // de body (indien aanwezig) is JSON
    Prefer: opties.prefer ?? 'return=representation', // laat de database de toegevoegde of gewijzigde rijen terugsturen (bv. met het nieuwe id)
  } // einde headers
  if (PUBLIEKE_SLEUTEL!.startsWith('eyJ')) headers.Authorization = `Bearer ${PUBLIEKE_SLEUTEL}` // de oudere "anon"-sleutel is een JWT (begint met "eyJ") en moet ook als Bearer-token mee

  const antwoord = await fetch(`${DATABASE_URL}/rest/v1/${pad}`, { // stuurt het verzoek naar de REST-API en wacht op het antwoord
    method: opties.method ?? 'GET', // HTTP-methode: GET (lezen) tenzij anders gevraagd
    headers, // de headers van hierboven
    body: opties.body === undefined ? undefined : JSON.stringify(opties.body), // de data als JSON-tekst, of geen body
  }) // einde fetch
  if (!antwoord.ok) { // statuscode buiten 200-299: de database meldt een fout
    const fout = (await antwoord.json().catch(() => null)) as { message?: string } | null // leest de foutmelding uit het antwoord (null als dat geen geldige JSON is)
    throw new Error(fout?.message ?? `De database gaf fout ${antwoord.status}.`) // gooit een fout met de melding van de database, of met de statuscode
  } // einde if
  const tekst = await antwoord.text() // leest het antwoord als tekst
  return (tekst ? JSON.parse(tekst) : null) as T // zet de tekst om naar objecten; een leeg antwoord wordt null
} // einde api

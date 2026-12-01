// Verbinding met de online database op Supabase.
// Supabase maakt van elke tabel automatisch een REST-API (PostgREST), zodat geen eigen backend nodig is:
//   GET    /rest/v1/transacties?select=*      = SELECT * FROM transacties
//   POST   /rest/v1/transacties               = INSERT INTO transacties ...
//   PATCH  /rest/v1/transacties?id=eq.5       = UPDATE transacties SET ... WHERE id = 5
//   DELETE /rest/v1/transacties?id=eq.5       = DELETE FROM transacties WHERE id = 5
//
// De URL en de publieke sleutel komen uit omgevingsvariabelen (frontend/.env.local en de instellingen
// van Netlify), niet uit de code. Zonder die variabelen toont de app de foutmelding "Database niet bereikbaar".

const DATABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const PUBLIEKE_SLEUTEL = import.meta.env.VITE_SUPABASE_KEY as string | undefined

/** true als de app met de online database werkt. */
export const online = Boolean(DATABASE_URL && PUBLIEKE_SLEUTEL)

/**
 * Voert één verzoek uit op de REST-API van Supabase.
 * Geeft de rijen terug die de database terugstuurt, of gooit een Error met de foutmelding van de database.
 */
export async function api<T = unknown>(pad: string, opties: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {
    apikey: PUBLIEKE_SLEUTEL!,
    'Content-Type': 'application/json',
    // Laat de database de toegevoegde of gewijzigde rijen terugsturen (bv. met het nieuwe id)
    Prefer: opties.prefer ?? 'return=representation',
  }
  // De oudere "anon"-sleutel is een JWT (begint met "eyJ") en moet ook als Bearer-token mee
  if (PUBLIEKE_SLEUTEL!.startsWith('eyJ')) headers.Authorization = `Bearer ${PUBLIEKE_SLEUTEL}`

  const antwoord = await fetch(`${DATABASE_URL}/rest/v1/${pad}`, {
    method: opties.method ?? 'GET',
    headers,
    body: opties.body === undefined ? undefined : JSON.stringify(opties.body),
  })
  if (!antwoord.ok) {
    const fout = (await antwoord.json().catch(() => null)) as { message?: string } | null
    throw new Error(fout?.message ?? `De database gaf fout ${antwoord.status}.`)
  }
  const tekst = await antwoord.text()
  return (tekst ? JSON.parse(tekst) : null) as T
}

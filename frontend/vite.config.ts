import { defineConfig, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Eén HTML-pagina per scherm: Vite moet ze allemaal meenemen in de build.
const paginas = ['index', 'dashboard', 'transacties', 'budgetten', 'rekeningen', 'categorieen', 'spaardoelen']

// Vite laat het attribuut blocking="render" weg in de build. Deze plugin zet het terug,
// zodat de browser pas tekent als het script van de pagina klaar is (vloeiende paginaovergang).
const blokkeerWeergave: Plugin = {
  name: 'blokkeer-weergave',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replace(/<script type="module"(?![^>]*blocking=)/g, '<script type="module" blocking="render"'),
  },
}

// Tailwind als Vite-plugin; elke HTML-pagina is een apart startpunt van de build
export default defineConfig({
  plugins: [tailwindcss(), blokkeerWeergave],
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        paginas.map((naam) => [naam, fileURLToPath(new URL(`./${naam}.html`, import.meta.url))]),
      ),
    },
  },
})

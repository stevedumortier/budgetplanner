import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Eén HTML-pagina per scherm: Vite moet ze allemaal meenemen in de build.
const paginas = ['index', 'dashboard', 'transacties', 'budgetten', 'rekeningen', 'categorieen', 'spaardoelen']

export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        paginas.map((naam) => [naam, fileURLToPath(new URL(`./${naam}.html`, import.meta.url))]),
      ),
    },
  },
})

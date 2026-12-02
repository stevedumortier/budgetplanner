import { defineConfig, type Plugin } from 'vite' // hulpfunctie voor de Vite-configuratie en het type van een plugin
import tailwindcss from '@tailwindcss/vite' // Tailwind CSS als Vite-plugin
import { fileURLToPath } from 'node:url' // zet een file://-URL om naar een gewoon bestandspad

const paginas = ['index', 'dashboard', 'transacties', 'budgetten', 'rekeningen', 'categorieen', 'spaardoelen'] // één HTML-pagina per scherm: Vite moet ze allemaal meenemen in de build

const blokkeerWeergave: Plugin = { // eigen plugin: Vite laat blocking="render" weg in de build, deze plugin zet het terug
  name: 'blokkeer-weergave', // naam van de plugin (verschijnt in foutmeldingen)
  apply: 'build', // alleen gebruiken bij 'npm run build', niet tijdens 'npm run dev'
  transformIndexHtml: { // haak om de HTML van elke pagina aan te passen
    order: 'post', // pas uitvoeren nadat Vite zelf de HTML bewerkt heeft
    handler: (html) => html.replace(/<script type="module"(?![^>]*blocking=)/g, '<script type="module" blocking="render"'), // voegt blocking="render" toe aan elk modulescript dat het nog niet heeft, zodat de browser pas tekent als het script klaar is
  }, // einde transformIndexHtml
} // einde plugin

export default defineConfig({ // de configuratie die Vite inleest
  plugins: [tailwindcss(), blokkeerWeergave], // gebruikte plugins: Tailwind en onze eigen plugin
  build: { // instellingen voor 'npm run build'
    rollupOptions: { // opties die doorgegeven worden aan de bundler
      input: Object.fromEntries( // maakt een object { naam: pad } van de lijst hieronder
        paginas.map((naam) => [naam, fileURLToPath(new URL(`./${naam}.html`, import.meta.url))]), // elke HTML-pagina is een apart startpunt van de build
      ), // einde Object.fromEntries
    }, // einde rollupOptions
  }, // einde build
}) // einde defineConfig

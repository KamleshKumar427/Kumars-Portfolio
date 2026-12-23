import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { seo } from './src/data/seo.ts'

/** GitHub Pages serves /startups from startups.html. Without that file the page
 *  still opened, but as a "404 not found" carrying the home page's title, which
 *  search engines skip and link previews get wrong. */
function startupsPage(): Plugin {
  const { title, description, canonical } = seo.startups
  const swaps: [RegExp, string][] = [
    [/(<title>)[^<]*/, title],
    [/(<link rel="canonical" href=")[^"]*/, canonical],
    [/(property="og:url" content=")[^"]*/, canonical],
    [/(property="og:title" content=")[^"]*/, title],
    [/(name="twitter:title" content=")[^"]*/, title],
    [/(name="description"\s+content=")[^"]*/, description],
    [/(property="og:description"\s+content=")[^"]*/, description],
    [/(name="twitter:description"\s+content=")[^"]*/, description],
  ]
  let out = ''
  return {
    name: 'startups-page',
    apply: 'build',
    configResolved: (config) => { out = config.build.outDir },
    async closeBundle() {
      let html = await readFile(`${out}/index.html`, 'utf8')
      for (const [tag, value] of swaps) {
        if (!tag.test(html)) throw new Error(`startups.html: index.html has no ${tag}`)
        html = html.replace(tag, (_, before: string) => before + value)
      }
      await writeFile(`${out}/startups.html`, html)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), startupsPage()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})

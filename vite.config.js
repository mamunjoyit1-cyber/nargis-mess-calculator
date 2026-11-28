import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Files copied from /public that the offline copy must also keep.
const PUBLIC_FILES = [
  'index.html', // added to the bundle after this plugin runs, so it is listed here
  'logo.png',
  'developer.jpg',
  'favicon.png',
  'apple-touch-icon.png',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
]

// Writes sw.js into the build with the list of every built file, so the whole
// app (including the lazy Reports page and fonts) works offline after one visit.
function offlinePlugin() {
  return {
    name: 'nargis-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      // .woff duplicates of .woff2 are skipped: every browser with offline support reads woff2.
      const files = [...Object.keys(bundle).filter((name) => !name.endsWith('.woff')), ...PUBLIC_FILES].sort()
      const version = createHash('sha1').update(files.join('|')).digest('hex').slice(0, 10)
      const source = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// base './' keeps the site working from any address (a repository name, a
// custom domain, a renamed repository) without rebuilding for each one.
export default defineConfig({
  base: './',
  // Shown in Settings so it is easy to see which version a phone is running.
  define: { __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)) },
  plugins: [react(), offlinePlugin()],
})

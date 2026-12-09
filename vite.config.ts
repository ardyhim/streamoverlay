import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import type { Plugin } from 'vite'

// GitHub Pages project site: https://ardyhim.github.io/streamoverlay/
// Ganti ke '/' kalau pindah ke custom domain, atau set env BASE saat build.
const base = process.env.BASE ?? '/streamoverlay/'

const root = fileURLToPath(new URL('.', import.meta.url))
const publicDir = path.join(root, 'public')
const manifestScript = path.join(root, 'scripts', 'build-manifest.mjs')

/**
 * Regenerate `src/generated/themes.json` saat dev: sekali ketika server start,
 * lalu setiap ada file HTML/CSS ditambah, dihapus, atau diubah di `public/`.
 * Build tidak memakai plugin ini karena `npm run build` sudah menjalankan manifest.
 */
function themeManifest(): Plugin {
  let timer: ReturnType<typeof setTimeout> | undefined

  const run = () => {
    try {
      execFileSync(process.execPath, [manifestScript], { cwd: root, stdio: 'inherit' })
    } catch {
      // Script sudah mencetak errornya sendiri; biarkan dev server tetap hidup.
    }
  }

  const schedule = (file: string) => {
    const relative = path.relative(publicDir, file)
    if (relative.startsWith('..') || path.isAbsolute(relative)) return
    clearTimeout(timer)
    timer = setTimeout(run, 150)
  }

  const onAddOrRemove = (file: string) => {
    if (/\.(?:html?|css)$/i.test(file)) schedule(file)
  }

  const onChange = (file: string) => {
    if (/\.html?$/i.test(file)) schedule(file)
  }

  return {
    name: 'theme-manifest',
    apply: 'serve',
    configureServer(server) {
      run()
      server.watcher.add(publicDir)
      server.watcher.on('add', onAddOrRemove)
      server.watcher.on('unlink', onAddOrRemove)
      server.watcher.on('change', onChange)
    }
  }
}

export default defineConfig({
  base,
  plugins: [themeManifest(), svelte()],
  build: {
    target: 'es2022'
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node'
  }
})

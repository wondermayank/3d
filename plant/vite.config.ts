import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig, type Plugin } from 'vite'

function rootPagesPublishPlugin(): Plugin {
  return {
    name: 'root-pages-publish',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/' || req.url === '/index.html') {
          req.url = '/src/app.html'
        }
        next()
      })
    },
    closeBundle() {
      const builtHtml = path.resolve(import.meta.dirname, 'dist/src/app.html')
      const distIndex = path.resolve(import.meta.dirname, 'dist/index.html')
      const rootIndex = path.resolve(import.meta.dirname, 'index.html')
      if (fs.existsSync(builtHtml)) {
        const html = fs.readFileSync(builtHtml, 'utf8')
        fs.writeFileSync(distIndex, html, 'utf8')
        fs.writeFileSync(rootIndex, html, 'utf8')
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), rootPagesPublishPlugin()],
  base: './',
  build: {
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'src/app.html'),
    },
  },
})

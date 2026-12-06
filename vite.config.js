import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnv } from 'vite'

// Shared handler factory used by both Vercel (api/events-cloudinary.js) and dev.
import { createHandler } from './api/eventsCloudinaryHandler.js'

function eventsCloudinaryDevMiddleware() {
  return {
    name: 'events-cloudinary-dev',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '')
      const handler = createHandler({ env })

      server.middlewares.use('/api/events-cloudinary.js', async (req, res, _next) => {
        // Shim res with Vercel-style helpers.
        res.status = function (code) { res.statusCode = code; return res }
        res.json = function (obj) {
          if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(obj))
          return res
        }
        // The shared handler expects req.body to be parsed for Vercel; in dev
        // the body is a stream, so read it first.
        if (req.method === 'POST') {
          let body = ''
          for await (const chunk of req) body += chunk
          try {
            req.body = body ? JSON.parse(body) : {}
          } catch {
            req.body = {}
          }
        } else {
          req.body = req.body || {}
        }
        await handler(req, res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), eventsCloudinaryDevMiddleware()],
})

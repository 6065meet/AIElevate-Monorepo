import path from 'node:path'
import express, { type Express } from 'express'

/**
 * Registers static asset serving and SPA fallback routes.
 */
export function registerWebAppServing(app: Express) {
  const webDistPath = path.resolve(process.cwd(), 'dist/web')

  app.use(express.static(webDistPath))

  app.use((req, res, next) => {
    // Keep API routes out of SPA fallback.
    if (req.path.startsWith('/api')) {
      next()
      return
    }

    res.sendFile(path.join(webDistPath, 'index.html'), error => {
      if (error) {
        next(error)
      }
    })
  })
}

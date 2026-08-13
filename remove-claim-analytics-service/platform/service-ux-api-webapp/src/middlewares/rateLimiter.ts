import type { Request, Response } from 'express'
import rateLimit from 'express-rate-limit'
import type { IEnvironment } from '@/src/environment/types'

/**
 * Create a rate limiter middleware configured for the application.
 * Automatically respects 'trust proxy' setting and uses the real client IP.
 */
export const createRateLimiter = (environment: IEnvironment) => {
  const { limiter } = environment.appConfig

  return rateLimit({
    windowMs: limiter.windowMs,
    max: limiter.max,
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers

    // Custom handler for rate limit exceeded
    handler: (req: Request, res: Response) => {
      environment.logger.warn({
        message: 'Rate limit exceeded',
        requestId: (req.headers['x-request-id'] as string) || 'unknown',
        metadata: {
          ip: req.ip,
          path: req.path,
          method: req.method
        }
      })

      res.status(429).json({
        error: 'Too many requests, please try again later.',
        success: false
      })
    },

    // Skip rate limiting for health checks and metrics
    skip: (req: Request) => {
      const skipPaths = ['/health', '/metrics']
      return skipPaths.includes(req.path)
    }
  })
}

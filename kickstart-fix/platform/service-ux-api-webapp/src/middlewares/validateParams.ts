import type { NextFunction, Request, Response } from 'express'
import { validateEmail } from '../lib/emailValidation'

/**
 * Middleware to validate email parameter in URL path
 * @param paramName - Name of the parameter to validate (defaults to 'email')
 */
export const validateEmailParam = (paramName: string = 'email') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const email = req.params?.[paramName]

    if (!email) {
      res.status(400).json({
        error: `Missing required parameter: ${paramName}`
      })
      return
    }
    if (!validateEmail(email)) {
      res.status(400).json({
        error: 'Invalid request, a valid email address is a required parameter.'
      })
      return
    }

    // Normalize the email to lowercase for consistency
    if (req.params) {
      req.params[paramName] = email.toLowerCase()
    }
    next()
  }
}

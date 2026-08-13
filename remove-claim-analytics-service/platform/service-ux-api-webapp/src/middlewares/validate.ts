import type { NextFunction, Request, Response } from 'express'
import type Joi from 'joi'
import { z } from 'zod'

/**
 * @deprecated Use `withValidators` instead.
 */
export const validate =
  (schema: Joi.ObjectSchema) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const { error, value } = schema.validate(req.body, { abortEarly: false })

    if (error) {
      res
        .status(400)
        .json({ error: error.details.map(d => d.message).join(', ') })
    } else {
      req.body = value
      next()
    }
  }

/**
 * Validate request body using a Zod schema.
 * @deprecated Use `withValidators` instead.
 */
export function validateBody<S extends z.ZodTypeAny>(validator: S) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validatedData = validator.parse(req.body)
      req.body = validatedData
      next()
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errorMessage = error.issues
          .map(err => `${err.path.join('.')}: ${err.message}`)
          .join(', ')

        res.status(400).json({
          success: false,
          error: `Validation failed: ${errorMessage}`
        })
      } else {
        res.status(400).json({
          success: false,
          error: 'Validation failed: Invalid data'
        })
      }
    }
  }
}

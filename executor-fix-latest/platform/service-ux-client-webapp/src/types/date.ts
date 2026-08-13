import { z } from 'zod'

export const ISODateTimeString = z.string().refine(
  val => {
    const date = new Date(val)
    return !Number.isNaN(date.getTime())
  },
  {
    message: 'Invalid date format, expected ISO 8601 string'
  }
)

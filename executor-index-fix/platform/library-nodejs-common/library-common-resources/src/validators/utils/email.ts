import { z } from 'zod'

export const EmailSchema = z.email({
  message: 'Invalid email format'
})

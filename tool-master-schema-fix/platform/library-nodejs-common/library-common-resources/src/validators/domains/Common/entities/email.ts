import { z } from 'zod'

export const ValidEmailSchema = z
  .string()
  .email('Must be a valid email address')

import { EmailDigestSchedulersSchema } from './entities'

export const EmailDigestSchedulersUpdateRequestSchema =
  EmailDigestSchedulersSchema.omit({
    id: true,
    crontab: true
  }).partial()

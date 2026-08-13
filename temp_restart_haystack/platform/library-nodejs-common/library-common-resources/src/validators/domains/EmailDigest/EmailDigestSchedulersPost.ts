import { EmailDigestSchedulersSchema } from './entities'

export const EmailDigestSchedulersCreateRequestSchema =
  EmailDigestSchedulersSchema.omit({
    id: true,
    crontab: true,
    preview: true
  })

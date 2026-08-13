import { EmailDigestSchedulersSchema } from './entities'

export const EmailDigestSchedulersCreateRequestSchema =
  EmailDigestSchedulersSchema.omit({
    id: true,
    preview: true,
    organization_names: true
  })

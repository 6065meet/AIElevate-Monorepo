import { ConnectionDataSchema, ConnectionSchema } from './entities'

export const ConnectionUpdateRequestSchema = ConnectionDataSchema

export const ConnectionUpdateResponseSchema = ConnectionSchema.extend({
  config: ConnectionSchema.shape.config.omit({ password: true })
})

import pino from 'pino'
import type { LoggerOptions } from 'pino'

export const serviceName = 'service-ux-client-msteams'

const NODE_ENV: string = process.env.NODE_ENV || 'dev'

const isDev = NODE_ENV !== 'production' && NODE_ENV !== 'test'

const loggerOptions: LoggerOptions = isDev
  ? {
      transport: {
        target: 'pino-pretty'
      },
      base: { service: serviceName }
    }
  : {
      base: { service: serviceName }
    }

export const logger = pino(loggerOptions)

import 'dotenv/config'
export const AI_GATEWAY_BASE_URL = process.env.AI_GATEWAY_BASE_URL
const endpoints = [
  '/claims-analytics/api/v1/denied-claims/',
  '/claims-analytics/api/v1/notifications/daily-digest'
] as const

export type Endpoint = (typeof endpoints)[number]

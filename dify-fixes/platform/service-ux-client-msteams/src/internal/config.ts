const config = {
  clientId: process.env.BOT_ID || '',
  clientSecret: process.env.BOT_PASSWORD,
  tenantId: process.env.BOT_TENANT_ID,
  issuers: [
    `https://login.microsoftonline.com/${process.env.BOT_TENANT_ID || 'common'}/v2.0`
  ]
}

export default config

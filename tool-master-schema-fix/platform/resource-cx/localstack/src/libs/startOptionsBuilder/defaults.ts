/**
 * Provides default configuration values for PM2 processes in the localstack setup.
 */
export const pm2ProcessDefaults = {
  interpreter: 'none',
  watch: false,
  log_date_format: 'YYYY-MM-DD HH:mm:ss.SSS'
}

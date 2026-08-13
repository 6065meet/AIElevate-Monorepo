export const isAllowedOrigin = (origin: string) => {
  const allowedOrigins = ['http://localhost', 'http://127.0.0.1']
  if (!origin) return false
  if (allowedOrigins.indexOf(origin) > -1) {
    return true
  }
  //now check if it starts withone of the allowed origins but has a port number or a path
  for (let i = 0; i < allowedOrigins.length; i++) {
    if (
      origin.startsWith(`${allowedOrigins[i]}:`) ||
      origin.startsWith(`${allowedOrigins[i]}/`)
    ) {
      return true
    }
  }
  return false
}

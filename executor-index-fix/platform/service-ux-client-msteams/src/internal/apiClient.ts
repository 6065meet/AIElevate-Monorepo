const path = require('node:path')
const dotenv = require('dotenv')

const envPath = path.resolve(process.cwd(), 'env/.env.dev')
const result = dotenv.config({ path: envPath })
if (result.error) {
  console.error('Error loading .env.dev file:', result.error)
}

export const fetchFromApi = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<any> => {
  const baseUrl = process.env.API_GATEWAY_URL
  const url = `${baseUrl}${endpoint}`

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`API Error: ${response.status} - ${errorText} [${url}]`)
    }

    return await response.json()
  } catch (error) {
    console.error('Fetch API Error:', error.message, `[${url}]`)
    throw error
  }
}

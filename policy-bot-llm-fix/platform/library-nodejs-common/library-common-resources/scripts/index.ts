import { generateZodValidators } from './schemas'

/**
 * Generate schemas in ./src/schemas
 */
async function generateSchemas() {
  generateZodValidators()
}

generateSchemas()

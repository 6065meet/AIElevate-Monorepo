import path from 'node:path'
import { dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

export const rootDir = path.resolve(__dirname, '..')
export const srcDir = path.resolve(rootDir, 'src')
export const publicDir = path.resolve(rootDir, 'public')

import crypto from 'node:crypto'

export function getSecureRandomNumber(min: number, max: number): number {
  // Generates a random integer in [min, max)
  return crypto.randomInt(min, max)
}
export function getSecureRandomBoolean(): boolean {
  // Generate a random byte and check if the first bit is 1
  return crypto.randomBytes(1)[0] % 2 === 0
}

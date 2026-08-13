/**
 * Generates initials from a payer name.
 * Returns 1-2 uppercase letters based on the payer name.
 *
 * Rules:
 * - If the name has multiple words, use the first letter of each of the first two words
 * - If the name has one word, use the first two letters
 * - Always uppercase
 * - Returns '??' for empty/null input or input with no valid characters after cleaning
 *
 * @param payerName - The name of the payer
 * @returns A string of 1-2 uppercase letters, or '??' for empty/invalid input
 *
 * @example
 * getPayerInitials('Blue Cross Blue Shield') // 'BC'
 * getPayerInitials('Aetna') // 'AE'
 * getPayerInitials('UnitedHealthcare') // 'UN'
 * getPayerInitials('') // '??'
 * getPayerInitials('!!!') // '??'
 */
export function getPayerInitials(payerName: string): string {
  if (!payerName) return '??'

  // Remove common words and symbols that aren't meaningful
  const cleanedName = payerName
    .replace(/[^a-zA-Z0-9\s]/g, ' ') // Replace special chars with spaces
    .replace(/\s+/g, ' ') // Normalize multiple spaces
    .trim()

  if (!cleanedName) return '??'

  // Split into words
  const words = cleanedName.split(' ').filter(word => word.length > 0)

  // If multiple words, use first letter of first two words
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase()
  }

  // If single word, use first two letters
  const singleWord = words[0]
  if (singleWord.length >= 2) {
    return singleWord.substring(0, 2).toUpperCase()
  }

  // If single character, just return it
  return singleWord.toUpperCase()
}

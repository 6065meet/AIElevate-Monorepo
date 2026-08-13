import { camelToSnake, snakeToCamel } from '../transformers/convertKeys'

/**
 * A collection of strings utility functions.
 */
export const stringUtils = {
  /**
   * Capitalize the first letter of a string.
   */
  capitalize: (s: string): string => {
    if (s.length === 0) return s
    return s.charAt(0).toUpperCase() + s.slice(1)
  },

  snakeToCamel,
  camelToSnake
}

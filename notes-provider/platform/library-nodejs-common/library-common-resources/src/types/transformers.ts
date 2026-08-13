/**
 * Convert a string to camelCase.
 */
export type CamelCase<S extends string> =
  S extends `${infer Head}_${infer Tail}`
    ? `${Lowercase<Head>}${Capitalize<CamelCase<Tail>>}`
    : S extends `${infer Head}-${infer Tail}`
      ? `${Lowercase<Head>}${Capitalize<CamelCase<Tail>>}`
      : S

/**
 * Recursively convert all keys in an object to camelCase.
 */
export type CamelCaseKeys<T> = {
  [K in keyof T as K extends string ? CamelCase<K> : K]: T[K] extends object
    ? CamelCaseKeys<T[K]>
    : T[K]
}

/**
 * Insert "_" before capitals and lowercase everything.
 */
type SnakeCase<S extends string> = S extends `${infer F}${infer R}`
  ? R extends Uncapitalize<R>
    ? `${Lowercase<F>}${SnakeCase<R>}`
    : `${Lowercase<F>}_${SnakeCase<Uncapitalize<R>>}`
  : S

/**
 * Recursively convert all keys in an object to snake_case.
 */
export type SnakeCaseKeys<T> = T extends readonly (infer U)[]
  ? readonly SnakeCaseKeys<U>[]
  : T extends object
    ? {
        [K in keyof T as K extends string ? SnakeCase<K> : K]: SnakeCaseKeys<
          T[K]
        >
      }
    : T

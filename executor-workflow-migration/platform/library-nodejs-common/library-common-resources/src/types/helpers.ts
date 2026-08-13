/** Return T | null */
export type Nullable<T> = T | null

/** Return T | undefined */
export type Optional<T> = T | undefined

/** Return T | null | undefined */
export type Nullish<T> = T | null | undefined

/** Return T with nullable properties */
export type PropertiesNullable<T> = { [P in keyof T]: Nullable<T[P]> }

/** Return T with all properties as non nullable */
export type PropertiesNonNullable<T> = {
  [P in keyof T]-?: NonNullable<T[P]>
}

/** Partial applied deeply */
/** biome-ignore lint/complexity/noBannedTypes: Function is ok */
export type PartialDeep<T> = T extends Function
  ? T
  : T extends object
    ? {
        [P in keyof T]?: PartialDeep<T[P]>
      }
    : T

/* Determine if T is a record (but not an array) */
type IsRecord<T> = T extends object ? (T extends any[] ? false : true) : false

/* Recursively build dot paths for nested objects */
export type DotPath<T> = {
  [K in keyof T & string]: IsRecord<T[K]> extends true
    ? K | `${K}.${DotPath<T[K]>}`
    : K
}[keyof T & string]

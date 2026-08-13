/**
 *
 * @param str - the pascal or camel case string to convert to kebab-case
 * @returns the string in kebab case
 * @example
 * toKebabCase('helloWorld') // hello-world
 * toKebabCase('HelloWorld') // hello-world
 */
export function pascalOrCamelToKebabCase(str: string) {
  return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase()
}
/**
 *
 * @param str - the string to convert to camelCase
 * @returns the string in camel case
 * @example
 * toCamelCase('hello-world') // helloWorld
 * toCamelCase('hello_world') // helloWorld
 * toCamelCase('hello world') // helloWorld
 * toCamelCase('hello WORLD') // helloWorld
 */
export function toCamelCase(str: string) {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) =>
      index === 0 ? word.toLowerCase() : word.toUpperCase()
    )
    .replace(/\s+/g, '')
}

/**
 *
 * @param str - the string to convert to PascalCase
 * @returns the string in pascal case
 * @example
 * toPascalCase('hello-world') // HelloWorld
 * toPascalCase('hello_world') // HelloWorld
 * toPascalCase('hello world') // HelloWorld
 * toPascalCase('hello WORLD') // HelloWorld
 * toPascalCase('HelloWorld') // HelloWorld
 */
export function toPascalCase(str: string) {
  return str
    .replace(/(?:^\w|[A-Z]|\b\w)/g, (word, _index) => word.toUpperCase())
    .replace(/\s+/g, '')
}

/**
 *
 * @param str - the string to convert to Title Space Case
 * @returns the string in Title Space Case
 * @example
 * toTitleSpaceCase('hello-world') // Hello World
 * toTitleSpaceCase('hello_world') // Hello World
 * toTitleSpaceCase('hello world') // Hello World
 * toTitleSpaceCase('hello WORLD') // Hello World
 * toTitleSpaceCase('HelloWorld') // Hello World
 */
export function toTitleSpaceCase(str: string) {
  return str
    .replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim()
}

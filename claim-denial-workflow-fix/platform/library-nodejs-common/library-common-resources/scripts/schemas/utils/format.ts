import camelCase from 'lodash.camelcase'

/**
 * CamelCase variables of the generated Zod file.
 */
export function camelCaseZodCode(input: string): string {
  // Keep a list of all renamed identifiers
  const renamed = new Map<string, string>()

  // Step 1: Replace variable names and track them
  input = input.replace(/export\s+const\s+([a-zA-Z0-9_]+)\s*=/g, (_, name) => {
    const newName = camelCase(name)
    renamed.set(name, newName)
    return `export const ${newName} =`
  })

  // Step 2: Replace type aliases and track them
  input = input.replace(/export\s+type\s+([a-zA-Z0-9_]+)\s*=/g, (_, name) => {
    const newName = capitalizeCamel(camelCase(name))
    renamed.set(name, newName)
    return `export type ${newName} =`
  })

  // Step 3: Replace z.object property keys
  input = input.replace(
    /(\b)([a-z_]+)(?=\s*:)/g,
    (_, p1, key) => p1 + camelCase(key)
  )

  // Step 4: Replace typeof references
  input = input.replace(
    /typeof\s+([a-zA-Z0-9_]+)/g,
    (_, name) => `typeof ${renamed.get(name) ?? camelCase(name)}`
  )

  // Step 5: Replace import/export specifiers
  input = input.replace(
    /import\s*{([^}]+)}\s*from\s*['"]([^'"]+)['"]/g,
    (_, names: string, source) => {
      const fixedNames = names
        .split(',')
        .map(n => n.trim())
        .map(n => renamed.get(n) ?? camelCase(n))
        .join(', ')
      return `import { ${fixedNames} } from '${source}'`
    }
  )

  input = input.replace(/export\s*{([^}]+)}/g, (_, names: string) => {
    const fixedNames = names
      .split(',')
      .map(n => n.trim())
      .map(n => renamed.get(n) ?? camelCase(n))
      .join(', ')
    return `export { ${fixedNames} }`
  })

  return input
}

function capitalizeCamel(str: string): string {
  return str[0].toUpperCase() + str.slice(1)
}

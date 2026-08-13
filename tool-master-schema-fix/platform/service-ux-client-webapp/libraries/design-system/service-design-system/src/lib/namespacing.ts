import { pascalOrCamelToKebabCase, toTitleSpaceCase } from './strings'
export const DESIGN_SYSTEM_NAME = 'Ailevate Design System'
export const COMPONENT_NAMESPACE = 'ailds'

export function createClassName(
  baseClass: string,
  modifiers: Record<string, any> = {}
) {
  let className = pascalOrCamelToKebabCase(baseClass)

  for (const modifier in modifiers) {
    if (modifiers[modifier]) {
      className += ` ${baseClass}--${pascalOrCamelToKebabCase(modifier)}`
    }
  }

  return className
}

/**
 * Get the component name
 * @param name - the name of the component
 * @param includeDesignSystemName - whether to include the design system name
 * @returns the component name in kebab case
 */
export function getComponentName(
  name: string,
  includeDesignSystemName = false
) {
  return includeDesignSystemName
    ? `${DESIGN_SYSTEM_NAME}: ${toTitleSpaceCase(name)}`
    : toTitleSpaceCase(name)
}

/**
 * Get the namespaced component className
 * @param name - the name of the component
 * @returns the namespaced component name
 * @example
 * getComponentClassName('button') // ailds-button
 */
export function getComponentClassName(name: string) {
  return `${createClassName(COMPONENT_NAMESPACE)}-${createClassName(name)}`
}

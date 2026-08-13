import type React from 'react'

export type ResponsiveValue<T, TBreakpoint extends string> =
  | T
  | Partial<Record<TBreakpoint, T>>

export type ResponsiveStyleVariables = React.CSSProperties &
  Record<`--${string}`, string>

export function isResponsiveObject<T, TBreakpoint extends string>(
  value: ResponsiveValue<T, TBreakpoint>
): value is Partial<Record<TBreakpoint, T>> {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return !Array.isArray(value)
}

export function resolveResponsiveMap<T, TBreakpoint extends string>(
  value: ResponsiveValue<T, TBreakpoint> | undefined,
  breakpoints: readonly TBreakpoint[],
  fallback: T
): Record<TBreakpoint, T> {
  const resolved = {} as Record<TBreakpoint, T>

  if (value === undefined || !isResponsiveObject(value)) {
    const resolvedValue = value ?? fallback

    for (const breakpoint of breakpoints) {
      resolved[breakpoint] = resolvedValue as T
    }

    return resolved
  }

  let currentValue = value[breakpoints[0]] ?? fallback

  for (const breakpoint of breakpoints) {
    const breakpointValue = value[breakpoint]

    if (breakpointValue !== undefined) {
      currentValue = breakpointValue
    }

    resolved[breakpoint] = currentValue
  }

  return resolved
}

export function setResponsiveVariable<TBreakpoint extends string>(
  styleVars: ResponsiveStyleVariables,
  variableName: string,
  values: Record<TBreakpoint, string>,
  baseBreakpoint: TBreakpoint,
  nonBaseBreakpoints: readonly TBreakpoint[],
  defaultValue: string
): void {
  const baseKey = `--${variableName}-base` as const
  const baseValue = values[baseBreakpoint]

  if (baseValue !== defaultValue) {
    styleVars[baseKey] = baseValue
  }

  let previousValue = baseValue

  for (const breakpoint of nonBaseBreakpoints) {
    const breakpointValue = values[breakpoint]

    if (breakpointValue === previousValue) {
      continue
    }

    styleVars[`--${variableName}-${breakpoint}`] = breakpointValue
    previousValue = breakpointValue
  }
}

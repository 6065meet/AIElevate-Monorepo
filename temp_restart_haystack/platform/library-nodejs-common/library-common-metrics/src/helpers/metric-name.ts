/**
 * Validates that a metric prefix contains only Prometheus metric name characters.
 */
export function assertValidMetricPrefix(prefix: string): void {
  if (prefix.length === 0) {
    return
  }

  const metricNamePattern = /^[a-zA-Z_:][a-zA-Z0-9_:]*$/
  if (!metricNamePattern.test(prefix)) {
    throw new Error(
      `Invalid Prometheus metric prefix "${prefix}". Use only [a-zA-Z0-9_:] and avoid "-" (use "_" instead).`
    )
  }
}

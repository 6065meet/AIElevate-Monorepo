import { Counter, Gauge, Histogram, type Registry } from 'prom-client'

/**
 * Creates a counter factory bound to a registry and name prefix.
 */
export function createCounterBuilder(prefix: string, registry: Registry) {
  return <TLabels extends string = never>(counterOptions: {
    name: string
    help: string
    labelNames?: TLabels[]
  }): Counter<TLabels> => {
    return new Counter<TLabels>({
      ...counterOptions,
      name: `${prefix}${counterOptions.name}`,
      registers: [registry]
    })
  }
}

/**
 * Creates a gauge factory bound to a registry and name prefix.
 */
export function createGaugeBuilder(prefix: string, registry: Registry) {
  return <TLabels extends string = never>(gaugeOptions: {
    name: string
    help: string
    labelNames?: TLabels[]
  }): Gauge<TLabels> => {
    return new Gauge<TLabels>({
      ...gaugeOptions,
      name: `${prefix}${gaugeOptions.name}`,
      registers: [registry]
    })
  }
}

/**
 * Creates a histogram factory bound to a registry and name prefix.
 */
export function createHistogramBuilder(prefix: string, registry: Registry) {
  return <TLabels extends string = never>(histogramOptions: {
    name: string
    help: string
    labelNames?: TLabels[]
    buckets?: number[]
  }): Histogram<TLabels> => {
    return new Histogram<TLabels>({
      ...histogramOptions,
      name: `${prefix}${histogramOptions.name}`,
      registers: [registry]
    })
  }
}

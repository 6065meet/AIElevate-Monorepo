import type { Page, Request } from '@playwright/test'

/**
 * Tracks real transfer sizes via the network API; resource timing's
 * transferSize is unreliable under Chromium here (falls back to a 300-byte
 * header heuristic for many entries).
 */
export class NetworkTracker {
  private requests: Request[] = []

  constructor(page: Page) {
    page.on('requestfinished', request => {
      this.requests.push(request)
    })
  }

  async totals(): Promise<{
    jsTransferBytes: number
    jsRequestCount: number
    totalTransferBytes: number
    requestCount: number
  }> {
    let jsTransferBytes = 0
    let jsRequestCount = 0
    let totalTransferBytes = 0
    for (const request of this.requests) {
      let bodyBytes = 0
      try {
        const sizes = await request.sizes()
        bodyBytes = sizes.responseBodySize
      } catch {
        // request context already gone; skip its bytes
      }
      totalTransferBytes += bodyBytes
      const url = request.url()
      if (url.includes('.js')) {
        jsTransferBytes += bodyBytes
        jsRequestCount += 1
      }
    }
    return {
      jsTransferBytes,
      jsRequestCount,
      totalTransferBytes,
      requestCount: this.requests.length
    }
  }
}

export interface ThrottleOptions {
  /** CPU slowdown multiplier, 1 = none */
  cpuRate: number
  /** download throughput in Mbps, 0 = no network throttling */
  downloadMbps: number
  /** round-trip latency in ms */
  latencyMs: number
}

export function throttleOptionsFromEnv(): ThrottleOptions {
  return {
    cpuRate: Number.parseFloat(process.env.PERF_CPU || '') || 4,
    downloadMbps:
      process.env.PERF_NET_MBPS === '0'
        ? 0
        : Number.parseFloat(process.env.PERF_NET_MBPS || '') || 10,
    latencyMs: Number.parseFloat(process.env.PERF_NET_LATENCY_MS || '') || 40
  }
}

/**
 * Applies CDP CPU and network throttling so localhost runs approximate a
 * mid-range machine on ordinary broadband instead of an M-series laptop with
 * zero-latency network (which hides bundle and main-thread cost entirely).
 */
export async function applyThrottling(
  page: Page,
  options: ThrottleOptions
): Promise<void> {
  const client = await page.context().newCDPSession(page)
  if (options.cpuRate > 1) {
    await client.send('Emulation.setCPUThrottlingRate', {
      rate: options.cpuRate
    })
  }
  if (options.downloadMbps > 0) {
    await client.send('Network.enable')
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: options.latencyMs,
      downloadThroughput: (options.downloadMbps * 1_000_000) / 8,
      uploadThroughput: (options.downloadMbps * 1_000_000) / 16
    })
  }
}

/**
 * In-page performance data recorded by the observers installed via
 * installPerfObservers (lives on window.__perf).
 */
interface InPagePerfData {
  lcp: number
  cls: number
  longTasks: Array<{ start: number; duration: number }>
}

export interface JourneySample {
  /** ms from navigation start until the journey's ready condition was met */
  readyMs: number
  /** Time to first byte of the document, ms */
  ttfbMs: number
  /** First contentful paint, ms */
  fcpMs: number
  /** Largest contentful paint observed up to collection time, ms */
  lcpMs: number
  /** Cumulative layout shift observed up to collection time */
  cls: number
  /** Total blocking time: sum of (longtask - 50ms) up to collection time */
  tbtMs: number
  /** Number of long (>50ms) main-thread tasks */
  longTaskCount: number
  /** Longest single main-thread task, ms */
  longestTaskMs: number
  /** Total JS transferred (compressed), bytes */
  jsTransferBytes: number
  /** Number of JS resources fetched */
  jsRequestCount: number
  /** Total bytes transferred for all resources (compressed) */
  totalTransferBytes: number
  /** Total number of resource requests */
  requestCount: number
  /** Used JS heap at collection time, bytes */
  jsHeapUsedBytes: number
}

export interface JourneyStats {
  name: string
  iterations: number
  median: JourneySample
  min: JourneySample
  max: JourneySample
  samples: JourneySample[]
}

/**
 * Must be called before page.goto: installs PerformanceObservers that record
 * LCP, CLS and long tasks into window.__perf for later collection.
 */
export async function installPerfObservers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const data: InPagePerfData = { lcp: 0, cls: 0, longTasks: [] }
    ;(window as unknown as { __perf: InPagePerfData }).__perf = data

    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          data.lcp = Math.max(data.lcp, entry.startTime)
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true })
    } catch {
      // observer type unsupported: leave metric at 0
    }

    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          const shift = entry as unknown as {
            hadRecentInput: boolean
            value: number
          }
          if (!shift.hadRecentInput) {
            data.cls += shift.value
          }
        }
      }).observe({ type: 'layout-shift', buffered: true })
    } catch {
      // observer type unsupported: leave metric at 0
    }

    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          data.longTasks.push({
            start: entry.startTime,
            duration: entry.duration
          })
        }
      }).observe({ type: 'longtask', buffered: true })
    } catch {
      // observer type unsupported: leave metric at 0
    }
  })
}

/**
 * Collects one sample from the current page. Call after the journey's ready
 * condition has been met.
 *
 * @param readyMs - ms from navigation start to ready, measured by the caller
 */
export async function collectSample(
  page: Page,
  readyMs: number
): Promise<JourneySample> {
  const inPage = await page.evaluate(() => {
    const perf = (window as unknown as { __perf?: InPagePerfData }).__perf ?? {
      lcp: 0,
      cls: 0,
      longTasks: []
    }
    const nav = performance.getEntriesByType(
      'navigation'
    )[0] as PerformanceNavigationTiming
    const paints = performance.getEntriesByType('paint')
    const fcp =
      paints.find(entry => entry.name === 'first-contentful-paint')
        ?.startTime ?? 0
    const resources = performance.getEntriesByType(
      'resource'
    ) as PerformanceResourceTiming[]

    let jsTransferBytes = 0
    let jsRequestCount = 0
    let totalTransferBytes = 0
    for (const resource of resources) {
      totalTransferBytes += resource.transferSize
      if (resource.name.endsWith('.js') || resource.name.includes('.js?')) {
        jsTransferBytes += resource.transferSize
        jsRequestCount += 1
      }
    }

    const memory = (
      performance as unknown as { memory?: { usedJSHeapSize: number } }
    ).memory

    return {
      ttfbMs: nav ? nav.responseStart : 0,
      fcpMs: fcp,
      lcp: perf.lcp,
      cls: perf.cls,
      longTasks: perf.longTasks,
      jsTransferBytes,
      jsRequestCount,
      totalTransferBytes,
      requestCount: resources.length,
      jsHeapUsedBytes: memory?.usedJSHeapSize ?? 0
    }
  })

  let tbtMs = 0
  let longestTaskMs = 0
  for (const task of inPage.longTasks) {
    tbtMs += Math.max(0, task.duration - 50)
    longestTaskMs = Math.max(longestTaskMs, task.duration)
  }

  return {
    readyMs,
    ttfbMs: round(inPage.ttfbMs),
    fcpMs: round(inPage.fcpMs),
    lcpMs: round(inPage.lcp),
    cls: Number(inPage.cls.toFixed(4)),
    tbtMs: round(tbtMs),
    longTaskCount: inPage.longTasks.length,
    longestTaskMs: round(longestTaskMs),
    jsTransferBytes: inPage.jsTransferBytes,
    jsRequestCount: inPage.jsRequestCount,
    totalTransferBytes: inPage.totalTransferBytes,
    requestCount: inPage.requestCount,
    jsHeapUsedBytes: inPage.jsHeapUsedBytes
  }
}

function round(value: number): number {
  return Math.round(value * 10) / 10
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2
}

function aggregate(
  samples: JourneySample[],
  pick: (values: number[]) => number
): JourneySample {
  const keys = Object.keys(samples[0]) as Array<keyof JourneySample>
  const result = {} as Record<keyof JourneySample, number>
  for (const key of keys) {
    result[key] = round(pick(samples.map(sample => sample[key])))
  }
  return result as unknown as JourneySample
}

export function summarize(
  name: string,
  samples: JourneySample[]
): JourneyStats {
  return {
    name,
    iterations: samples.length,
    median: aggregate(samples, medianOf),
    min: aggregate(samples, values => Math.min(...values)),
    max: aggregate(samples, values => Math.max(...values)),
    samples
  }
}

export function formatStats(stats: JourneyStats): string {
  const median = stats.median
  const kb = (bytes: number) => `${Math.round(bytes / 1024)}KB`
  return [
    `${stats.name} (n=${stats.iterations}, median):`,
    `  ready ${median.readyMs}ms | FCP ${median.fcpMs}ms | LCP ${median.lcpMs}ms | CLS ${median.cls}`,
    `  TBT ${median.tbtMs}ms | long tasks ${median.longTaskCount} (max ${median.longestTaskMs}ms)`,
    `  JS ${kb(median.jsTransferBytes)} wire bytes in ${median.jsRequestCount} requests | total ${kb(median.totalTransferBytes)} in ${median.requestCount} requests`,
    `  JS heap ${kb(median.jsHeapUsedBytes)}`
  ].join('\n')
}

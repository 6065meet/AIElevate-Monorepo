import type { DebugLogger } from '@/src/libs/logger'
import { type Endpoint, getApiUrl } from '@/src/types/endpoints'

/**
 * Progress event data from SSE stream
 */
export type ProgressEvent = {
  type?: 'connected'
  status?: 'in_progress' | 'uploaded'
  receivedBytes?: number
  totalBytes?: number
  size?: number
}

/**
 * Callbacks for SSE progress tracking
 */
export type ProgressCallbacks = {
  onConnected?: () => void
  onProgress?: (progress: number, data: ProgressEvent) => void
  onComplete?: (data: ProgressEvent) => void
  onError?: (error: Event) => void
}

/**
 * Options for SSE progress tracking
 */
export type SSEProgressTrackerOptions = {
  progressEndpoint: string
  callbacks: ProgressCallbacks
  logger?: DebugLogger
  timeoutMs?: number
}

/**
 * Reusable utility for tracking upload/operation progress via Server-Sent Events (SSE)
 *
 * This class provides a clean abstraction for tracking progress of long-running operations
 * via SSE streams. It handles connection management, event parsing, and timeout handling.
 *
 * @example
 * ```typescript
 * const tracker = new SSEProgressTracker({
 *   progressEndpoint: `/contracts/${id}/upload/progress`,
 *   callbacks: {
 *     onProgress: (progress, data) => {
 *       updateProgressBar(progress * 100)
 *     },
 *     onComplete: (data) => {
 *       showSuccess()
 *     }
 *   },
 *   logger
 * })
 *
 * await tracker.start()
 * // ... perform the actual operation ...
 * await tracker.waitForCompletion()
 * tracker.close()
 * ```
 */
export class SSEProgressTracker {
  private eventSource: EventSource | null = null
  private completed = false
  private cancelled = false
  private readonly options: Required<SSEProgressTrackerOptions>

  constructor(options: SSEProgressTrackerOptions) {
    this.options = {
      timeoutMs: 10000, // 10 second default timeout
      logger: console as unknown as DebugLogger,
      ...options
    }
  }

  /**
   * Start the SSE connection and begin tracking progress
   */
  start(): void {
    if (this.eventSource) {
      this.options.logger?.warn('SSE connection already started')
      return
    }

    const progressUrl = getApiUrl(this.options.progressEndpoint as Endpoint)
    this.eventSource = new EventSource(progressUrl, {
      withCredentials: true
    })

    this.setupEventHandlers()
  }

  /**
   * Set up event handlers for the SSE connection
   */
  private setupEventHandlers(): void {
    if (!this.eventSource) return

    this.eventSource.onmessage = event => {
      try {
        const data = JSON.parse(event.data) as ProgressEvent

        if (data.type === 'connected') {
          this.options.logger?.info(
            'SSE connection established for progress tracking'
          )
          this.options.callbacks.onConnected?.()
        } else if (data.status === 'in_progress') {
          // Calculate progress from received/total bytes
          if (
            data.receivedBytes !== undefined &&
            data.totalBytes !== undefined
          ) {
            const progress =
              data.totalBytes > 0 ? data.receivedBytes / data.totalBytes : 0
            this.options.callbacks.onProgress?.(progress, data)

            this.options.logger?.debug('Progress update', {
              receivedBytes: data.receivedBytes,
              totalBytes: data.totalBytes,
              progress: Math.round(progress * 100)
            })
          }
        } else if (data.status === 'uploaded') {
          // Operation complete
          this.completed = true
          this.options.callbacks.onComplete?.(data)
          this.close()

          this.options.logger?.info(
            'Operation completed successfully (from SSE)',
            {
              size: data.size
            }
          )
        }
      } catch (error) {
        this.options.logger?.error('Error parsing SSE message', { error })
      }
    }

    this.eventSource.onerror = error => {
      this.options.logger?.error('SSE connection error', { error })
      this.options.callbacks.onError?.(error)
      this.close()
    }
  }

  /**
   * Wait for the operation to complete with timeout
   * @returns Promise that resolves when operation completes or timeout occurs
   * @throws Error if the tracker is cancelled before completion
   */
  async waitForCompletion(): Promise<boolean> {
    const startTime = Date.now()

    while (
      !this.completed &&
      !this.cancelled &&
      Date.now() - startTime < this.options.timeoutMs
    ) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    if (this.cancelled) {
      this.options.logger?.info('SSE progress tracking was cancelled')
      throw new Error('Progress tracking was cancelled')
    }

    if (!this.completed) {
      this.options.logger?.warn('SSE progress tracking timed out', {
        timeoutMs: this.options.timeoutMs
      })
    }

    return this.completed
  }

  /**
   * Check if the operation has completed
   */
  isCompleted(): boolean {
    return this.completed
  }

  /**
   * Close the SSE connection
   * If called before completion, marks the tracker as cancelled
   */
  close(): void {
    if (this.eventSource) {
      // If we're closing before completion, mark as cancelled
      if (!this.completed) {
        this.cancelled = true
      }
      this.eventSource.close()
      this.eventSource = null
    }
  }

  /**
   * Static helper to track progress with automatic lifecycle management
   * This is a convenience method that handles start, wait, and close automatically
   */
  static async track(options: SSEProgressTrackerOptions): Promise<boolean> {
    const tracker = new SSEProgressTracker(options)

    try {
      tracker.start()

      // Small delay to let SSE establish
      await new Promise(resolve => setTimeout(resolve, 100))

      return await tracker.waitForCompletion()
    } finally {
      tracker.close()
    }
  }
}

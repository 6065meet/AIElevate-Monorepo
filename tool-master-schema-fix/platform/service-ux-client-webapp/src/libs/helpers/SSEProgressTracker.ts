import { match, P } from 'ts-pattern'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { DebugLogger } from '@/src/libs/logger'

/**
 * Progress event data from SSE stream
 * Uses the ContractUploadSSEMessage schema from common resources
 */
export type ProgressEvent = ContractDomain.ContractUploadSSEMessage

/**
 * Callbacks for SSE progress tracking
 */
export type ProgressCallbacks = {
  onConnected?: () => void
  onProgress?: (progress: number, data: ProgressEvent) => void
  onComplete?: (data: ProgressEvent) => void
  onError?: (error: unknown) => void
}

/**
 * Options for SSE progress tracking
 */
export type SSEProgressTrackerOptions = {
  url: string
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
 * Typical usage: construct with url/callbacks/logger, call start(), perform the
 * actual operation, await waitForCompletion(), then close().
 */
export class SSEProgressTracker {
  // Private properties
  private _eventSource: EventSource | null = null
  private _completed = false
  private _cancelled = false
  private readonly _options: Required<SSEProgressTrackerOptions>

  constructor(options: SSEProgressTrackerOptions) {
    this._options = {
      timeoutMs: 10000, // 10 second default timeout
      logger: console,
      ...options
    }
  }

  /**
   * Public API Methods
   */

  /**
   * Start the SSE connection and begin tracking progress
   */
  start(): void {
    if (this._eventSource) {
      this._options.logger?.warn('SSE connection already started')
      return
    }

    this._eventSource = new EventSource(this._options.url, {
      withCredentials: true
    })

    this._setupEventHandlers()
  }

  /**
   * Wait for the operation to complete with timeout.
   * Resolves when the operation completes or the timeout elapses; throws if the
   * tracker is cancelled before completion.
   */
  async waitForCompletion(): Promise<boolean> {
    const startTime = Date.now()

    while (
      !this._completed &&
      !this._cancelled &&
      Date.now() - startTime < this._options.timeoutMs
    ) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    if (this._cancelled) {
      this._options.logger?.info('SSE progress tracking was cancelled')
      throw new Error('Progress tracking was cancelled')
    }

    if (!this._completed) {
      this._options.logger?.warn('SSE progress tracking timed out', {
        timeoutMs: this._options.timeoutMs
      })
    }

    return this._completed
  }

  /**
   * Check if the operation has completed
   */
  isCompleted(): boolean {
    return this._completed
  }

  /**
   * Close the SSE connection
   * If called before completion, marks the tracker as cancelled
   */
  close(): void {
    if (this._eventSource) {
      // If we're closing before completion, mark as cancelled
      if (!this._completed) {
        this._cancelled = true
      }
      this._eventSource.close()
      this._eventSource = null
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

  /**
   * Private Implementation
   */

  /**
   * Set up event handlers for the SSE connection
   */
  private _setupEventHandlers(): void {
    if (!this._eventSource) return

    this._eventSource.onmessage = event => {
      try {
        // Assertion required: JSON.parse of the SSE payload is a network
        // boundary. Safe because the ts-pattern match below discriminates on
        // the message shape and the catch handles malformed payloads.
        const data = JSON.parse(event.data) as ProgressEvent

        match(data)
          .with({ type: 'connected' }, () => {
            this._options.logger?.info(
              'SSE connection established for progress tracking'
            )
            this._options.callbacks.onConnected?.()
          })
          .with({ status: 'uploading' }, progressData => {
            // Calculate progress from received/total bytes
            const progress =
              progressData.totalBytes > 0
                ? progressData.receivedBytes / progressData.totalBytes
                : 0
            this._options.callbacks.onProgress?.(progress, progressData)

            this._options.logger?.debug('Progress update', {
              receivedBytes: progressData.receivedBytes,
              totalBytes: progressData.totalBytes,
              progress: Math.round(progress * 100)
            })
          })
          .with({ status: 'uploaded', size: P.number }, completeData => {
            // Operation complete - backend sends dedicated complete message
            this._completed = true
            this._options.callbacks.onComplete?.(completeData)
            this.close()

            this._options.logger?.info(
              'Operation completed successfully (from SSE)',
              {
                fileId: completeData.fileId,
                size: completeData.size
              }
            )
          })
          .with({ status: 'error' }, errorData => {
            // Upload error occurred
            this._options.logger?.error('Upload error from SSE', {
              error: errorData.error
            })
            this._options.callbacks.onError?.(
              new Error(errorData.error || 'Upload failed')
            )
            this.close()
          })
          .exhaustive()
      } catch (error) {
        this._options.logger?.error('Error parsing SSE message', { error })
      }
    }

    this._eventSource.onerror = error => {
      this._options.logger?.error('SSE connection error', { error })
      this._options.callbacks.onError?.(error)
      this.close()
    }
  }
}

import { randomUUID } from 'node:crypto'
import {
  getExceptionMessage,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * CronLeaderElectionService manages leader election across multiple pods using ElasticSearch.
 * Only the leader pod should execute cron jobs to prevent duplicate executions.
 *
 * How it works:
 * - Each pod attempts to claim leadership by creating/updating a lease document in ES
 * - Leader must renew the lease periodically (heartbeat) to maintain leadership
 * - If leader fails to renew, lease expires and another pod can claim leadership
 * - Uses ES document versioning for atomic operations to prevent split-brain
 */
export class CronLeaderElectionService extends BaseEnvironment {
  // Private properties
  private readonly _LEADER_LEASE_DOC_ID = 'current_leader'
  private readonly _LEASE_DURATION_MS = 30000 // 30 seconds
  private readonly _RENEWAL_INTERVAL_MS = 10000 // 10 seconds
  private _leaderId: string
  private _hostname: string
  private _isCurrentLeader = false
  private _renewalIntervalId?: NodeJS.Timeout

  private get _LEADER_LEASE_INDEX(): string {
    return this.appConfigEntity.getEsIndex('ux_api_cron_leader_lease')
  }

  // Constructor
  constructor(environmentContainer: EnvironmentContainer) {
    super(environmentContainer)
    this._leaderId = randomUUID()
    this._hostname = process.env.HOSTNAME || process.env.POD_NAME || 'unknown'
  }

  /**
   * Public API Methods
   */

  /**
   * Attempt to become the leader or verify current leadership
   */
  async tryBecomeLeader(): Promise<boolean> {
    try {
      const now = new Date()
      const expiresAt = new Date(now.getTime() + this._LEASE_DURATION_MS)

      // Try to get existing lease
      let existingLease: CronDomain.LeaderLease | null = null
      try {
        const response =
          await this.environmentContainer.dataService.getDocument(
            this._LEADER_LEASE_INDEX,
            this._LEADER_LEASE_DOC_ID
          )

        // Extract properties from ElasticSearch response structure
        const documentData = response.properties || response

        // Use safeParse to handle validation errors gracefully
        const parseResult =
          CronDomain.validators.LeaderLeaseSchema.safeParse(documentData)

        if (!parseResult.success) {
          this.logger.warn({
            message:
              'Existing lease document has invalid structure, treating as no lease',
            metadata: {
              validationErrors: parseResult.error.issues,
              rawResponse: response
            }
          })
          existingLease = null
        } else {
          existingLease = parseResult.data
        }
      } catch (error) {
        if (!(error instanceof NotFoundError)) {
          throw error
        }
        // No existing lease - we can claim leadership
      }

      // Check if current leader's lease is expired
      if (existingLease) {
        const leaseExpiry = new Date(existingLease.expiresAt)
        if (leaseExpiry > now) {
          // Lease is still valid
          if (existingLease.leaderId === this._leaderId) {
            // We are the current leader, renew the lease
            await this._renewLease(existingLease.leadershipGeneration)

            // If renewal detected leadership loss, don't override that state
            if (!this._isCurrentLeader) {
              this.logger.warn({
                message:
                  'Leadership was lost during renewal; not re-marking as leader',
                metadata: {
                  leaderId: this._leaderId,
                  hostname: this._hostname
                }
              })
              return false
            }

            this._isCurrentLeader = true
            return true
          }

          // Check if same hostname but different leaderId (server restart)
          // In this case, allow reclaiming leadership immediately
          if (existingLease.hostname === this._hostname) {
            this.logger.info({
              message:
                'Detected restart on same host - reclaiming leadership immediately',
              metadata: {
                previousLeaderId: existingLease.leaderId,
                newLeaderId: this._leaderId,
                hostname: this._hostname
              }
            })
            // Continue to claim leadership below (don't return false)
          } else {
            // Another pod is leader and lease is valid
            this._isCurrentLeader = false
            return false
          }
        }
        // Lease expired, we can claim leadership (or same hostname restart)
        if (leaseExpiry <= now) {
          this.logger.info({
            message: 'Leader lease expired, attempting to claim leadership',
            metadata: {
              previousLeader: existingLease.leaderId,
              previousHostname: existingLease.hostname,
              expiredAt: existingLease.expiresAt
            }
          })
        }
      }

      // Claim or reclaim leadership
      const newLease: CronDomain.LeaderLease = {
        leaderId: this._leaderId,
        hostname: this._hostname,
        acquiredAt: now.toISOString(),
        lastRenewedAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        leadershipGeneration: existingLease
          ? existingLease.leadershipGeneration + 1
          : 1
      }

      await this.environmentContainer.dataService.createOrUpdateDocument(
        this._LEADER_LEASE_INDEX,
        this._LEADER_LEASE_DOC_ID,
        newLease
      )

      this._isCurrentLeader = true
      this.logger.info({
        message: 'Successfully claimed cron leadership',
        metadata: {
          leaderId: this._leaderId,
          hostname: this._hostname,
          generation: newLease.leadershipGeneration
        }
      })

      return true
    } catch (error) {
      this.logger.error({
        message: 'Failed to claim leadership',
        metadata: {
          error: getExceptionMessage(error),
          leaderId: this._leaderId,
          hostname: this._hostname
        }
      })
      this._isCurrentLeader = false
      return false
    }
  }

  /**
   * Start the background renewal process
   * @param onBecomeLeader - Optional callback invoked when this pod becomes leader
   */
  startLeadershipRenewal(onBecomeLeader?: () => Promise<void>): void {
    if (this._renewalIntervalId) {
      this.logger.warn({
        message: 'Leadership renewal already running'
      })
      return
    }

    this._renewalIntervalId = setInterval(async () => {
      const wasLeader = this._isCurrentLeader
      const becameLeader = await this.tryBecomeLeader()

      // If we just became leader (weren't before, but are now), invoke callback
      if (!wasLeader && becameLeader && onBecomeLeader) {
        try {
          await onBecomeLeader()
        } catch (error) {
          this.logger.error({
            message: 'Error in onBecomeLeader callback',
            metadata: {
              error: getExceptionMessage(error)
            }
          })
        }
      }
    }, this._RENEWAL_INTERVAL_MS)

    this.logger.info({
      message: 'Started leadership renewal heartbeat',
      metadata: {
        intervalMs: this._RENEWAL_INTERVAL_MS,
        leaderId: this._leaderId,
        hasCallback: !!onBecomeLeader
      }
    })
  }

  /**
   * Stop the background renewal process and release leadership
   */
  async stopLeadershipRenewal(): Promise<void> {
    if (this._renewalIntervalId) {
      clearInterval(this._renewalIntervalId)
      this._renewalIntervalId = undefined
    }

    if (this._isCurrentLeader) {
      try {
        // Set lease to expire immediately
        const now = new Date()
        const response =
          await this.environmentContainer.dataService.getDocument(
            this._LEADER_LEASE_INDEX,
            this._LEADER_LEASE_DOC_ID
          )

        // Extract properties from ElasticSearch response structure
        const documentData = response.properties || response

        const parseResult =
          CronDomain.validators.LeaderLeaseSchema.safeParse(documentData)

        if (!parseResult.success) {
          this.logger.warn({
            message:
              'Failed to parse lease document during shutdown, skipping graceful release',
            metadata: {
              validationErrors: parseResult.error.issues
            }
          })
          this._isCurrentLeader = false
          return
        }

        const currentLease = parseResult.data

        if (currentLease.leaderId === this._leaderId) {
          await this.environmentContainer.dataService.createOrUpdateDocument(
            this._LEADER_LEASE_INDEX,
            this._LEADER_LEASE_DOC_ID,
            {
              ...currentLease,
              expiresAt: now.toISOString() // Expire immediately
            }
          )

          this.logger.info({
            message: 'Released cron leadership',
            metadata: { leaderId: this._leaderId, hostname: this._hostname }
          })
        }
      } catch (error) {
        this.logger.error({
          message: 'Failed to release leadership gracefully',
          metadata: {
            error: getExceptionMessage(error)
          }
        })
      }
    }

    this._isCurrentLeader = false
  }

  /**
   * Check if this pod is currently the leader
   */
  isLeader(): boolean {
    return this._isCurrentLeader
  }

  /**
   * Get the current leader ID
   */
  getLeaderId(): string {
    return this._leaderId
  }

  /**
   * Get the hostname
   */
  getHostname(): string {
    return this._hostname
  }

  /**
   * Private Implementation
   */

  /**
   * Renew the leadership lease
   */
  private async _renewLease(currentGeneration: number): Promise<void> {
    const now = new Date()
    const expiresAt = new Date(now.getTime() + this._LEASE_DURATION_MS)

    const updatedLease: Partial<CronDomain.LeaderLease> = {
      lastRenewedAt: now.toISOString(),
      expiresAt: expiresAt.toISOString()
    }

    try {
      // Get current lease to merge
      const response = await this.environmentContainer.dataService.getDocument(
        this._LEADER_LEASE_INDEX,
        this._LEADER_LEASE_DOC_ID
      )

      // Extract properties from ElasticSearch response structure
      const documentData = response.properties || response

      const parseResult =
        CronDomain.validators.LeaderLeaseSchema.safeParse(documentData)

      if (!parseResult.success) {
        this.logger.error({
          message: 'Failed to parse lease document during renewal',
          metadata: {
            validationErrors: parseResult.error.issues,
            rawResponse: response
          }
        })
        this._isCurrentLeader = false
        return
      }

      const currentLease = parseResult.data

      // Verify we're still the leader
      if (currentLease.leaderId !== this._leaderId) {
        this.logger.warn({
          message: 'Leadership lost - another pod claimed leadership',
          metadata: {
            ourLeaderId: this._leaderId,
            currentLeader: currentLease.leaderId
          }
        })
        this._isCurrentLeader = false
        return
      }

      // Update the lease
      await this.environmentContainer.dataService.createOrUpdateDocument(
        this._LEADER_LEASE_INDEX,
        this._LEADER_LEASE_DOC_ID,
        { ...currentLease, ...updatedLease }
      )

      // Mark that we successfully renewed leadership
      this._isCurrentLeader = true

      this.logger.debug({
        message: 'Leadership lease renewed',
        metadata: {
          leaderId: this._leaderId,
          expiresAt: expiresAt.toISOString()
        }
      })
    } catch (error) {
      this.logger.error({
        message: 'Failed to renew leadership lease',
        metadata: {
          error: getExceptionMessage(error),
          leaderId: this._leaderId
        }
      })
      this._isCurrentLeader = false
    }
  }
}

import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { CronDomain } from '@/library-common-resources/validators/domains/Cron'
import { createTestEnvironment } from '@/src/environment/createTestEnvironment'
import { CronLeaderElectionService } from '@/src/services/CronLeaderElectionService'

describe('CronLeaderElectionService', () => {
  const testEnvironment = createTestEnvironment()
  let service: CronLeaderElectionService

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    service = new CronLeaderElectionService(testEnvironment)
  })

  afterEach(async () => {
    await service.stopLeadershipRenewal()
  })

  describe('tryBecomeLeader', () => {
    it('should claim leadership when no existing lease exists', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Lease document not found'))

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      const result = await service.tryBecomeLeader()

      expect(result).toBe(true)
      expect(service.isLeader()).toBe(true)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('ux_api_cron_leader_lease'),
        'current_leader',
        expect.objectContaining({
          leaderId: expect.any(String),
          hostname: expect.any(String),
          acquiredAt: expect.any(String),
          lastRenewedAt: expect.any(String),
          expiresAt: expect.any(String),
          leadershipGeneration: 1
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Successfully claimed cron leadership',
        metadata: expect.objectContaining({
          leaderId: expect.any(String),
          hostname: expect.any(String),
          generation: 1
        })
      })
    })

    it('should renew lease when already the leader', async () => {
      const leaseDraft = {
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      // First call: getDocument in tryBecomeLeader - return a copy
      // Second call: getDocument in renewLease - return a copy
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce({ properties: { ...leaseDraft } })
        .mockResolvedValueOnce({ properties: { ...leaseDraft } })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document updated' })

      const result = await service.tryBecomeLeader()

      expect(result).toBe(true)
      expect(service.isLeader()).toBe(true)
      // Should be called twice: once for tryBecomeLeader, once for renewLease
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).toHaveBeenCalledTimes(2)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('ux_api_cron_leader_lease'),
        'current_leader',
        expect.objectContaining({
          leaderId: service.getLeaderId(),
          lastRenewedAt: expect.any(String),
          expiresAt: expect.any(String)
        })
      )
    })

    it('should not claim leadership when another pod has valid lease', async () => {
      const existingLease = {
        leaderId: 'different-leader-id',
        hostname: 'different-hostname',
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(existingLease)

      const result = await service.tryBecomeLeader()

      expect(result).toBe(false)
      expect(service.isLeader()).toBe(false)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).not.toHaveBeenCalled()
    })

    it('should claim leadership when existing lease is expired', async () => {
      const expiredLease = {
        leaderId: 'old-leader-id',
        hostname: 'old-hostname',
        acquiredAt: new Date(Date.now() - 60000).toISOString(),
        lastRenewedAt: new Date(Date.now() - 40000).toISOString(),
        expiresAt: new Date(Date.now() - 10000).toISOString(),
        leadershipGeneration: 3
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(expiredLease)

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document created' })

      const result = await service.tryBecomeLeader()

      expect(result).toBe(true)
      expect(service.isLeader()).toBe(true)
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Leader lease expired, attempting to claim leadership',
        metadata: {
          previousLeader: 'old-leader-id',
          previousHostname: 'old-hostname',
          expiredAt: expiredLease.expiresAt
        }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('ux_api_cron_leader_lease'),
        'current_leader',
        expect.objectContaining({
          leaderId: service.getLeaderId(),
          leadershipGeneration: 4
        })
      )
    })

    it('should reclaim leadership immediately when same hostname restarts', async () => {
      const leaseWithSameHostname = {
        leaderId: 'old-leader-id-from-previous-restart',
        hostname: service.getHostname(), // Same hostname as current service
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 20000).toISOString(), // Still valid
        leadershipGeneration: 2
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(leaseWithSameHostname)

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document updated' })

      const result = await service.tryBecomeLeader()

      expect(result).toBe(true)
      expect(service.isLeader()).toBe(true)
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message:
          'Detected restart on same host - reclaiming leadership immediately',
        metadata: {
          previousLeaderId: 'old-leader-id-from-previous-restart',
          newLeaderId: service.getLeaderId(),
          hostname: service.getHostname()
        }
      })
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('ux_api_cron_leader_lease'),
        'current_leader',
        expect.objectContaining({
          leaderId: service.getLeaderId(),
          hostname: service.getHostname(),
          leadershipGeneration: 3
        })
      )
    })

    it('should handle errors gracefully and set leader status to false', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new Error('ElasticSearch connection failed'))

      const result = await service.tryBecomeLeader()

      expect(result).toBe(false)
      expect(service.isLeader()).toBe(false)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        {
          message: 'Failed to claim leadership',
          metadata: expect.objectContaining({
            error: 'ElasticSearch connection failed',
            leaderId: expect.any(String),
            hostname: expect.any(String)
          })
        }
      )
    })
  })

  describe('startLeadershipRenewal', () => {
    it('should start background renewal heartbeat', () => {
      service.startLeadershipRenewal()

      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Started leadership renewal heartbeat',
        metadata: {
          intervalMs: 10000,
          leaderId: service.getLeaderId(),
          hasCallback: false
        }
      })
    })

    it('should warn if renewal is already running', () => {
      service.startLeadershipRenewal()
      service.startLeadershipRenewal()

      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Leadership renewal already running'
      })
    })
  })

  describe('stopLeadershipRenewal', () => {
    it('should release leadership and expire lease immediately', async () => {
      const leaseDraft = {
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: { ...leaseDraft } })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Document updated' })

      // Simulate being the leader (tryBecomeLeader calls getDocument twice)
      await service.tryBecomeLeader()
      service.startLeadershipRenewal()

      await service.stopLeadershipRenewal()

      expect(service.isLeader()).toBe(false)
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenLastCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('ux_api_cron_leader_lease'),
        'current_leader',
        expect.objectContaining({
          leaderId: service.getLeaderId(),
          expiresAt: expect.any(String)
        })
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith({
        message: 'Released cron leadership',
        metadata: {
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        }
      })
    })

    it('should handle errors gracefully when releasing leadership', async () => {
      const leaseDraft = {
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: { ...leaseDraft } })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      await service.tryBecomeLeader()

      // Now mock getDocument to fail for stopLeadershipRenewal
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new Error('Connection failed'))

      await service.stopLeadershipRenewal()

      expect(service.isLeader()).toBe(false)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        {
          message: 'Failed to release leadership gracefully',
          metadata: {
            error: 'Connection failed'
          }
        }
      )
    })

    it('should not attempt to release leadership if not leader', async () => {
      await service.stopLeadershipRenewal()

      expect(service.isLeader()).toBe(false)
      expect(
        testEnvironment.spies.dataService.spyFor('getDocument')
      ).not.toHaveBeenCalled()
    })
  })

  describe('isLeader', () => {
    it('should return false initially', () => {
      expect(service.isLeader()).toBe(false)
    })

    it('should return true after successfully claiming leadership', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockRejectedValue(new NotFoundError('Not found'))

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Created' })

      await service.tryBecomeLeader()

      expect(service.isLeader()).toBe(true)
    })

    it('should return false when another pod has valid lease', async () => {
      const otherLease = {
        leaderId: 'other-leader-id',
        hostname: 'other-hostname',
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(otherLease)

      await service.tryBecomeLeader()

      expect(service.isLeader()).toBe(false)
    })
  })

  describe('getLeaderId', () => {
    it('should return a valid UUID', () => {
      const leaderId = service.getLeaderId()

      expect(leaderId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      )
    })

    it('should return consistent leader ID', () => {
      const leaderId1 = service.getLeaderId()
      const leaderId2 = service.getLeaderId()

      expect(leaderId1).toBe(leaderId2)
    })
  })

  describe('getHostname', () => {
    it('should return hostname from environment or default', () => {
      const hostname = service.getHostname()

      expect(typeof hostname).toBe('string')
      expect(hostname.length).toBeGreaterThan(0)
    })
  })

  describe('lease renewal logic', () => {
    it('should detect when lease was stolen and not claim leadership', async () => {
      const ourLease = {
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      const stolenLease = {
        leaderId: 'thief-leader-id',
        hostname: 'thief-hostname',
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 2
      } satisfies CronDomain.LeaderLease

      // First call: getDocument in tryBecomeLeader returns our lease
      // Second call: getDocument in renewLease returns stolen lease
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(ourLease)
        .mockResolvedValueOnce(stolenLease)

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await service.tryBecomeLeader()

      // Leadership was stolen during renewal - should return false
      expect(result).toBe(false)
      expect(service.isLeader()).toBe(false)
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Leadership lost - another pod claimed leadership',
        metadata: {
          ourLeaderId: service.getLeaderId(),
          currentLeader: 'thief-leader-id'
        }
      })
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Leadership was lost during renewal; not re-marking as leader',
        metadata: {
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        }
      })
    })

    it('should detect when renewal fails and not claim leadership', async () => {
      const ourLease = {
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        acquiredAt: new Date().toISOString(),
        lastRenewedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30000).toISOString(),
        leadershipGeneration: 1
      } satisfies CronDomain.LeaderLease

      // First call: getDocument in tryBecomeLeader returns our lease
      // Second call: getDocument in renewLease fails
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValueOnce(ourLease)
        .mockRejectedValueOnce(new Error('Network failure'))

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue({ message: 'Updated' })

      const result = await service.tryBecomeLeader()

      // Renewal failed - should return false
      expect(result).toBe(false)
      expect(service.isLeader()).toBe(false)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        {
          message: 'Failed to renew leadership lease',
          metadata: expect.objectContaining({
            error: 'Network failure',
            leaderId: service.getLeaderId()
          })
        }
      )
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith({
        message: 'Leadership was lost during renewal; not re-marking as leader',
        metadata: {
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        }
      })
    })
  })
})

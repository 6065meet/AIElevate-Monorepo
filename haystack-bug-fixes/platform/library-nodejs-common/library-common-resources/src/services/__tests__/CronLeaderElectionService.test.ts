import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotFoundError } from '../../errors/exceptions'
import type { Logger } from '../../types/Logger'
import type { CronDomain } from '../../validators/domains/Cron'
import { CronLeaderElectionService } from '../CronLeaderElectionService'
import type { DataService } from '../DataService'

describe('CronLeaderElectionService', () => {
  let service: CronLeaderElectionService
  let mockLogger: Logger
  let mockDataService: DataService
  let mockGetEsIndex: (index: string) => string

  beforeEach(() => {
    // Create mock logger
    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      level: 'silent'
    } as unknown as Logger

    // Create mock data service
    mockDataService = {
      getDocument: vi.fn(),
      searchDocuments: vi.fn(),
      createOrUpdateDocument: vi.fn(),
      deleteDocument: vi.fn()
    } as unknown as DataService

    // Create mock ES index function
    mockGetEsIndex = (index: string) => `test_${index}`

    service = new CronLeaderElectionService({
      serviceName: 'test-service',
      dataService: mockDataService,
      logger: mockLogger,
      getEsIndex: mockGetEsIndex
    })
  })

  it('should claim leadership when no existing lease exists', async () => {
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Lease document not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(true)
    expect(service.isLeader()).toBe(true)
    expect(mockDataService.createOrUpdateDocument).toHaveBeenCalledWith(
      'test_ux_api_cron_leader_lease',
      'current_leader_test-service',
      expect.objectContaining({
        leaderId: expect.any(String),
        hostname: expect.any(String),
        acquiredAt: expect.any(String),
        lastRenewedAt: expect.any(String),
        expiresAt: expect.any(String),
        leadershipGeneration: 1
      })
    )
    expect(mockLogger.info).toHaveBeenCalledWith({
      message: 'Successfully claimed cron leadership',
      metadata: expect.objectContaining({
        leaderId: expect.any(String),
        hostname: expect.any(String),
        generation: 1
      })
    })
  })

  it('should renew lease when already the leader', async () => {
    const leaseDraft: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: service.getLeaderId(),
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument)
      .mockResolvedValueOnce({ properties: { ...leaseDraft } })
      .mockResolvedValueOnce({ properties: { ...leaseDraft } })
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document updated'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(true)
    expect(service.isLeader()).toBe(true)
    expect(mockDataService.getDocument).toHaveBeenCalledTimes(2)
    expect(mockDataService.createOrUpdateDocument).toHaveBeenCalledWith(
      'test_ux_api_cron_leader_lease',
      'current_leader_test-service',
      expect.objectContaining({
        leaderId: service.getLeaderId(),
        lastRenewedAt: expect.any(String),
        expiresAt: expect.any(String)
      })
    )
  })

  it('should not claim leadership when another pod has valid lease', async () => {
    const existingLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: 'different-leader-id',
      hostname: 'different-hostname',
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue(existingLease)

    const result = await service.tryBecomeLeader()

    expect(result).toBe(false)
    expect(service.isLeader()).toBe(false)
    expect(mockDataService.createOrUpdateDocument).not.toHaveBeenCalled()
  })

  it('should claim leadership when existing lease is expired', async () => {
    const expiredLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: 'old-leader-id',
      hostname: 'old-hostname',
      acquiredAt: new Date(Date.now() - 60000).toISOString(),
      lastRenewedAt: new Date(Date.now() - 40000).toISOString(),
      expiresAt: new Date(Date.now() - 10000).toISOString(),
      leadershipGeneration: 3
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue(expiredLease)
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document created'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(true)
    expect(service.isLeader()).toBe(true)
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Leader lease expired, attempting to claim leadership',
        metadata: expect.objectContaining({
          previousLeader: 'old-leader-id',
          previousHostname: 'old-hostname',
          expiredAt: expiredLease.expiresAt
        })
      })
    )
    expect(mockDataService.createOrUpdateDocument).toHaveBeenCalledWith(
      'test_ux_api_cron_leader_lease',
      'current_leader_test-service',
      expect.objectContaining({
        leaderId: service.getLeaderId(),
        leadershipGeneration: 4
      })
    )
  })

  it('should reclaim leadership immediately when same hostname restarts', async () => {
    const leaseWithSameHostname: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: 'old-leader-id-from-previous-restart',
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 20000).toISOString(),
      leadershipGeneration: 2
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue(
      leaseWithSameHostname
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document updated'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(true)
    expect(service.isLeader()).toBe(true)
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message:
          'Detected restart on same host - reclaiming leadership immediately',
        metadata: expect.objectContaining({
          previousLeaderId: 'old-leader-id-from-previous-restart',
          newLeaderId: service.getLeaderId(),
          hostname: service.getHostname()
        })
      })
    )
    expect(mockDataService.createOrUpdateDocument).toHaveBeenCalledWith(
      'test_ux_api_cron_leader_lease',
      'current_leader_test-service',
      expect.objectContaining({
        leaderId: service.getLeaderId(),
        hostname: service.getHostname(),
        leadershipGeneration: 3
      })
    )
  })

  it('should handle errors gracefully and set leader status to false', async () => {
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new Error('ElasticSearch connection failed')
    )

    const result = await service.tryBecomeLeader()

    expect(result).toBe(false)
    expect(service.isLeader()).toBe(false)
    expect(mockLogger.error).toHaveBeenCalledWith({
      message: 'Failed to claim leadership',
      metadata: expect.objectContaining({
        error: 'ElasticSearch connection failed',
        leaderId: expect.any(String),
        hostname: expect.any(String)
      })
    })
  })

  it('should start background renewal heartbeat', () => {
    service.startLeadershipRenewal()

    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Started leadership renewal heartbeat',
        metadata: expect.objectContaining({
          intervalMs: 10000,
          leaderId: service.getLeaderId(),
          hasCallback: false
        })
      })
    )
  })

  it('should warn if renewal is already running', () => {
    service.startLeadershipRenewal()
    service.startLeadershipRenewal()

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Leadership renewal already running'
      })
    )
  })

  it('should release leadership and expire lease immediately', async () => {
    const leaseDraft: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: service.getLeaderId(),
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue({
      properties: { ...leaseDraft }
    })
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Document updated'
    })

    await service.tryBecomeLeader()
    service.startLeadershipRenewal()
    await service.stopLeadershipRenewal()

    expect(service.isLeader()).toBe(false)
    expect(mockDataService.createOrUpdateDocument).toHaveBeenLastCalledWith(
      'test_ux_api_cron_leader_lease',
      'current_leader_test-service',
      expect.objectContaining({
        leaderId: service.getLeaderId(),
        expiresAt: expect.any(String)
      })
    )
    expect(mockLogger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Released cron leadership',
        metadata: expect.objectContaining({
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        })
      })
    )
  })

  it('should handle errors gracefully when releasing leadership', async () => {
    const leaseDraft: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: service.getLeaderId(),
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue({
      properties: { ...leaseDraft }
    })
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Updated'
    })

    await service.tryBecomeLeader()

    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new Error('Connection failed')
    )

    await service.stopLeadershipRenewal()

    expect(service.isLeader()).toBe(false)
    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Failed to release leadership gracefully',
        metadata: expect.objectContaining({
          error: 'Connection failed'
        })
      })
    )
  })

  it('should not attempt to release leadership if not leader', async () => {
    await service.stopLeadershipRenewal()

    expect(service.isLeader()).toBe(false)
    expect(mockDataService.getDocument).not.toHaveBeenCalled()
  })

  it('should return false initially', () => {
    expect(service.isLeader()).toBe(false)
  })

  it('should return true after successfully claiming leadership', async () => {
    vi.mocked(mockDataService.getDocument).mockRejectedValue(
      new NotFoundError('Not found')
    )
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Created'
    })

    await service.tryBecomeLeader()

    expect(service.isLeader()).toBe(true)
  })

  it('should return false when another pod has valid lease', async () => {
    const otherLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: 'other-leader-id',
      hostname: 'other-hostname',
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument).mockResolvedValue(otherLease)

    await service.tryBecomeLeader()

    expect(service.isLeader()).toBe(false)
  })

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

  it('should return hostname from environment or default', () => {
    const hostname = service.getHostname()

    expect(typeof hostname).toBe('string')
    expect(hostname.length).toBeGreaterThan(0)
  })

  it('should detect when lease was stolen and not claim leadership', async () => {
    const ourLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: service.getLeaderId(),
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    const stolenLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: 'thief-leader-id',
      hostname: 'thief-hostname',
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 2
    }

    vi.mocked(mockDataService.getDocument)
      .mockResolvedValueOnce(ourLease)
      .mockResolvedValueOnce(stolenLease)
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Updated'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(false)
    expect(service.isLeader()).toBe(false)
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Leadership lost - another pod claimed leadership',
        metadata: expect.objectContaining({
          ourLeaderId: service.getLeaderId(),
          currentLeader: 'thief-leader-id'
        })
      })
    )
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Leadership was lost during renewal; not re-marking as leader',
        metadata: expect.objectContaining({
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        })
      })
    )
  })

  it('should detect when renewal fails and not claim leadership', async () => {
    const ourLease: CronDomain.LeaderLease = {
      service: 'test-service',
      leaderId: service.getLeaderId(),
      hostname: service.getHostname(),
      acquiredAt: new Date().toISOString(),
      lastRenewedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      leadershipGeneration: 1
    }

    vi.mocked(mockDataService.getDocument)
      .mockResolvedValueOnce(ourLease)
      .mockRejectedValueOnce(new Error('Network failure'))
    vi.mocked(mockDataService.createOrUpdateDocument).mockResolvedValue({
      message: 'Updated'
    })

    const result = await service.tryBecomeLeader()

    expect(result).toBe(false)
    expect(service.isLeader()).toBe(false)
    expect(mockLogger.error).toHaveBeenCalledWith({
      message: 'Failed to renew leadership lease',
      metadata: expect.objectContaining({
        error: 'Network failure',
        leaderId: service.getLeaderId()
      })
    })
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Leadership was lost during renewal; not re-marking as leader',
        metadata: expect.objectContaining({
          leaderId: service.getLeaderId(),
          hostname: service.getHostname()
        })
      })
    )
  })
})

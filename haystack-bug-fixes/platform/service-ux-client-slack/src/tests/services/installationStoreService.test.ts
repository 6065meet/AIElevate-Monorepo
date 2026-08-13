import type { Installation, InstallationQuery } from '@slack/oauth'
import Database from '../../services/database'
import {
  deleteInstallation,
  fetchInstallation,
  storeInstallation
} from '../../services/installationStoreService'

jest.mock('../../services/database')

describe('installationStore', () => {
  const installation: Installation = {
    isEnterpriseInstall: false,
    team: { id: 'T12345' },
    enterprise: undefined
  } as Installation

  const enterpriseInstallation: Installation = {
    isEnterpriseInstall: true,
    enterprise: { id: 'E12345' },
    team: undefined
  } as Installation

  const teamInstallQuery: InstallationQuery<boolean> = {
    teamId: 'T12345',
    isEnterpriseInstall: false,
    enterpriseId: undefined
  }

  const enterpriseInstallQuery: InstallationQuery<boolean> = {
    enterpriseId: 'E12345',
    isEnterpriseInstall: true,
    teamId: undefined
  }

  let mockSet: jest.SpyInstance
  let mockGet: jest.SpyInstance
  let mockDelete: jest.SpyInstance

  beforeEach(() => {
    mockSet = jest.spyOn(Database.prototype, 'set')
    mockGet = jest.spyOn(Database.prototype, 'get')
    mockDelete = jest.spyOn(Database.prototype, 'delete')
  })

  afterEach(() => {
    mockSet.mockClear()
    mockGet.mockClear()
    mockDelete.mockClear()
  })

  describe('storeInstallation', () => {
    it('should store team installation', async () => {
      await storeInstallation(installation)
      expect(mockSet).toHaveBeenCalledWith('T12345', installation)
    })

    it('should store enterprise installation', async () => {
      await storeInstallation(enterpriseInstallation)
      expect(mockSet).toHaveBeenCalledWith('E12345', enterpriseInstallation)
    })

    it('should throw an error if installation data is invalid', async () => {
      await expect(
        storeInstallation({
          ...installation,
          team: undefined,
          enterprise: undefined
        })
      ).rejects.toThrow('Failed saving installation data to installationStore')
    })
  })

  describe('fetchInstallation', () => {
    it('should fetch team installation', async () => {
      mockGet.mockResolvedValue(installation)
      const installQuery: InstallationQuery<boolean> = {
        teamId: 'T12345',
        isEnterpriseInstall: false,
        enterpriseId: undefined
      }
      const result = await fetchInstallation(installQuery)
      expect(mockGet).toHaveBeenCalledWith('T12345')
      expect(result).toEqual(installation)
    })

    it('should fetch enterprise installation', async () => {
      mockGet.mockResolvedValue(enterpriseInstallation)
      const installQuery: InstallationQuery<boolean> = {
        enterpriseId: 'E12345',
        isEnterpriseInstall: true,
        teamId: undefined
      }
      const result = await fetchInstallation(installQuery)
      expect(mockGet).toHaveBeenCalledWith('E12345')
      expect(result).toEqual(enterpriseInstallation)
    })

    it('should throw an error if installationQuery is invalid', async () => {
      await expect(
        fetchInstallation({
          teamId: undefined,
          enterpriseId: undefined,
          isEnterpriseInstall: false
        })
      ).rejects.toThrow('Failed fetching installation')
    })
  })

  describe('deleteInstallation', () => {
    it('should delete team installation', async () => {
      await deleteInstallation(teamInstallQuery)
      expect(mockDelete).toHaveBeenCalledWith('T12345')
    })

    it('should delete enterprise installation', async () => {
      await deleteInstallation(enterpriseInstallQuery)
      expect(mockDelete).toHaveBeenCalledWith('E12345')
    })

    it('should throw an error if installationQuery is invalid', async () => {
      await expect(
        deleteInstallation({
          teamId: undefined,
          enterpriseId: undefined,
          isEnterpriseInstall: false
        })
      ).rejects.toThrow('Failed to delete installation')
    })
  })
})

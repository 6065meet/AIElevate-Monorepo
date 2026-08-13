import { appConfig, type EsIndex } from '@/src/config'
import { ConfigEntity } from '@/src/config/ConfigEntity'

describe('ConfigEntity', () => {
  const mockAppConfig = appConfig
  const mockSuffixes = {
    truepay_contracts: 'test_suffix',
    truepay_payers: '_underscore_suffix',
    contract_provisions: ''
  }

  let configEntity: ConfigEntity

  beforeEach(() => {
    configEntity = new ConfigEntity(mockAppConfig, mockSuffixes)
  })

  describe('getEsIndex', () => {
    it('should return base index when no suffix is defined', () => {
      const index: EsIndex = 'authentication_configurations'
      const result = configEntity.getEsIndex(index)

      expect(result).toBe('authentication_configurations')
    })

    it('should return base index when suffix is empty string', () => {
      const index: EsIndex = 'contract_provisions'
      const result = configEntity.getEsIndex(index)

      expect(result).toBe('contract_provisions')
    })

    it('should apply suffix with underscore prefix when suffix lacks one', () => {
      const index: EsIndex = 'truepay_contracts'
      const result = configEntity.getEsIndex(index)

      expect(result).toBe('truepay_contracts_test_suffix')
    })

    it('should apply suffix without adding extra underscore when suffix has one', () => {
      const index: EsIndex = 'truepay_payers'
      const result = configEntity.getEsIndex(index)

      expect(result).toBe('truepay_payers_underscore_suffix')
    })

    it('should use environment variable override if defined', () => {
      const originalEnv = process.env.AUTHENTICATION_CONFIGURATIONS_INDEX
      process.env.AUTHENTICATION_CONFIGURATIONS_INDEX = 'custom_auth_index'

      const index: EsIndex = 'authentication_configurations'
      const result = configEntity.getEsIndex(index)

      expect(result).toBe('custom_auth_index')

      if (originalEnv !== undefined) {
        process.env.AUTHENTICATION_CONFIGURATIONS_INDEX = originalEnv
      } else {
        delete process.env.AUTHENTICATION_CONFIGURATIONS_INDEX
      }
    })
  })

  describe('rawConfig', () => {
    it('should return the original appConfig', () => {
      const result = configEntity.rawConfig

      expect(result).toBe(mockAppConfig)
    })
  })
})

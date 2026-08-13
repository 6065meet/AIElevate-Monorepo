import { describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { PayerEntity } from '@/src/entities/PayerEntity'

describe('PayerEntity', () => {
  describe('parentPayer computed property', () => {
    it('should identify Aetna payers', () => {
      const payer: ContractDomain.Payer = {
        id: '1',
        payer_name: 'Aetna Better Health',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('aetna')
    })

    it('should identify Aetna payers (case insensitive)', () => {
      const payer: ContractDomain.Payer = {
        id: '1',
        payer_name: 'aetna medicare',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('aetna')
    })

    it('should identify United Healthcare payers', () => {
      const payer: ContractDomain.Payer = {
        id: '2',
        payer_name: 'United Healthcare Community Plan',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('united-healthcare')
    })

    it('should identify United Healthcare with UHC abbreviation', () => {
      const payer: ContractDomain.Payer = {
        id: '2',
        payer_name: 'UHC Plus',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('united-healthcare')
    })

    it('should identify Cigna payers', () => {
      const payer: ContractDomain.Payer = {
        id: '3',
        payer_name: 'Cigna Healthcare',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('cigna')
    })

    it('should identify Blue Cross Blue Shield payers', () => {
      const payer: ContractDomain.Payer = {
        id: '4',
        payer_name: 'Blue Cross Blue Shield of Texas',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('blue-cross-blue-shield')
    })

    it('should identify BCBS with abbreviation', () => {
      const payer: ContractDomain.Payer = {
        id: '4',
        payer_name: 'BCBS Texas',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('blue-cross-blue-shield')
    })

    it('should identify Anthem payers', () => {
      const payer: ContractDomain.Payer = {
        id: '5',
        payer_name: 'Anthem Blue Cross Blue Shield',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('anthem')
    })

    it('should identify Humana payers', () => {
      const payer: ContractDomain.Payer = {
        id: '6',
        payer_name: 'Humana Gold Plus',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('humana')
    })

    it('should identify Medicare', () => {
      const payer: ContractDomain.Payer = {
        id: '7',
        payer_name: 'Medicare Part B',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('medicare')
    })

    it('should identify Medicaid', () => {
      const payer: ContractDomain.Payer = {
        id: '8',
        payer_name: 'Texas Medicaid',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('medicaid')
    })

    it('should identify Kaiser', () => {
      const payer: ContractDomain.Payer = {
        id: '9',
        payer_name: 'Kaiser Permanente',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('kaiser')
    })

    it('should identify Tricare', () => {
      const payer: ContractDomain.Payer = {
        id: '10',
        payer_name: 'Tricare Prime',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('tricare')
    })

    it('should return UNKNOWN for unrecognized payers', () => {
      const payer: ContractDomain.Payer = {
        id: '11',
        payer_name: 'Some Regional Insurance',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('unknown')
    })
  })

  describe('getDistinctParentPayers', () => {
    it('should return distinct parent payers', () => {
      const payers: ContractDomain.Payer[] = [
        {
          id: '2',
          payer_name: 'Aetna Medicare',
          external_payer_id: 'whatever'
        },
        {
          id: '3',
          payer_name: 'United Healthcare',
          external_payer_id: 'whatever'
        },
        {
          id: '1',
          payer_name: 'Aetna Better Health',
          external_payer_id: 'whatever'
        },
        { id: '4', payer_name: 'Cigna', external_payer_id: 'whatever' },
        {
          id: '5',
          payer_name: 'United Healthcare Plus',
          external_payer_id: 'whatever'
        }
      ]

      const entities = payers.map(p => new PayerEntity(p))
      const distinct = PayerEntity.getDistinctParentPayers(entities)

      expect(distinct).toHaveLength(3)
      expect(distinct).toContain('aetna')
      expect(distinct).toContain('united-healthcare')
      expect(distinct).toContain('cigna')
    })

    it('should return sorted distinct parent payers', () => {
      const payers: ContractDomain.Payer[] = [
        { external_payer_id: 'whatever', id: '2', payer_name: 'Aetna' },
        { external_payer_id: 'whatever', id: '3', payer_name: 'Cigna' },
        {
          external_payer_id: 'whatever',
          id: '1',
          payer_name: 'United Healthcare'
        }
      ]

      const entities = payers.map(p => new PayerEntity(p))
      const distinct = PayerEntity.getDistinctParentPayers(entities)

      // Should be sorted
      expect(distinct).toEqual(['aetna', 'cigna', 'united-healthcare'])
    })
  })

  describe('groupByParentPayer', () => {
    it('should group payers by their parent payer', () => {
      const payers: ContractDomain.Payer[] = [
        {
          id: '2',
          payer_name: 'Aetna Medicare',
          external_payer_id: 'whatever'
        },
        {
          id: '3',
          payer_name: 'United Healthcare',
          external_payer_id: 'whatever'
        },
        {
          id: '1',
          payer_name: 'Aetna Better Health',
          external_payer_id: 'whatever'
        },
        { id: '4', payer_name: 'Cigna', external_payer_id: 'whatever' }
      ]

      const entities = payers.map(p => new PayerEntity(p))
      const grouped = PayerEntity.groupByParentPayer(entities)

      expect(grouped.size).toBe(3)
      expect(grouped.get('aetna')).toHaveLength(2)
      expect(grouped.get('united-healthcare')).toHaveLength(1)
      expect(grouped.get('cigna')).toHaveLength(1)
    })
  })

  describe('basic properties', () => {
    it('should expose id and name properties', () => {
      const payer: ContractDomain.Payer = {
        id: '123',
        payer_name: 'Test Payer',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)

      expect(entity.id).toBe('123')
      expect(entity.name).toBe('Test Payer')
    })

    it('should expose raw payer data', () => {
      const payer: ContractDomain.Payer = {
        id: '123',
        payer_name: 'Test Payer',
        external_payer_id: 'whatever'
      }
      const entity = new PayerEntity(payer)

      expect(entity.raw).toEqual(payer)
    })
  })
})

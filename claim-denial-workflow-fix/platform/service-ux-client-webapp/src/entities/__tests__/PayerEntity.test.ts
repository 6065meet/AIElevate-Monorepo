import { describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { PayerEntity } from '@/src/entities/PayerEntity'

describe('PayerEntity', () => {
  describe('parentPayer computed property', () => {
    it('should identify Aetna payers', () => {
      const payer: ContractDomain.Payer = {
        id: '1',
        name: 'Aetna Better Health'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('aetna')
    })

    it('should identify Aetna payers (case insensitive)', () => {
      const payer: ContractDomain.Payer = { id: '1', name: 'aetna medicare' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('aetna')
    })

    it('should identify United Healthcare payers', () => {
      const payer: ContractDomain.Payer = {
        id: '2',
        name: 'United Healthcare Community Plan'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('united-healthcare')
    })

    it('should identify United Healthcare with UHC abbreviation', () => {
      const payer: ContractDomain.Payer = { id: '2', name: 'UHC Plus' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('united-healthcare')
    })

    it('should identify Cigna payers', () => {
      const payer: ContractDomain.Payer = { id: '3', name: 'Cigna Healthcare' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('cigna')
    })

    it('should identify Blue Cross Blue Shield payers', () => {
      const payer: ContractDomain.Payer = {
        id: '4',
        name: 'Blue Cross Blue Shield of Texas'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('blue-cross-blue-shield')
    })

    it('should identify BCBS with abbreviation', () => {
      const payer: ContractDomain.Payer = { id: '4', name: 'BCBS Texas' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('blue-cross-blue-shield')
    })

    it('should identify Anthem payers', () => {
      const payer: ContractDomain.Payer = {
        id: '5',
        name: 'Anthem Blue Cross Blue Shield'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('anthem')
    })

    it('should identify Humana payers', () => {
      const payer: ContractDomain.Payer = { id: '6', name: 'Humana Gold Plus' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('humana')
    })

    it('should identify Medicare', () => {
      const payer: ContractDomain.Payer = { id: '7', name: 'Medicare Part B' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('medicare')
    })

    it('should identify Medicaid', () => {
      const payer: ContractDomain.Payer = { id: '8', name: 'Texas Medicaid' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('medicaid')
    })

    it('should identify Kaiser', () => {
      const payer: ContractDomain.Payer = {
        id: '9',
        name: 'Kaiser Permanente'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('kaiser')
    })

    it('should identify Tricare', () => {
      const payer: ContractDomain.Payer = { id: '10', name: 'Tricare Prime' }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('tricare')
    })

    it('should return UNKNOWN for unrecognized payers', () => {
      const payer: ContractDomain.Payer = {
        id: '11',
        name: 'Some Regional Insurance'
      }
      const entity = new PayerEntity(payer)
      expect(entity.parentPayer).toBe('unknown')
    })
  })

  describe('getDistinctParentPayers', () => {
    it('should return distinct parent payers', () => {
      const payers: ContractDomain.Payer[] = [
        { id: '1', name: 'Aetna Better Health' },
        { id: '2', name: 'Aetna Medicare' },
        { id: '3', name: 'United Healthcare' },
        { id: '4', name: 'Cigna' },
        { id: '5', name: 'United Healthcare Plus' }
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
        { id: '1', name: 'United Healthcare' },
        { id: '2', name: 'Aetna' },
        { id: '3', name: 'Cigna' }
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
        { id: '1', name: 'Aetna Better Health' },
        { id: '2', name: 'Aetna Medicare' },
        { id: '3', name: 'United Healthcare' },
        { id: '4', name: 'Cigna' }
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
      const payer: ContractDomain.Payer = { id: '123', name: 'Test Payer' }
      const entity = new PayerEntity(payer)

      expect(entity.id).toBe('123')
      expect(entity.name).toBe('Test Payer')
    })

    it('should expose raw payer data', () => {
      const payer: ContractDomain.Payer = { id: '123', name: 'Test Payer' }
      const entity = new PayerEntity(payer)

      expect(entity.raw).toEqual(payer)
    })
  })
})

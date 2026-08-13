import { describe, expect, it } from 'vitest'
import type { CellTextMode } from './agGridCellTextMode'
import { cellTextMode } from './agGridCellTextMode'

describe('agGridCellTextMode', () => {
  describe('CellTextMode type', () => {
    it('should accept valid mode strings', () => {
      const ellipsis: CellTextMode = 'ellipsis'
      const wrap: CellTextMode = 'wrap'

      expect(ellipsis).toBe('ellipsis')
      expect(wrap).toBe('wrap')
    })
  })

  describe('cellTextMode utility', () => {
    it('should return correct properties for ellipsis mode', () => {
      const result = cellTextMode('ellipsis')

      expect(result).toEqual({
        wrapText: false,
        autoHeight: false,
        cellClass: 'cell-text-ellipsis'
      })
    })

    it('should return correct properties for wrap mode', () => {
      const result = cellTextMode('wrap')

      expect(result).toEqual({
        wrapText: true,
        autoHeight: true,
        cellClass: 'cell-text-wrap'
      })
    })

    it('should be spreadable into AG Grid ColDef', () => {
      const columnDef = {
        field: 'name',
        headerName: 'Name',
        width: 200,
        ...cellTextMode('ellipsis')
      }

      expect(columnDef).toEqual({
        field: 'name',
        headerName: 'Name',
        width: 200,
        wrapText: false,
        autoHeight: false,
        cellClass: 'cell-text-ellipsis'
      })
    })

    it('should work with type parameter', () => {
      interface TestData {
        id: string
        name: string
      }

      const result = cellTextMode<TestData>('wrap')

      expect(result).toEqual({
        wrapText: true,
        autoHeight: true,
        cellClass: 'cell-text-wrap'
      })
    })
  })

  describe('integration examples', () => {
    it('should create column definition with ellipsis mode', () => {
      interface RowData {
        id: string
        email: string
      }

      const colDef = {
        field: 'email' as const,
        headerName: 'Email',
        ...cellTextMode<RowData>('ellipsis')
      }

      expect(colDef.wrapText).toBe(false)
      expect(colDef.autoHeight).toBe(false)
      expect(colDef.cellClass).toBe('cell-text-ellipsis')
    })

    it('should create column definition with wrap mode', () => {
      interface RowData {
        id: string
        description: string
      }

      const colDef = {
        field: 'description' as const,
        headerName: 'Description',
        flex: 1,
        ...cellTextMode<RowData>('wrap')
      }

      expect(colDef.wrapText).toBe(true)
      expect(colDef.autoHeight).toBe(true)
      expect(colDef.cellClass).toBe('cell-text-wrap')
    })
  })
})

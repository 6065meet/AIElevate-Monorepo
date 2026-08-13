import { expect, it } from 'vitest'
import { ensureArray } from './ensureArray'

it('ensureArray returns the original array when null', () => {
  const result = ensureArray(null)
  expect(result).toEqual([])
})

it('ensureArray returns the original array when undefined', () => {
  const result = ensureArray(undefined)
  expect(result).toEqual([])
})

it('ensureArray returns the original array when given an empty array', () => {
  const result = ensureArray([])
  expect(result).toEqual([])
})

it('ensureArray returns an array when given a single value', () => {
  const randomValue = Math.random().toString()
  const result = ensureArray(randomValue)
  expect(result).toEqual([randomValue])
})

it('ensureArray returns an array when given multiple values', () => {
  const array = [Math.random().toString(), Math.random().toString()]
  const result = ensureArray(array)
  expect(result).toEqual(array)
})

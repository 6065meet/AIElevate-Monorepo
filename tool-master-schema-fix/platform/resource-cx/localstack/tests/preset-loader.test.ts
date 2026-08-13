import { rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { PresetLoader } from '../src/libs/helpers/PresetLoader'

describe('PresetLoader', () => {
  it('lists only loadable top-level presets with usage summaries in a table when a preset is missing', async () => {
    await expect(
      PresetLoader.create({
        env: 'dev',
        customer: 'ailevate',
        preset: 'missing-preset'
      })
    ).rejects.toThrow(
      /\| Preset\s+\| When to use\s+\| Description\s+\|[\s\S]*\| ai\s+\|/
    )

    await expect(
      PresetLoader.create({
        env: 'dev',
        customer: 'ailevate',
        preset: 'missing-preset'
      })
    ).rejects.not.toThrow(/definePreset|serviceCatalog/)
  })

  it('separates preset blocks so wrapped descriptions stay readable', async () => {
    await expect(
      PresetLoader.create({
        env: 'dev',
        customer: 'ailevate',
        preset: 'missing-preset'
      })
    ).rejects.toThrow(/\| ai\s+\|[\s\S]*\n\+[-+]+\+\n\| cx\s+\|/)
  })

  it('keeps listing valid presets when one preset import fails', async () => {
    const brokenPresetPath = path.resolve(
      __dirname,
      '../src/presets/custom-broken-test.ts'
    )

    await writeFile(
      brokenPresetPath,
      'throw new Error("Broken preset for help listing test")\n'
    )

    try {
      await expect(
        PresetLoader.create({
          env: 'dev',
          customer: 'ailevate',
          preset: 'missing-preset'
        })
      ).rejects.toThrow(
        /Available presets:[\s\S]*\| ai\s+\|[\s\S]*Preset warnings:[\s\S]*Skipped preset "custom-broken-test"/
      )
    } finally {
      await rm(brokenPresetPath, { force: true })
    }
  })
})

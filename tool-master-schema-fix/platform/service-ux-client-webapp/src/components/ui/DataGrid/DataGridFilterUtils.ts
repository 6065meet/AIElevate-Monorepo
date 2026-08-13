import type { FilterLanguageCallback } from '@/src/stores/GridStore'
import type { DataGridFilterUIConfig } from './DataGridFilterUIConfig'

export const resolveLang = (
  lang: string | FilterLanguageCallback,
  args: Parameters<FilterLanguageCallback>[0] = { count: 0 }
): string => (typeof lang === 'string' ? lang : lang(args))

export const toLangCallback =
  (lang: string | FilterLanguageCallback) =>
  (count: number): string =>
    typeof lang === 'string' ? `${count} ${lang}` : resolveLang(lang, { count })

export const applyRenderOption = (
  items: Array<{ value: string; label: string }>,
  renderOption: DataGridFilterUIConfig['renderOption']
): Array<Record<string, unknown>> =>
  renderOption
    ? items.map(opt => ({
        value: opt.value,
        label: renderOption(opt.value, opt.label),
        stringLabel: opt.label
      }))
    : items

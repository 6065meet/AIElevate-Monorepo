import type { i18n as I18nInstance } from 'i18next'
import type { JSX } from 'react'
import { Trans, type TransProps } from 'react-i18next'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  InterpolationsFor,
  TranslationKey,
  TranslationKeysWithInterpolations,
  TranslationKeysWithoutInterpolations
} from '@/src/libs/i18n/types'

const BASIC_HTML_COMPONENTS = {
  strong: <strong />,
  b: <strong />,
  em: <em />,
  i: <em />,
  span: <span />,
  p: <p />,
  br: <br />,
  dl: <dl />,
  dt: <dt />,
  dd: <dd />,
  ul: <ul />,
  ol: <ol />,
  li: <li />,
  errortext: <b className="text-token-error-text" />
} as const

// Base props shared by both overloads (omit things we control)
type BaseProps<K extends TranslationKey> = Omit<
  TransProps<K>,
  'i18n' | 't' | 'i18nKey' | 'values'
> & {
  /** allow overriding components */
  components?: TransProps<K>['components']
}

/**
 * Internal implementation shared by TypedTrans and TypedTransWithInterpolations
 */
function TypedTransImpl<K extends TranslationKey>(
  props: BaseProps<K> & {
    i18nKey: K
    values?: InterpolationsFor<K>
  }
): JSX.Element {
  const i18n = useTypedI18n()

  return (
    <Trans
      {...props}
      components={{ ...BASIC_HTML_COMPONENTS, ...props.components }}
      // Safe: the typed-i18n wrapper spreads the live i18next instance (its
      // member functions are bound own properties) and only narrows `t`'s
      // signature, so it is runtime-compatible with Trans's `i18n` prop. TS
      // cannot see this because the narrowed `t` overloads are not assignable
      // to i18next's `t`, so a cast at this third-party boundary is required.
      i18n={i18n as unknown as I18nInstance} // pass our typed i18n instance
      i18nKey={props.i18nKey} // fully typed key
      values={props.values} // typed via overload at call sites
    />
  )
}

// Overload 1: keys that require interpolations → values is required
export function TypedTrans<K extends TranslationKeysWithInterpolations>(
  props: BaseProps<K> & {
    i18nKey: K
    values: InterpolationsFor<K>
  }
): JSX.Element

// Overload 2: keys without interpolations → values is forbidden/optional undefined
export function TypedTrans<K extends TranslationKeysWithoutInterpolations>(
  props: BaseProps<K> & {
    i18nKey: K
    values?: undefined
  }
): JSX.Element

/**
 * Expose a typed version of Trans from react-i18next.
 */
export function TypedTrans<K extends TranslationKey>(
  props: BaseProps<K> & {
    i18nKey: K
    values?: InterpolationsFor<K>
  }
): JSX.Element {
  return TypedTransImpl(props)
}

/**
 * Simplified typed Trans component specifically for keys that require interpolations.
 * This avoids TypeScript overload resolution ambiguity when using with createElement.
 * Use this when you know the key requires interpolation values.
 */
export function TypedTransWithInterpolations<
  K extends TranslationKeysWithInterpolations
>(
  props: BaseProps<K> & {
    i18nKey: K
    values: K extends TranslationKeysWithInterpolations
      ? InterpolationsFor<K>
      : never
  }
): JSX.Element {
  return TypedTransImpl(props)
}

/**
 * Expose a typed version of Trans from react-i18next, for unsafe key and values.
 * @warning Should be avoided where possible in favor of `TypedTrans`.
 */
export function TransTypedUnsafe<K extends TranslationKey>(
  props: BaseProps<K> & {
    i18nKey: string
    // biome-ignore lint/suspicious/noExplicitAny: This is an unsafe variant that intentionally accepts any values
    values?: Record<string, any>
  }
): JSX.Element {
  const i18n = useTypedI18n()

  return (
    <Trans
      {...props}
      components={{ ...BASIC_HTML_COMPONENTS, ...props.components }}
      // Safe: same third-party boundary as TypedTransImpl above — the wrapper
      // is runtime-compatible with Trans's `i18n` prop, but its narrowed `t`
      // is not assignable to i18next's `t`.
      i18n={i18n as unknown as I18nInstance} // pass our typed i18n instance
      i18nKey={props.i18nKey} // fully typed key
      values={props.values} // typed via overload at call sites
    />
  )
}

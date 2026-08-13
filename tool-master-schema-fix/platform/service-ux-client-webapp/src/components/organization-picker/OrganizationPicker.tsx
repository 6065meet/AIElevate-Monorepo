import { observer } from 'mobx-react-lite'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { BasicPicker } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleChange } from './OrganizationPicker.handlers'

// Ceiling for the reserved trigger width so a pathologically long org name
// can't monopolise the header. Past this the label truncates; below it the
// trigger still shrinks (with ellipsis) as narrow layouts squeeze it.
const MAX_RESERVED_LABEL_WIDTH_PX = 240

export const OrganizationPicker = observer(() => {
  const { t } = useTypedI18n()
  const { organizationsStore } = useStores()

  const showAllLabel = organizationsStore.hasOrganizationLoadCompleted
    ? t('organizationPicker.showAllLabel')
    : t('organizationPicker.loadingLabel')
  const placeholder = organizationsStore.hasOrganizationLoadCompleted
    ? t('organizationPicker.buttonLabel')
    : t('organizationPicker.loadingLabel')

  const allOrganizations = organizationsStore.allOrganizations ?? []

  // Every label the trigger can render in single/show-all mode: the show-all
  // summary, the empty placeholder, and each org name verbatim.
  const candidateLabels = useMemo(
    () => [showAllLabel, placeholder, ...allOrganizations.map(org => org.name)],
    [showAllLabel, placeholder, allOrganizations]
  )
  const labelsSignature = candidateLabels.join('|')

  const measureRef = useRef<HTMLDivElement>(null)
  const [reservedWidth, setReservedWidth] = useState<string>()

  // Reserve room for the widest label so changing the selection can never
  // change the trigger's width mid-interaction. That resize is what made the
  // header's layout observer reflow the picker onto a new row and drop the
  // in-flight selection (AI-14920 follow-up). Recomputed only when the label
  // set changes; narrow-screen shrinking is handled by the trigger label's own
  // flex-shrink + ellipsis, so viewport changes need no recompute here.
  // (labelsSignature is the serialized form of the measured labels.)
  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) {
      return
    }
    let widest = 0
    for (const child of Array.from(el.children)) {
      widest = Math.max(widest, child.scrollWidth)
    }
    if (widest <= 0) {
      setReservedWidth(undefined)
      return
    }
    // +1 absorbs sub-pixel rounding that would otherwise clip the last glyph.
    const reserved = Math.min(widest + 1, MAX_RESERVED_LABEL_WIDTH_PX)
    setReservedWidth(`${reserved}px`)
  }, [labelsSignature])

  if (
    organizationsStore.hasOrganizationLoadCompleted &&
    !organizationsStore.hasOrganizations
  ) {
    return null
  }

  return (
    <div
      className="organization-picker-wrapper"
      data-testid={TestSelectors.webapp.OrganizationPickerSelectors.wrapper}
    >
      {/* Off-screen ruler mirroring the trigger label's typography
          (text-xs font-medium — matching the sm trigger size below — and
          inheriting the header font family) so each span's scrollWidth equals
          that label's rendered width. aria-hidden and out of flow: never
          shown, never affects the trigger's width. */}
      <div
        ref={measureRef}
        aria-hidden
        className="pointer-events-none invisible absolute -left-[9999px] top-0 flex flex-col items-start whitespace-nowrap text-xs font-medium"
      >
        {candidateLabels.map((label, index) => (
          <span key={`${index}-${label}`}>{label}</span>
        ))}
      </div>
      <BasicPicker
        // 32px header control per the AI-14917 design handoff. Also drives the
        // trigger label down to text-xs, which the measurement ruler above
        // mirrors.
        size="sm"
        isLoading={!organizationsStore.hasOrganizationLoadCompleted}
        className="organization-picker print:hidden"
        options={organizationsStore.allOrganizations ?? []}
        optionKey="id"
        optionLabel="name"
        placeholder={placeholder}
        showAllLabel={showAllLabel}
        selectedIds={organizationsStore.ids ?? []}
        onChange={handleChange(organizationsStore)}
        // Lock the trigger to the widest org label so a selection never resizes
        // it (which reflowed the header and dropped the change). maxWidth is the
        // hard ceiling that also covers the first render before the reservation
        // is measured. The trigger deliberately does NOT widen while the menu is
        // open (triggerMinWidthMenuOpen) — that grew it mid-interaction and
        // broke the header layout at narrow widths.
        triggerLabelReservedWidth={reservedWidth}
        triggerLabelMaxWidth={`${MAX_RESERVED_LABEL_WIDTH_PX}px`}
        isDisabled={organizationsStore.isLoading}
        testIdKey={
          TestSelectors.webapp.OrganizationPickerSelectors.testIdKeys
            .basicPicker
        }
      />
    </div>
  )
})

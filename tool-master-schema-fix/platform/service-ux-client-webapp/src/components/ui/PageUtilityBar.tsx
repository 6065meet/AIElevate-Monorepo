import { Children, type ReactNode, useEffect, useRef, useState } from 'react'
import {
  BasicMenu,
  Button,
  Grid,
  Headline,
  MenuItem,
  Skeleton,
  StyledIcon
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { copyTextToClipboard } from '@/src/utils/copyTextToClipboard'
import { StandardIcon } from './StandardIcon'

const COPY_FEEDBACK_DURATION_MS = 1500
const COPY_BUTTON_SKELETON_STYLE = {
  width: 28,
  height: 28
} as const

export type PageUtilityBarCopyText = string | { isLoading: true }

function isLoadingCopyText(
  copyText: PageUtilityBarCopyText | undefined
): copyText is { isLoading: true } {
  return typeof copyText === 'object' && copyText !== null && copyText.isLoading
}

interface PageUtilityBarProps {
  title: string
  className?: string
  showBackButton?: boolean
  onBack?: () => void
  showCopyButton?: boolean
  copyText?: PageUtilityBarCopyText
  onCopySuccess?: (copiedText: string) => void
  onCopyError?: (error: unknown) => void
  afterTitleSlot?: ReactNode
  menuItems?: ReactNode
  menuAriaLabel?: string
  isMenuDisabled?: boolean
}

/**
 * Shared utility bar for detail pages.
 * Provides back, title/copy, flexible tag slot, and a ready-to-wire actions menu.
 */
export function PageUtilityBar({
  title,
  className,
  showBackButton = true,
  onBack,
  showCopyButton = true,
  copyText,
  onCopySuccess,
  onCopyError,
  afterTitleSlot,
  menuItems,
  menuAriaLabel,
  isMenuDisabled
}: PageUtilityBarProps) {
  const { t } = useTypedI18n()
  const resolvedCopyText = typeof copyText === 'string' ? copyText : undefined
  const isCopyTextLoading = isLoadingCopyText(copyText)
  const shouldRenderCopyControl = showCopyButton && copyText !== undefined
  const resolvedMenuLabel = menuAriaLabel ?? t('common.labels.actions')
  const hasMenuItems = Children.count(menuItems) > 0
  const resolvedMenuDisabled = isMenuDisabled ?? !hasMenuItems
  const [isCopyFeedbackActive, setIsCopyFeedbackActive] = useState(false)
  const copyFeedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  )
  const canCopyText = (resolvedCopyText?.trim().length ?? 0) > 0

  useEffect(() => {
    return () => {
      if (copyFeedbackTimeoutRef.current !== null) {
        clearTimeout(copyFeedbackTimeoutRef.current)
      }
    }
  }, [])

  const handleCopy = async () => {
    if (!resolvedCopyText || !canCopyText) {
      return
    }

    await copyTextToClipboard({
      text: resolvedCopyText,
      onSuccess: () => {
        setIsCopyFeedbackActive(true)

        if (copyFeedbackTimeoutRef.current !== null) {
          clearTimeout(copyFeedbackTimeoutRef.current)
        }

        copyFeedbackTimeoutRef.current = setTimeout(() => {
          setIsCopyFeedbackActive(false)
          copyFeedbackTimeoutRef.current = null
        }, COPY_FEEDBACK_DURATION_MS)

        onCopySuccess?.(resolvedCopyText)
      },
      onError: onCopyError
    })
  }

  return (
    <Grid
      container
      alignItems="center"
      wrap="nowrap"
      columnSpacing={2}
      className={className}
    >
      <Grid size="grow" className="min-w-0">
        {/* wrap + rowSpacing: on narrow viewports the tag chips flow onto a
            second line instead of pushing the bar past the screen; the
            title itself truncates rather than wrapping mid-identifier. */}
        <Grid
          container
          alignItems="center"
          wrap="wrap"
          columnSpacing={2}
          rowSpacing={1}
        >
          {showBackButton && onBack && (
            <Grid size="auto">
              <Button
                variant="ghost"
                size="icon"
                iconBefore={<StandardIcon type="backNavigation" size={20} />}
                onClick={onBack}
              >
                {t('common.labels.back')}
              </Button>
            </Grid>
          )}

          <Grid size="auto" className="min-w-0 max-w-full">
            <Headline level={1} variant="heading" className="truncate">
              {title}
            </Headline>
          </Grid>

          {shouldRenderCopyControl && (
            <Grid size="auto">
              {isCopyTextLoading ? (
                <Skeleton
                  aria-hidden="true"
                  className="rounded-md"
                  style={COPY_BUTTON_SKELETON_STYLE}
                />
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  iconBefore={
                    isCopyFeedbackActive ? (
                      <StyledIcon variant="filled" size="micro" color="success">
                        <StandardIcon type="check" />
                      </StyledIcon>
                    ) : (
                      <StandardIcon type="copy" size={20} />
                    )
                  }
                  onClick={handleCopy}
                  isDisabled={isCopyFeedbackActive || !canCopyText}
                >
                  {t('common.labels.copy')}
                </Button>
              )}
            </Grid>
          )}

          {afterTitleSlot && <Grid size="auto">{afterTitleSlot}</Grid>}
        </Grid>
      </Grid>

      <Grid size="auto">
        <BasicMenu
          ariaLabel={resolvedMenuLabel}
          variant="ghost"
          size="icon"
          isDisabled={resolvedMenuDisabled}
          tooltip={{
            content: resolvedMenuLabel,
            trigger: { isDisabled: true }
          }}
        >
          {hasMenuItems ? (
            menuItems
          ) : (
            <MenuItem isDisabled>{t('common.labels.notAvailable')}</MenuItem>
          )}
        </BasicMenu>
      </Grid>
    </Grid>
  )
}

import { TIMEZONE_OPTIONS } from '@/library-common-resources/constants'
import { BasicTag, BasicTagGroup, ListBoxItem } from '@/service-design-system'
import { parseTimezoneLabel } from '@/src/utils/timeFormatting'

/**
 * Renders timezone options with offset tags for the timezone select
 * Extracted to keep FormFields component under 150 lines
 */
export function TimezoneSelectOptions() {
  return (
    <>
      {TIMEZONE_OPTIONS.map(option => {
        const { name, offset } = parseTimezoneLabel(option.label)
        return (
          <ListBoxItem key={option.value} id={option.value} textValue={name}>
            <span className="flex items-center gap-2">
              {name}
              {offset && (
                <BasicTagGroup items={[{ id: 'offset' }]} aria-label={offset}>
                  {() => (
                    <BasicTag
                      textValue={offset}
                      variant="light"
                      size="micro"
                      shape="pill"
                    >
                      {offset}
                    </BasicTag>
                  )}
                </BasicTagGroup>
              )}
            </span>
          </ListBoxItem>
        )
      })}
    </>
  )
}

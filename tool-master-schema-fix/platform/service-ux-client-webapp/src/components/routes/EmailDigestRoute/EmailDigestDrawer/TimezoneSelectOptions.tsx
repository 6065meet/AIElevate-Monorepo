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
        // Labels use the "ABBR - Long Name" convention (e.g.
        // "ET - Eastern Time (US & Canada)"). At narrow widths we render only
        // the abbreviation so the trigger — and the sibling Time picker —
        // keep enough horizontal room to display their contents.
        const separatorIndex = name.indexOf(' - ')
        const abbreviation =
          separatorIndex === -1 ? name : name.slice(0, separatorIndex)
        return (
          <ListBoxItem key={option.value} id={option.value} textValue={name}>
            <span className="flex items-center gap-2">
              <span className="hidden lg:inline">{name}</span>
              <span className="lg:hidden">{abbreviation}</span>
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

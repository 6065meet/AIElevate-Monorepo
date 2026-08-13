import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronLeftIcon,
  Clock4,
  Copy,
  DownloadIcon,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileSearch,
  InfoIcon,
  LinkIcon,
  MailSearchIcon,
  Maximize2,
  Minimize2,
  MoreVertical,
  Plus,
  PowerOffIcon,
  RotateCwIcon,
  SaveIcon,
  Share2,
  Timer,
  TimerOff,
  Trash2,
  XIcon
} from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'

/**
 * Default icon size for standard icons
 */
export const DEFAULT_ICON_SIZE = 16

/**
 * Map of standard icon types to their Lucide icon components.
 * Use these when you need the icon component type (e.g., for ActionsMenuCellRenderer).
 */
export const StandardIcons = {
  delete: Trash2,
  copy: Copy,
  share: Share2,
  edit: Edit2,
  viewDetails: FileSearch,
  viewGeneratedReports: MailSearchIcon,
  view: Eye,
  more: MoreVertical,
  create: Plus,
  close: XIcon,
  save: SaveIcon,
  download: DownloadIcon,
  maximize: Maximize2,
  minimize: Minimize2,
  link: LinkIcon,
  deactivate: PowerOffIcon,
  showPassword: Eye,
  hidePassword: EyeOff,
  check: CheckIcon,
  retry: RotateCwIcon,
  statusAlert: AlertTriangleIcon,
  statusError: AlertCircleIcon,
  statusNeutral: InfoIcon,
  clock: Clock4,
  timer: Timer,
  timerOff: TimerOff,
  backNavigation: ChevronLeftIcon,
  next: ArrowRightIcon,
  previous: ArrowLeftIcon,
  externalLink: ExternalLink
} as const
/**
 * Standardized icon types used across the application
 */
export type StandardIconType = keyof typeof StandardIcons

/**
 * Props for the StandardIcon component
 */
export interface StandardIconProps {
  /** The type of icon to render */
  type: StandardIconType
  /** The size of the icon (defaults to 16) */
  size?: string | number
  /** Optional explicit icon color */
  color?: string
  /** Optional className for styling */
  className?: string
  /** Optional data-testid attribute override for testing */
  testId?: string
  /** Optional data-testid-key attribute override for testing */
  testIdKey?: string
}

/**
 * A standardized icon component for common icons used across the application.
 *
 * @example
 * ```tsx
 * // Use with default size (16)
 * <StandardIcon type="delete" />
 *
 * // Use with custom size
 * <StandardIcon type="edit" size={24} />
 *
 * // Use with explicit color
 * <StandardIcon type="edit" color="var(--text-muted)" />
 *
 * // Use with className
 * <StandardIcon type="edit" size={16} className="mr-1" />
 *
 * // Use component type for ActionsMenuCellRenderer
 * icon: StandardIcons.delete
 * ```
 */
export function StandardIcon({
  type,
  size = DEFAULT_ICON_SIZE,
  color,
  className,
  testId,
  testIdKey
}: StandardIconProps): React.ReactElement {
  const IconComponent = StandardIcons[type]
  return (
    <IconComponent
      size={size}
      color={color}
      className={className}
      data-testid={
        testId ?? TestSelectors.webapp.StandardIconSelectors.container
      }
      data-testid-key={testIdKey}
    />
  )
}

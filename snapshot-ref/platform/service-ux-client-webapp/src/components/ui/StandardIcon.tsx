import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Copy,
  DownloadIcon,
  Edit2,
  Eye,
  EyeOff,
  FileSearch,
  LinkIcon,
  Maximize2,
  Minimize2,
  MoreVertical,
  Plus,
  PowerOffIcon,
  SaveIcon,
  Share2,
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
  next: ArrowRightIcon,
  previous: ArrowLeftIcon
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
  className,
  testId,
  testIdKey
}: StandardIconProps): React.ReactElement {
  const IconComponent = StandardIcons[type]
  return (
    <IconComponent
      size={size}
      className={className}
      data-testid={
        testId ?? TestSelectors.webapp.StandardIconSelectors.container
      }
      data-testid-key={testIdKey}
    />
  )
}

import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { useEnvironment } from '@/src/hooks/useStores'
import DebugPanel from './DebugPanel'

export default observer(() => {
  const environment = useEnvironment()
  const [isOpen, setIsOpen] = useState(false)

  const closePanel = () => {
    if (isOpen) setIsOpen(false)
  }
  useEffect(() => {
    if (!environment.config.DEBUG) return
    // log to the console that debug mode is enabled and that you can open the debug panel with Ctrl+Shift+.
    console.log(
      '%cDebug mode is enabled. Press Ctrl+Shift+. (or Cmd+Shift+. on Mac) to toggle the debug panel.',
      'color: red; font-size: 16px; font-weight: bold;'
    )

    const handleKeyDown = (event: KeyboardEvent) => {
      // Check for Ctrl+Shift+. (Windows/Linux) or Cmd+Shift+. (Mac)
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key === '.'
      ) {
        event.preventDefault()
        setIsOpen(prev => !prev)
      }

      // Close panel with Escape key
      if (event.key === 'Escape') {
        closePanel()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Don't render anything if DEBUG is disabled
  if (!environment.config.DEBUG) {
    return null
  }

  return <DebugPanel isOpen={isOpen} onClose={() => setIsOpen(false)} />
})

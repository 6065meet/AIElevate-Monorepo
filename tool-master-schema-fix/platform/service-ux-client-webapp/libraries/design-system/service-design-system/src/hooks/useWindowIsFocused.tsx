import { useEffect, useState } from 'react'

/**
 * Hook to detect if the browser window is focused
 */
export function useWindowIsFocused(): boolean {
  const checkIfWindowIsFocused = () => document.hasFocus()
  const [isWindowFocused, setIsWindowFocused] = useState(
    checkIfWindowIsFocused()
  )
  useEffect(() => {
    const handleFocus = () => setIsWindowFocused(true)
    const handleBlur = () => setIsWindowFocused(false)

    window.addEventListener('focus', handleFocus)
    window.addEventListener('blur', handleBlur)

    // Initial check for window focus
    setIsWindowFocused(checkIfWindowIsFocused())

    return () => {
      window.removeEventListener('focus', handleFocus)
      window.removeEventListener('blur', handleBlur)
    }
  }, [])
  return isWindowFocused
}

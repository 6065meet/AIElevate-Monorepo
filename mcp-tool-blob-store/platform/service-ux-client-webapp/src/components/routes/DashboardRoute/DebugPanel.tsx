import { useMatches, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef, useState } from 'react'
import Drawer from '@/src/components/common/Drawer'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { DrawerStore } from '@/src/stores/DrawerStore'

export default observer(() => {
  const { rootStore } = useStores()
  const navigate = useNavigate()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]

  // Track if we've already logged the debug message
  const hasLoggedDebugMessage = useRef(false)

  // Create a debug drawer store
  const [debugDrawerStore] = useState(
    () =>
      new DrawerStore(rootStore, {
        type: 'drawer',
        defaultWidth: 'md',
        closeRoute: ROUTES.DASHBOARD
      })
  )

  // Create a debug pane store
  const [debugPaneStore] = useState(
    () => new DrawerStore(rootStore, { type: 'pane', defaultWidth: 'md' })
  )

  // Check if we're currently on the debug drawer test route
  const isDrawerTestRoute = lastMatch.pathname === ROUTES.DASHBOARD_DRAWER_TEST

  // Sync drawer open state with route
  useEffect(() => {
    if (isDrawerTestRoute) {
      // We're on the drawer test route - ensure drawer is open
      if (!debugDrawerStore.isOpen) {
        debugDrawerStore.setData(null).open()
      }
    } else {
      // We're not on the drawer test route - ensure drawer is closed
      if (debugDrawerStore.isOpen) {
        debugDrawerStore.close()
      }
    }
  }, [isDrawerTestRoute, debugDrawerStore])

  // Log debug drawer availability (only once)
  useEffect(() => {
    if (!hasLoggedDebugMessage.current) {
      console.log(
        '%cDebug drawer/pane enabled.\n' +
          'Press Ctrl+Shift+D (or Cmd+Shift+D on Mac) to toggle the Drawer.\n' +
          'Press Ctrl+Shift+F (or Cmd+Shift+F on Mac) to toggle the Pane.',
        'color: orange; font-size: 12px; font-weight: bold;'
      )
      hasLoggedDebugMessage.current = true
    }
  }, [])

  // Handle print detection and debug drawer toggle
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const searchParams = new URLSearchParams(window.location.search)
      const isPrintMode = searchParams.get('print') === 'true'

      // Handle print shortcut
      if (isPrintMode) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'p') {
        event.preventDefault()
        // Redirect to the current page with print=true parameter
        const currentPath = lastMatch.pathname
        navigate({
          to: currentPath,
          search: { print: true, autoPrint: true }
        })
        return
      }

      // Handle debug drawer toggle (Ctrl/Cmd + Shift + D)
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'd'
      ) {
        event.preventDefault()
        if (debugDrawerStore.isOpen || isDrawerTestRoute) {
          // Close drawer - this will navigate back to dashboard via closeRoute
          debugDrawerStore.close()
        } else {
          // Open drawer by navigating to drawer test route
          // The effect above will handle opening the drawer store
          navigate({ to: ROUTES.DASHBOARD_DRAWER_TEST })
        }
      }

      // Handle debug pane toggle (Ctrl/Cmd + Shift + F)
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === 'f'
      ) {
        event.preventDefault()
        debugPaneStore.toggle()
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true })

    // Remove event listeners on cleanup
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true })
    }
  }, [navigate, debugDrawerStore, debugPaneStore, lastMatch, isDrawerTestRoute])

  return (
    <>
      <Drawer drawerStore={debugDrawerStore} title="Debug: Drawer" showHeader />
      <Drawer drawerStore={debugPaneStore} title="Debug: Pane" showHeader>
        <h2 className="text-xl font-semibold mb-4">Pane Test Content</h2>
        <p className="mb-4">
          This is a pane rendered with custom content (not a route).
        </p>
        <ul className="list-disc list-inside space-y-2 text-sm">
          <li>Panes use children prop instead of routes</li>
          <li>Content is state-based, not persisted</li>
          <li>Default width for panes is 40% (md)</li>
          <li>Press Escape or click outside to close</li>
        </ul>
        <p>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit. Curabitur
          vulputate velit ut nunc finibus porttitor. Integer cursus posuere nisi
          in vehicula. Cras efficitur consequat nibh, et pellentesque mauris
          aliquet id. Phasellus non blandit nisl. Sed placerat ante sit amet
          velit pretium sodales. Pellentesque consequat mollis tortor eget
          auctor. Etiam maximus ullamcorper nunc, vel tristique elit. Aliquam
          justo lectus, laoreet id leo eget, condimentum suscipit nisl. In
          sapien arcu, molestie et est quis, vulputate viverra metus. Curabitur
          ac nulla at erat malesuada lobortis sed nec nibh. Nam in facilisis
          leo. Pellentesque eget mi eu augue condimentum vestibulum ut at metus.
          Proin maximus dui nec accumsan lobortis. Nam et nulla pulvinar,
          faucibus sem non, tristique ipsum. Praesent tellus urna, fringilla eu
          libero et, lobortis vehicula risus. Cras rutrum augue a magna rhoncus
          porta. Nulla et nulla sit amet justo commodo tincidunt eget eu ligula.
          Ut malesuada lectus finibus, congue justo posuere, vestibulum velit.
          Vivamus convallis, ex eget tincidunt imperdiet, augue mi cursus purus,
          eu iaculis sem dui ut sapien. Vestibulum eget nisl ac neque tincidunt
          pellentesque a efficitur sapien. Nulla lorem velit, ultricies
          convallis ligula porttitor, feugiat convallis est. Nullam eleifend
          lobortis nisl, at blandit massa congue nec. Donec a leo in sem varius
          dapibus sed sit amet lorem. Curabitur et egestas mauris. Nunc ac mi
          ipsum. Praesent vel pretium elit. Aenean euismod nulla in justo porta,
          tempus fermentum erat laoreet. Nam fermentum rhoncus nunc non sodales.
          Suspendisse mattis fermentum arcu vitae imperdiet. Vestibulum sodales,
          massa non pulvinar facilisis, velit sem dignissim purus, sit amet
          lacinia dui nibh a ex. Fusce ac dolor aliquam dolor tristique dictum
          at ac orci. Maecenas et dolor libero. Fusce suscipit est eget ex
          suscipit, ut cursus est convallis. Fusce dapibus porttitor nunc,
          maximus convallis magna tristique quis. Nunc in diam mattis, luctus
          purus ut, accumsan turpis. Donec tellus nibh, fringilla ac leo a,
          imperdiet mollis lectus. Vivamus non dictum ligula. Cras aliquam,
          nulla vitae rhoncus vulputate, quam ipsum mattis tellus, vel suscipit
          nulla ante id justo. Quisque et euismod nulla. Sed vel felis odio.
          Aenean molestie et orci a condimentum. Duis tellus elit, blandit vitae
          odio accumsan, commodo ullamcorper enim. Praesent consectetur orci
          eget risus vulputate vulputate. Morbi tristique dui et arcu facilisis
          pharetra. Fusce sodales suscipit neque, sed bibendum mi tincidunt id.
          Nullam non interdum ligula, ac luctus neque. Vestibulum vel diam
          pellentesque, ullamcorper enim nec, commodo leo. Phasellus vestibulum
          metus gravida dui porta, vitae dignissim felis vestibulum. Aenean non
          erat dictum, rutrum dolor nec, lacinia justo. Cras dictum magna at
          nisi cursus, et venenatis augue vehicula. Nam tincidunt imperdiet orci
          nec pretium. Nullam maximus, nibh aliquet iaculis posuere, quam lorem
          suscipit purus, in condimentum sapien massa tincidunt nulla. Duis sed
          semper eros, sit amet egestas nisl. Nullam accumsan nunc ac lectus
          consequat viverra. In sagittis est ut nunc scelerisque mattis. Duis
          consequat viverra ultricies. In fringilla dapibus eros, et rhoncus
          enim egestas eu.
        </p>
        <p>
          Lorem ipsum dolor sit amet, consectetur adipiscing elit. Curabitur
          vulputate velit ut nunc finibus porttitor. Integer cursus posuere nisi
          in vehicula. Cras efficitur consequat nibh, et pellentesque mauris
          aliquet id. Phasellus non blandit nisl. Sed placerat ante sit amet
          velit pretium sodales. Pellentesque consequat mollis tortor eget
          auctor. Etiam maximus ullamcorper nunc, vel tristique elit. Aliquam
          justo lectus, laoreet id leo eget, condimentum suscipit nisl. In
          sapien arcu, molestie et est quis, vulputate viverra metus. Curabitur
          ac nulla at erat malesuada lobortis sed nec nibh. Nam in facilisis
          leo. Pellentesque eget mi eu augue condimentum vestibulum ut at metus.
          Proin maximus dui nec accumsan lobortis. Nam et nulla pulvinar,
          faucibus sem non, tristique ipsum. Praesent tellus urna, fringilla eu
          libero et, lobortis vehicula risus. Cras rutrum augue a magna rhoncus
          porta. Nulla et nulla sit amet justo commodo tincidunt eget eu ligula.
          Ut malesuada lectus finibus, congue justo posuere, vestibulum velit.
          Vivamus convallis, ex eget tincidunt imperdiet, augue mi cursus purus,
          eu iaculis sem dui ut sapien. Vestibulum eget nisl ac neque tincidunt
          pellentesque a efficitur sapien. Nulla lorem velit, ultricies
          convallis ligula porttitor, feugiat convallis est. Nullam eleifend
          lobortis nisl, at blandit massa congue nec. Donec a leo in sem varius
          dapibus sed sit amet lorem. Curabitur et egestas mauris. Nunc ac mi
          ipsum. Praesent vel pretium elit. Aenean euismod nulla in justo porta,
          tempus fermentum erat laoreet. Nam fermentum rhoncus nunc non sodales.
          Suspendisse mattis fermentum arcu vitae imperdiet. Vestibulum sodales,
          massa non pulvinar facilisis, velit sem dignissim purus, sit amet
          lacinia dui nibh a ex. Fusce ac dolor aliquam dolor tristique dictum
          at ac orci. Maecenas et dolor libero. Fusce suscipit est eget ex
          suscipit, ut cursus est convallis. Fusce dapibus porttitor nunc,
          maximus convallis magna tristique quis. Nunc in diam mattis, luctus
          purus ut, accumsan turpis. Donec tellus nibh, fringilla ac leo a,
          imperdiet mollis lectus. Vivamus non dictum ligula. Cras aliquam,
          nulla vitae rhoncus vulputate, quam ipsum mattis tellus, vel suscipit
          nulla ante id justo. Quisque et euismod nulla. Sed vel felis odio.
          Aenean molestie et orci a condimentum. Duis tellus elit, blandit vitae
          odio accumsan, commodo ullamcorper enim. Praesent consectetur orci
          eget risus vulputate vulputate. Morbi tristique dui et arcu facilisis
          pharetra. Fusce sodales suscipit neque, sed bibendum mi tincidunt id.
          Nullam non interdum ligula, ac luctus neque. Vestibulum vel diam
          pellentesque, ullamcorper enim nec, commodo leo. Phasellus vestibulum
          metus gravida dui porta, vitae dignissim felis vestibulum. Aenean non
          erat dictum, rutrum dolor nec, lacinia justo. Cras dictum magna at
          nisi cursus, et venenatis augue vehicula. Nam tincidunt imperdiet orci
          nec pretium. Nullam maximus, nibh aliquet iaculis posuere, quam lorem
          suscipit purus, in condimentum sapien massa tincidunt nulla. Duis sed
          semper eros, sit amet egestas nisl. Nullam accumsan nunc ac lectus
          consequat viverra. In sagittis est ut nunc scelerisque mattis. Duis
          consequat viverra ultricies. In fringilla dapibus eros, et rhoncus
          enim egestas eu.
        </p>
      </Drawer>
    </>
  )
})

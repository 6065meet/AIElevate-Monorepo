/*
figma-import-icona-icons.ts
Generates figma-connect code for custom icons defined in the design-system Figma file.
The custom icon React components are tracked in src/icons/react.

To run, enter the following command in the terminal:
npm run figma:import-icona-icons

It generates icons-icona.figma.tsx in the repository root.
For lucide output (icons-lucide.figma.tsx), run figma-import-lucide-icons.ts.
This code can then be used in your next call to package.json script "figma:publish" to enable code snippets for each icon.

*/
import fs from 'node:fs'
import { client } from '@figma/code-connect'
const ICONA_COMPONENTS_URL =
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=268-36&t=7jdOSBpjZQKi3H5v-0'
const FETCH_ERROR_MESSAGE_TEMPLATE =
  'Error fetching {componentName} icons - please be sure zscaler is disabled'

async function generateIconaIcons() {
  // fetch components from a figma file. If the `node-id` query parameter is used,
  // only components within those frames will be included. This is useful if your
  // file is very large, as this will speed up the query by a lot
  let components = await (async () => {
    try {
      return await client.getComponents(ICONA_COMPONENTS_URL)
    } catch (error) {
      console.error(
        FETCH_ERROR_MESSAGE_TEMPLATE.replace('{componentName}', 'Icona'),
        error
      )
      return []
    }
  })()

  // Converts icon names from e.g `icon-32-list` to `Icon32List`
  components = components
    .filter(({ name }) => {
      return !!name && name.length > 0 && name.indexOf('icona-') === 0
    })
    .map(component => ({
      ...component,
      name: `${component.name
        .split(/[.-]/g)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join('')}`
    }))

  const uniqueNames = new Set([...components.map(c => c.name)])

  fs.writeFileSync(
    'icons-icona.figma.tsx',
    `\
  import figma from '@figma/code-connect'

  import {
  ${Array.from(uniqueNames)
    .map(iconName => `  ${iconName},`)
    .join('\n')}
  } from './src/index'

  ${components.map(c => `figma.connect(${c.name}, '${c.figmaUrl}')`).join('\n')}
  `
  )
  console.log('icons-icona.figma.tsx created - now run figma:publish')
}

generateIconaIcons()

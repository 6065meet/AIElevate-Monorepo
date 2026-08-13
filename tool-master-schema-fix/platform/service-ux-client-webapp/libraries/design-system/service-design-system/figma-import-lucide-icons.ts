/*
figma-import-icons.ts

For lucide-react icons defined in a figma file, generates figma-connect code for each icon.

To run, enter the following command in the terminal:
npm run figma:import-lucide-icons

It will generate the icons in the icons-lucide.figma.tsx and icons-icona.figma.tsx files in the root folder.
This code can then be used in your next call to package.json script "figma:publish" to enable code snippets for each icon.

*/
import fs from 'node:fs'
import { client } from '@figma/code-connect'
const LUCIDE_COMPONENTS_URL =
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=254-85&t=7jdOSBpjZQKi3H5v-0'
const FETCH_ERROR_MESSAGE_TEMPLATE =
  'Error fetching {componentName} icons - please be sure zscaler is disabled'

async function generateLucideIcons() {
  // fetch components from a figma file. If the `node-id` query parameter is used,
  // only components within those frames will be included. This is useful if your
  // file is very large, as this will speed up the query by a lot
  let components = await (async () => {
    try {
      return await client.getComponents(LUCIDE_COMPONENTS_URL)
    } catch (error) {
      console.error(
        FETCH_ERROR_MESSAGE_TEMPLATE.replace('{componentName}', 'Lucide'),
        error
      )
      return []
    }
  })()

  // Converts icon names from e.g `icon-32-list` to `Icon32List`
  components = components
    .filter(({ name }) => {
      return !!name && name.length > 0 && name.startsWith('icon/')
    })
    .map(component => ({
      ...component,
      name: `${component.name
        .slice('icon/'.length)
        .split(/[.-]/g)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1))
        .join('')}Icon`
    }))

  const uniqueNames = new Set([...components.map(c => c.name)])

  fs.writeFileSync(
    'icons-lucide.figma.tsx',
    `\
  import figma from '@figma/code-connect'

  import {
  ${Array.from(uniqueNames)
    .map(iconName => `  ${iconName},`)
    .join('\n')}
  } from 'lucide-react'

  ${components.map(c => `figma.connect(${c.name}, '${c.figmaUrl}')`).join('\n')}
  `
  )
}
generateLucideIcons()

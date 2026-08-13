import figma from '@figma/code-connect'
import { Button } from './src/index'
import React from 'react'

figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=212%3A2893', //LINK
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="link"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)

figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=456-338', //LINK DARK
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="link"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)
figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=446-94', //OUTLINE
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="outline"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)

figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=456-302', //OUTLINE DARK
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="outline"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)

figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=212%3A2477', //primary
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="default"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)

figma.connect(
  Button,
  'https://www.figma.com/design/E2TL5j1lq6zNiNTPJzkPyH/%5Bai%5Dlevate-%7C-Design-System?node-id=212%3A2765', //SECONDARY
  {
    props: {
      size: figma.enum('Size', {
        tiny: 'icon',
        small: 'sm',
        medium: 'default',
        large: 'lg'
      }),
      children: figma.string('Label'),
      iconAfter: figma.boolean('Icon After', {
        true: figma.instance('Icon')
      }),
      iconBefore: figma.boolean('Icon Before', {
        true: figma.instance('Icon')
      })
    },
    example: ({ size, iconBefore, iconAfter, children }) => (
      <Button
        size={size}
        variant="secondary"
        iconBefore={iconBefore}
        iconAfter={iconAfter}
        onClick={() => {
          /* handle click/press */
        }}
      >
        {children}
      </Button>
    )
  }
)

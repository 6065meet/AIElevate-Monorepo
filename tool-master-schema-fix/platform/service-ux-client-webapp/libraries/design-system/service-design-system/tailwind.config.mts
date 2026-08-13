import { fontFamily } from 'tailwindcss/defaultTheme'
import type { Config } from 'tailwindcss'
import TailwindAnimate from 'tailwindcss-animate'
import { GRID_CLASS_SAFELIST } from './src/components/current/layout/Grid/gridClassSafelist'

// Semantic token utilities: every Figma-generated --tokens-* variable is
// exposed as a named color `token-<name>`, so consumers write
// `text-token-error-text` / `bg-token-base-card` / `border-token-base-border`
// instead of arbitrary `text-[var(--tokens-...)]` classes (which are noisy,
// typo-prone, and ambiguous to tailwind-merge). Names are parsed from the
// generated CSS at config-load time so the utility set can never drift from
// a token build.
// The DS barrel re-exports this config, so it is also evaluated in browser
// bundles where node builtins are unavailable — statically importing node:fs
// here breaks the client bundle. `process.getBuiltinModule` (node >= 20.16)
// loads the builtins without a static import, and the guard makes the list
// empty in the browser, where the token utilities are already compiled into
// the CSS anyway; only the node-side tailwind/PostCSS build needs the names.
const tokenNames = (() => {
  // The import.meta.url check also covers the UMD library build, where
  // rolldown replaces `import.meta` with `{}` even when running under node.
  if (
    typeof process === 'undefined' ||
    !process.getBuiltinModule ||
    !import.meta.url
  ) {
    return []
  }
  const { readFileSync } = process.getBuiltinModule('node:fs')
  const { dirname, join } = process.getBuiltinModule('node:path')
  const { fileURLToPath } = process.getBuiltinModule('node:url')
  const configDir = dirname(fileURLToPath(import.meta.url))
  return [
    ...new Set(
      ['light.css', 'dark.css'].flatMap(file =>
        [
          ...readFileSync(
            join(configDir, 'src/tokens/generated', file),
            'utf8'
          ).matchAll(/--tokens-([a-z0-9-]+):/g)
        ].map(match => match[1])
      )
    )
  ]
})()
const tokenColors = Object.fromEntries(
  tokenNames.map(name => [`token-${name}`, `var(--tokens-${name})`])
)

const config: Config = {
  darkMode: ['class'],
  content: [
    'src/**/*.{js,ts,jsx,tsx,mdx}',
    '.storybook/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  safelist: [...GRID_CLASS_SAFELIST],
  theme: {
    container: {
      center: true,
      padding: '2rem',
      screens: {
        '2xl': '1400px'
      }
    },
    extend: {
      colors: {
        ...tokenColors,
        // EVERYTHING ELSE
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        placeholder: 'var(--tokens-form-text-placeholder)',
        control: {
          // neutral/border per the Figma control-tier bindings (AI-14917):
          // same as base/border in light, one step lighter in dark so
          // controls stay visible on popover/drawer surfaces (#28272a).
          border: 'var(--tokens-neutral-border)',
          bg: 'var(--tokens-base-bg)',
          text: 'var(--tokens-base-text)',
          highlight: {
            border: 'var(--tokens-cta-primary-medium)'
          },
          disabled: {
            border: 'var(--tokens-base-border)',
            bg: 'var(--tokens-base-border)',
            text: 'var(--tokens-base-text)'
          },
          'read-only': {
            border: 'var(--tokens-control-read-only-bg)',
            bg: 'var(--tokens-control-read-only-bg)',
            text: 'var(--tokens-base-text)'
          },
          error: {
            border: 'var(--tokens-error-base)',
            message: 'var(--tokens-error-base)'
          },
          button: {
            hover: {
              text: 'hsl(var(--outline-hover-foreground))',
              bg: 'hsl(var(--outline-hover))'
            }
          }
        },
        tag: {
          // Status-chip pairs per the Claim Flow Figma bindings (AI-14917):
          // neutral/success/warn/error bg + text tokens, mode-aware (dark
          // pills get dark fills with light text instead of the legacy
          // light-only pastels).
          light: {
            DEFAULT: 'var(--tokens-neutral-bg-50, #F5F5F5)',
            foreground: 'var(--tokens-neutral-text, #676369)'
          },
          green: {
            DEFAULT: 'var(--tokens-success-bg, #DDF8DE)',
            foreground: 'var(--tokens-success-text, #077D56)'
          },
          red: {
            DEFAULT: 'var(--tokens-error-bg, #FDF6F6)',
            foreground: 'var(--tokens-error-text, #DC2626)'
          },
          yellow: {
            DEFAULT: 'var(--tokens-warn-bg, #FFF6CE)',
            foreground: 'var(--tokens-warn-text-strong, #505050)'
          },
          active: {
            DEFAULT: 'var(--tokens-nav-active-bg, #FDE7D3)',
            foreground: 'var(--tokens-base-text, #252525)'
          },
          outline: {
            border: 'var(--tokens-base-border, #CACACA)',
            DEFAULT: 'var(--tokens-panel-bg, #F5F5F5)',
            foreground: 'var(--tokens-base-text, #252525)'
          },
          disabled: {
            DEFAULT: 'var(--tokens-panel-bg, #F5F5F5)',
            foreground: 'var(--text-muted, #676767)'
          }
        },
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        'dialog-background': 'hsl(var(--dialog-background))',
        foreground: 'hsl(var(--foreground))',
        'button-link': 'hsl(var(--button-link))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: 'hsl(var(--primary-hover))',
          'hover-foreground': 'hsl(var(--primary-hover-foreground))',
          'outline-hover': 'hsl(var(--primary-outline-hover))',
          'outline-hover-foreground':
            'hsl(var(--primary-outline-hover-foreground))',
          disabled: 'hsl(var(--primary-disabled))',
          'disabled-foreground': 'hsl(var(--primary-disabled-foreground))'
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
          hover: 'hsl(var(--secondary-hover))',
          'hover-foreground': 'hsl(var(--secondary-hover-foreground))',
          'outline-hover': 'hsl(var(--secondary-outline-hover))',
          'outline-hover-foreground':
            'hsl(var(--secondary-outline-hover-foreground))',
          disabled: 'hsl(var(--secondary-disabled))',
          'disabled-foreground': 'hsl(var(--secondary-disabled-foreground))'
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
          hover: 'hsl(var(--destructive-hover))',
          'hover-foreground': 'hsl(var(--destructive-hover-foreground))',
          'outline-hover': 'hsl(var(--destructive-outline-hover))',
          'outline-hover-foreground':
            'hsl(var(--destructive-outline-hover-foreground))',
          disabled: 'hsl(var(--destructive-disabled))',
          'disabled-foreground': 'hsl(var(--destructive-disabled-foreground))'
        },
        outline: {
          DEFAULT: 'hsl(var(--outline))',
          foreground: 'hsl(var(--outline-foreground))',
          hover: 'hsl(var(--outline-hover))',
          'hover-foreground': 'hsl(var(--outline-hover-foreground))',
          'disabled-foreground': 'hsl(var(--outline-disabled-foreground))'
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))'
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))'
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))'
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))'
        },
        sitetext: {
          DEFAULT: 'hsl(var(--sitetext))'
        },
        timestamp: {
          DEFAULT: 'hsl(var(--timestamp))'
        },
        priority: {
          DEFAULT: 'hsl(var(--priority))',
          1: 'hsl(var(--priority-1))',
          2: 'hsl(var(--priority-2))',
          3: 'hsl(var(--priority-3))',
          4: 'hsl(var(--priority-4))',
          5: 'hsl(var(--priority-5))'
        },
        link: {
          DEFAULT: 'hsl(var(--link))',
          hover: 'hsl(var(--link-hover))'
        },
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar-background))',
          foreground: 'hsl(var(--sidebar-foreground))',
          border: 'hsl(var(--sidebar-border))'
        },
        'sidebar-subpanel': {
          DEFAULT: 'hsl(var(--sidebar-subpanel-background))',
          foreground: 'hsl(var(--sidebar-subpanel-foreground))',
          border: 'hsl(var(--sidebar-subpanel-border))'
        },
        'basic-footer': {
          DEFAULT: 'hsl(var(--basic-footer-background))',
          foreground: 'hsl(var(--basic-footer-foreground))',
          border: 'hsl(var(--basic-footer-border))'
        },
        'basic-header': {
          DEFAULT: 'hsl(var(--basic-header-background))',
          foreground: 'hsl(var(--basic-header-foreground))',
          border: 'hsl(var(--basic-header-border))'
        },
        breadcrumb: {
          separator: 'hsl(var(--breadcrumb-separator))',
          link: 'hsl(var(--breadcrumb-link))',
          page: 'hsl(var(--breadcrumb-page))',
          'separator-first': 'hsl(var(--breadcrumb-separator-first))',
          'link-home': 'hsl(var(--breadcrumb-link-home))'
        },
        switch: {
          selected: 'hsl(var(--switch-selected))',
          inputBackground: 'hsl(var(--switch-input-background))',
          input: 'hsl(var(--switch-input))'
        },
        skeleton: 'var(--skeleton)',
        'skeleton-contrast': 'var(--skeleton-contrast)',
        alert: {
          warn: {
            bg: 'var(--tokens-warn-light)',
            border: 'var(--tokens-warn-base)',
            text: 'var(--primitives-neutrals-100)'
          },
          error: {
            bg: 'var(--tokens-error-light)',
            border: 'var(--tokens-error-base)',
            text: 'var(--primitives-neutrals-100)'
          },
          success: {
            bg: 'var(--tokens-success-light)',
            border: 'var(--tokens-success-base)',
            text: 'var(--primitives-neutrals-100)'
          },
          default: {
            bg: 'var(--tokens-panel-bg)',
            border: 'var(--tokens-base-border)',
            text: 'var(--tokens-base-text)'
          },
          primary: {
            bg: 'var(--tokens-cta-primary-light)',
            border: 'var(--tokens-cta-primary-base)',
            text: 'var(--primitives-neutrals-100)'
          }
        },
        paragraph: {
          DEFAULT: 'var(--text-muted)'
        },
        label: {
          DEFAULT: 'var(--tokens-form-text-label)'
        }
      },
      borderRadius: {
        'radius-base': '0.375rem', //aligns with base border radius
        'radius-xs': '0.125rem', //2px
        'radius-sm': '0.25rem',
        'radius-md': '0.375rem',
        'radius-lg': '0.5rem',
        'radius-xl': '0.75rem',
        'radius-2xl': '1rem',
        'radius-full': '9999px'
      },
      fontFamily: {
        sans: ['var(--font-sans)', ...fontFamily.sans]
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0'
          },
          to: {
            height: 'var(--radix-accordion-content-height)'
          }
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)'
          },
          to: {
            height: '0'
          }
        },
        block: {
          to: {
            backgroundColor: 'var(--ailds-block-bg)'
          }
        }
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        block: 'block 1s forwards'
      },
      screens: {
        screen: { raw: 'screen' },
        print: { raw: 'print' }
      },
      spacing: {
        'quarter-standard': 'var(--spacing-quarter-standard-2, .25rem)',
        'half-standard': 'var(--spacing-half-standard-4, .5rem)',
        standard: 'var(--spacing-standard-8, 1rem)',
        double: 'var(--spacing-double-16, 2rem)',
        triple: 'var(--spacing-triple-24, 3rem)'
      },
      height: {
        pico: 'var(--height-pico-12, 0.75rem)',
        nano: 'var(--height-nano-16, 1rem)',
        micro: 'var(--height-micro-24, 1.5rem)',
        tiny: 'var(--height-tiny-32, 2rem)',
        small: 'var(--height-small-40, 2.5rem)',
        medium: 'var(--height-medium-48, 3rem)',
        large: 'var(--height-large-56, 3.5rem)',
        'x-large': 'var(--height-x-large-64, 4rem)',
        'icon-base': 'var(--height-icon-base-20, 1.25rem)'
      }
    }
  },
  plugins: [TailwindAnimate]
}

export default config

// `process.env.LAST_COMMIT_HASH` is populated by vite.config.ts on every dev/build
// run. Every caller of ThemeHeadTemplate wants this same real, per-commit value for
// cache-busting favicon/manifest/asset links -- centralized here as the default so
// no call site needs to recompute or pass it (see index.html for the twin, pre-React
// favicon link that also relies on a per-commit version; keep both in sync if the
// versioning source ever changes).
const BUILD_VERSION = process.env.LAST_COMMIT_HASH || '0'

// Since the redesign there is a single brand favicon (the orange mark, also used
// by the logo in both modes) -- icons no longer follow the color scheme, so the
// `light` asset set is the only one referenced. index.html's static #favicon link
// points at the same URL and never needs a runtime href mutation anymore.
export interface ThemeHeadProps {
  documentTitle: string
  buildVersion?: string
}
export default function ThemeHead({
  documentTitle,
  buildVersion = BUILD_VERSION
}: ThemeHeadProps) {
  return (
    <>
      <title>{documentTitle}</title>
      <link
        rel="icon"
        type="image/png"
        href={`/theme/default/light/favicon-96x96.png?v=${buildVersion}`}
        sizes="96x96"
      />
      <link
        rel="shortcut icon"
        href={`/theme/default/light/favicon.ico?v=${buildVersion}`}
      />
      <link
        rel="apple-touch-icon"
        sizes="180x180"
        href={`/theme/default/light/apple-touch-icon.png?v=${buildVersion}`}
      />
      <link
        rel="manifest"
        href={`/theme/default/light/site.webmanifest?v=${buildVersion}`}
      />
    </>
  )
}

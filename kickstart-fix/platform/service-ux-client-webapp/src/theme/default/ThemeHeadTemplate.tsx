export interface ThemeHeadProps {
  documentTitle: string
  lightOrDark?: 'light' | 'dark'
  buildVersion?: string
}
export default function ThemeHead({
  documentTitle,
  lightOrDark = 'light',
  buildVersion = '0'
}: ThemeHeadProps) {
  return (
    <>
      <title>{documentTitle}</title>
      <link
        rel="icon"
        type="image/svg+xml"
        href={`/theme/default/${lightOrDark}/favicon.svg?v=${buildVersion}`}
      />
      <link
        rel="icon"
        type="image/png"
        href={`/theme/default/${lightOrDark}/favicon-96x96.png?v=${buildVersion}`}
        sizes="96x96"
      />
      <link
        rel="shortcut icon"
        href={`/theme/default/${lightOrDark}/favicon.ico?v=${buildVersion}`}
      />
      <link
        rel="apple-touch-icon"
        sizes="180x180"
        href={`/theme/default/${lightOrDark}/apple-touch-icon.png?v=${buildVersion}`}
      />
      <link
        rel="manifest"
        href={`/theme/default/${lightOrDark}/site.webmanifest?v=${buildVersion}`}
      />
    </>
  )
}

import { SITE_NAME, type SeoPage } from './pages.ts'

export const SHARE_IMAGE = {
  path: '/seo/gym-decoded-share.jpg',
  width: 1200,
  height: 630,
  alt: 'Gym Decoded – kalorický a tréninkový deník',
}

export function getSiteOrigin(value?: string): string | undefined {
  if (!value?.trim()) return undefined

  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('VITE_SITE_URL musí být produkční HTTPS adresa bez cesty nebo parametrů.')
  }
  return url.origin
}

interface HeadTag {
  tag: 'title' | 'meta' | 'link' | 'script'
  attributes?: Record<string, string>
  text?: string
}

function getStructuredData({ path, title, description, label }: SeoPage, origin: string) {
  const url = new URL(path, origin).href
  const siteUrl = new URL('/', origin).href
  const siteId = siteUrl + '#website'
  const page = {
    '@type': 'WebPage',
    '@id': url + '#webpage',
    url,
    name: title,
    description,
    inLanguage: 'cs-CZ',
    isPartOf: { '@id': siteId },
  }
  if (path === '/') {
    const appId = siteUrl + '#app'
    return {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', '@id': siteId, url: siteUrl, name: SITE_NAME, inLanguage: 'cs-CZ' },
        { ...page, mainEntity: { '@id': appId } },
        {
          '@type': 'WebApplication', '@id': appId, name: SITE_NAME, url: siteUrl, description,
          applicationCategory: 'HealthApplication', browserRequirements: 'Vyžaduje webový prohlížeč s JavaScriptem.',
          inLanguage: 'cs-CZ',
        },
      ],
    }
  }

  const breadcrumbId = url + '#breadcrumb'
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { ...page, breadcrumb: { '@id': breadcrumbId } },
      {
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Domů', item: siteUrl },
          { '@type': 'ListItem', position: 2, name: label ?? title, item: url },
        ],
      },
    ],
  }
}

export function pageHead(page?: SeoPage, origin?: string, fallbackTitle = SITE_NAME): HeadTag[] {
  const title = page?.title ?? fallbackTitle
  const meta = (name: string, content: string): HeadTag => ({ tag: 'meta', attributes: { name, content } })
  const tags: HeadTag[] = [
    { tag: 'title', text: title },
    meta('robots', origin && page ? 'index, follow, max-image-preview:large' : 'noindex'),
  ]
  if (page) tags.push(meta('description', page.description))
  if (!origin || !page) return tags

  const url = new URL(page.path, origin).href
  const image = new URL(SHARE_IMAGE.path, origin).href
  const openGraph = (property: string, content: string): HeadTag => ({ tag: 'meta', attributes: { property: `og:${property}`, content } })
  return [
    ...tags,
    { tag: 'link', attributes: { rel: 'canonical', href: url } },
    openGraph('type', 'website'),
    openGraph('site_name', SITE_NAME),
    openGraph('locale', 'cs_CZ'),
    openGraph('title', title),
    openGraph('description', page.description),
    openGraph('url', url),
    openGraph('image', image),
    openGraph('image:type', 'image/jpeg'),
    openGraph('image:width', String(SHARE_IMAGE.width)),
    openGraph('image:height', String(SHARE_IMAGE.height)),
    openGraph('image:alt', SHARE_IMAGE.alt),
    meta('twitter:card', 'summary_large_image'),
    meta('twitter:title', title),
    meta('twitter:description', page.description),
    meta('twitter:image', image),
    meta('twitter:image:alt', SHARE_IMAGE.alt),
    {
      tag: 'script',
      attributes: { type: 'application/ld+json' },
      text: JSON.stringify(getStructuredData(page, origin)).replaceAll('<', '\\u003c'),
    },
  ]
}

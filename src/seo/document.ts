import { getSiteOrigin, pageHead } from './head'
import { about, SITE_NAME } from './pages'

const origin = import.meta.env.PROD ? getSiteOrigin(import.meta.env.VITE_SITE_URL) : undefined

export function updatePageHead(path: string, routeTitle?: string) {
  const title = routeTitle ? `${routeTitle} · ${SITE_NAME}` : SITE_NAME
  const fragment = document.createDocumentFragment()
  const page = path === about.path ? about : undefined
  for (const { tag, attributes, text } of pageHead(page, origin, title)) {
    const node = document.createElement(tag)
    node.setAttribute('data-seo', '')
    for (const [name, value] of Object.entries(attributes ?? {})) {
      node.setAttribute(name, value)
    }
    if (text) node.textContent = text
    fragment.append(node)
  }
  document.head.querySelectorAll('[data-seo]').forEach((node) => node.remove())
  document.head.append(fragment)
}

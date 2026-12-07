import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { paths } from '../src/router/paths.ts'
import { about, features, home, indexablePages } from '../src/seo/pages.ts'
import { escapeHtml, renderAbout, renderFeature, renderHome, renderNotFound } from './public-pages.ts'

const appFile = 'app.html'
const homeEntry = '/src/seo/home.ts'
const notFound = renderNotFound()
// Static pages have no Vite asset pipeline, so the app's tokens, Poppins files and onboarding photos are published next to site.css.
const publicAssets = new Map<string, { source: string; type: string }>([
  ['seo/tokens.css', { source: 'src/styles/tokens.css', type: 'text/css' }],
  ...['gym', 'food', 'runner'].map((photo) => {
    const file = `photo-${photo}.webp`
    return [`seo/photos/${file}`, { source: `src/assets/onboarding/${file}`, type: 'image/webp' }] as const
  }),
  ...['latin-400', 'latin-600', 'latin-ext-400', 'latin-ext-600'].map((variant) => {
    const file = `poppins-${variant}-normal.woff2`
    return [`seo/fonts/${file}`, { source: `node_modules/@fontsource/poppins/files/${file}`, type: 'font/woff2' }] as const
  }),
])
const publicFiles = new Map(indexablePages.map(({ path }) => [
  path,
  path === '/' ? 'index.html' : `${path.slice(1)}.html`,
]))
const publicAliases = new Map<string, string>([...publicFiles].flatMap(([path, file]) => [
  [`/${file}`, path] as const,
  ...(path === '/' ? [] : [[`${path}/index.html`, path] as const]),
]))

const appRoutes = Object.values(paths).filter((path) => path !== paths.about).map((path) => {
  return path.replace(/^\//, '').replace(/:\w+(?:\(([^)]+)\))?/g, (_, pattern: string | undefined) =>
    pattern ? pattern.replaceAll('\\d', '[0-9]') : '[^/]+')
})
const appRoutePattern = `(?:${appRoutes.join('|')})/?$`
const appRoute = new RegExp(`^/${appRoutePattern}`, 'i')

function publicRedirect(path: string) {
  const normalized = path.replace(/\/+$/, '') || '/'
  return publicAliases.get(path) ?? (normalized !== path && publicFiles.has(normalized) ? normalized : undefined)
}

function robots(origin?: string) {
  const sitemap = origin ? `\nSitemap: ${new URL('/sitemap.xml', origin).href}\n` : ''
  return 'User-agent: *\nAllow: /\n' + sitemap
}

function sitemap(origin: string) {
  const urls = indexablePages.map(({ path }) => `  <url><loc>${escapeHtml(new URL(path, origin).href)}</loc></url>`)
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.join('\n') + '\n</urlset>\n'
}

function nginxRoutes() {
  const pageLocations = [...publicFiles].flatMap(([path, file]) => [
    `location = ${path} { try_files /${file} =404; }`,
    ...(path === '/' ? [] : [`location = ${path}/ { return 308 ${path}$is_args$args; }`]),
  ])
  return [
    '# Include inside the HTTPS server block with its root set to this build directory.',
    ...pageLocations,
    ...[...publicAliases].map(([alias, path]) => `location = ${alias} { return 308 ${path}$is_args$args; }`),
    `location ~* "^/${appRoutePattern}" { try_files /${appFile} =404; }`,
    'location = /robots.txt { try_files $uri =404; }',
    'location = /sitemap.xml { try_files $uri =404; }',
    'location = /favicon.svg { try_files $uri =404; }',
    'location ^~ /assets/ { try_files $uri =404; add_header Cache-Control "public, max-age=31536000, immutable"; }',
    'location ^~ /seo/ { try_files $uri =404; add_header Cache-Control "public, max-age=86400"; }',
    'error_page 404 /404.html;',
    'location = /404.html { internal; }',
    'location / { return 404; }',
    '',
  ].join('\n')
}

function apacheRoutes() {
  const aliases = [...publicAliases].flatMap(([alias, path]) => {
    const pattern = alias.slice(1).replaceAll('.', '\\.')
    return [
      // Check the original request so internal rewrites to HTML files do not redirect.
      `RewriteCond %{THE_REQUEST} "\\s/${pattern}(?:[?\\s])"`,
      `RewriteRule ^${pattern}$ ${path} [R=308,L]`,
    ]
  })
  const pages = [...publicFiles].map(([path, file]) => {
    const pattern = path === '/' ? '' : `${path.slice(1)}/?`
    return `RewriteRule ^${pattern}$ /${file} [L]`
  })
  return [
    '# Install at the document root on Hostinger (LiteSpeed) or Apache.',
    'ErrorDocument 404 /404.html',
    'RewriteEngine On',
    ...aliases,
    '# Serve both public URL forms because the previous host may have cached redirects to the slash form.',
    ...pages,
    `RewriteRule ^${appRoutePattern} /${appFile} [NC,L]`,
    'RewriteCond %{REQUEST_FILENAME} -f',
    'RewriteRule ^ - [L]',
    'RewriteRule ^ - [R=404,L]',
    '<IfModule mod_headers.c>',
    '  <FilesMatch "\\.html$">',
    '    Header set Cache-Control "no-cache"',
    '  </FilesMatch>',
    '</IfModule>',
    '',
  ].join('\n')
}

function send(request: IncomingMessage, response: ServerResponse, body: string, type = 'text/html', status = 200) {
  response.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' })
  response.end(request.method === 'HEAD' ? undefined : body)
}

function redirect(response: ServerResponse, location: string) {
  response.writeHead(308, { Location: location })
  response.end()
}

export function seoBuild(origin?: string): Plugin {
  const featurePages = new Map<string, string>(features.map((feature) => [feature.path, renderFeature(feature, origin)]))
  const devHome = renderHome(homeEntry)
  const readSources = (root: string) => readFileSync(resolve(root, 'src/seo/about-sources.html'), 'utf8')
  let projectRoot: string
  let building: boolean
  let homeRef: string

  return {
    name: 'gym-decoded-seo',
    configResolved(config) {
      projectRoot = config.root
      building = config.command === 'build'
    },
    buildStart() {
      if (building) {
        homeRef = this.emitFile({ type: 'chunk', id: resolve(projectRoot, '.' + homeEntry), name: 'home' })
      }
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') return

        const shell = String(index.source)
        this.emitFile({ type: 'asset', fileName: appFile, source: shell })
        index.source = renderHome('/' + this.getFileName(homeRef), origin)
        for (const [path, page] of featurePages) {
          this.emitFile({ type: 'asset', fileName: publicFiles.get(path)!, source: page })
        }
        this.emitFile({ type: 'asset', fileName: publicFiles.get(about.path)!, source: renderAbout(shell, readSources(projectRoot), origin) })
        this.emitFile({ type: 'asset', fileName: '404.html', source: notFound })
        for (const [fileName, { source }] of publicAssets) {
          this.emitFile({ type: 'asset', fileName, source: readFileSync(resolve(projectRoot, source)) })
        }
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots(origin) })
        this.emitFile({ type: 'asset', fileName: 'seo-nginx.conf', source: nginxRoutes() })
        this.emitFile({ type: 'asset', fileName: '.htaccess', source: apacheRoutes() })
        if (origin) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(origin) })
      },
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next()
        const { pathname, search } = new URL(request.url ?? '/', 'http://localhost')
        const canonical = publicRedirect(pathname)
        if (canonical) return redirect(response, canonical + search)
        if (pathname === home.path) return send(request, response, devHome)
        const page = featurePages.get(pathname)
        if (page) return send(request, response, page)
        if (pathname === '/robots.txt') return send(request, response, robots(), 'text/plain')
        const asset = publicAssets.get(pathname.slice(1))
        if (asset) {
          response.writeHead(200, { 'Content-Type': asset.type, 'Cache-Control': 'no-cache' })
          return response.end(request.method === 'HEAD' ? undefined : readFileSync(resolve(projectRoot, asset.source)))
        }
        if (pathname !== about.path) return next()

        const shell = readFileSync(resolve(projectRoot, 'index.html'), 'utf8')
        void server.transformIndexHtml(pathname, shell, request.url).then(
          (html) => send(request, response, renderAbout(html, readSources(projectRoot))),
          next,
        )
      })
    },
    configurePreviewServer(server) {
      const outDir = resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next()
        const { pathname, search } = new URL(request.url ?? '/', 'http://localhost')
        const canonical = publicRedirect(pathname)
        if (canonical) return redirect(response, canonical + search)

        const file = publicFiles.get(pathname) ?? (appRoute.test(pathname) ? appFile : undefined)
        if (file) {
          request.url = '/' + file
          response.setHeader('Cache-Control', 'no-cache')
        } else if (pathname === '/robots.txt' || pathname === '/sitemap.xml' || pathname === '/favicon.svg'
          || pathname.startsWith('/assets/') || pathname.startsWith('/seo/')) {
          // A missing file must not fall through to Vite's default SPA fallback.
          const asset = resolve(outDir, '.' + pathname)
          if (!statSync(asset, { throwIfNoEntry: false })?.isFile()) return send(request, response, notFound, 'text/html', 404)
        } else {
          return send(request, response, notFound, 'text/html', 404)
        }
        next()
      })
    },
  }
}

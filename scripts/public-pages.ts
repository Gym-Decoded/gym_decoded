import { pageHead } from '../src/seo/head.ts'
import { about, features, home, SITE_NAME, type SeoPage } from '../src/seo/pages.ts'
import { paths } from '../src/router/paths.ts'

const publicStyles = '<link rel="stylesheet" href="/seo/site.css">'

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!)
}

function renderHead(page?: SeoPage, origin?: string, fallbackTitle?: string) {
  return pageHead(page, origin, fallbackTitle).map(({ tag, attributes, text }) => {
    const attrs = Object.entries(attributes ?? {})
      .map(([key, value]) => ` ${key}="${escapeHtml(value)}"`).join('')
    if (tag === 'meta' || tag === 'link') return `<${tag} data-seo${attrs}>`
    return `<${tag} data-seo${attrs}>${tag === 'script' ? text : escapeHtml(text ?? '')}</${tag}>`
  }).join('\n    ')
}

function brand() {
  return `<a class="site-brand" href="/"><img src="/favicon.svg" width="36" height="36" alt="">${SITE_NAME}</a>`
}

function breadcrumb(label: string) {
  return `<nav class="site-breadcrumb" aria-label="Drobečková navigace"><ol>
    <li><a href="/">Domů</a></li>
    <li aria-current="page">${escapeHtml(label)}</li>
  </ol></nav>`
}

function featureLinks(activePath?: string) {
  return features.filter(({ path }) => path !== activePath).map(({ path, label, description }) => `
    <article class="site-card">
      <h3><a href="${path}">${escapeHtml(label)}</a></h3>
      <p>${escapeHtml(description)}</p>
    </article>`).join('')
}

function actions() {
  return `<div class="site-actions">
    <a class="site-button" href="${paths.register}">Vytvořit účet zdarma</a>
    <a class="site-text-link" href="${paths.login}">Přihlásit se</a>
  </div>`
}

function renderDocument(body: string, head: string, sessionScript?: string) {
  return `<!doctype html>
<html lang="cs">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#0167ee">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/seo/icon-96.png" type="image/png" sizes="96x96">
    <link rel="apple-touch-icon" href="/seo/apple-touch-icon.png">
    ${head}
    ${publicStyles}${sessionScript ? `\n    <script type="module" src="${escapeHtml(sessionScript)}"></script>` : ''}
  </head>
  <body class="public-site">
    <a class="site-skip" href="#main">Přejít na obsah</a>
    <header class="site-header site-width">
      ${brand()}
      <a class="site-button site-button--outline" href="/${paths.diary}">Otevřít aplikaci</a>
    </header>
    ${body}
    <footer class="site-footer">
      <div class="site-width site-footer__inner">
        ${brand()}
        <nav aria-label="Informace o aplikaci">
          <a href="${about.path}">O aplikaci a zdroje dat</a>
          <a href="${about.path}#podminky">Podmínky používání</a>
          <a href="${about.path}#soukromi">Ochrana soukromí</a>
        </nav>
      </div>
    </footer>
  </body>
</html>\n`
}

export function renderHome(sessionScript: string, origin?: string) {
  return renderDocument(`
    <main id="main" class="site-width" tabindex="-1">
      <section class="site-hero">
        <div>
          <h1>Kalorický a tréninkový deník</h1>
          <p>Jídlo, tréninky a pokrok na jednom místě. V Gym Decoded si zapíšeš, co jíš a jak cvičíš, a v přehledech uvidíš, jak se ti daří.</p>
          ${actions()}
        </div>
        <img class="site-hero__photo" src="/seo/trenink-800.webp"
          srcset="/seo/trenink-480.webp 480w, /seo/trenink-800.webp 800w"
          sizes="(max-width: 700px) calc(100vw - 40px), (max-width: 1200px) 42vw, 504px"
          width="800" height="640" fetchpriority="high"
          alt="Sportovkyně v posilovně odpočívá po tréninku">
      </section>
      <section class="site-section" aria-labelledby="features-heading">
        <h2 id="features-heading">Co můžeš v Gym Decoded sledovat</h2>
        <div class="site-grid">${featureLinks()}</div>
      </section>
      <section class="site-section site-panel" aria-labelledby="how-heading">
        <h2 id="how-heading">Od prvního záznamu k přehledu</h2>
        <ol>
          <li>Nastav si vlastní cíle pro výživu.</li>
          <li>Zapiš jídlo nebo si sestav a odcvič trénink.</li>
          <li>Vrať se k historii a porovnej své záznamy v čase.</li>
        </ol>
        <p>Účet si můžeš vytvořit zdarma a aplikaci otevřít v prohlížeči na mobilu i počítači.</p>
      </section>
    </main>`, renderHead(home, origin), sessionScript)
}

export function renderFeature(feature: (typeof features)[number], origin?: string) {
  return renderDocument(`
    <main id="main" class="site-width site-article" tabindex="-1">
      ${breadcrumb(feature.label)}
      <header class="site-article__intro">
        <h1>${escapeHtml(feature.heading)}</h1>
        <p>${escapeHtml(feature.intro)}</p>
        ${actions()}
      </header>
      <div class="site-article__body">
        ${feature.sections.map(({ heading, text }) => `
          <section>
            <h2>${escapeHtml(heading)}</h2>
            <p>${escapeHtml(text)}</p>
          </section>`).join('')}
      </div>
      <section class="site-section" aria-labelledby="related-heading">
        <h2 id="related-heading">Další funkce Gym Decoded</h2>
        <div class="site-grid">${featureLinks(feature.path)}</div>
      </section>
    </main>`, renderHead(feature, origin))
}

export function renderAbout(shell: string, sources: string, origin?: string) {
  return shell
    .replace(/<title data-seo>.*?<\/title>\s*<meta data-seo[^>]*>/s, () => renderHead(about, origin) + '\n    ' + publicStyles)
    .replace('<!--public-content-->', () => `
      <a class="site-skip" href="#main">Přejít na obsah</a>
      <main id="main" class="public-site site-width site-article site-about" tabindex="-1">
        <header class="site-header">${brand()}<a class="site-text-link" href="${paths.login}">Přihlásit se</a></header>
        ${breadcrumb('O aplikaci')}
        <h1>O aplikaci a zdroje dat</h1>
        ${sources}
        <p><a href="/">Prozkoumat funkce Gym Decoded</a></p>
      </main>`)
}

export function renderNotFound() {
  return renderDocument(`
    <main id="main" class="site-width site-article" tabindex="-1">
      <div class="site-article__intro">
        <h1>Stránka nenalezena</h1>
        <p>Tahle adresa neexistuje nebo byla přesunuta.</p>
        <p><a href="/">Přejít na úvodní stránku</a></p>
      </div>
    </main>`, renderHead(undefined, undefined, 'Stránka nenalezena | Gym Decoded'))
}

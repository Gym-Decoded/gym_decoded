import { readFileSync } from 'node:fs'
import { pageHead } from '../src/seo/head.ts'
import { about, faq, features, highlights, home, SITE_NAME, steps, type PublicIcon, type SeoPage } from '../src/seo/pages.ts'
import { paths } from '../src/router/paths.ts'

const publicStyles = '<link rel="stylesheet" href="/seo/tokens.css">\n    <link rel="stylesheet" href="/seo/site.css">'
// Czech text needs both subsets; the latin files carry most glyphs, so they are fetched before CSS discovers them.
const fontPreloads = ['latin-400', 'latin-600']
  .map((variant) => `<link rel="preload" href="/seo/fonts/poppins-${variant}-normal.woff2" as="font" type="font/woff2" crossorigin>`)
  .join('\n    ')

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

const iconMarkup = new Map<PublicIcon, string>()

/** Inlines an app icon so it inherits `color`; all of them are single-path SVGs filled black. */
function icon(name: PublicIcon, className = 'site-icon') {
  let svg = iconMarkup.get(name)
  if (!svg) {
    svg = readFileSync(new URL(`../src/assets/icons/${name}.svg`, import.meta.url), 'utf8')
      .replace(/\s(?:preserveAspectRatio|overflow|style|id)="[^"]*"/g, '')
      .replaceAll('fill="black"', 'fill="currentColor"')
      .trim()
    iconMarkup.set(name, svg)
  }
  return svg.replace('<svg', `<svg class="${className}" aria-hidden="true" focusable="false"`)
}

function brand() {
  return `<a class="site-brand" href="/" aria-label="${SITE_NAME} – domů"><img src="/favicon.svg" width="32" height="32" alt="">`
    + '<span class="site-wordmark" translate="no"><span>GYM</span> <span>DECODED</span></span></a>'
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

function actions(inverse = false) {
  return `<div class="site-actions${inverse ? ' site-actions--inverse' : ''}">
    <a class="site-button site-button--lg" href="${paths.register}">Vytvořit účet zdarma</a>
    <a class="site-button site-button--lg site-button--secondary" href="${paths.login}">Přihlásit se</a>
  </div>`
}

// Illustrations of the app UI with sample data; the surrounding copy describes the same features for assistive tech.
const GAUGE_PATH = 'M 23.45 122.55 A 70.08 70.08 0 1 1 122.55 122.55'

function macro(kind: 'protein' | 'carbs' | 'fat', label: string, current: number, goal: number) {
  return `<div class="site-macro site-macro--${kind}">
          <span>${label}</span>
          <span class="site-bar" style="--value: ${Math.round((current / goal) * 100)}%"><span></span></span>
          <strong>${current}&nbsp;/&nbsp;${goal}&nbsp;g</strong>
        </div>`
}

function diaryMock() {
  return `<div class="site-mock" aria-hidden="true">
      <div class="site-mock__card">
        <div class="site-mock__head"><span class="site-mock__title">Dnes</span><span class="site-chip">${icon('barcode')}Čárový kód</span></div>
        <div class="site-gauge">
          <p><strong>1&nbsp;128</strong>Zbývá</p>
          <div class="site-gauge__ring">
            <svg width="146" height="146" viewBox="0 0 146 146" fill="none">
              <path class="site-gauge__track" d="${GAUGE_PATH}" stroke-width="5.84" stroke-linecap="round" />
              <path class="site-gauge__value" d="${GAUGE_PATH}" stroke-width="5.84" stroke-linecap="round" pathLength="100" stroke-dasharray="57 100" />
            </svg>
            <p><strong>1&nbsp;522</strong>Snědeno</p>
          </div>
          <p><strong>2&nbsp;650</strong>Cíl</p>
        </div>
        <div class="site-macros">
          ${macro('protein', 'Protein', 90, 150)}
          ${macro('carbs', 'Sacharidy', 160, 300)}
          ${macro('fat', 'Tuky', 58, 80)}
        </div>
      </div>
      <div class="site-mock__card site-mock__row">
        <span class="site-chip">Snídaně</span>
        <span class="site-mock__name">Ovesná kaše s borůvkami</span>
        <strong>412&nbsp;kcal</strong>
      </div>
    </div>`
}

function setRow(set: number, load: string, reps: number, done: boolean) {
  return `<div class="site-sets__row${done ? '' : ' site-sets__row--active'}">
            <span>${set}</span><span>${load}&nbsp;kg</span><span>${reps}</span>
            <span class="site-sets__done">${done ? icon('check') : ''}</span>
          </div>`
}

function workoutMock() {
  return `<div class="site-mock" aria-hidden="true">
      <div class="site-mock__card">
        <div class="site-mock__head"><span class="site-mock__title">Celé tělo A</span><span class="site-chip site-chip--accent">Odpočinek 01:30</span></div>
        <p class="site-mock__exercise">${icon('dumbbell')}Dřep</p>
        <div class="site-sets">
          <div class="site-sets__row site-sets__row--head"><span>Série</span><span>Zátěž</span><span>Opak.</span><span></span></div>
          ${setRow(1, '60', 10, true)}
          ${setRow(2, '60', 10, true)}
          ${setRow(3, '62,5', 8, false)}
        </div>
      </div>
      <div class="site-mock__card site-mock__row">
        <span class="site-mock__icon">${icon('fire')}</span>
        <span class="site-mock__name">Běžecký pás</span>
        <strong>20&nbsp;min · 3,2&nbsp;km</strong>
      </div>
    </div>`
}

function statsMock() {
  const points = [[6, 15.3], [44, 22.5], [82, 18.9], [120, 37.1], [158, 48], [196, 44.4], [234, 58.9], [272, 73.5]]
  const line = points.map(([x, y]) => `${x},${y}`).join(' ')
  const [lastX, lastY] = points.at(-1)!
  return `<div class="site-mock" aria-hidden="true">
      <div class="site-mock__card">
        <div class="site-mock__head"><span class="site-mock__title">Hmotnost</span><span class="site-chip">8 týdnů</span></div>
        <p class="site-mock__metric"><strong>78,4</strong>kg<span class="site-trend">−1,6&nbsp;kg</span></p>
        <svg class="site-chart" width="278" height="96" viewBox="0 0 278 96" fill="none">
          <defs><linearGradient id="site-chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".2" /><stop offset="1" stop-opacity="0" /></linearGradient></defs>
          <path class="site-chart__area" d="M${line.replaceAll(' ', ' L')} L${lastX},96 L6,96 Z" />
          <polyline class="site-chart__line" points="${line}" pathLength="1" />
          <circle class="site-chart__dot" cx="${lastX}" cy="${lastY}" r="5" />
        </svg>
      </div>
      <div class="site-mock__card site-mock__split">
        <p><span>Dřep · odhad 1RM</span><strong>82,5&nbsp;kg</strong></p>
        <span class="site-mini-bars">${[42, 50, 48, 61, 66, 74, 86].map((height, index) => `<span style="--height: ${height}%; --i: ${index}"></span>`).join('')}</span>
      </div>
    </div>`
}

// The original onboarding photos are cropped to 4:5 in CSS; `focus` is the object-position y offset.
const heroSlideList: { label: string; photo: string; height: number; focus: string; alt: string; top: string; bottom: string }[] = [
  {
    label: 'Trénink',
    photo: 'gym',
    height: 3236,
    focus: '67%',
    alt: 'Sportovkyně v posilovně odpočívá po tréninku',
    top: `<span class="site-float__icon site-float__icon--protein">${icon('dumbbell')}</span>
              <span><strong>Dřep</strong>3 × 10 · 60&nbsp;kg</span>
              <span class="site-float__check">${icon('check')}</span>`,
    bottom: `<p class="site-float__label">Odpočinek</p>
              <p class="site-float__value"><strong>01:30</strong> do další série</p>
              <span class="site-bar site-bar--protein" style="--value: 64%"><span></span></span>`,
  },
  {
    label: 'Jídlo',
    photo: 'food',
    height: 2730,
    focus: '38%',
    alt: 'Miska s vydatným jídlem plným zeleniny a bílkovin',
    top: `<span class="site-float__icon site-float__icon--kcal">${icon('barcode')}</span>
              <span><strong>Oběd</strong>Tofu se zeleninou</span>
              <strong class="site-float__kcal">612&nbsp;kcal</strong>`,
    bottom: `<p class="site-float__label">Dnes</p>
              <p class="site-float__value"><strong>1&nbsp;522</strong> / 2&nbsp;650&nbsp;kcal</p>
              <span class="site-bar" style="--value: 57%"><span></span></span>
              <p class="site-float__macros">
                <span class="site-dot site-dot--protein">90&nbsp;g</span>
                <span class="site-dot site-dot--carbs">160&nbsp;g</span>
                <span class="site-dot site-dot--fat">58&nbsp;g</span>
              </p>`,
  },
  {
    label: 'Pokrok',
    photo: 'runner',
    height: 3236,
    focus: '49%',
    alt: 'Běžec probíhá cílem závodu',
    top: `<span class="site-float__icon site-float__icon--carbs">${icon('chart')}</span>
              <span><strong>Odhad 1RM</strong>Dřep · 82,5&nbsp;kg</span>
              <span class="site-trend">+5&nbsp;%</span>`,
    bottom: `<p class="site-float__label">Hmotnost · 8 týdnů</p>
              <p class="site-float__value"><strong>78,4</strong>&nbsp;kg <span class="site-trend">−1,6&nbsp;kg</span></p>
              <svg class="site-float__spark" width="196" height="36" viewBox="0 0 196 36" fill="none">
                <polyline points="2,6 30,10 58,8 86,18 114,22 142,20 170,30 194,33" pathLength="1" />
              </svg>`,
  },
]

function heroSlides() {
  return `<div class="site-hero__visual site-slides" data-slides role="region" aria-roledescription="prezentace" aria-label="Ukázky z aplikace">
            <div class="site-slides__stage" data-slide-stage>
              ${heroSlideList.map(({ label, photo, height, focus, alt, top, bottom }, index) => `<div class="site-slide${index ? '' : ' is-active'}" data-slide role="group" aria-roledescription="snímek" aria-label="${index + 1} ze ${heroSlideList.length}: ${label}"${index ? ' hidden' : ''}>
                <img class="site-slide__photo" src="/seo/photos/photo-${photo}.webp" style="object-position: 50% ${focus}"
                  width="1820" height="${height}" ${index ? 'loading="lazy" decoding="async"' : 'fetchpriority="high"'}
                  alt="${escapeHtml(alt)}">
                <div class="site-float site-float--top" aria-hidden="true">
              ${top}
                </div>
                <div class="site-float site-float--bottom" aria-hidden="true">
              ${bottom}
                </div>
              </div>`).join('\n              ')}
            </div>
            <div class="site-slides__controls" data-slide-controls hidden>
              <div class="site-slides__tabs">
                ${heroSlideList.map(({ label }) => `<button type="button" class="site-slides__tab" data-slide-tab>${label}<span class="site-slides__progress" aria-hidden="true"><span></span></span></button>`).join('\n                ')}
              </div>
              <button type="button" class="site-slides__toggle" data-slide-toggle aria-label="Pozastavit prezentaci"></button>
            </div>
          </div>`
}

const featureVisuals: Record<string, { tone: string; mock: () => string }> = {
  '/funkce/kaloricky-denik': { tone: 'diary', mock: diaryMock },
  '/funkce/treninkovy-denik': { tone: 'workout', mock: workoutMock },
  '/funkce/statistiky-pokroku': { tone: 'stats', mock: statsMock },
}

const sectionLinks = [
  { href: '/#funkce', label: 'Funkce' },
  { href: '/#jak-to-funguje', label: 'Jak to funguje' },
  { href: '/#otazky', label: 'Otázky' },
]

function renderDocument(body: string, head: string, sessionScript?: string) {
  return `<!doctype html>
<html lang="cs" class="site-root">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="theme-color" content="#f8f9fc">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="icon" href="/seo/icon-96.png" type="image/png" sizes="96x96">
    <link rel="apple-touch-icon" href="/seo/apple-touch-icon.png">
    ${head}
    ${fontPreloads}
    ${publicStyles}${sessionScript ? `\n    <script type="module" src="${escapeHtml(sessionScript)}"></script>` : ''}
  </head>
  <body class="public-site">
    <a class="site-skip" href="#main">Přejít na obsah</a>
    <header class="site-header">
      <div class="site-width site-header__inner">
        ${brand()}
        <nav class="site-nav" aria-label="Sekce úvodní stránky">
          ${sectionLinks.map(({ href, label }) => `<a href="${href}">${label}</a>`).join('\n          ')}
        </nav>
        <a class="site-button site-button--secondary" href="/${paths.diary}">Otevřít aplikaci</a>
      </div>
    </header>
    ${body}
    <footer class="site-footer">
      <div class="site-width site-footer__inner">
        <div class="site-footer__brand">
          ${brand()}
          <p>Kalorický a tréninkový deník v češtině. Jídlo, tréninky a pokrok na jednom místě.</p>
        </div>
        <nav aria-labelledby="footer-features">
          <p id="footer-features" class="site-footer__title">Funkce</p>
          <ul>
            ${features.map(({ path, label }) => `<li><a href="${path}">${escapeHtml(label)}</a></li>`).join('\n            ')}
          </ul>
        </nav>
        <nav aria-labelledby="footer-info">
          <p id="footer-info" class="site-footer__title">Informace</p>
          <ul>
            <li><a href="${about.path}">O aplikaci a zdroje dat</a></li>
            <li><a href="${about.path}#podminky">Podmínky používání</a></li>
            <li><a href="${about.path}#soukromi">Ochrana soukromí</a></li>
          </ul>
        </nav>
      </div>
      <div class="site-width site-footer__legal"><p>© ${new Date().getFullYear()} <span translate="no">${SITE_NAME}</span></p></div>
    </footer>
  </body>
</html>\n`
}

function sectionHead(id: string, eyebrow: string, heading: string, text?: string) {
  return `<header class="site-section__head">
          <p class="site-eyebrow">${eyebrow}</p>
          <h2 id="${id}">${heading}</h2>${text ? `\n          <p>${text}</p>` : ''}
        </header>`
}

export function renderHome(sessionScript: string, origin?: string) {
  return renderDocument(`
    <main id="main" tabindex="-1">
      <section class="site-hero" aria-labelledby="hero-heading">
        <div class="site-width site-hero__inner">
          <div class="site-hero__copy">
            <h1 id="hero-heading">Kalorický a <span class="site-accent">tréninkový deník</span></h1>
            <p class="site-lead">Jídlo, tréninky a pokrok na jednom místě. V Gym Decoded si zapíšeš, co jíš a jak cvičíš, a v přehledech uvidíš, jak se ti daří.</p>
            ${actions()}
            <ul class="site-checks">
              <li>${icon('check')}Účet zdarma</li>
              <li>${icon('check')}Bez instalace</li>
              <li>${icon('check')}Na mobilu i počítači</li>
            </ul>
          </div>
          ${heroSlides()}
        </div>
      </section>

      <section id="funkce" class="site-section site-section--tinted" aria-labelledby="features-heading">
        <div class="site-width">
        ${sectionHead('features-heading', 'Funkce', 'Co můžeš v Gym Decoded sledovat', 'Tři části, které do sebe zapadají: co jíš, jak trénuješ a kam se posouváš.')}
          <div class="site-features">
            ${features.map((feature, index) => `
            <article class="site-feature site-feature--${featureVisuals[feature.path]!.tone}" aria-labelledby="feature-${index}">
              <div class="site-feature__copy">
                <p class="site-eyebrow">${escapeHtml(feature.label)}</p>
                <h3 id="feature-${index}">${escapeHtml(feature.heading)}</h3>
                <p>${escapeHtml(feature.description)}</p>
                <ul class="site-list">
                  ${feature.sections.map(({ heading }) => `<li>${icon('check')}${escapeHtml(heading)}</li>`).join('\n                  ')}
                </ul>
                <a class="site-more" href="${feature.path}">${escapeHtml(feature.label)} podrobně</a>
              </div>
              <div class="site-feature__visual">${featureVisuals[feature.path]!.mock()}</div>
            </article>`).join('')}
          </div>
        </div>
      </section>

      <section class="site-section site-section--tight" aria-labelledby="highlights-heading">
        <div class="site-width">
        ${sectionHead('highlights-heading', 'A k tomu', 'Detaily, které šetří čas')}
          <ul class="site-highlights">
            ${highlights.map(({ icon: name, heading, text }, index) => `<li style="--i: ${index % 4}">
              <span class="site-highlights__icon">${icon(name)}</span>
              <h3>${escapeHtml(heading)}</h3>
              <p>${escapeHtml(text)}</p>
            </li>`).join('\n            ')}
          </ul>
        </div>
      </section>

      <section id="jak-to-funguje" class="site-section site-section--dark" aria-labelledby="how-heading">
        <div class="site-width">
        ${sectionHead('how-heading', 'Jak to funguje', 'Od prvního záznamu k přehledu', 'Účet si vytvoříš zdarma a aplikaci otevřeš v prohlížeči na mobilu i počítači.')}
          <ol class="site-steps">
            ${steps.map(({ heading, text }, index) => `<li style="--i: ${index}">
              <span class="site-steps__number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
              <h3>${escapeHtml(heading)}</h3>
              <p>${escapeHtml(text)}</p>
            </li>`).join('\n            ')}
          </ol>
        </div>
      </section>

      <section id="otazky" class="site-section" aria-labelledby="faq-heading">
        <div class="site-width site-faq">
        ${sectionHead('faq-heading', 'Otázky', 'Časté otázky')}
          <div class="site-faq__list">
            ${faq.map(({ question, answer, link }) => `<details class="site-faq__item">
              <summary>${escapeHtml(question)}</summary>
              <div class="site-faq__answer">
                <p>${escapeHtml(answer)}</p>${link ? `\n                <p><a href="${link.href}">${escapeHtml(link.label)}</a></p>` : ''}
              </div>
            </details>`).join('\n            ')}
          </div>
        </div>
      </section>

      <section class="site-cta" aria-labelledby="cta-heading">
        <div class="site-width site-cta__inner">
          <h2 id="cta-heading">Začni ještě dnes</h2>
          <p>Vytvoř si účet zdarma a zapiš první jídlo nebo trénink.</p>
          ${actions(true)}
        </div>
      </section>
    </main>`, renderHead(home, origin), sessionScript)
}

export function renderFeature(feature: (typeof features)[number], origin?: string) {
  const visual = featureVisuals[feature.path]
  return renderDocument(`
    <main id="main" class="site-width site-article" tabindex="-1">
      ${breadcrumb(feature.label)}
      <header class="site-article__intro${visual ? ` site-article__intro--visual site-feature--${visual.tone}` : ''}">
        <div>
          <h1>${escapeHtml(feature.heading)}</h1>
          <p>${escapeHtml(feature.intro)}</p>
          ${actions()}
        </div>${visual ? `\n        <div class="site-feature__visual">${visual.mock()}</div>` : ''}
      </header>
      <div class="site-article__body">
        ${feature.sections.map(({ heading, text }) => `
          <section>
            <h2>${escapeHtml(heading)}</h2>
            <p>${escapeHtml(text)}</p>
          </section>`).join('')}
      </div>
      <section class="site-section site-section--tight" aria-labelledby="related-heading">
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

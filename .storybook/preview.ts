import { setup, type Preview } from '@storybook/vue3-vite'
import { createMemoryHistory, createRouter } from 'vue-router'
import '../src/styles/index.css'

// Components render real RouterLinks; stories navigate inside an in-memory router.
setup((app) => {
  app.use(createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { render: () => null } }] }))
})

// Fontsource splits Poppins into unicode-range subsets that only load once a glyph is painted,
// so Czech letters (latin-ext) could be measured in the fallback font. 
// Load every subset upfront.
const FONT_SAMPLE = 'Aa ÁáČčĎďÉéĚěÍíŇňÓóŘřŠšŤťÚúŮůÝýŽž'
const FONT_WEIGHTS = [400, 500, 600, 700]

const preview: Preview = {
  loaders: [
    async () => {
      await Promise.all(FONT_WEIGHTS.map((weight) => document.fonts.load(`${weight} 16px Poppins`, FONT_SAMPLE)))
    },
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      options: {
        light: { name: 'Light', value: '#ffffff' },
        surface: { name: 'Surface', value: '#edf0f7' },
        dark: { name: 'Dark', value: '#1e1e1e' },
      },
    },
    a11y: {
      test: 'todo',
    },
  },
  initialGlobals: {
    backgrounds: { value: 'light' },
  },
}

export default preview

import type { Preview } from '@storybook/vue3-vite'
import '../src/styles/index.css'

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
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo',
    },
  },
  initialGlobals: {
    backgrounds: { value: 'light' },
  },
}

export default preview

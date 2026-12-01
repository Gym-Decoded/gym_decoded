/// <reference types="vitest/config" />
import path from 'node:path'
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import vue from '@vitejs/plugin-vue'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, loadEnv } from 'vite'
import { seoBuild } from './scripts/seo-build.ts'
import { getSiteOrigin } from './src/seo/head.ts'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [vue(), seoBuild(command === 'build' ? getSiteOrigin(loadEnv(mode, process.cwd(), 'VITE_').VITE_SITE_URL) : undefined)],
  test: {
    coverage: {
      include: ['src/**/*.{ts,vue}'],
      exclude: ['src/**/*.stories.ts', 'src/main.ts', 'src/App.vue'],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          include: ['tests/unit/**/*.test.ts'],
        },
      },
      {
        // Runs against an isolated Supabase stack (`npx supabase start`), never production; see tests/integration/env.ts.
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['tests/integration/**/*.test.ts'],
          // Suites share one database (catalogue, shop switch); run them one after another.
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      {
        extends: true,
        plugins: [
          // Runs every story (and its play function) as a test in a real browser.
          // https://storybook.js.org/docs/writing-tests/integrations/vitest-addon
          storybookTest({ configDir: path.join(import.meta.dirname, '.storybook') }),
        ],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            // Linux headless Chromium hints fonts to whole-pixel advances by default, so text widths
            // differ from Windows/macOS; disabling hinting keeps layout assertions platform-independent.
            provider: playwright({ launchOptions: { args: ['--font-render-hinting=none'] } }),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
}))

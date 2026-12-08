import { createApp } from 'vue'
import './styles/index.css'
import App from './App.vue'
import { router } from './router'
import { initTheme } from './lib/theme'
import { supabaseConfigured } from './utils/supabase'

initTheme()
const app = createApp(App)
app.config.errorHandler = (error) => {
  console.error(error)
}
const root = document.getElementById('app')!
const hasPublicContent = Boolean(root.querySelector('main'))
// Keep the initial public document visible while Vue loads the route component.
if (!hasPublicContent || supabaseConfigured) {
  app.use(router)
  if (hasPublicContent) {
    void router.isReady().then(
      () => app.mount(root),
      (error) => app.config.errorHandler?.(error, null, 'initial navigation'),
    )
  } else {
    app.mount(root)
  }
}

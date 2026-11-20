import { createApp } from 'vue'
import './styles/index.css'
import App from './App.vue'
import { router } from './router'

const app = createApp(App)
app.config.errorHandler = (error) => {
  console.error(error)
}
app.use(router)
app.mount('#app')

import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/main.css'
// aplica o tema salvo e acompanha o do aparelho
import './composables/useTheme'

createApp(App).use(createPinia()).use(router).mount('#app')

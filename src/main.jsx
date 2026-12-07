import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './sprint2.css'
import './brand.css'
import './sprint5.css'
import './perfil.css'
import './a11y.css'

createRoot(document.getElementById('root')).render(<App />)

// PWA: registra o service worker só em produção
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'))
}

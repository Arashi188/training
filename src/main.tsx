// Must load before any module that defines Zod schemas (CSP: no eval).
import './lib/zod-config'
import { applyTheme } from './lib/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/inter'
import './index.css'
import { App } from './app/App'
import { AuthProvider } from './lib/auth/useAuth'
import { queryClient } from './lib/queryClient'

applyTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    // updateViaCache: 'none' -> the browser always revalidates /sw.js, so a
    // new deployment activates on an ordinary refresh (no Ctrl+F5 needed).
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => undefined)
  })
}

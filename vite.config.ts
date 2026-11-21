import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendMode = (env.VITE_BACKEND_MODE || '').toLowerCase()

  if (command === 'build') {
    if (backendMode === 'demo') {
      throw new Error('VITE_BACKEND_MODE=demo is not allowed for production builds. Set VITE_BACKEND_MODE=supabase with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
    }
    if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
      throw new Error('Production build requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (VITE_BACKEND_MODE=supabase). Missing Supabase env vars.')
    }
  }

  return {
    plugins: [react(), tailwindcss()],
  }
})

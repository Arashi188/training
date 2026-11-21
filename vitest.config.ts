import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Hermetic: local-branch tests exercise the localStorage backend, so they
    // must not flip to the Supabase branch just because a developer has a
    // .env.local with VITE_SUPABASE_URL set. Empty string = not configured.
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    },
  },
})

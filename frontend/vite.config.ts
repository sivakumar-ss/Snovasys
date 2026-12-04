import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiBaseUrl = process.env.VITE_API_BASE_URL ?? env.VITE_API_BASE_URL
  const allowLocalhostApi =
    (process.env.VITE_ALLOW_LOCALHOST_API ?? env.VITE_ALLOW_LOCALHOST_API) === 'true'

  if (mode === 'production') {
    if (!apiBaseUrl) {
      throw new Error(
        'VITE_API_BASE_URL is required for production builds. Set it to the deployed backend API base URL including /api/v1.',
      )
    }

    if (!allowLocalhostApi && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(apiBaseUrl)) {
      throw new Error('VITE_API_BASE_URL must not point to localhost in production builds.')
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
    },
    preview: {
      port: 4173,
      strictPort: true,
    },
  }
})

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig(({ mode, command }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  const allowed = new Set(['VITE_APP_MODE', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID', 'VITE_USE_EMULATORS'])
  if (command === 'build') {
    if (env.VITE_APP_MODE !== 'firebase' || env.VITE_USE_EMULATORS === 'true') throw new Error('O build de publicação exige Firebase real e emuladores desativados.')
    if (Object.keys(env).some(key => key.startsWith('VITE_') && !key.startsWith('VITE_VERCEL_') && !allowed.has(key))) throw new Error('Variável pública não autorizada. Revise os nomes VITE_ antes de publicar.')
  }
  const privateValues = ['FIREBASE_PRIVATE_KEY', 'FIREBASE_CLIENT_EMAIL', 'SMTP_PASSWORD', 'SMTP_USER'].map(key => env[key]).filter(value => value && value.length > 8)
  const credentialGuard = { name: 'private-credentials-guard', generateBundle(options, bundle) {
    for (const file of Object.values(bundle)) {
      const content = file.type === 'chunk' ? file.code : String(file.source)
      if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(content) || privateValues.some(value => content.includes(value) || content.includes(JSON.stringify(value).slice(1, -1)))) throw new Error('O build contém uma credencial privada e não pode ser publicado.')
    }
  } }
  return { plugins: [vue(), credentialGuard], build: { chunkSizeWarningLimit: 1200, sourcemap: false } }
})

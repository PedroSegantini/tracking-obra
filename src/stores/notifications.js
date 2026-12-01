import { store } from './state'
import { errorMessage } from '../lib/errors'
export function notify(message, type = 'success') {
  const id = crypto.randomUUID()
  store.toasts.push({ id, message, type })
  setTimeout(() => { store.toasts = store.toasts.filter(t => t.id !== id) }, 6500)
}
export async function attempt(action) {
  try { return await action() } catch (error) { notify(errorMessage(error), 'error'); return undefined }
}

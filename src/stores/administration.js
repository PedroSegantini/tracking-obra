import { onSnapshot } from 'firebase/firestore'
import { auth, isDemo } from '../lib/firebase'
import { store } from './state'
import { usersCollection } from './references'
import { demoProjects, captureDemoProject, persistDemo, namedMembers } from './demo'
import { saveDemo, syncDemoRenovations } from './renovations'
import { notify } from './notifications'
import { errorMessage } from '../lib/errors'
import { validId, validateMemberEdit, validateRenovationEdit, protectOwnAccount } from '../../shared/admin-validation.js'
export function watchMembers() {
  if (isDemo) return () => {}
  return onSnapshot(usersCollection(), snap => { store.members = snap.docs.map(d => ({ ...d.data(), id: d.id })) }, error => notify(errorMessage(error), 'error'))
}
export async function createMember(payload) {
  requireUIAdmin()
  if (isDemo) {
    if (store.members.some(m => m.active !== false && m.email.toLowerCase() === payload.email.trim().toLowerCase())) throw new Error('Este e-mail já está cadastrado.')
    store.members.push({ id: crypto.randomUUID(), name: payload.name, email: payload.email, role: payload.role, active: true }); saveDemo(); return
  }
  const token = await auth.currentUser.getIdToken()
  const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('API administrativa indisponível. Localmente use vercel dev; npm run dev inicia somente a interface.')
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Não foi possível criar o usuário.')
}
function requireUIAdmin() {
  if (store.member?.role !== 'admin') throw new Error('Acesso exclusivo de administradores.')
}
async function adminCall(body) {
  requireUIAdmin()
  const token = await auth.currentUser.getIdToken()
  const response = await fetch('/api/admin/manage', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('API administrativa indisponível. Use a aplicação publicada ou vercel dev.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Não foi possível concluir a operação.')
  return result
}
export async function updateBatteryAccess(uid, batteryAccess) {
  requireUIAdmin(); validId(uid)
  if (!['none', 'view', 'edit'].includes(batteryAccess)) throw new Error('Permissão inválida.')
  if (!isDemo) return adminCall({ action: 'battery-access', uid, batteryAccess })
  const member = store.members.find(item => item.id === uid && item.active === true)
  if (!member) throw new Error('Conta não encontrada.')
  if (member.role === 'admin') throw new Error('Administradores sempre têm acesso completo.')
  const previous = member.batteryAccess
  member.batteryAccess = batteryAccess
  try { saveDemo() } catch (error) { if (previous === undefined) delete member.batteryAccess; else member.batteryAccess = previous; throw error }
}
export async function updateMember(uid, input) {
  requireUIAdmin(); validId(uid)
  const data = validateMemberEdit(input)
  protectOwnAccount(store.user.uid, uid, 'edit', data.role)
  if (!isDemo) return adminCall({ action: 'edit-account', uid, ...data })
  const member = store.members.find(member => member.id === uid && member.active !== false)
  if (!member) throw new Error('Conta não encontrada.')
  if (store.members.some(member => member.id !== uid && member.active !== false && member.email.toLowerCase() === data.email)) throw new Error('Este e-mail já pertence a outra conta.')
  Object.assign(member, data)
  Object.values(demoProjects).forEach(project => { project.members = project.members.map(item => item.id === uid ? { id: uid, name: data.name } : item) })
  if (uid === store.user.uid) { Object.assign(store.member, data); store.user.email = data.email; store.user.displayName = data.name }
  saveDemo()
  return { updated: true }
}
export async function removeMember(uid) {
  requireUIAdmin(); validId(uid); protectOwnAccount(store.user.uid, uid, 'delete')
  if (!isDemo) return adminCall({ action: 'delete-account', uid })
  const member = store.members.find(member => member.id === uid)
  if (!member) throw new Error('Conta não encontrada.')
  captureDemoProject()
  member.active = false; member.deleted = true
  Object.values(demoProjects).forEach(project => { project.members = project.members.filter(member => member.id !== uid) })
  syncDemoRenovations(); persistDemo()
  return { removed: true }
}
export async function linkMemberToRenovation(uid, renovationId) {
  requireUIAdmin(); validId(uid); validId(renovationId)
  if (!isDemo) return adminCall({ action: 'link-member', uid, renovationId })
  if (!store.members.some(member => member.id === uid && member.active !== false)) throw new Error('Membro não encontrado.')
  const project = demoProjects[renovationId]
  if (!project || project.deleted) throw new Error('Reforma não encontrada.')
  if (!project.members.some(member => member.id === uid) && project.members.length >= 300) throw new Error('Selecione até 300 membros.')
  captureDemoProject()
  demoProjects[renovationId].members = [...project.members.filter(member => member.id !== uid), ...namedMembers([uid])]
  syncDemoRenovations(); persistDemo()
  return { linked: true }
}
export async function updateRenovation(renovationId, input) {
  requireUIAdmin(); validId(renovationId)
  const data = validateRenovationEdit(input)
  if (!isDemo) return adminCall({ action: 'edit-renovation', renovationId, ...data })
  const project = demoProjects[renovationId]
  if (!project || project.deleted) throw new Error('Reforma não encontrada.')
  if (data.members.some(({ id }) => !store.members.some(member => member.id === id && member.active !== false))) throw new Error('Membro não encontrado.')
  captureDemoProject(); Object.assign(demoProjects[renovationId], { ...data, members: namedMembers(data.members.map(member => member.id)) })
  if (store.selectedRenovationId === renovationId) store.renovationName = data.name
  syncDemoRenovations(); persistDemo()
  return { updated: true }
}
export async function removeRenovation(renovationId) {
  requireUIAdmin(); validId(renovationId)
  if (!isDemo) return adminCall({ action: 'delete-renovation', renovationId })
  if (!demoProjects[renovationId] || demoProjects[renovationId].deleted) throw new Error('Reforma não encontrada.')
  captureDemoProject(); demoProjects[renovationId].deleted = true; demoProjects[renovationId].members = []
  syncDemoRenovations(); persistDemo()
  return { removed: true }
}

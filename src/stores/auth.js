import { onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut, GoogleAuthProvider, sendPasswordResetEmail, linkWithPopup, linkWithCredential, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import { doc, onSnapshot, query, where, collection } from 'firebase/firestore'
import { auth, db, isDemo } from '../lib/firebase'
import { store } from './state'
import { usersCollection } from './references'
import { loadDemo, clearProjectData, preferredRenovation, selectRenovation } from './renovations'
import { clearDemoData } from './demo'
import { notify } from './notifications'
import { errorMessage } from '../lib/errors'
let stops = [], generation = 0
function clearData() {
  stops.forEach(stop => stop()); stops = []
  clearProjectData()
  store.member = null; store.members = []; store.renovations = []
  store.selectedRenovationId = ''; store.renovationName = 'Nossa reforma'; clearDemoData()
}
export function initSession() {
  if (isDemo || !auth) { store.ready = true; return }
  onAuthStateChanged(auth, user => {
    generation++; const turn = generation
    clearData(); store.user = user
    if (!user) { store.ready = true; return }
    let projectStop, listIdentity
    stops.push(() => projectStop?.())
    stops.push(onSnapshot(doc(usersCollection(), user.uid), async snap => {
      if (turn !== generation) return
      const member = snap.exists() ? { ...snap.data(), id: snap.id } : null
      store.member = member?.active === true && ['admin', 'user'].includes(member.role) ? member : null
      store.ready = true
      if (!store.member) { generation++; clearData(); store.ready = true; return }
      const identity = JSON.stringify([member.role, member.name])
      if (listIdentity === identity) return
      listIdentity = identity
      projectStop?.(); clearProjectData(); store.selectedRenovationId = ''
      try { await user.getIdToken(true) }
      catch { if (turn === generation) { store.syncError = 'Entre novamente para atualizar suas permissões.'; store.loadingData = false } return }
      if (turn !== generation || JSON.stringify([store.member?.role, store.member?.name]) !== identity) return
      const projectsQuery = member.role === 'admin' ? collection(db, 'renovations') : query(collection(db, 'renovations'), where('deleted', '==', false), where('members', 'array-contains', { id: user.uid, name: member.name }))
      projectStop = onSnapshot(projectsQuery, projects => {
        if (turn !== generation) return
        store.renovations = projects.docs.filter(d => d.data().deleted !== true).map(d => ({ id: d.id, name: d.data().name || 'Reforma', members: d.data().members || [] })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
        if (!store.renovations.some(project => project.id === store.selectedRenovationId)) {
          const preferred = preferredRenovation()
          const id = store.renovations.find(project => project.id === preferred)?.id || store.renovations[0]?.id
          if (id) selectRenovation(id)
          else { clearProjectData(); store.selectedRenovationId = ''; store.renovationName = 'Reformas'; store.loadingData = false }
        }
      }, error => { if (turn === generation) { store.syncError = errorMessage(error); store.loadingData = false } })
    }, error => { if (turn === generation) { store.syncError = errorMessage(error); store.ready = true; store.member = null } }))
  })
}
export async function login(email, password) {
  if (isDemo) return loginDemo()
  await signInWithEmailAndPassword(auth, email.trim(), password)
}
export async function loginGoogle() {
  if (isDemo) return loginDemo()
  await signInWithPopup(auth, new GoogleAuthProvider())
}
export function loginDemo() {
  store.user = { uid: 'demo-admin', email: 'familia@exemplo.com', displayName: 'Família' }
  store.member = { name: 'Família', role: 'admin', active: true }; loadDemo()
  const current = store.members.find(member => member.id === 'demo-admin')
  if (current) { Object.assign(store.member, current); store.user.email = current.email; store.user.displayName = current.name }
  store.ready = true
}
export async function logout() {
  if (!isDemo) await signOut(auth)
  else { clearData(); store.user = null }
}
export async function resetPassword(email) {
  if (isDemo) throw new Error('Recuperação de senha disponível apenas após conectar o Firebase.')
  try { await sendPasswordResetEmail(auth, email.trim()) } catch (error) { if (error.code !== 'auth/user-not-found') throw error }
}
export async function connectGoogle() {
  if (isDemo) throw new Error('Vinculação disponível após conectar o Firebase.')
  const result = await linkWithPopup(auth.currentUser, new GoogleAuthProvider())
  store.user = { uid: result.user.uid, email: result.user.email, displayName: result.user.displayName, providerData: result.user.providerData.map(provider => ({ ...provider })) }; notify('Conta Google vinculada. Você pode usar os dois métodos de entrada.')
}
export async function connectPassword(password) {
  if (isDemo) throw new Error('Vinculação disponível após conectar o Firebase.')
  if (password.length < 10 || password.length > 128) throw new Error('Use uma senha de 10 a 128 caracteres.')
  const user = auth.currentUser
  if (!user.email) throw new Error('Sua conta precisa de um e-mail para vincular uma senha.')
  const result = await linkWithCredential(user, EmailAuthProvider.credential(user.email, password))
  store.user = { uid: result.user.uid, email: result.user.email, displayName: result.user.displayName, providerData: result.user.providerData.map(provider => ({ ...provider })) }; notify('Senha do aplicativo definida. Os dois métodos acessam os mesmos dados.')
}
export async function changePassword(input) {
  if (isDemo) throw new Error('A alteração de senha estará disponível após configurar o Firebase e a API na Vercel.')
  if (!auth.currentUser) throw new Error('Entre novamente para alterar sua senha.')
  const token = await auth.currentUser.getIdToken()
  let response
  try {
    response = await fetch('/api/account/password', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(input) })
  } catch { throw new Error('Não foi possível confirmar a alteração. Confira a conexão e tente entrar novamente antes de repetir.') }
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Serviço de alteração de senha indisponível. Use a aplicação publicada ou vercel dev para executar a API.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Não foi possível alterar a senha.')
  if (!result.passwordChanged) throw new Error('Não foi possível confirmar a alteração da senha.')
  return result
}
export async function reauthenticate(password) {
  if (isDemo) return
  if (auth.currentUser.providerData.some(p => p.providerId === 'password')) await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, password))
}

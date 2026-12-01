import { doc, collection, onSnapshot, query, where, writeBatch, updateDoc } from 'firebase/firestore'
import { db, isDemo } from '../lib/firebase'
import { store } from './state'
import { renovationRef } from './references'
import { demoProjects, demoId, freshCategories, captureDemoProject, persistDemo, loadDemoData, namedMembers } from './demo'
import { INITIAL_CATEGORIES, MAX_CENTS, validateRenovationName } from '../../shared/domain.js'
import { errorMessage } from '../lib/errors'
let dataStops = [], dataGeneration = 0
export function saveDemo() {
  captureDemoProject()
  syncDemoRenovations()
  persistDemo()
}
export function syncDemoRenovations() {
  Object.values(demoProjects).forEach(project => { if (project.memberIds) { project.members = namedMembers(project.memberIds); delete project.memberIds } })
  store.renovations = Object.values(demoProjects).filter(project => !project.deleted && (store.member?.role === 'admin' || project.members.some(member => member.id === store.user.uid))).map(({ id, name, members }) => ({ id, name, members: members.map(member => ({ id: member.id, name: store.members.find(user => user.id === member.id)?.name || member.name })) }))
  if (store.selectedRenovationId && !store.renovations.some(project => project.id === store.selectedRenovationId)) {
    const next = store.renovations[0]
    if (next) selectRenovation(next.id)
    else { clearProjectData(); store.selectedRenovationId = ''; store.renovationName = 'Reformas'; store.loadingData = false }
  }
}
export function preferenceKey() { return `obra-renovation-${store.user?.uid || 'demo-admin'}` }
export function preferredRenovation() { try { return localStorage.getItem(preferenceKey()) || 'main' } catch { return 'main' } }
export function clearProjectData() {
  dataGeneration++
  dataStops.forEach(stop => stop()); dataStops = []
  store.expenses = []; store.categories = []; store.budgetCents = 0
  store.syncError = ''; store.loadingData = true; store.expenseModal = false; store.editing = null
}
export function listenData() {
  const turn = dataGeneration, reference = renovationRef()
  const loaded = new Set()
  const listen = (key, target, handler) => {
    dataStops.push(onSnapshot(target, snap => {
      if (turn !== dataGeneration) return
      handler(snap); loaded.add(key); store.loadingData = loaded.size < 3
    }, error => { if (turn === dataGeneration) { store.syncError = errorMessage(error); store.loadingData = false } }))
  }
  listen('settings', reference, snap => { store.budgetCents = snap.data()?.budgetCents ?? 0; store.renovationName = snap.data()?.name || 'Reforma' })
  listen('categories', query(collection(db, 'categories'), where('renovationId', '==', store.selectedRenovationId)), snap => { store.categories = snap.docs.map(d => ({ ...d.data(), id: d.id })) })
  listen('expenses', collection(reference, 'expenses'), snap => { store.expenses = snap.docs.map(d => ({ ...d.data(), id: d.id })) })
}
export function selectRenovation(id) {
  if (!store.member) throw new Error('Entre com uma conta autorizada.')
  const project = store.renovations.find(item => item.id === id)
  if (!project || (store.member.role !== 'admin' && !project.members?.some(member => member.id === store.user.uid))) throw new Error('Você não tem acesso a esta reforma.')
  if (id === store.selectedRenovationId && !store.loadingData) return
  if (isDemo) captureDemoProject()
  clearProjectData()
  store.selectedRenovationId = id; store.renovationName = project.name
  try { localStorage.setItem(preferenceKey(), id) } catch { /* Seleção segue funcionando sem persistência. */ }
  if (isDemo) {
    const data = demoProjects[id]
    store.budgetCents = data.budgetCents; store.categories = JSON.parse(JSON.stringify(data.categories)); store.expenses = JSON.parse(JSON.stringify(data.expenses)); store.loadingData = false
  } else listenData()
}
export async function createRenovation(name) {
  if (store.member?.role !== 'admin') throw new Error('Somente administradores podem criar reformas.')
  name = validateRenovationName(name)
  const uid = store.user.uid
  const id = isDemo ? demoId() : doc(collection(db, 'renovations')).id
  if (isDemo) {
    captureDemoProject()
    demoProjects[id] = { id, name, members: [{ id: uid, name: store.member.name }], deleted: false, budgetCents: 0, categories: freshCategories(), expenses: [] }
    persistDemo()
  } else {
    const ref = doc(db, 'renovations', id), batch = writeBatch(db)
    batch.set(ref, { id, schemaVersion: 3, name, members: [{ id: uid, name: store.member.name }], deleted: false, budgetCents: 0 })
    INITIAL_CATEGORIES.forEach(({ id: unused, ...data }) => { const category = doc(collection(db, 'categories')); batch.set(category, { ...data, ID: category.id, renovationId: id }) })
    await batch.commit()
  }
  if (store.user?.uid !== uid || !store.member) return
  if (!store.renovations.some(project => project.id === id)) store.renovations.push({ id, name, members: [{ id: uid, name: store.member.name }] })
  selectRenovation(id)
}
export async function saveBudget(budgetCents) {
  if (!Number.isSafeInteger(budgetCents) || budgetCents < 0 || budgetCents > MAX_CENTS) throw new Error('Orçamento inválido.')
  if (isDemo) { store.budgetCents = budgetCents; saveDemo() }
  else await updateDoc(renovationRef(), { budgetCents })
}
export function loadDemo() {
  loadDemoData()
  store.selectedRenovationId = ''
  syncDemoRenovations()
  const preferred = preferredRenovation()
  const id = store.renovations.find(project => project.id === preferred)?.id || store.renovations[0]?.id
  if (id) selectRenovation(id)
  else { store.loadingData = false; store.renovationName = 'Reformas' }
}

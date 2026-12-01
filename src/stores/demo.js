import { store } from './state'
import { INITIAL_CATEGORIES, today } from '../../shared/domain.js'
export let demoProjects = {}
export const demoId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20)
export const freshCategories = () => INITIAL_CATEGORIES.map(({ id, ...data }) => ({ ...data, id: demoId() }))
const DEMO_KEY = 'tracking-obra-demo-v1'
export const namedMembers = ids => ids.map(id => ({ id, name: store.members.find(user => user.id === id)?.name || (id === store.user?.uid ? store.member?.name : '') || 'Membro indisponível' }))
export function captureDemoProject() {
  if (!store.selectedRenovationId || !demoProjects[store.selectedRenovationId]) return
  demoProjects[store.selectedRenovationId] = { ...demoProjects[store.selectedRenovationId], id: store.selectedRenovationId, name: store.renovationName, budgetCents: store.budgetCents, categories: JSON.parse(JSON.stringify(store.categories)), expenses: JSON.parse(JSON.stringify(store.expenses)) }
}
export function persistDemo() {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify({ projects: demoProjects, members: store.members })) }
  catch { throw new Error('Não foi possível salvar os dados locais no navegador. Verifique o espaço disponível.') }
}
export function loadDemoData() {
  let saved
  try { saved = JSON.parse(localStorage.getItem(DEMO_KEY)) } catch { /* Ignorar conteúdo corrompido. */ }
  const month = today().slice(0, 7)
  // Migração automática do formato original de uma única reforma.
  demoProjects = saved?.projects && Object.keys(saved.projects).length ? saved.projects : {
    main: { id: 'main', name: 'Nossa reforma', budgetCents: saved?.budgetCents ?? 8000000,
      categories: saved?.categories ?? INITIAL_CATEGORIES.map(c => ({ ...c })),
      expenses: saved?.expenses ?? [
        { id: 'demo-1', amountCents: 350000, date: `${month}-03`, categoryId: 'pedreiro', paymentMethod: 'pix', installments: 1, paidInstallments: 1, description: 'Primeira etapa da obra', createdBy: 'demo-admin' },
        { id: 'demo-2', amountCents: 240000, date: `${month}-05`, categoryId: 'material', paymentMethod: 'credit', installments: 6, paidInstallments: 2, description: 'Pisos e revestimentos', createdBy: 'demo-admin' },
        { id: 'demo-3', amountCents: 28500, date: `${month}-08`, categoryId: 'outras-despesas', paymentMethod: 'pix', installments: 1, paidInstallments: 1, description: 'Frete de materiais', createdBy: 'demo-admin' },
      ] },
  }
  store.members = saved?.members ?? [{ id: 'demo-admin', name: 'Família', email: 'familia@exemplo.com', role: 'admin', active: true }]
  const legacyIds = store.members.filter(member => member.active !== false).map(member => member.id)
  Object.values(demoProjects).forEach(project => {
    if (!Array.isArray(project.members)) project.members = namedMembers(project.memberIds || legacyIds)
    delete project.memberIds
    project.deleted ??= false
  })
}
export function clearDemoData() { demoProjects = {} }

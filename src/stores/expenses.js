import { doc, collection, setDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { isDemo } from '../lib/firebase'
import { store } from './state'
import { renovationRef } from './references'
import { saveDemo } from './renovations'
import { validateExpense } from '../../shared/domain.js'
export function openExpense(expense = null) { if (store.loadingData || !store.selectedRenovationId) return; store.editing = expense ? { ...expense } : null; store.expenseModal = true }
export async function saveExpense(payload, id) {
  validateExpense(payload, store.categories)
  if (!store.categories.find(c => c.id === payload.categoryId)?.active && store.expenses.find(e => e.id === id)?.categoryId !== payload.categoryId) throw new Error('Escolha uma categoria ativa.')
  const data = { amountCents: payload.amountCents, date: payload.date, categoryId: payload.categoryId, paymentMethod: payload.paymentMethod, installments: payload.installments, paidInstallments: payload.paidInstallments, description: payload.description.trim() }
  if (isDemo) {
    if (id) { const index = store.expenses.findIndex(e => e.id === id); if (index < 0) throw new Error('Esta despesa não existe mais.'); store.expenses[index] = { ...store.expenses[index], ...data } }
    else store.expenses.push({ ...data, id: crypto.randomUUID(), createdBy: store.user.uid })
    saveDemo()
  } else {
    const metadata = { updatedBy: store.user.uid, updatedAt: serverTimestamp() }
    if (id) await updateDoc(doc(renovationRef(), 'expenses', id), { ...data, ...metadata })
    else await setDoc(doc(collection(renovationRef(), 'expenses')), { ...data, ...metadata, createdBy: store.user.uid, createdAt: serverTimestamp() })
  }
}
export async function removeExpense(id) {
  if (isDemo) { store.expenses = store.expenses.filter(e => e.id !== id); saveDemo() }
  else await deleteDoc(doc(renovationRef(), 'expenses', id))
}
export async function importExpenses(rows) {
  if (!rows.length || rows.length > 400) throw new Error('Importe entre 1 e 400 despesas por arquivo.')
  rows.forEach(row => validateExpense(row.expense, store.categories))
  if (isDemo) { store.expenses.push(...rows.map(row => ({ ...row.expense, id: crypto.randomUUID(), createdBy: store.user.uid }))); saveDemo(); return }
  const batch = writeBatch(db)
  rows.forEach(({ expense }) => batch.set(doc(collection(renovationRef(), 'expenses')), { ...expense, createdBy: store.user.uid, createdAt: serverTimestamp(), updatedBy: store.user.uid, updatedAt: serverTimestamp() }))
  await batch.commit()
}

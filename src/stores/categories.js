import { doc, collection, setDoc, updateDoc } from 'firebase/firestore'
import { db, isDemo } from '../lib/firebase'
import { store } from './state'
import { categoryRef } from './references'
import { demoId } from './demo'
import { saveDemo } from './renovations'
import { normalizeName } from '../../shared/domain.js'
export async function addCategory(name, color) {
  name = name.trim()
  if (name.length < 2 || name.length > 60) throw new Error('Use um nome de 2 a 60 caracteres.')
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Cor inválida.')
  if (store.categories.some(category => normalizeName(category.name) === normalizeName(name))) throw new Error('Já existe uma categoria com esse nome, inclusive entre as desativadas.')
  const data = { name, color, active: true }
  if (isDemo) { store.categories.push({ ...data, id: demoId() }); saveDemo() }
  else {
    const ref = doc(collection(db, 'categories'))
    await setDoc(ref, { ...data, ID: ref.id, renovationId: store.selectedRenovationId })
  }
}
export async function toggleCategory(category) {
  if (isDemo) { store.categories.find(c => c.id === category.id).active = !category.active; saveDemo() }
  else await updateDoc(categoryRef(category.id), { active: !category.active })
}

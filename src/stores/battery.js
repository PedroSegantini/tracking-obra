import { reactive, watch } from 'vue'
import { collection, doc, onSnapshot, updateDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { store } from './state'
import { db, isDemo } from '../lib/firebase.js'
import { batteryAccess, INITIAL_BATTERY_PRICE, validateBatteryPrice, validateBatteryPayment } from '../../shared/battery.js'
import { errorMessage } from '../lib/errors.js'
export const battery = reactive({ priceCents: null, payments: [], loading: false, error: '' })
let stops = [], generation = 0
const demoKey = 'tracking-obra-battery-v1'
watch(() => [store.user?.uid, batteryAccess(store.member)], ([uid, access]) => {
  const turn = ++generation
  stops.forEach(stop => stop()); stops = []
  Object.assign(battery, { priceCents: null, payments: [], loading: false, error: '' })
  if (!uid || access === 'none') return
  if (isDemo) {
    let saved
    try { saved = JSON.parse(localStorage.getItem(demoKey)) } catch {}
    Object.assign(battery, { priceCents: saved?.priceCents ?? INITIAL_BATTERY_PRICE, payments: saved?.payments ?? [] })
    return
  }
  battery.loading = true
  const loaded = new Set()
  const listen = (key, target, apply) => stops.push(onSnapshot(target, snapshot => {
    if (turn !== generation) return
    apply(snapshot); loaded.add(key); battery.loading = loaded.size < 2
  }, error => {
    if (turn !== generation) return
    stops.forEach(stop => stop()); stops = []
    Object.assign(battery, { priceCents: null, payments: [], loading: false, error: errorMessage(error) })
  }))
  listen('price', doc(db, 'batteries', 'main'), snap => { battery.priceCents = snap.exists() ? snap.data().priceCents : null })
  listen('payments', collection(db, 'batteries', 'main', 'payments'), snap => { battery.payments = snap.docs.map(item => ({ ...item.data(), id: item.id })) })
}, { immediate: true, flush: 'sync' })
function requireEdit() {
  if (!store.user || batteryAccess(store.member) !== 'edit') throw new Error('Você não tem permissão para editar a bateria.')
}
function persistDemo() { localStorage.setItem(demoKey, JSON.stringify({ priceCents: battery.priceCents, payments: battery.payments })) }
export async function saveBatteryPrice(priceCents) {
  requireEdit(); validateBatteryPrice(priceCents)
  if (isDemo) { const previous = battery.priceCents; battery.priceCents = priceCents; try { persistDemo() } catch (error) { battery.priceCents = previous; throw error } }
  else await updateDoc(doc(db, 'batteries', 'main'), { priceCents })
}
export async function saveBatteryPayment(input, id) {
  requireEdit()
  const data = validateBatteryPayment(input)
  if (isDemo) {
    const previous = [...battery.payments]
    if (id) {
      const index = battery.payments.findIndex(item => item.id === id)
      if (index < 0) throw new Error('Este pagamento não existe mais.')
      battery.payments[index] = { ...battery.payments[index], ...data }
    } else battery.payments.push({ ...data, id: crypto.randomUUID(), createdBy: store.user.uid })
    try { persistDemo() } catch (error) { battery.payments = previous; throw error }
  } else {
    const metadata = { updatedBy: store.user.uid, updatedAt: serverTimestamp() }
    const base = collection(db, 'batteries', 'main', 'payments')
    if (id) await updateDoc(doc(base, id), { ...data, ...metadata })
    else await setDoc(doc(base), { ...data, ...metadata, createdBy: store.user.uid, createdAt: serverTimestamp() })
  }
}
export async function removeBatteryPayment(id) {
  requireEdit()
  if (isDemo) {
    const previous = battery.payments
    battery.payments = battery.payments.filter(item => item.id !== id)
    try { persistDemo() } catch (error) { battery.payments = previous; throw error }
  } else await deleteDoc(doc(db, 'batteries', 'main', 'payments', id))
}

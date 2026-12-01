import { adminServices } from '../server/firebase-admin.js'
import { INITIAL_BATTERY_PRICE } from '../src/lib/battery.js'
const { db } = adminServices()
await db.runTransaction(async tx => {
  const ref = db.doc('batteries/main'), snapshot = await tx.get(ref)
  if (!snapshot.exists) tx.create(ref, { priceCents: INITIAL_BATTERY_PRICE })
})
console.log('Controle da bateria inicializado; valores existentes preservados.')

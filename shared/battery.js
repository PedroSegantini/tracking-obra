import { MAX_CENTS, validDate } from './domain.js'
export const INITIAL_BATTERY_PRICE = 1250000
export function batteryAccess(member) {
  if (member?.active !== true) return 'none'
  if (member.role === 'admin') return 'edit'
  return ['view', 'edit'].includes(member.batteryAccess) ? member.batteryAccess : 'none'
}
export function validateBatteryPrice(priceCents) {
  if (!Number.isSafeInteger(priceCents) || priceCents <= 0 || priceCents > MAX_CENTS) throw new Error('Informe um preço maior que zero e dentro do limite permitido.')
  return priceCents
}
export function validateBatteryPayment(input) {
  validateBatteryPrice(input.amountCents)
  if (!validDate(input.date)) throw new Error('Data inválida.')
  if (typeof input.observation !== 'string' || input.observation.length > 500) throw new Error('A observação deve ter até 500 caracteres.')
  return { amountCents: input.amountCents, date: input.date, observation: input.observation.trim(), paymentMethod: 'pix' }
}
export function batteryTotals(priceCents, payments) {
  const paid = payments.reduce((sum, payment) => sum + payment.amountCents, 0)
  return { paid, balance: priceCents - paid, percent: priceCents > 0 ? paid / priceCents * 100 : 0 }
}

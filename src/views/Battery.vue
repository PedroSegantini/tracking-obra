<script setup>
import { computed, reactive, ref, watch } from 'vue'
import Icon from '../components/Icon.vue'
import Modal from '../components/Modal.vue'
import { store, notify } from '../stores/index.js'
import { battery, saveBatteryPrice, saveBatteryPayment, removeBatteryPayment } from '../stores/battery.js'
import { batteryAccess, batteryTotals } from '../../shared/battery.js'
import { money, inputMoney, parseMoney, today, dateLabel } from '../../shared/domain.js'
import { errorMessage } from '../lib/errors'
import { openDatePicker } from '../lib/date-picker'
const access = computed(() => batteryAccess(store.member))
const editable = computed(() => access.value === 'edit')
const sums = computed(() => batteryTotals(battery.priceCents, battery.payments))
const payments = computed(() => [...battery.payments].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)))
const modal = ref(''), editingId = ref(null), removing = ref(null), busy = ref(false), error = ref(''), price = ref('')
const form = reactive({ amount: '', date: today(), observation: '' })
watch(editable, value => { if (!value) { modal.value = ''; removing.value = null; error.value = ''; Object.assign(form, { amount: '', date: today(), observation: '' }); price.value = '' } })
function editPrice() { price.value = inputMoney(battery.priceCents, true); error.value = ''; modal.value = 'price' }
function editPayment(payment) {
  editingId.value = payment?.id || null
  Object.assign(form, { amount: payment ? inputMoney(payment.amountCents, true) : '', date: payment?.date || today(), observation: payment?.observation || '' })
  error.value = ''; modal.value = 'payment'
}
function askRemove(payment) { removing.value = payment; error.value = ''; modal.value = 'remove' }
async function submit() {
  if (busy.value || !editable.value) return
  busy.value = true; error.value = ''
  try {
    if (modal.value === 'price') await saveBatteryPrice(parseMoney(price.value))
    else if (modal.value === 'payment') await saveBatteryPayment({ amountCents: parseMoney(form.amount), date: form.date, observation: form.observation }, editingId.value)
    else await removeBatteryPayment(removing.value.id)
    notify(modal.value === 'price' ? 'Preço atualizado.' : modal.value === 'remove' ? 'Pagamento excluído.' : 'Pagamento salvo.')
    modal.value = ''; removing.value = null
  } catch (e) { error.value = errorMessage(e) } finally { busy.value = false }
}
</script>
<template>
  <div v-if="access === 'none'" class="empty"><Icon name="alert"/><h1>Acesso restrito</h1><p>Você não tem acesso à página Bateria.</p></div>
  <template v-else>
    <div class="page-heading"><h1>Bateria</h1><div v-if="editable" class="inline wrap battery-actions"><button class="button secondary" :disabled="battery.loading || battery.priceCents === null || !!battery.error" @click="editPrice"><Icon name="edit" :size="18"/>Editar preço</button><button class="button" :disabled="battery.loading || battery.priceCents === null || !!battery.error" @click="editPayment()"><Icon name="plus" :size="18"/>Adicionar pagamento</button></div></div>
    <div v-if="battery.error" class="notice error" role="alert">{{ battery.error }}</div>
    <div v-else-if="battery.loading" class="empty" role="status">Carregando os pagamentos…</div>
    <div v-else-if="battery.priceCents === null" class="empty">O controle da bateria ainda não foi configurado.</div>
    <template v-else>
      <section class="stats-grid battery-stats"><article class="stat-card"><span class="stat-top">Preço da bateria</span><strong class="stat-value">{{ money(battery.priceCents) }}</strong></article><article class="stat-card"><span class="stat-top">Total pago</span><strong class="stat-value">{{ money(sums.paid) }}</strong></article><article class="stat-card accent-card"><span class="stat-top">{{ sums.balance < 0 ? 'Pago a mais' : 'Saldo restante' }}</span><strong class="stat-value">{{ money(Math.abs(sums.balance)) }}</strong></article></section>
      <section class="panel budget-panel"><div class="budget-heading"><div class="inline"><span class="soft-icon"><Icon name="battery"/></span><h2>Progresso de pagamento</h2></div><strong class="budget-percent">{{ sums.percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }}%</strong></div><div class="progress-track" role="progressbar" aria-label="Progresso de pagamento" :aria-valuenow="Math.min(100, Math.round(sums.percent))" aria-valuemin="0" aria-valuemax="100" :aria-valuetext="`${sums.percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% pago`"><span :style="{ width: `${Math.min(100, sums.percent)}%` }"/></div><div class="between muted budget-amounts"><span>{{ money(sums.paid) }} pagos</span><span>Preço: {{ money(battery.priceCents) }}</span></div></section>
      <section class="panel"><div class="panel-heading"><h2>Pagamentos</h2></div><p v-if="!payments.length" class="empty">Nenhum pagamento registrado.</p><div v-for="payment in payments" :key="payment.id" class="battery-payment"><div class="battery-payment-details"><strong>{{ money(payment.amountCents) }}</strong><span class="muted small">{{ dateLabel(payment.date) }} · PIX</span><p v-if="payment.observation">{{ payment.observation }}</p></div><div v-if="editable" class="inline"><button class="icon-button" :aria-label="`Editar pagamento de ${money(payment.amountCents)} em ${dateLabel(payment.date)}`" @click="editPayment(payment)"><Icon name="edit"/></button><button class="icon-button danger-text" :aria-label="`Excluir pagamento de ${money(payment.amountCents)} em ${dateLabel(payment.date)}`" @click="askRemove(payment)"><Icon name="trash"/></button></div></div></section>
    </template>
    <Modal v-if="modal && editable" :title="modal === 'price' ? 'Editar preço da bateria' : modal === 'remove' ? 'Excluir pagamento?' : editingId ? 'Editar pagamento' : 'Adicionar pagamento'" :busy="busy" @close="!busy && (modal = '')"><form class="form-stack" @submit.prevent="submit"><label v-if="modal === 'price'">Preço da bateria (R$)<input v-model="price" inputmode="decimal" required :disabled="busy"/></label><template v-else-if="modal === 'payment'"><label>Valor (R$)<input v-model="form.amount" inputmode="decimal" required :disabled="busy"/></label><label>Data<input v-model="form.date" type="date" min="1900-01-01" max="2199-12-31" required :disabled="busy" @click="openDatePicker"/></label><label>Observação (opcional)<textarea v-model="form.observation" maxlength="500" :disabled="busy"/></label></template><p v-else>Excluir o pagamento de <strong>{{ money(removing.amountCents) }}</strong> em {{ dateLabel(removing.date) }}?</p><p v-if="error" class="form-error" role="alert">{{ error }}</p><div class="modal-actions"><button type="button" class="button secondary" :disabled="busy" @click="modal = ''">Cancelar</button><button :class="['button', { danger: modal === 'remove' }]" :disabled="busy">{{ busy ? 'Aguarde…' : modal === 'remove' ? 'Excluir pagamento' : 'Salvar' }}</button></div></form></Modal>
  </template>
</template>
<style scoped>
.battery-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.budget-amounts { flex-wrap: wrap; font-size: var(--font-body); gap: 12px; }
.battery-payment { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 0; border-bottom: 1px solid var(--border); }
.battery-payment:last-child { border-bottom: 0; }
.battery-payment-details { min-width: 0; overflow-wrap: anywhere; }
.battery-payment-details > span { display: block; margin-top: 6px; }
.battery-payment-details p { white-space: pre-wrap; margin-bottom: 0; }
.battery-payment > .inline { flex-shrink: 0; }
@media (max-width: 760px) { .battery-stats { grid-template-columns: minmax(0, 1fr); } .battery-actions { width: 100%; } .battery-actions .button { flex: 1; } }
@media (max-width: 480px) { .battery-actions { display: grid; grid-template-columns: minmax(0, 1fr); } }
</style>

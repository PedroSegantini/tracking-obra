<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import Icon from './Icon.vue'
const props = defineProps({ title: String, busy: Boolean, wide: Boolean })
const emit = defineEmits(['close'])
const dialog = ref(null)
const titleId = `dialog-${crypto.randomUUID()}`
let startedOutside = false
function outside(event) {
  if (event.target !== dialog.value) return false
  const rect = dialog.value.getBoundingClientRect()
  return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom
}
function dismiss(event) {
  if (startedOutside && outside(event) && !props.busy) emit('close')
  startedOutside = false
}
function cancel(event) { event.preventDefault(); if (!props.busy) emit('close') }
onMounted(() => { dialog.value.showModal(); document.body.style.overflow = 'hidden' })
onBeforeUnmount(() => { document.body.style.overflow = ''; dialog.value?.close() })
</script>
<template>
  <dialog ref="dialog" :class="['modal', { wide }]" :aria-labelledby="titleId" @cancel="cancel" @pointerdown="startedOutside = outside($event)" @click="dismiss">
    <header class="modal-heading"><h2 :id="titleId">{{ title }}</h2><button class="icon-button" type="button" aria-label="Fechar janela" :disabled="busy" @click="emit('close')"><Icon name="x" /></button></header>
    <slot />
  </dialog>
</template>

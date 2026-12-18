<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import AppIcon from './AppIcon.vue'

interface Props {
  label: string
  type?: string
  hint?: string
  error?: string
  autocomplete?: string
  inputmode?: 'text' | 'email' | 'numeric' | 'tel' | 'search'
  required?: boolean
  maxlength?: number
  placeholder?: string
}
const props = withDefaults(defineProps<Props>(), { type: 'text' })
const model = defineModel<string>({ default: '' })

const id = useId()
const reveal = ref(false)
const isPassword = computed(() => props.type === 'password')
const inputType = computed(() => (isPassword.value && reveal.value ? 'text' : props.type))
const describedBy = computed(() => [props.hint && `${id}-hint`, props.error && `${id}-err`].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div class="field">
    <label class="field-label" :for="id">{{ label }}</label>
    <div class="wrap">
      <input
        :id="id"
        v-model="model"
        class="input"
        :type="inputType"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :required="required"
        :maxlength="maxlength"
        :placeholder="placeholder"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
      />
      <button
        v-if="isPassword"
        type="button"
        class="reveal"
        :aria-label="reveal ? 'Esconder senha' : 'Mostrar senha'"
        :aria-pressed="reveal"
        @click="reveal = !reveal"
      >
        <AppIcon :name="reveal ? 'eye-off' : 'eye'" />
      </button>
    </div>
    <p v-if="hint" :id="`${id}-hint`" class="field-hint">{{ hint }}</p>
    <p v-if="error" :id="`${id}-err`" class="field-error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
@layer components {
  .wrap { position: relative; }
  .reveal {
    position: absolute;
    inset-block: 0;
    inset-inline-end: var(--space-1);
    display: grid;
    place-items: center;
    inline-size: var(--touch);
    color: var(--color-text-muted);
  }
  .wrap:has(.reveal) .input { padding-inline-end: calc(var(--touch) + var(--space-1)); }
}
</style>

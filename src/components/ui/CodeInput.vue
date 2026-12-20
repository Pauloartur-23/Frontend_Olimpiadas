<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'

/** Caixinhas de código: as 6 letras da sala ou os 6 números do e-mail. */
interface Props {
  length?: number
  mode?: 'numeric' | 'alnum'
  label: string
  error?: string
  autofocus?: boolean
}
const props = withDefaults(defineProps<Props>(), { length: 6, mode: 'numeric' })
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ complete: [value: string] }>()

const inputs = ref<HTMLInputElement[]>([])
const chars = computed(() => Array.from({ length: props.length }, (_, i) => model.value[i] ?? ''))

function clean(value: string): string {
  const up = value.toUpperCase()
  return props.mode === 'numeric' ? up.replace(/\D/g, '') : up.replace(/[^A-Z0-9]/g, '')
}

function setAt(index: number, value: string) {
  const arr = chars.value.slice()
  const incoming = clean(value)
  if (!incoming) {
    arr[index] = ''
  } else {
    for (let k = 0; k < incoming.length && index + k < props.length; k++) arr[index + k] = incoming[k]
  }
  model.value = arr.join('').slice(0, props.length)
  const next = Math.min(index + Math.max(incoming.length, 1), props.length - 1)
  if (incoming) nextTick(() => inputs.value[next]?.focus())
  const v = arr.join('')
  if (v.length === props.length && !arr.includes('')) emit('complete', v)
}

function onInput(index: number, event: Event) {
  const el = event.target as HTMLInputElement
  setAt(index, el.value)
  el.value = chars.value[index]
}

function onKey(index: number, event: KeyboardEvent) {
  if (event.key === 'Backspace' && !chars.value[index] && index > 0) {
    event.preventDefault()
    setAt(index - 1, '')
    inputs.value[index - 1]?.focus()
  } else if (event.key === 'ArrowLeft' && index > 0) inputs.value[index - 1]?.focus()
  else if (event.key === 'ArrowRight' && index < props.length - 1) inputs.value[index + 1]?.focus()
}

function onPaste(index: number, event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text') ?? ''
  if (!text) return
  event.preventDefault()
  setAt(index, text)
}
</script>

<template>
  <fieldset class="code" :aria-invalid="error ? 'true' : undefined">
    <legend class="field-label">{{ label }}</legend>
    <div class="boxes" :data-len="length">
      <input
        v-for="(c, i) in chars"
        :key="i"
        ref="inputs"
        class="box"
        :value="c"
        :inputmode="mode === 'numeric' ? 'numeric' : 'text'"
        :autocomplete="i === 0 && mode === 'numeric' ? 'one-time-code' : 'off'"
        autocapitalize="characters"
        spellcheck="false"
        maxlength="6"
        :autofocus="autofocus && i === 0"
        :aria-label="`${label}: ${i + 1} de ${length}`"
        @input="onInput(i, $event)"
        @keydown="onKey(i, $event)"
        @paste="onPaste(i, $event)"
        @focus="($event.target as HTMLInputElement).select()"
      />
    </div>
    <p v-if="error" class="field-error" role="alert">{{ error }}</p>
  </fieldset>
</template>

<style scoped>
@layer components {
  .code { display: grid; gap: var(--space-2); border: 0; padding: 0; min-inline-size: 0; }
  .boxes { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--space-2); }
  .box {
    aspect-ratio: 4 / 5;
    inline-size: 100%;
    min-inline-size: 0;
    text-align: center;
    font: 800 clamp(1.75rem, 1.2rem + 3vw, 2.5rem) / 1 var(--font-display);
    text-transform: uppercase;
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-md);
    caret-color: var(--color-accent);
    transition: box-shadow var(--dur-fast) var(--ease-ui), transform var(--dur-fast) var(--ease-out);
  }
  .box:focus-visible { outline: none; box-shadow: var(--shadow-stamp); transform: translate(-1px, -1px); background: var(--color-accent-soft); }
  .code[aria-invalid="true"] .box { border-color: var(--color-danger); }
}
</style>

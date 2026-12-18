<script setup lang="ts">
interface Props {
  colors: string[]
  label: string
}
defineProps<Props>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <fieldset class="picker">
    <legend class="field-label">{{ label }}</legend>
    <div class="swatches" role="radiogroup" :aria-label="label">
      <label v-for="c in colors" :key="c" class="swatch" :style="{ '--c': c }">
        <input v-model="model" type="radio" class="visually-hidden" :value="c" :aria-label="c" />
        <span class="dot" aria-hidden="true" />
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
@layer components {
  .picker { border: 0; padding: 0; margin: 0; display: grid; gap: var(--space-2); }
  .swatches { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .swatch { display: grid; place-items: center; inline-size: var(--touch); block-size: var(--touch); cursor: pointer; }
  .dot {
    inline-size: 2rem;
    block-size: 2rem;
    border-radius: 50%;
    background: var(--c);
    border: 2px solid var(--color-surface);
    box-shadow: 0 0 0 1.5px var(--color-line);
    transition: transform var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
  }
  .swatch:has(input:checked) .dot { transform: scale(1.12); box-shadow: 0 0 0 2.5px var(--color-line-strong); }
  .swatch:has(input:focus-visible) .dot { outline: 2px solid var(--color-focus); outline-offset: 3px; }
}
</style>

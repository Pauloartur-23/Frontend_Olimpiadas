<script setup lang="ts">
interface Props {
  n: number
  title: string
  summary?: string
  done?: boolean
  open: boolean
}
defineProps<Props>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <section class="step" :data-open="open || undefined" :data-done="done || undefined">
    <h2 class="step-h">
      <button type="button" class="step-btn" :aria-expanded="open" @click="emit('toggle')">
        <span class="n" aria-hidden="true">{{ done ? '✓' : n }}</span>
        <span class="t">
          <span class="title">{{ title }}</span>
          <span v-if="summary" class="summary">{{ summary }}</span>
        </span>
        <span class="chev" aria-hidden="true">+</span>
      </button>
    </h2>
    <div v-show="open" class="step-body"><slot /></div>
  </section>
</template>

<style scoped>
@layer components {
  .step { background: var(--color-surface); border: var(--line-strong); border-radius: var(--radius-lg); overflow: hidden; }
  .step[data-open] { box-shadow: var(--shadow-stamp); }
  .step-h { font: inherit; text-transform: none; letter-spacing: normal; }
  .step-btn { display: flex; align-items: center; gap: var(--space-3); inline-size: 100%; padding: var(--space-4); text-align: start; }
  .n {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 2.25rem;
    block-size: 2.25rem;
    font: 800 1.2rem / 1 var(--font-display);
    border: var(--line-strong);
    border-radius: 50%;
  }
  .step[data-done] .n { background: var(--color-text); color: var(--color-bg); }
  .step[data-open] .n { background: var(--color-accent); color: var(--color-on-accent); }
  .t { flex: 1; display: grid; gap: 0.1rem; min-inline-size: 0; }
  .title { font: 800 var(--text-lg) / 1 var(--font-display); text-transform: uppercase; }
  .summary { font-size: var(--text-sm); color: var(--color-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .chev { font: 700 1.5rem / 1 var(--font-mono); transition: rotate var(--dur-base) var(--ease-out); }
  .step[data-open] .chev { rotate: 45deg; }
  .step-body { display: grid; gap: var(--space-4); padding: 0 var(--space-4) var(--space-5); }
}
</style>

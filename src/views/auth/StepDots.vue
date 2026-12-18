<script setup lang="ts">
defineProps<{ step: number; total: number }>()
</script>

<template>
  <ol class="dots" role="list" :aria-label="`Passo ${step} de ${total}`">
    <li v-for="i in total" :key="i" class="dot" :data-state="i < step ? 'done' : i === step ? 'now' : 'next'" />
  </ol>
</template>

<style scoped>
@layer components {
  .dots { display: flex; gap: var(--space-1); }
  .dot { flex: 1; block-size: 0.3rem; border-radius: var(--radius-full); background: var(--color-surface-2); transition: background-color var(--dur-base) var(--ease-out); }
  .dot[data-state="done"] { background: var(--color-text); }
  .dot[data-state="now"] { background: var(--color-accent); }
}
</style>

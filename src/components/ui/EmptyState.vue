<script setup lang="ts">
interface Props {
  title: string
  text?: string
}
defineProps<Props>()
</script>

<template>
  <div class="empty">
    <svg class="court" viewBox="0 0 120 64" aria-hidden="true">
      <rect x="2" y="2" width="116" height="60" rx="3" />
      <line x1="60" y1="2" x2="60" y2="62" />
      <circle cx="60" cy="32" r="10" />
      <path d="M2 18h12v28H2M118 18h-12v28h12" />
    </svg>
    <h2 class="title">{{ title }}</h2>
    <p v-if="text" class="text">{{ text }}</p>
    <div class="actions"><slot /></div>
  </div>
</template>

<style scoped>
@layer components {
  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-8) var(--space-4);
    text-align: center;
    border: 1.5px dashed var(--color-line-strong);
    border-radius: var(--radius-lg);
  }
  .court { inline-size: 7.5rem; fill: none; stroke: var(--color-accent); stroke-width: 1.5; }
  .title { font-size: var(--text-xl); }
  .text { color: var(--color-text-muted); max-inline-size: 32ch; }
  .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); margin-block-start: var(--space-2); }
}
</style>

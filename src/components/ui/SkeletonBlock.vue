<script setup lang="ts">
withDefaults(defineProps<{ height?: string; count?: number }>(), { height: '4.5rem', count: 3 })
</script>

<template>
  <div class="skeletons" aria-busy="true" aria-label="Carregando">
    <span v-for="i in count" :key="i" class="sk" :style="{ blockSize: height }" />
  </div>
</template>

<style scoped>
@layer components {
  .skeletons { display: grid; gap: var(--space-3); }
  .sk {
    display: block;
    border-radius: var(--radius-md);
    background: linear-gradient(90deg, var(--color-surface-2) 0 40%, var(--color-surface) 50%, var(--color-surface-2) 60% 100%) 0 0 / 300% 100%;
    animation: shimmer 1.4s linear infinite;
  }
  @keyframes shimmer { from { background-position: 100% 0; } to { background-position: 0 0; } }
}
</style>

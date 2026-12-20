<script setup lang="ts">
import AppIcon from '@/components/ui/AppIcon.vue'
import { useTheme } from '@/composables/useTheme'

const { isDark, toggle } = useTheme()
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="isDark ? 'Usar tema claro' : 'Usar tema escuro'"
    :title="isDark ? 'Tema claro' : 'Tema escuro'"
    @click="toggle"
  >
    <AppIcon :name="isDark ? 'sun' : 'moon'" :size="20" />
  </button>
</template>

<style scoped>
@layer components {
  .theme-toggle {
    display: inline-grid;
    place-items: center;
    inline-size: var(--touch);
    block-size: var(--touch);
    color: var(--color-text);
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-full);
    transition: background-color var(--dur-fast) var(--ease-ui), border-color var(--dur-fast) var(--ease-ui);
  }
  @media (hover: hover) {
    .theme-toggle:hover { border-color: var(--color-line-strong); }
  }
}
</style>

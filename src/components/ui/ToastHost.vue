<script setup lang="ts">
import { useToast } from '@/composables/useToast'
import AppIcon from './AppIcon.vue'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="host" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :data-tone="t.tone">
        <AppIcon :name="t.tone === 'error' ? 'x' : t.tone === 'success' ? 'check' : 'bolt'" />
        <span class="text">{{ t.text }}</span>
        <button type="button" class="close" aria-label="Fechar aviso" @click="dismiss(t.id)">
          <AppIcon name="x" :size="16" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
@layer components {
  .host {
    position: fixed;
    inset-inline: 0;
    inset-block-start: max(var(--space-3), env(safe-area-inset-top));
    z-index: var(--z-toast);
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding-inline: var(--gutter);
    pointer-events: none;
  }
  .toast {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    inline-size: min(100%, 28rem);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    font-size: var(--text-sm);
    font-weight: 600;
    color: var(--color-invert-text);
    background: var(--color-invert-bg);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-pop);
    pointer-events: auto;
  }
  .toast[data-tone="error"] { background: var(--color-danger); color: var(--chalk-50); }
  .toast[data-tone="success"] .icon { color: var(--color-accent); }
  .text { flex: 1; }
  .close { display: grid; place-items: center; inline-size: var(--touch); block-size: 2.25rem; }
  .toast-enter-active, .toast-leave-active { transition: opacity var(--dur-base) var(--ease-out), transform var(--dur-base) var(--ease-out); }
  .toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-0.75rem); }
}
</style>

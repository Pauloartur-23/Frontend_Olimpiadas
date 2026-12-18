<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import AppIcon, { type IconName } from './AppIcon.vue'

interface Props {
  variant?: 'solid' | 'ink' | 'ghost' | 'quiet' | 'danger'
  size?: 'md' | 'lg' | 'sm'
  to?: RouteLocationRaw
  type?: 'button' | 'submit'
  icon?: IconName
  iconEnd?: IconName
  loading?: boolean
  disabled?: boolean
  block?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  variant: 'solid',
  size: 'md',
  type: 'button',
})
const emit = defineEmits<{ click: [event: MouseEvent] }>()

const busy = computed(() => props.loading || props.disabled)
</script>

<template>
  <RouterLink
    v-if="to"
    :to="to"
    class="btn"
    :data-variant="variant"
    :data-size="size"
    :data-block="block || undefined"
  >
    <AppIcon v-if="icon" :name="icon" />
    <span class="btn-label"><slot /></span>
    <AppIcon v-if="iconEnd" :name="iconEnd" />
  </RouterLink>
  <button
    v-else
    class="btn"
    :type="type"
    :data-variant="variant"
    :data-size="size"
    :data-block="block || undefined"
    :disabled="busy"
    :aria-busy="loading || undefined"
    @click="emit('click', $event)"
  >
    <span v-if="loading" class="spinner" aria-hidden="true" />
    <AppIcon v-else-if="icon" :name="icon" />
    <span class="btn-label"><slot /></span>
    <AppIcon v-if="iconEnd && !loading" :name="iconEnd" />
  </button>
</template>

<style scoped>
@layer components {
  .btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-block-size: var(--touch);
    padding: var(--space-2) var(--space-5);
    font: 700 var(--text-sm) / 1 var(--font-text);
    letter-spacing: 0.01em;
    text-decoration: none;
    border: var(--line-strong);
    border-radius: var(--radius-full);
    transition: transform var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out),
      background-color var(--dur-fast) var(--ease-ui);
    -webkit-user-select: none;
    user-select: none;
  }
  .btn[data-block] { inline-size: 100%; }
  .btn[data-size="lg"] { min-block-size: 3.25rem; padding-inline: var(--space-6); font-size: var(--text-md); }
  .btn[data-size="sm"] { min-block-size: 2.25rem; padding-inline: var(--space-3); font-size: var(--text-xs); }

  .btn[data-variant="solid"] { background: var(--color-accent); color: var(--color-on-accent); box-shadow: var(--shadow-stamp); }
  .btn[data-variant="ink"] { background: var(--color-invert-bg); color: var(--color-invert-text); border-color: var(--color-invert-bg); }
  .btn[data-variant="ghost"] { color: var(--color-text); background: var(--color-surface); }
  .btn[data-variant="quiet"] { border-color: transparent; padding-inline: var(--space-3); }
  .btn[data-variant="danger"] { color: var(--color-danger); border-color: currentColor; background: transparent; }

  .btn:active:not(:disabled) { transform: translate(2px, 2px); box-shadow: 0 0 0 var(--color-line-strong); }
  .btn:disabled { opacity: 0.55; cursor: not-allowed; }
  @media (hover: hover) {
    .btn[data-variant="solid"]:hover:not(:disabled) { background: var(--color-accent-hover); }
    .btn[data-variant="ghost"]:hover:not(:disabled),
    .btn[data-variant="quiet"]:hover:not(:disabled) { background: var(--color-surface-2); }
  }
  .spinner {
    inline-size: 1rem;
    block-size: 1rem;
    border: 2px solid currentColor;
    border-inline-end-color: transparent;
    border-radius: 50%;
    animation: spin 700ms linear infinite;
  }
  @keyframes spin { to { rotate: 1turn; } }
}
</style>

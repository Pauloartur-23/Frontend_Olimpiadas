<script setup lang="ts">
import { computed } from 'vue'
import { initials, onColor } from '@/utils'

const props = withDefaults(defineProps<{ color?: string; name?: string; short?: string; size?: string }>(), {
  color: '#9AA0AC',
  name: '?',
  size: '1.75rem',
})
const text = computed(() => (props.short || initials(props.name)).slice(0, 3))
</script>

<template>
  <span class="dot" :style="{ background: color, color: onColor(color), '--s': size }" aria-hidden="true">{{ text }}</span>
</template>

<style scoped>
@layer components {
  .dot {
    display: inline-grid;
    place-items: center;
    flex: none;
    inline-size: var(--s);
    block-size: var(--s);
    font: 800 calc(var(--s) * 0.42) / 1 var(--font-display);
    letter-spacing: 0.02em;
    border-radius: 0.4rem;
  }
}
</style>

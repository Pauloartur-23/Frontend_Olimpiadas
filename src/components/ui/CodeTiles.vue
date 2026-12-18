<script setup lang="ts">
import { computed } from 'vue'

/** O código da sala mostrado como placa de placar: 3 + 3 peças. */
interface Props {
  code: string
  size?: 'md' | 'lg'
}
const props = withDefaults(defineProps<Props>(), { size: 'md' })
const groups = computed(() => [props.code.slice(0, 3).split(''), props.code.slice(3).split('')])
const spoken = computed(() => props.code.split('').join(' '))
</script>

<template>
  <span class="tiles" :data-size="size" role="img" :aria-label="`Código ${spoken}`">
    <span v-for="(g, gi) in groups" :key="gi" class="group" aria-hidden="true">
      <span v-for="(ch, i) in g" :key="i" class="tile">{{ ch }}</span>
    </span>
  </span>
</template>

<style scoped>
@layer components {
  .tiles { display: inline-flex; gap: 0.4em; font-size: var(--text-md); }
  .tiles[data-size="lg"] { font-size: clamp(1.5rem, 1rem + 3vw, 2.25rem); }
  .group { display: inline-flex; gap: 0.12em; }
  .tile {
    position: relative;
    display: inline-grid;
    place-items: center;
    inline-size: 1.15em;
    block-size: 1.45em;
    font: 800 1em / 1 var(--font-display);
    color: var(--color-invert-text);
    background: var(--color-invert-bg);
    border-radius: 0.14em;
    overflow: hidden;
  }
  /* a dobra do "flap" do placar */
  .tile::after {
    content: "";
    position: absolute;
    inset-inline: 0;
    inset-block-start: 50%;
    block-size: 1px;
    background: var(--color-bg);
    opacity: 0.35;
  }
}
</style>

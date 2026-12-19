<script setup lang="ts">
/** Página de teste do filme da abertura (/abertura-teste), com "Ver de novo". */
import { ref } from 'vue'
import ComicFilm from '@/components/intro/comic/ComicFilm.vue'

const film = ref<InstanceType<typeof ComicFilm>>()
const run = ref(0)
</script>

<template>
  <div class="teste">
    <ComicFilm :key="run" ref="film" @ready="film?.start()" />
    <button type="button" class="again" @click="run++">Ver de novo</button>
  </div>
</template>

<style scoped>
@layer components {
  .teste { position: fixed; inset: 0; overflow: hidden; color: var(--chalk-50); }
  .again { position: absolute; inset-block-start: var(--space-5); inset-inline-end: var(--gutter); padding: 0.6rem 1rem; border-radius: 999px; background: oklch(98% 0.006 85 / 0.12); border: 1px solid oklch(98% 0.006 85 / 0.3); color: inherit; font-weight: 700; cursor: pointer; }
}
</style>

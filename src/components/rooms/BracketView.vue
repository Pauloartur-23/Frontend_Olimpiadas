<script setup lang="ts">
import { computed } from 'vue'
import type { Match } from '@/types'
import MatchRow from './MatchRow.vue'

const props = defineProps<{ matches: Match[]; roomId: string }>()

const rounds = computed(() => {
  const by = new Map<number, Match[]>()
  for (const m of props.matches) by.set(m.round, [...(by.get(m.round) ?? []), m])
  const total = Math.max(0, ...by.keys())
  return [...by.entries()]
    .sort(([a], [b]) => a - b)
    .map(([round, list]) => ({ round, name: roundName(total - round), list: list.sort((a, b) => a.number - b.number) }))
})

function roundName(fromEnd: number): string {
  return ['Final', 'Semifinal', 'Quartas de final', 'Oitavas de final'][fromEnd] ?? `Fase ${fromEnd}`
}
</script>

<template>
  <div class="bracket">
    <section v-for="r in rounds" :key="r.round" class="round">
      <h3 class="round-name">{{ r.name }}</h3>
      <MatchRow v-for="m in r.list" :key="m.id" :match="m" :room-id="roomId" />
    </section>
  </div>
</template>

<style scoped>
@layer components {
  .bracket { display: grid; gap: var(--space-6); }
  .round { display: grid; gap: var(--space-2); padding-inline-start: var(--space-4); border-inline-start: 3px solid var(--color-accent); }
  .round-name { font-size: var(--text-lg); }
}
</style>

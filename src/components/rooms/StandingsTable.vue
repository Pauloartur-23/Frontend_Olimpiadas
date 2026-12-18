<script setup lang="ts">
import type { StandingRow } from '@/types'
import TeamDot from './TeamDot.vue'

defineProps<{ rows: StandingRow[]; allowsDraw: boolean }>()
</script>

<template>
  <div class="wrap">
    <table class="table">
      <caption class="visually-hidden">Classificação</caption>
      <thead>
        <tr>
          <th scope="col" class="pos">#</th>
          <th scope="col" class="team">Time</th>
          <th scope="col" title="Pontos">P</th>
          <th scope="col" title="Jogos">J</th>
          <th scope="col" title="Vitórias">V</th>
          <th v-if="allowsDraw" scope="col" title="Empates">E</th>
          <th scope="col" title="Derrotas">D</th>
          <th scope="col" title="Saldo">S</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.team_id" :data-top="r.position <= 1 && r.played > 0 ? '' : undefined">
          <td class="pos num">{{ r.position }}</td>
          <th scope="row" class="team">
            <TeamDot :color="r.color" :name="r.name" :short="r.short_name" size="1.5rem" />
            <span class="tname">{{ r.name }}</span>
          </th>
          <td class="pts num">{{ r.points }}</td>
          <td class="num">{{ r.played }}</td>
          <td class="num">{{ r.wins }}</td>
          <td v-if="allowsDraw" class="num">{{ r.draws }}</td>
          <td class="num">{{ r.losses }}</td>
          <td class="num">{{ r.balance > 0 ? `+${r.balance}` : r.balance }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
@layer components {
  .wrap { overflow-x: auto; border: var(--line-strong); border-radius: var(--radius-md); background: var(--color-surface); }
  .table { inline-size: 100%; border-collapse: collapse; font-size: var(--text-sm); }
  th, td { padding: var(--space-2) var(--space-2); text-align: center; white-space: nowrap; }
  thead th { font: 700 var(--text-xs) / 1 var(--font-mono); color: var(--color-text-muted); border-block-end: var(--line-strong); padding-block: var(--space-3); }
  tbody tr + tr { border-block-start: var(--line); }
  .pos { inline-size: 2rem; color: var(--color-text-muted); }
  .team { text-align: start; }
  th.team { display: flex; align-items: center; gap: var(--space-2); font-weight: 600; }
  .tname { overflow: hidden; text-overflow: ellipsis; max-inline-size: 9rem; }
  .pts { font: 800 1.1rem / 1 var(--font-display); }
  tr[data-top] .pos { color: var(--color-accent-text); font-weight: 800; }
}
</style>

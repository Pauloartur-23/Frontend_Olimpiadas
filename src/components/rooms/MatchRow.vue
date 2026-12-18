<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { Match } from '@/types'
import { time } from '@/utils'
import TeamDot from './TeamDot.vue'

const props = defineProps<{ match: Match; roomId: string; highlight?: string }>()

const homeName = computed(() => props.match.home?.name ?? (props.match.home_from ? `Vencedor J${props.match.home_from}` : 'A definir'))
const awayName = computed(() => props.match.away?.name ?? (props.match.away_from ? `Vencedor J${props.match.away_from}` : 'A definir'))
const showScore = computed(() => props.match.status === 'live' || props.match.status === 'finished')
const winner = computed(() => {
  const m = props.match
  if (m.status !== 'finished' || m.home_score == null || m.away_score == null || m.home_score === m.away_score) return null
  return m.home_score > m.away_score ? 'home' : 'away'
})
const statusText = computed(() => ({ scheduled: '', live: 'Ao vivo', finished: 'Fim', canceled: 'Cancelado' })[props.match.status])
</script>

<template>
  <RouterLink
    class="row"
    :to="{ name: 'match', params: { id: roomId, matchId: match.id } }"
    :data-status="match.status"
    :data-mine="highlight && (match.home?.id === highlight || match.away?.id === highlight) ? '' : undefined"
  >
    <div class="when">
      <span class="clock num">{{ time(match.starts_at) }}</span>
      <span class="sport label">{{ match.sport.name }}</span>
    </div>
    <div class="teams">
      <div class="team" :data-win="winner === 'home' || undefined" :data-tbd="!match.home || undefined">
        <TeamDot :color="match.home?.color" :name="homeName" :short="match.home?.short_name" />
        <span class="tname">{{ homeName }}</span>
        <span v-if="showScore" class="score num">{{ match.home_score ?? 0 }}</span>
      </div>
      <div class="team" :data-win="winner === 'away' || undefined" :data-tbd="!match.away || undefined">
        <TeamDot :color="match.away?.color" :name="awayName" :short="match.away?.short_name" />
        <span class="tname">{{ awayName }}</span>
        <span v-if="showScore" class="score num">{{ match.away_score ?? 0 }}</span>
      </div>
    </div>
    <div class="side">
      <span v-if="statusText" class="status">{{ statusText }}</span>
      <span class="venue">{{ match.venue?.name ?? (match.starts_at ? '' : 'Sem horário') }}</span>
      <span class="num-tag">J{{ match.number }}</span>
    </div>
  </RouterLink>
</template>

<style scoped>
@layer components {
  .row {
    display: grid;
    grid-template-columns: 4.5rem 1fr auto;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
    color: inherit;
    text-decoration: none;
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-md);
    transition: border-color var(--dur-fast) var(--ease-ui), transform var(--dur-fast) var(--ease-out);
  }
  .row[data-mine] { border-color: var(--color-line-strong); box-shadow: inset 4px 0 0 var(--color-accent); }
  .row[data-status="live"] { border: 1.5px solid var(--color-live); }
  .row[data-status="canceled"] { opacity: 0.55; }
  .when { display: grid; gap: var(--space-1); }
  .clock { font: 800 1.6rem / 1 var(--font-display); }
  .sport { font-size: 0.62rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .teams { display: grid; gap: var(--space-2); min-inline-size: 0; }
  .team { display: flex; align-items: center; gap: var(--space-2); min-inline-size: 0; }
  .tname { flex: 1; min-inline-size: 0; font-weight: 600; font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .team[data-tbd] .tname { color: var(--color-text-muted); font-style: italic; font-weight: 500; }
  .team[data-win] .tname { font-weight: 800; }
  .score { font: 800 1.35rem / 1 var(--font-display); min-inline-size: 1.5ch; text-align: end; }
  .team[data-win] .score { color: var(--color-accent-text); }
  .side { display: grid; justify-items: end; gap: var(--space-1); text-align: end; }
  .venue { font-size: var(--text-xs); color: var(--color-text-muted); max-inline-size: 6rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num-tag { font: 600 0.65rem / 1 var(--font-mono); color: var(--color-text-muted); }
  .status { font: 700 0.65rem / 1 var(--font-mono); text-transform: uppercase; letter-spacing: var(--tracking-label); }
  .row[data-status="live"] .status { color: var(--color-live); }
  .row[data-status="live"] .status::before { content: "● "; animation: blink 1.4s infinite; }
  @keyframes blink { 50% { opacity: 0.2; } }
  @media (hover: hover) { .row:hover { border-color: var(--color-line-strong); } }
  .row:active { transform: scale(0.99); }
}
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/ui/AppIcon.vue'
import CodeTiles from '@/components/ui/CodeTiles.vue'
import type { Room } from '@/types'
import { plural } from '@/utils'

const props = defineProps<{ room: Room }>()
const role = computed(() => ({ owner: 'Sua sala', admin: 'Organizador', member: 'Participante' })[props.room.my_role ?? 'member'])
</script>

<template>
  <RouterLink :to="{ name: 'room', params: { id: room.id } }" class="card" :style="{ '--room': room.accent }">
    <span class="stripe" aria-hidden="true" />
    <div class="body">
      <div class="top">
        <span class="label">{{ role }}</span>
        <span v-if="room.live_count" class="live"><span class="dot" />{{ room.live_count }} ao vivo</span>
      </div>
      <h2 class="name">{{ room.name }}</h2>
      <div class="bottom">
        <CodeTiles :code="room.code" />
        <span class="meta">{{ plural(room.team_count, 'time', 'times') }} · {{ plural(room.match_count, 'jogo', 'jogos') }}</span>
      </div>
    </div>
    <AppIcon class="go" name="chevron-right" />
  </RouterLink>
</template>

<style scoped>
@layer components {
  .card {
    position: relative;
    display: flex;
    align-items: stretch;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-3) var(--space-4) 0;
    color: inherit;
    text-decoration: none;
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-lg);
    overflow: hidden;
    transition: transform var(--dur-fast) var(--ease-out), box-shadow var(--dur-fast) var(--ease-out);
  }
  .stripe { flex: none; inline-size: 0.55rem; background: var(--room); }
  .body { flex: 1; min-inline-size: 0; display: grid; gap: var(--space-2); }
  .top { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); }
  .name { font-size: var(--text-xl); overflow-wrap: anywhere; }
  .bottom { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2) var(--space-4); }
  .meta { font-size: var(--text-sm); color: var(--color-text-muted); }
  .go { align-self: center; color: var(--color-text-muted); }
  .live {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    font: 700 var(--text-xs) / 1 var(--font-mono);
    text-transform: uppercase;
    color: var(--color-live);
  }
  .dot { inline-size: 0.5rem; block-size: 0.5rem; border-radius: 50%; background: currentColor; animation: pulse 1.6s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity: 0.3; } }
  @media (hover: hover) {
    .card:hover { transform: translate(-2px, -2px); box-shadow: var(--shadow-stamp); }
  }
  .card:active { transform: none; box-shadow: none; }
}
</style>

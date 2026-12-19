<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import TeamDot from '@/components/rooms/TeamDot.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'
import type { Match, MatchStatus, Room, Venue } from '@/types'
import { longDate, time } from '@/utils'

const route = useRoute()
const toast = useToast()
const roomId = computed(() => String(route.params.id))
const matchId = computed(() => String(route.params.matchId))

const room = ref<Room | null>(null)
const match = ref<Match | null>(null)
const venues = ref<Venue[]>([])
const loading = ref(true)
const notFound = ref(false)
const saving = ref<string | null>(null)

const home = ref(0)
const away = ref(0)
const editingWhen = ref(false)
const whenInput = ref('')
const venueInput = ref('')

const canManage = computed(() => room.value?.my_role === 'owner' || room.value?.my_role === 'admin')
const bothTeams = computed(() => !!match.value?.home && !!match.value?.away)
const dirtyScore = computed(
  () => !!match.value && (home.value !== (match.value.home_score ?? 0) || away.value !== (match.value.away_score ?? 0)),
)

const statusText: Record<MatchStatus, string> = {
  scheduled: 'Marcado',
  live: 'Ao vivo',
  finished: 'Encerrado',
  canceled: 'Cancelado',
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function sideName(side: 'home' | 'away'): string {
  const m = match.value
  if (!m) return ''
  const team = m[side]
  const from = side === 'home' ? m.home_from : m.away_from
  return team?.name ?? (from ? `Vencedor do J${from}` : 'A definir')
}

function sync(m: Match) {
  match.value = m
  home.value = m.home_score ?? 0
  away.value = m.away_score ?? 0
  venueInput.value = m.venue?.id ?? ''
  whenInput.value = m.starts_at ? toLocalInput(m.starts_at) : ''
}

function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function load(silent = false) {
  try {
    const [r, m] = await Promise.all([roomsApi.get(roomId.value), roomsApi.match(roomId.value, matchId.value)])
    room.value = r
    if (!silent || !dirtyScore.value) sync(m)
    if (r.my_role === 'owner' || r.my_role === 'admin') venues.value = await roomsApi.venues(roomId.value)
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true
    else if (!silent) toast.error(e instanceof ApiError ? e.message : 'Não deu para abrir o jogo.')
  } finally {
    loading.value = false
  }
}

async function save(kind: string, data: Parameters<typeof roomsApi.updateMatch>[2], done?: string) {
  saving.value = kind
  try {
    sync(await roomsApi.updateMatch(roomId.value, matchId.value, data))
    if (done) toast.success(done)
    return true
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu para salvar. Tente de novo.')
    return false
  } finally {
    saving.value = null
  }
}

function bump(side: 'home' | 'away', delta: number) {
  const target = side === 'home' ? home : away
  target.value = Math.max(0, Math.min(999, target.value + delta))
}

const saveScore = () => save('score', { home_score: home.value, away_score: away.value }, 'Placar salvo.')
const start = () => save('status', { status: 'live', home_score: home.value, away_score: away.value }, 'Jogo começou.')
const finish = () =>
  save('status', { status: 'finished', home_score: home.value, away_score: away.value }, 'Jogo encerrado.')
const reopen = () => save('status', { status: 'live' }, 'Jogo reaberto.')
const cancel = () => save('status', { status: 'canceled' }, 'Jogo cancelado.')
const restore = () => save('status', { status: 'scheduled' }, 'Jogo voltou para a tabela.')

async function saveWhen() {
  const ok = await save(
    'when',
    { starts_at: whenInput.value ? new Date(whenInput.value).toISOString() : null, venue_id: venueInput.value || null },
    'Horário atualizado.',
  )
  if (ok) editingWhen.value = false
}

let timer: number | undefined
onMounted(() => {
  load()
  timer = window.setInterval(() => match.value?.status === 'live' && load(true), 20_000)
})
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <div class="app-col page">
    <PageHeader
      :title="match ? `Jogo ${match.number}` : 'Jogo'"
      :eyebrow="match ? `${match.sport.name} · ${match.sport.format === 'knockout' ? 'mata-mata' : `rodada ${match.round}`}` : room?.name"
      :back="`/salas/${roomId}`"
    />

    <div v-if="loading" class="stack">
      <SkeletonBlock height="14rem" />
      <SkeletonBlock height="5rem" />
    </div>

    <EmptyState
      v-else-if="notFound || !match"
      title="Esse jogo não existe mais"
      text="A tabela pode ter sido montada de novo. Volte para a sala e veja os jogos atuais."
    >
      <BaseButton :to="`/salas/${roomId}`" variant="ink">Voltar para a sala</BaseButton>
    </EmptyState>

    <template v-else>
      <section class="board" :data-status="match.status" aria-label="Placar">
        <p class="state">
          <span class="pill">{{ statusText[match.status] }}</span>
          <span class="when num">{{ match.starts_at ? time(match.starts_at) : 'Sem horário' }}</span>
        </p>

        <div class="sides">
          <div v-for="side in (['home', 'away'] as const)" :key="side" class="side" :data-side="side">
            <TeamDot
              :color="match[side]?.color"
              :name="sideName(side)"
              :short="match[side]?.short_name"
              size="3.25rem"
            />
            <p class="tname" :data-tbd="!match[side] || undefined">{{ sideName(side) }}</p>
            <template v-if="canManage && match.status === 'live'">
              <div class="stepper" role="group" :aria-label="`Placar de ${sideName(side)}`">
                <button type="button" class="step" :aria-label="`Tirar um ponto de ${sideName(side)}`" @click="bump(side, -1)">
                  <AppIcon name="minus" :size="18" />
                </button>
                <output class="score num" aria-live="polite">{{ side === 'home' ? home : away }}</output>
                <button type="button" class="step add" :aria-label="`Dar um ponto para ${sideName(side)}`" @click="bump(side, 1)">
                  <AppIcon name="plus" :size="18" />
                </button>
              </div>
            </template>
            <p v-else class="score num">
              {{ match.status === 'scheduled' || match.status === 'canceled' ? '–' : (match[`${side}_score`] ?? 0) }}
            </p>
          </div>
          <span class="vs" aria-hidden="true">×</span>
        </div>

        <div v-if="canManage && match.status === 'live' && dirtyScore" class="score-save">
          <BaseButton variant="ink" icon="check" :loading="saving === 'score'" block @click="saveScore">
            Salvar placar
          </BaseButton>
        </div>
      </section>

      <dl class="facts">
        <div>
          <dt class="label">Dia</dt>
          <dd>{{ match.starts_at ? capitalize(longDate(match.starts_at)) : 'Ainda não cabe na agenda' }}</dd>
        </div>
        <div>
          <dt class="label">Horário</dt>
          <dd class="num">{{ match.starts_at ? `${time(match.starts_at)} às ${time(match.ends_at)}` : '--' }}</dd>
        </div>
        <div>
          <dt class="label">Local</dt>
          <dd>{{ match.venue?.name ?? 'A definir' }}</dd>
        </div>
      </dl>

      <section v-if="canManage" class="manage stack" aria-labelledby="manage-title">
        <h2 id="manage-title" class="label">Organizar este jogo</h2>

        <div class="actions">
          <template v-if="match.status === 'scheduled'">
            <BaseButton
              icon="whistle"
              size="lg"
              block
              :disabled="!bothTeams"
              :loading="saving === 'status'"
              @click="start"
            >
              Começar jogo
            </BaseButton>
            <p v-if="!bothTeams" class="hint muted">Os dois times aparecem quando os jogos anteriores terminarem.</p>
          </template>
          <BaseButton
            v-else-if="match.status === 'live'"
            variant="ink"
            icon="check"
            size="lg"
            block
            :loading="saving === 'status'"
            @click="finish"
          >
            Encerrar com {{ home }} × {{ away }}
          </BaseButton>
          <BaseButton v-else-if="match.status === 'finished'" variant="ghost" icon="refresh" block :loading="saving === 'status'" @click="reopen">
            Reabrir para corrigir o placar
          </BaseButton>
          <BaseButton v-else variant="ghost" icon="refresh" block :loading="saving === 'status'" @click="restore">
            Voltar o jogo para a tabela
          </BaseButton>
        </div>

        <div class="card">
          <div class="card-head">
            <div>
              <p class="card-title">Horário e local</p>
              <p class="muted small">Mudar aqui não mexe nos outros jogos.</p>
            </div>
            <BaseButton v-if="!editingWhen" variant="quiet" size="sm" icon="edit" @click="editingWhen = true">Mudar</BaseButton>
          </div>
          <form v-if="editingWhen" class="when-form" @submit.prevent="saveWhen">
            <label class="field">
              <span class="field-label">Começa em</span>
              <input v-model="whenInput" class="input" type="datetime-local" />
            </label>
            <label class="field">
              <span class="field-label">Local</span>
              <select v-model="venueInput" class="select">
                <option value="">A definir</option>
                <option v-for="v in venues" :key="v.id" :value="v.id">{{ v.name }}</option>
              </select>
            </label>
            <div class="cluster">
              <BaseButton type="submit" variant="ink" :loading="saving === 'when'">Salvar</BaseButton>
              <BaseButton variant="quiet" @click="editingWhen = false; sync(match)">Desistir</BaseButton>
            </div>
          </form>
        </div>

        <BaseButton
          v-if="match.status === 'scheduled' || match.status === 'live'"
          variant="danger"
          size="sm"
          icon="x"
          :loading="saving === 'status'"
          @click="cancel"
        >
          Cancelar este jogo
        </BaseButton>
      </section>
    </template>
  </div>
</template>

<style scoped>
@layer components {
  .page { padding-block-end: var(--space-12); }

  .board {
    display: grid;
    gap: var(--space-5);
    padding: var(--space-5) var(--space-4) var(--space-6);
    color: var(--color-invert-text);
    background: var(--color-invert-bg);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-stamp);
    border: var(--line-strong);
  }
  .state { display: flex; justify-content: space-between; align-items: center; }
  .pill {
    padding: 0.35rem 0.7rem;
    font: 700 0.68rem / 1 var(--font-mono);
    text-transform: uppercase;
    letter-spacing: var(--tracking-label);
    border: 1px solid currentColor;
    border-radius: var(--radius-full);
  }
  .board[data-status="live"] .pill { color: var(--chalk-50); background: var(--color-live); border-color: var(--color-live); }
  .board[data-status="live"] .pill::before { content: "● "; animation: blink 1.4s infinite; }
  .board[data-status="finished"] .pill { color: var(--color-on-accent); background: var(--color-accent); border-color: var(--color-accent); }
  .when { font: 700 var(--text-lg) / 1 var(--font-display); }

  .sides { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
  .side { display: grid; justify-items: center; align-content: start; gap: var(--space-3); text-align: center; min-inline-size: 0; }
  .tname { font-weight: 700; font-size: var(--text-md); line-height: var(--leading-snug); overflow-wrap: anywhere; min-block-size: 2.4em; }
  .tname[data-tbd] { font-style: italic; font-weight: 500; opacity: 0.7; }
  .score { font: 800 clamp(3.5rem, 2.5rem + 6vw, 5.5rem) / 0.9 var(--font-display); min-inline-size: 2ch; text-align: center; }
  .vs {
    position: absolute;
    inset-block-start: 1rem;
    inset-inline-start: 50%;
    translate: -50% 0;
    font: 800 var(--text-lg) / 1 var(--font-display);
    opacity: 0.45;
  }
  .stepper { display: flex; align-items: center; gap: var(--space-2); }
  .step {
    display: grid;
    place-items: center;
    inline-size: var(--touch);
    block-size: var(--touch);
    color: inherit;
    border: 1.5px solid oklch(98% 0.006 85 / 0.4);
    border-radius: 50%;
    transition: transform var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-ui);
  }
  .step.add { color: var(--color-on-accent); background: var(--color-accent); border-color: var(--color-accent); }
  .step:active { transform: scale(0.92); }
  .stepper .score { font-size: clamp(3rem, 2.3rem + 4vw, 4.5rem); }
  .score-save { padding-block-start: var(--space-2); }
  .score-save :deep(.btn) { background: var(--chalk-50); color: var(--pine-900); }

  .facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
    gap: var(--space-3);
    margin-block: var(--space-5);
  }
  .facts > div { display: grid; gap: var(--space-1); padding: var(--space-3) var(--space-4); background: var(--color-surface); border: var(--line); border-radius: var(--radius-md); }
  .facts dd { font-weight: 600; }

  .manage { padding-block-start: var(--space-2); }
  .actions { display: grid; gap: var(--space-2); }
  .hint, .small { font-size: var(--text-xs); }
  .card { display: grid; gap: var(--space-4); padding: var(--space-4); background: var(--color-surface); border: var(--line); border-radius: var(--radius-md); }
  .card-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
  .card-title { font-weight: 700; }
  .when-form { display: grid; gap: var(--space-4); }

  @keyframes blink { 50% { opacity: 0.2; } }
  @media (prefers-reduced-motion: reduce) {
    .board[data-status="live"] .pill::before { animation: none; }
  }
}
</style>

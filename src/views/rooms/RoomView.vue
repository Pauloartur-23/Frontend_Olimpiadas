<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BracketView from '@/components/rooms/BracketView.vue'
import MatchRow from '@/components/rooms/MatchRow.vue'
import StandingsTable from '@/components/rooms/StandingsTable.vue'
import TeamDot from '@/components/rooms/TeamDot.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CodeTiles from '@/components/ui/CodeTiles.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { useShare } from '@/composables/useShare'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'
import { useAuthStore } from '@/stores/auth'
import type { Match, Member, Room, Sport, StandingRow, Team } from '@/types'
import { dayKey, dayLabel, onColor, plural } from '@/utils'

type Tab = 'games' | 'table' | 'teams' | 'people'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const { shareRoom } = useShare()
const id = computed(() => String(route.params.id))

const room = ref<Room | null>(null)
const matches = ref<Match[]>([])
const sports = ref<Sport[]>([])
const teams = ref<Team[]>([])
const members = ref<Member[]>([])
const standings = ref<StandingRow[]>([])
const loading = ref(true)
const notFound = ref(false)

const tab = ref<Tab>((route.query.tab as Tab) || 'games')
const sportFilter = ref<string>('')
const teamFilter = ref<string>((route.query.team as string) || '')
const tableSport = ref<string>('')

const canManage = computed(() => room.value?.my_role === 'owner' || room.value?.my_role === 'admin')
const isOwner = computed(() => room.value?.my_role === 'owner')
const tabs = computed(() => [
  { key: 'games' as Tab, label: 'Jogos' },
  { key: 'table' as Tab, label: 'Tabela' },
  { key: 'teams' as Tab, label: 'Times' },
  { key: 'people' as Tab, label: 'Pessoas' },
])

const filtered = computed(() =>
  matches.value.filter(
    (m) =>
      (!sportFilter.value || m.sport.id === sportFilter.value) &&
      (!teamFilter.value || m.home?.id === teamFilter.value || m.away?.id === teamFilter.value),
  ),
)
const live = computed(() => filtered.value.filter((m) => m.status === 'live'))
const days = computed(() => {
  const groups = new Map<string, Match[]>()
  const unscheduled: Match[] = []
  for (const m of filtered.value) {
    if (!m.starts_at) unscheduled.push(m)
    else groups.set(dayKey(m.starts_at), [...(groups.get(dayKey(m.starts_at)) ?? []), m])
  }
  return { list: [...groups.entries()].map(([key, list]) => ({ key, label: dayLabel(key), list })), unscheduled }
})
const currentTableSport = computed(() => sports.value.find((s) => s.id === tableSport.value) ?? null)
const tableMatches = computed(() => matches.value.filter((m) => m.sport.id === tableSport.value))
const teamName = computed(() => teams.value.find((t) => t.id === teamFilter.value)?.name)
const sportNames = computed(() => new Map(sports.value.map((s) => [s.id, s.name])))

async function load() {
  loading.value = true
  try {
    const [r, m, s, t] = await Promise.all([
      roomsApi.get(id.value),
      roomsApi.matches(id.value),
      roomsApi.sports(id.value),
      roomsApi.teams(id.value),
    ])
    room.value = r
    matches.value = m
    sports.value = s
    teams.value = t
    if (!tableSport.value && s.length) tableSport.value = s[0].id
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true
    else toast.error(e instanceof ApiError ? e.message : 'Não deu para abrir a sala.')
  } finally {
    loading.value = false
  }
}

async function loadStandings() {
  const s = currentTableSport.value
  if (!s || s.format !== 'round_robin') return
  try {
    standings.value = await roomsApi.standings(id.value, s.id)
  } catch {
    standings.value = []
  }
}

async function loadMembers() {
  try {
    members.value = await roomsApi.members(id.value)
  } catch {
    members.value = []
  }
}

async function refreshMatches() {
  try {
    matches.value = await roomsApi.matches(id.value)
  } catch {
    /* tenta de novo no próximo ciclo */
  }
}

async function promote(m: Member) {
  const role = m.role === 'admin' ? 'member' : 'admin'
  try {
    const updated = await roomsApi.setRole(id.value, m.id, role)
    members.value = members.value.map((x) => (x.id === m.id ? updated : x))
    toast.success(role === 'admin' ? `${m.name} agora organiza a sala.` : `${m.name} voltou a ser participante.`)
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu certo.')
  }
}

async function removeMember(m: Member) {
  if (!window.confirm(`Tirar ${m.name} da sala?`)) return
  try {
    await roomsApi.removeMember(id.value, m.id)
    members.value = members.value.filter((x) => x.id !== m.id)
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu certo.')
  }
}

async function leave() {
  if (!room.value || !window.confirm(`Sair de ${room.value.name}? Você pode voltar com o código.`)) return
  try {
    await roomsApi.leave(id.value)
    router.replace('/')
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu certo.')
  }
}

function pickTeam(teamId: string) {
  teamFilter.value = teamFilter.value === teamId ? '' : teamId
  tab.value = 'games'
}

watch(tab, (t) => {
  router.replace({ query: { ...route.query, tab: t === 'games' ? undefined : t } })
  if (t === 'table') loadStandings()
  if (t === 'people' && !members.value.length) loadMembers()
})
watch(tableSport, loadStandings)

// placar ao vivo: atualiza a lista a cada 30 s enquanto a aba está aberta
let timer = 0
onMounted(async () => {
  await load()
  if (tab.value === 'table') loadStandings()
  if (tab.value === 'people') loadMembers()
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') refreshMatches()
  }, 30_000)
})
onUnmounted(() => window.clearInterval(timer))
</script>

<template>
  <div v-if="loading" class="app-col pad"><SkeletonBlock height="9rem" :count="1" /><SkeletonBlock /></div>

  <div v-else-if="notFound" class="app-col pad">
    <EmptyState title="Sala não encontrada" text="Ela pode ter sido apagada, ou você ainda não entrou nela.">
      <BaseButton :to="{ name: 'join' }" icon="ticket">Entrar com código</BaseButton>
    </EmptyState>
  </div>

  <div v-else-if="room" class="room" :style="{ '--room': room.accent, '--on-room': onColor(room.accent) }">
    <header class="banner">
      <div class="app-col banner-inner">
        <div class="banner-top">
          <button type="button" class="round-btn" aria-label="Voltar para as salas" @click="router.push('/')">
            <AppIcon name="arrow-left" />
          </button>
          <div class="banner-actions">
            <BaseButton v-if="canManage" variant="ghost" size="sm" icon="settings" :to="{ name: 'room-setup', params: { id } }">Montar</BaseButton>
            <BaseButton variant="ink" size="sm" icon="share" @click="shareRoom(room.name, room.code)">Convidar</BaseButton>
          </div>
        </div>
        <p class="label banner-label">{{ plural(room.member_count, 'pessoa', 'pessoas') }} · {{ plural(sports.length, 'modalidade', 'modalidades') }}</p>
        <h1 class="banner-title">{{ room.name }}</h1>
        <button type="button" class="code-btn" :aria-label="`Copiar convite com o código ${room.code}`" @click="shareRoom(room.name, room.code)">
          <CodeTiles :code="room.code" size="lg" />
        </button>
      </div>
    </header>

    <div class="app-col body">
      <div class="tabs" role="tablist" aria-label="Seções da sala">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          class="tab"
          :aria-selected="tab === t.key"
          @click="tab = t.key"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- JOGOS -->
      <section v-if="tab === 'games'" class="stack" role="tabpanel" aria-label="Jogos">
        <template v-if="matches.length">
          <div class="filters" role="group" aria-label="Filtrar por modalidade">
            <button type="button" class="chip" :aria-pressed="!sportFilter" @click="sportFilter = ''">Tudo</button>
            <button
              v-for="s in sports"
              :key="s.id"
              type="button"
              class="chip"
              :aria-pressed="sportFilter === s.id"
              @click="sportFilter = sportFilter === s.id ? '' : s.id"
            >
              {{ s.name }}
            </button>
          </div>
          <div v-if="teamFilter" class="team-filter">
            <span>Jogos de <strong>{{ teamName }}</strong></span>
            <BaseButton variant="quiet" size="sm" icon="x" @click="teamFilter = ''">Limpar</BaseButton>
          </div>

          <div v-if="live.length" class="live-box">
            <p class="label live-label"><span class="pulse" /> Acontecendo agora</p>
            <MatchRow v-for="m in live" :key="m.id" :match="m" :room-id="id" :highlight="teamFilter" />
          </div>

          <div v-for="d in days.list" :key="d.key" class="day">
            <h2 class="day-head">
              <span class="day-rel">{{ d.label.relative || d.label.weekday }}</span>
              <span class="label">{{ d.label.relative ? `${d.label.weekday} · ` : '' }}{{ d.label.date }} · {{ plural(d.list.length, 'jogo', 'jogos') }}</span>
            </h2>
            <MatchRow v-for="m in d.list" :key="m.id" :match="m" :room-id="id" :highlight="teamFilter" />
          </div>
          <div v-if="days.unscheduled.length" class="day">
            <h2 class="day-head"><span class="day-rel">Sem horário</span><span class="label">não couberam nos períodos</span></h2>
            <MatchRow v-for="m in days.unscheduled" :key="m.id" :match="m" :room-id="id" />
          </div>
          <p v-if="!filtered.length" class="muted">Nenhum jogo com esse filtro.</p>
        </template>
        <EmptyState
          v-else
          title="Sem jogos ainda"
          :text="canManage ? 'Cadastre locais, horários, modalidades e times. A tabela sai com um toque.' : 'Quando a organização montar a tabela, os jogos aparecem aqui e você recebe um aviso.'"
        >
          <BaseButton v-if="canManage" :to="{ name: 'room-setup', params: { id } }" icon="whistle">Montar campeonato</BaseButton>
        </EmptyState>
      </section>

      <!-- TABELA -->
      <section v-else-if="tab === 'table'" class="stack" role="tabpanel" aria-label="Tabela">
        <template v-if="sports.length">
          <div class="filters" role="group" aria-label="Modalidade">
            <button
              v-for="s in sports"
              :key="s.id"
              type="button"
              class="chip"
              :aria-pressed="tableSport === s.id"
              @click="tableSport = s.id"
            >
              {{ s.name }}
            </button>
          </div>
          <template v-if="currentTableSport">
            <p class="label">{{ currentTableSport.format === 'knockout' ? 'Mata-mata' : currentTableSport.double_round ? 'Todos contra todos · ida e volta' : 'Todos contra todos' }}</p>
            <BracketView v-if="currentTableSport.format === 'knockout'" :matches="tableMatches" :room-id="id" />
            <StandingsTable v-else-if="standings.length" :rows="standings" :allows-draw="currentTableSport.allows_draw" />
            <p v-else class="muted">Ainda não há times nessa modalidade.</p>
            <p v-if="currentTableSport.format === 'round_robin'" class="muted small">Vitória vale 3 pontos e empate vale 1. Desempate: vitórias, saldo e pontos marcados.</p>
          </template>
        </template>
        <EmptyState v-else title="Nenhuma modalidade" text="A tabela aparece quando a sala tiver modalidades com times." />
      </section>

      <!-- TIMES -->
      <section v-else-if="tab === 'teams'" class="stack" role="tabpanel" aria-label="Times">
        <ul v-if="teams.length" class="team-list" role="list">
          <li v-for="t in teams" :key="t.id">
            <button type="button" class="team-item" @click="pickTeam(t.id)">
              <TeamDot :color="t.color" :name="t.name" :short="t.short_name" size="2.5rem" />
              <span class="team-text">
                <strong>{{ t.name }}</strong>
                <span class="muted small">{{ t.sport_ids.map((s) => sportNames.get(s)).filter(Boolean).join(' · ') || 'Sem modalidade' }}</span>
              </span>
              <span class="label">ver jogos</span>
            </button>
          </li>
        </ul>
        <EmptyState v-else title="Nenhum time" :text="canManage ? 'Adicione os times em Montar.' : 'Os times aparecem aqui quando a organização cadastrar.'" />
      </section>

      <!-- PESSOAS -->
      <section v-else class="stack" role="tabpanel" aria-label="Pessoas">
        <ul class="people" role="list">
          <li v-for="m in members" :key="m.id" class="person">
            <TeamDot color="#E6DFD2" :name="m.name" size="2.25rem" />
            <span class="team-text">
              <strong>{{ m.name }}<span v-if="m.email === auth.user?.email" class="muted"> (você)</span></strong>
              <span class="label">{{ { owner: 'Dono', admin: 'Organiza', member: 'Participa' }[m.role] }}</span>
            </span>
            <span v-if="isOwner && m.role !== 'owner'" class="person-actions">
              <BaseButton variant="quiet" size="sm" @click="promote(m)">{{ m.role === 'admin' ? 'Tirar organizador' : 'Tornar organizador' }}</BaseButton>
              <button type="button" class="icon-btn" :aria-label="`Tirar ${m.name} da sala`" @click="removeMember(m)"><AppIcon name="x" :size="18" /></button>
            </span>
          </li>
        </ul>
        <BaseButton v-if="!isOwner" variant="danger" icon="logout" @click="leave">Sair da sala</BaseButton>
      </section>
    </div>
  </div>
</template>

<style scoped>
@layer components {
  .pad { padding-block: var(--space-8); display: grid; gap: var(--space-4); }
  .banner {
    position: relative;
    padding-block: max(var(--space-4), env(safe-area-inset-top)) var(--space-8);
    color: var(--on-room);
    background: var(--room);
    overflow: hidden;
  }
  /* linhas de quadra no fundo do topo da sala */
  .banner::after {
    content: "";
    position: absolute;
    inset-block: -30% -60%;
    inset-inline-end: -12rem;
    inline-size: 26rem;
    border: 2px solid currentColor;
    border-radius: 50%;
    opacity: 0.14;
    pointer-events: none;
  }
  .banner-inner { position: relative; z-index: 1; display: grid; gap: var(--space-3); }
  .banner-top { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); margin-block-end: var(--space-4); }
  .banner-actions { display: flex; gap: var(--space-2); }
  .round-btn {
    display: grid;
    place-items: center;
    inline-size: var(--touch);
    block-size: var(--touch);
    color: var(--color-text);
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: 50%;
  }
  .banner-label { color: inherit; opacity: 0.8; }
  .banner-title { font-size: var(--text-2xl); overflow-wrap: anywhere; }
  .code-btn { justify-self: start; padding: var(--space-1); margin: calc(-1 * var(--space-1)); border-radius: var(--radius-sm); }

  .body { display: grid; gap: var(--space-5); margin-block-start: calc(-1 * var(--space-5)); position: relative; z-index: 2; }
  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding: 0.25rem;
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-full);
    box-shadow: var(--shadow-stamp);
  }
  .tab { min-block-size: 2.5rem; font-weight: 700; font-size: var(--text-sm); border-radius: var(--radius-full); color: var(--color-text-muted); }
  .tab[aria-selected="true"] { background: var(--color-invert-bg); color: var(--color-invert-text); }

  .filters { display: flex; gap: var(--space-2); overflow-x: auto; padding-block: var(--space-1); margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); scrollbar-width: none; }
  .chip {
    flex: none;
    min-block-size: 2.25rem;
    padding-inline: var(--space-4);
    font-size: var(--text-sm);
    font-weight: 700;
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-full);
  }
  .chip[aria-pressed="true"] { border: var(--line-strong); background: var(--color-accent); color: var(--color-on-accent); }
  .team-filter { display: flex; align-items: center; justify-content: space-between; padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4); background: var(--color-accent-soft); border-radius: var(--radius-md); font-size: var(--text-sm); }

  .live-box { display: grid; gap: var(--space-2); }
  .live-label { display: flex; align-items: center; gap: var(--space-2); color: var(--color-live); }
  .pulse { inline-size: 0.55rem; block-size: 0.55rem; border-radius: 50%; background: currentColor; animation: pulse 1.4s infinite; }
  @keyframes pulse { 50% { opacity: 0.25; } }

  .day { display: grid; gap: var(--space-2); }
  .day-head {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    padding-block: var(--space-3) var(--space-2);
    background: var(--color-bg);
    border-block-end: var(--line-strong);
  }
  .day-rel { font-size: var(--text-xl); text-transform: capitalize; }

  .team-list, .people { list-style: none; padding: 0; display: grid; gap: var(--space-2); }
  .team-item, .person {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    inline-size: 100%;
    padding: var(--space-3);
    text-align: start;
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-md);
  }
  @media (hover: hover) { .team-item:hover { border-color: var(--color-line-strong); } }
  .team-text { flex: 1; min-inline-size: 0; display: grid; gap: 0.15rem; }
  .person-actions { display: flex; align-items: center; gap: var(--space-1); }
  .icon-btn { display: grid; place-items: center; inline-size: var(--touch); block-size: var(--touch); border-radius: 50%; color: var(--color-text-muted); }
  .small { font-size: var(--text-sm); }
  @media (width < 30rem) { .person { flex-wrap: wrap; } .person-actions { inline-size: 100%; justify-content: flex-end; } }
}
</style>

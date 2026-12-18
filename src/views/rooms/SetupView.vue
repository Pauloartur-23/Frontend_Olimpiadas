<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import SetupStep from '@/components/rooms/SetupStep.vue'
import TeamDot from '@/components/rooms/TeamDot.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CodeTiles from '@/components/ui/CodeTiles.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { TEAM_COLORS } from '@/data/colors'
import { useShare } from '@/composables/useShare'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'
import type { Preset, Room, ScheduleSummary, Sport, Team, TimeWindow, Venue } from '@/types'
import { dayKey, dayLabel, longDate, plural, time } from '@/utils'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { shareRoom } = useShare()
const id = String(route.params.id)

const room = ref<Room | null>(null)
const venues = ref<Venue[]>([])
const windows = ref<TimeWindow[]>([])
const teams = ref<Team[]>([])
const sports = ref<Sport[]>([])
const catalog = ref<Preset[]>([])
const loading = ref(true)
const open = ref(route.query.new ? 1 : 0)
const summary = ref<ScheduleSummary | null>(null)
const generating = ref(false)

function fail(e: unknown, fallback = 'Não deu certo.') {
  toast.error(e instanceof ApiError ? e.message : fallback)
}

// ---------- locais
const venueName = ref('')
const venueIdeas = computed(() => {
  const n = venues.value.length + 1
  return [`Quadra ${n}`, `Campo ${n}`, `Mesa ${n}`, 'Ginásio', 'Sala de jogos'].filter((v) => !venues.value.some((x) => x.name === v))
})
async function addVenue(name = venueName.value) {
  if (!name.trim()) return
  try {
    venues.value.push(await roomsApi.addVenue(id, name.trim()))
    venueName.value = ''
  } catch (e) {
    fail(e)
  }
}
async function removeVenue(v: Venue) {
  try {
    await roomsApi.removeVenue(id, v.id)
    venues.value = venues.value.filter((x) => x.id !== v.id)
  } catch (e) {
    fail(e)
  }
}

// ---------- horários
const today = new Date()
const win = reactive({ date: dayKey(today.toISOString()), start: '08:00', end: '12:00' })
const windowGroups = computed(() => {
  const g = new Map<string, TimeWindow[]>()
  for (const w of windows.value) g.set(dayKey(w.starts_at), [...(g.get(dayKey(w.starts_at)) ?? []), w])
  return [...g.entries()].map(([key, list]) => ({ key, label: dayLabel(key), list }))
})
const totalMinutes = computed(() =>
  windows.value.reduce((acc, w) => acc + (new Date(w.ends_at).getTime() - new Date(w.starts_at).getTime()) / 60000, 0),
)
async function addWindow(date = win.date, start = win.start, end = win.end) {
  const s = new Date(`${date}T${start}`)
  const e = new Date(`${date}T${end}`)
  if (!(e > s)) {
    toast.error('O fim precisa ser depois do começo.')
    return
  }
  try {
    const created = await roomsApi.addWindow(id, { starts_at: s.toISOString(), ends_at: e.toISOString() })
    windows.value = [...windows.value, created].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    // sugere o próximo período: depois de uma pausa de 1h30 no mesmo dia
    const next = new Date(e.getTime() + 90 * 60000)
    if (next.getDate() === e.getDate() && next.getHours() < 20) {
      win.start = next.toTimeString().slice(0, 5)
      win.end = new Date(next.getTime() + 4 * 3600000).toTimeString().slice(0, 5)
    }
  } catch (err) {
    fail(err)
  }
}
async function copyNextDay(key: string) {
  const list = windows.value.filter((w) => dayKey(w.starts_at) === key)
  const last = windowGroups.value[windowGroups.value.length - 1]?.key ?? key
  const [y, m, d] = last.split('-').map(Number)
  const nextDay = new Date(y, m - 1, d + 1)
  const date = dayKey(nextDay.toISOString().slice(0, 10) + 'T12:00:00')
  for (const w of list) await addWindow(date, time(w.starts_at), time(w.ends_at))
}
async function removeWindow(w: TimeWindow) {
  try {
    await roomsApi.removeWindow(id, w.id)
    windows.value = windows.value.filter((x) => x.id !== w.id)
  } catch (e) {
    fail(e)
  }
}
async function saveRest(value: number) {
  if (!room.value) return
  const rest = Math.max(0, Math.min(240, value))
  try {
    room.value = await roomsApi.update(id, { rest_minutes: rest })
  } catch (e) {
    fail(e)
  }
}

// ---------- times
const teamName = ref('')
const joinAllSports = ref(true)
async function addTeam() {
  const names = teamName.value.split(/[,\n]/).map((n) => n.trim()).filter(Boolean)
  for (const name of names) {
    try {
      const team = await roomsApi.addTeam(id, { name, color: TEAM_COLORS[teams.value.length % TEAM_COLORS.length] })
      teams.value.push(team)
      if (joinAllSports.value) {
        for (const s of sports.value) {
          const updated = await roomsApi.updateSport(id, s.id, { team_ids: [...s.team_ids, team.id] })
          sports.value = sports.value.map((x) => (x.id === s.id ? updated : x))
        }
      }
    } catch (e) {
      fail(e)
    }
  }
  teamName.value = ''
}
async function removeTeam(t: Team) {
  if (!window.confirm(`Apagar o time ${t.name}? Os jogos dele também saem da tabela.`)) return
  try {
    await roomsApi.removeTeam(id, t.id)
    teams.value = teams.value.filter((x) => x.id !== t.id)
    sports.value = sports.value.map((s) => ({ ...s, team_ids: s.team_ids.filter((x) => x !== t.id) }))
  } catch (e) {
    fail(e)
  }
}
async function cycleColor(t: Team) {
  const i = TEAM_COLORS.indexOf(t.color.toUpperCase())
  const color = TEAM_COLORS[(i + 1) % TEAM_COLORS.length]
  try {
    const updated = await roomsApi.updateTeam(id, t.id, { color })
    teams.value = teams.value.map((x) => (x.id === t.id ? updated : x))
  } catch (e) {
    fail(e)
  }
}

// ---------- modalidades
const groups = computed(() => {
  const g = new Map<string, { label: string; list: Preset[] }>()
  for (const p of catalog.value) {
    const entry = g.get(p.group) ?? { label: p.group_label, list: [] }
    entry.list.push(p)
    g.set(p.group, entry)
  }
  return [...g.values()]
})
const custom = reactive({ name: '', minutes: 30 })
const editing = ref<string | null>(null)

async function addSport(data: Partial<Sport>) {
  try {
    const created = await roomsApi.addSport(id, { team_ids: teams.value.map((t) => t.id), venue_ids: [], ...data })
    sports.value.push(created)
    editing.value = created.id
  } catch (e) {
    fail(e)
  }
}
// Palavras que indicam que um local serve para um grupo de modalidades.
const VENUE_HINTS: Record<string, RegExp> = {
  court: /quadra|gin[aá]sio|poliesportiv/i,
  field: /campo|gramado|areia|pista/i,
  table: /mesa/i,
  board: /mesa|sala|biblioteca/i,
  screen: /sala|tela|lab|tv|console/i,
}
function addPreset(p: Preset) {
  const hint = VENUE_HINTS[p.group]
  const venue_ids = hint ? venues.value.filter((v) => hint.test(v.name)).map((v) => v.id) : []
  addSport({ name: p.name, preset: p.key, match_minutes: p.match_minutes, changeover_minutes: p.changeover_minutes, allows_draw: p.allows_draw, venue_ids })
}
function addCustom() {
  if (!custom.name.trim()) return
  addSport({ name: custom.name.trim(), match_minutes: custom.minutes || 30, changeover_minutes: 0 })
  custom.name = ''
}
async function patchSport(s: Sport, data: Partial<Sport>) {
  try {
    const updated = await roomsApi.updateSport(id, s.id, data)
    sports.value = sports.value.map((x) => (x.id === s.id ? updated : x))
  } catch (e) {
    fail(e)
  }
}
function toggleIn(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
}
async function removeSport(s: Sport) {
  if (!window.confirm(`Apagar ${s.name} e os jogos dela?`)) return
  try {
    await roomsApi.removeSport(id, s.id)
    sports.value = sports.value.filter((x) => x.id !== s.id)
  } catch (e) {
    fail(e)
  }
}
function gamesFor(s: Sport): number {
  const n = s.team_ids.length
  if (n < 2) return 0
  return s.format === 'knockout' ? n - 1 : ((n * (n - 1)) / 2) * (s.double_round ? 2 : 1)
}

// ---------- gerar
const totalGames = computed(() => sports.value.reduce((a, s) => a + gamesFor(s), 0))
const ready = computed(() => venues.value.length > 0 && windows.value.length > 0 && sports.value.some((s) => s.team_ids.length >= 2))
const alreadyHasGames = computed(() => sports.value.some((s) => s.match_count > 0))
async function generate() {
  if (alreadyHasGames.value && !window.confirm('Gerar de novo apaga os horários atuais e monta outra tabela. Continuar?')) return
  generating.value = true
  try {
    summary.value = await roomsApi.schedule(id)
    sports.value = await roomsApi.sports(id)
    if (summary.value.unscheduled.length) toast.info(`${summary.value.unscheduled.length} jogos não couberam nos horários.`)
    else toast.success('Tabela pronta! Todo mundo da sala foi avisado.')
  } catch (e) {
    fail(e, 'Não deu para gerar a tabela.')
  } finally {
    generating.value = false
  }
}

function toggle(n: number) {
  open.value = open.value === n ? 0 : n
}

onMounted(async () => {
  try {
    const [r, v, w, t, s, c] = await Promise.all([
      roomsApi.get(id),
      roomsApi.venues(id),
      roomsApi.windows(id),
      roomsApi.teams(id),
      roomsApi.sports(id),
      roomsApi.catalog(),
    ])
    if (r.my_role === 'member') {
      router.replace({ name: 'room', params: { id } })
      return
    }
    room.value = r
    venues.value = v
    windows.value = w
    teams.value = t
    sports.value = s
    catalog.value = c
    if (!open.value) open.value = !v.length ? 1 : !w.length ? 2 : !t.length ? 3 : !s.length ? 4 : 5
  } catch (e) {
    fail(e, 'Não deu para abrir a sala.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="app-col stack page">
    <PageHeader eyebrow="Montar campeonato" :title="room?.name ?? 'Sala'" :back="`/salas/${id}`" />

    <SkeletonBlock v-if="loading" height="4.5rem" :count="5" />

    <template v-else-if="room">
      <div v-if="route.query.new" class="welcome">
        <div>
          <p class="label">Sala criada · código de entrada</p>
          <CodeTiles :code="room.code" size="lg" />
        </div>
        <BaseButton variant="ink" size="sm" icon="share" @click="shareRoom(room.name, room.code)">Convidar</BaseButton>
      </div>

      <!-- 1. LOCAIS -->
      <SetupStep :n="1" title="Onde jogam" :summary="venues.length ? venues.map((v) => v.name).join(', ') : 'Quadras, campos, mesas…'" :done="venues.length > 0" :open="open === 1" @toggle="toggle(1)">
        <p class="muted">Dois jogos nunca acontecem no mesmo local ao mesmo tempo. Com mais locais, mais jogos rolam em paralelo.</p>
        <ul v-if="venues.length" class="pills" role="list">
          <li v-for="v in venues" :key="v.id" class="pill">
            <AppIcon name="pin" :size="16" />{{ v.name }}
            <button type="button" class="pill-x" :aria-label="`Apagar ${v.name}`" @click="removeVenue(v)"><AppIcon name="x" :size="14" /></button>
          </li>
        </ul>
        <form class="inline" @submit.prevent="addVenue()">
          <label class="visually-hidden" for="venue">Nome do local</label>
          <input id="venue" v-model="venueName" class="input" placeholder="Ex.: Quadra coberta" maxlength="60" />
          <BaseButton type="submit" variant="ink" icon="plus" :disabled="!venueName.trim()">Adicionar</BaseButton>
        </form>
        <div class="ideas">
          <button v-for="i in venueIdeas" :key="i" type="button" class="idea" @click="addVenue(i)">+ {{ i }}</button>
        </div>
      </SetupStep>

      <!-- 2. HORÁRIOS -->
      <SetupStep
        :n="2"
        title="Quando jogam"
        :summary="windows.length ? `${plural(windowGroups.length, 'dia', 'dias')} · ${Math.round(totalMinutes / 60)}h de jogo` : 'Períodos com jogo; o resto é pausa'"
        :done="windows.length > 0"
        :open="open === 2"
        @toggle="toggle(2)"
      >
        <p class="muted">Cadastre os períodos em que pode ter jogo. O intervalo entre eles (almoço, troca de turno) vira pausa.</p>
        <div v-for="g in windowGroups" :key="g.key" class="wday">
          <div class="wday-head">
            <strong class="wday-name">{{ g.label.relative || g.label.weekday }} · {{ g.label.date }}</strong>
            <button type="button" class="link" @click="copyNextDay(g.key)">Repetir no dia seguinte</button>
          </div>
          <ul class="pills" role="list">
            <li v-for="w in g.list" :key="w.id" class="pill num">
              <AppIcon name="clock" :size="16" />{{ time(w.starts_at) }}–{{ time(w.ends_at) }}
              <button type="button" class="pill-x" :aria-label="`Apagar período ${time(w.starts_at)}`" @click="removeWindow(w)"><AppIcon name="x" :size="14" /></button>
            </li>
          </ul>
        </div>
        <form class="win-form" @submit.prevent="addWindow()">
          <label class="field"><span class="field-label">Dia</span><input v-model="win.date" class="input" type="date" required /></label>
          <label class="field"><span class="field-label">Começa</span><input v-model="win.start" class="input" type="time" required /></label>
          <label class="field"><span class="field-label">Termina</span><input v-model="win.end" class="input" type="time" required /></label>
          <BaseButton type="submit" variant="ink" icon="plus">Período</BaseButton>
        </form>
        <div class="rest">
          <div>
            <p class="field-label">Descanso mínimo do time</p>
            <p class="field-hint">Entre dois jogos do mesmo time, em qualquer modalidade.</p>
          </div>
          <div class="stepper">
            <button type="button" aria-label="Menos 5 minutos" @click="saveRest(room.rest_minutes - 5)">−</button>
            <span class="num">{{ room.rest_minutes }} min</span>
            <button type="button" aria-label="Mais 5 minutos" @click="saveRest(room.rest_minutes + 5)">+</button>
          </div>
        </div>
      </SetupStep>

      <!-- 3. TIMES -->
      <SetupStep :n="3" title="Quem joga" :summary="teams.length ? plural(teams.length, 'time', 'times') : 'Turmas, equipes, duplas, pessoas…'" :done="teams.length > 1" :open="open === 3" @toggle="toggle(3)">
        <form class="stack" @submit.prevent="addTeam">
          <div class="inline">
            <label class="visually-hidden" for="team">Nome do time</label>
            <input id="team" v-model="teamName" class="input" placeholder="Ex.: 3º A  (ou vários: 3º A, 3º B, 2º A)" maxlength="400" />
            <BaseButton type="submit" variant="ink" icon="plus" :disabled="!teamName.trim()">Adicionar</BaseButton>
          </div>
          <label v-if="sports.length" class="check"><input v-model="joinAllSports" type="checkbox" /> Colocar em todas as modalidades</label>
        </form>
        <ul v-if="teams.length" class="teams" role="list">
          <li v-for="t in teams" :key="t.id" class="team">
            <button type="button" class="team-color" :aria-label="`Trocar a cor de ${t.name}`" @click="cycleColor(t)">
              <TeamDot :color="t.color" :name="t.name" :short="t.short_name" size="2rem" />
            </button>
            <span class="team-name">{{ t.name }}</span>
            <button type="button" class="pill-x" :aria-label="`Apagar ${t.name}`" @click="removeTeam(t)"><AppIcon name="trash" :size="16" /></button>
          </li>
        </ul>
        <p v-if="teams.length" class="field-hint">Toque na cor para trocar.</p>
      </SetupStep>

      <!-- 4. MODALIDADES -->
      <SetupStep :n="4" title="O que jogam" :summary="sports.length ? sports.map((s) => s.name).join(', ') : 'Futsal, vôlei, xadrez… ou algo seu'" :done="sports.length > 0" :open="open === 4" @toggle="toggle(4)">
        <div v-for="g in groups" :key="g.label" class="preset-group">
          <p class="label">{{ g.label }}</p>
          <div class="ideas wrap">
            <button
              v-for="p in g.list"
              :key="p.key"
              type="button"
              class="preset"
              :disabled="sports.some((s) => s.preset === p.key)"
              @click="addPreset(p)"
            >
              {{ p.name }} <span class="muted num">{{ p.match_minutes }}′</span>
            </button>
          </div>
        </div>
        <form class="custom" @submit.prevent="addCustom">
          <p class="label">Outra coisa</p>
          <div class="inline">
            <input v-model="custom.name" class="input" placeholder="Nome (ex.: Corrida de saco)" maxlength="60" aria-label="Nome da modalidade" />
            <input v-model.number="custom.minutes" class="input minutes num" type="number" min="1" max="720" aria-label="Minutos por jogo" />
            <BaseButton type="submit" variant="ink" icon="plus" :disabled="!custom.name.trim()">Criar</BaseButton>
          </div>
        </form>

        <article v-for="s in sports" :key="s.id" class="sport" :data-open="editing === s.id || undefined">
          <button type="button" class="sport-head" :aria-expanded="editing === s.id" @click="editing = editing === s.id ? null : s.id">
            <span class="sport-name">{{ s.name }}</span>
            <span class="muted small">{{ s.match_minutes }} min · {{ plural(s.team_ids.length, 'time', 'times') }} · {{ plural(gamesFor(s), 'jogo', 'jogos') }}</span>
            <AppIcon name="chevron-down" class="sport-chev" />
          </button>
          <div v-if="editing === s.id" class="sport-body">
            <div class="grid2">
              <label class="field"><span class="field-label">Minutos por jogo</span>
                <input class="input num" type="number" min="1" max="720" :value="s.match_minutes" @change="patchSport(s, { match_minutes: Number(($event.target as HTMLInputElement).value) })" />
              </label>
              <label class="field"><span class="field-label">Troca no local (min)</span>
                <input class="input num" type="number" min="0" max="240" :value="s.changeover_minutes" @change="patchSport(s, { changeover_minutes: Number(($event.target as HTMLInputElement).value) })" />
              </label>
            </div>
            <div class="seg" role="radiogroup" aria-label="Formato">
              <button type="button" role="radio" :aria-checked="s.format === 'round_robin'" @click="patchSport(s, { format: 'round_robin' })">Todos contra todos</button>
              <button type="button" role="radio" :aria-checked="s.format === 'knockout'" @click="patchSport(s, { format: 'knockout' })">Mata-mata</button>
            </div>
            <div class="cluster">
              <label v-if="s.format === 'round_robin'" class="check"><input type="checkbox" :checked="s.double_round" @change="patchSport(s, { double_round: !s.double_round })" /> Ida e volta</label>
              <label class="check"><input type="checkbox" :checked="s.allows_draw" @change="patchSport(s, { allows_draw: !s.allows_draw })" /> Aceita empate</label>
            </div>
            <div class="field">
              <span class="field-label">Locais <span class="muted">(nenhum marcado = qualquer um)</span></span>
              <div class="ideas wrap">
                <button v-for="v in venues" :key="v.id" type="button" class="toggle" :aria-pressed="s.venue_ids.includes(v.id)" @click="patchSport(s, { venue_ids: toggleIn(s.venue_ids, v.id) })">{{ v.name }}</button>
                <span v-if="!venues.length" class="muted small">Cadastre locais no passo 1.</span>
              </div>
            </div>
            <div class="field">
              <span class="field-label">Times que jogam</span>
              <div class="ideas wrap">
                <button v-for="t in teams" :key="t.id" type="button" class="toggle" :aria-pressed="s.team_ids.includes(t.id)" @click="patchSport(s, { team_ids: toggleIn(s.team_ids, t.id) })">{{ t.name }}</button>
                <span v-if="!teams.length" class="muted small">Cadastre times no passo 3.</span>
              </div>
            </div>
            <BaseButton variant="danger" size="sm" icon="trash" @click="removeSport(s)">Apagar modalidade</BaseButton>
          </div>
        </article>
      </SetupStep>

      <!-- 5. GERAR -->
      <SetupStep :n="5" title="Montar a tabela" :summary="ready ? `${totalGames} jogos para encaixar` : 'Complete os passos acima'" :done="!!summary" :open="open === 5" @toggle="toggle(5)">
        <ul class="checklist" role="list">
          <li :data-ok="venues.length > 0 || undefined">{{ venues.length ? plural(venues.length, 'local', 'locais') : 'Falta pelo menos um local' }}</li>
          <li :data-ok="windows.length > 0 || undefined">{{ windows.length ? `${Math.round(totalMinutes / 60)} horas de jogo em ${plural(windowGroups.length, 'dia', 'dias')}` : 'Falta pelo menos um período' }}</li>
          <li :data-ok="sports.some((s) => s.team_ids.length >= 2) || undefined">{{ sports.length ? `${plural(sports.length, 'modalidade', 'modalidades')}, ${totalGames} jogos` : 'Falta uma modalidade com 2 times ou mais' }}</li>
        </ul>
        <p class="muted small">Nenhum time joga duas partidas ao mesmo tempo, nem em modalidades diferentes, e cada jogo cabe inteiro num período.</p>
        <BaseButton size="lg" block icon="sparkle" :loading="generating" :disabled="!ready" @click="generate">
          {{ alreadyHasGames ? 'Gerar de novo' : 'Gerar tabela' }}
        </BaseButton>
        <div v-if="summary" class="result">
          <p class="result-big num">{{ summary.scheduled }}<span>/{{ summary.total }}</span></p>
          <p>jogos com horário<template v-if="summary.first_start">, de {{ longDate(summary.first_start) }} às {{ time(summary.first_start) }} até {{ time(summary.last_end) }}</template>.</p>
          <p v-if="summary.unscheduled.length" class="field-error">
            {{ plural(summary.unscheduled.length, 'jogo ficou', 'jogos ficaram') }} sem horário. Aumente os períodos, adicione locais ou diminua o descanso e gere de novo.
          </p>
          <BaseButton variant="ink" icon-end="arrow-right" :to="{ name: 'room', params: { id } }">Ver os jogos</BaseButton>
        </div>
      </SetupStep>
    </template>
  </div>
</template>

<style scoped>
@layer components {
  .page { --stack-gap: var(--space-3); }
  .welcome {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-accent-soft);
    border-radius: var(--radius-lg);
  }
  .welcome .label { margin-block-end: var(--space-2); }
  .inline { display: flex; gap: var(--space-2); }
  .inline .input { flex: 1; min-inline-size: 0; }
  .minutes { flex: 0 0 5rem !important; }
  .pills { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding-inline-start: var(--space-3);
    min-block-size: 2.25rem;
    font-weight: 700;
    font-size: var(--text-sm);
    background: var(--color-bg);
    border: var(--line-strong);
    border-radius: var(--radius-full);
  }
  .pill-x { display: grid; place-items: center; inline-size: 2.25rem; block-size: 2.25rem; color: var(--color-text-muted); border-radius: 50%; }
  .ideas { display: flex; gap: var(--space-2); overflow-x: auto; scrollbar-width: none; padding-block: 2px; }
  .ideas.wrap { flex-wrap: wrap; overflow: visible; }
  .idea, .preset, .toggle {
    flex: none;
    min-block-size: 2.25rem;
    padding-inline: var(--space-3);
    font-size: var(--text-sm);
    font-weight: 600;
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-full);
  }
  .preset { border-style: solid; border-color: var(--color-line); background: var(--color-bg); }
  .preset:disabled { opacity: 0.4; cursor: default; text-decoration: line-through; }
  .toggle { border-style: solid; border-color: var(--color-line); }
  .toggle[aria-pressed="true"] { background: var(--color-text); color: var(--color-bg); border-color: var(--color-text); }
  @media (hover: hover) { .idea:hover, .preset:hover:not(:disabled) { background: var(--color-surface-2); } }
  .link { font-size: var(--text-sm); font-weight: 700; color: var(--color-accent-text); text-decoration: underline; text-underline-offset: 0.2em; min-block-size: var(--touch); }

  .wday { display: grid; gap: var(--space-2); }
  .wday-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); }
  .wday-name { text-transform: capitalize; }
  .win-form { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); align-items: end; padding: var(--space-3); background: var(--color-bg); border-radius: var(--radius-md); }
  .win-form .field:first-child { grid-column: 1 / -1; }
  .win-form :deep(.btn) { grid-column: 1 / -1; }
  @media (width >= 30rem) {
    .win-form { grid-template-columns: 1.4fr 1fr 1fr auto; }
    .win-form .field:first-child, .win-form :deep(.btn) { grid-column: auto; }
  }
  .rest { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); padding-block-start: var(--space-3); border-block-start: var(--line); }
  .stepper { display: flex; align-items: center; border: var(--line-strong); border-radius: var(--radius-full); flex: none; }
  .stepper button { inline-size: var(--touch); block-size: var(--touch); font-size: 1.3rem; font-weight: 700; }
  .stepper span { min-inline-size: 4.5rem; text-align: center; font-weight: 700; }

  .teams { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: var(--space-2); }
  .team { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2); background: var(--color-bg); border-radius: var(--radius-md); }
  .team-color { display: grid; place-items: center; min-inline-size: var(--touch); min-block-size: var(--touch); }
  .team-name { flex: 1; min-inline-size: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .preset-group { display: grid; gap: var(--space-2); }
  .custom { display: grid; gap: var(--space-2); padding-block-start: var(--space-3); border-block-start: var(--line); }
  .sport { border: var(--line-strong); border-radius: var(--radius-md); background: var(--color-bg); }
  .sport-head { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0.15rem var(--space-2); inline-size: 100%; padding: var(--space-3) var(--space-4); text-align: start; }
  .sport-name { font: 800 var(--text-lg) / 1 var(--font-display); text-transform: uppercase; }
  .sport-head .small { grid-column: 1; }
  .sport-chev { grid-row: 1 / span 2; grid-column: 2; transition: rotate var(--dur-base) var(--ease-out); }
  .sport[data-open] .sport-chev { rotate: 180deg; }
  .sport-body { display: grid; gap: var(--space-4); padding: 0 var(--space-4) var(--space-4); }
  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  .seg { display: grid; grid-template-columns: 1fr 1fr; padding: 0.2rem; border: var(--line-strong); border-radius: var(--radius-full); background: var(--color-surface); }
  .seg button { min-block-size: 2.5rem; font-weight: 700; font-size: var(--text-sm); border-radius: var(--radius-full); }
  .seg button[aria-checked="true"] { background: var(--color-accent); color: var(--color-on-accent); }

  .checklist { list-style: none; padding: 0; display: grid; gap: var(--space-2); }
  .checklist li { display: flex; gap: var(--space-2); align-items: center; font-weight: 600; color: var(--color-text-muted); }
  .checklist li::before { content: "○"; font-family: var(--font-mono); }
  .checklist li[data-ok] { color: var(--color-text); }
  .checklist li[data-ok]::before { content: "✓"; color: var(--color-success); }
  .result { display: grid; gap: var(--space-2); justify-items: start; padding: var(--space-4); background: var(--color-bg); border-radius: var(--radius-md); border: var(--line-strong); }
  .result-big { font: 900 var(--text-display) / 0.8 var(--font-display); }
  .result-big span { font-size: 0.4em; color: var(--color-text-muted); }
  .small { font-size: var(--text-sm); }
}
</style>

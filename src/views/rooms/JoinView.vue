<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CodeInput from '@/components/ui/CodeInput.vue'
import CodeTiles from '@/components/ui/CodeTiles.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'
import type { RoomPreview } from '@/types'
import { plural } from '@/utils'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const code = ref(String(route.query.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
const preview = ref<RoomPreview | null>(null)
const error = ref('')
const loading = ref(false)
const joining = ref(false)

async function lookup() {
  if (code.value.length < 6) return
  error.value = ''
  preview.value = null
  loading.value = true
  try {
    preview.value = await roomsApi.preview(code.value)
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Não achamos essa sala.'
  } finally {
    loading.value = false
  }
}

async function join() {
  if (!preview.value) return
  joining.value = true
  try {
    const res = await roomsApi.join(preview.value.code)
    toast.success(`Você entrou em ${res.room.name}.`)
    router.replace({ name: 'room', params: { id: res.room.id } })
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu para entrar agora.')
  } finally {
    joining.value = false
  }
}

async function open() {
  const list = await roomsApi.list()
  const room = list.results.find((r) => r.code === preview.value?.code)
  if (room) router.replace({ name: 'room', params: { id: room.id } })
}

onMounted(lookup)
</script>

<template>
  <div class="app-col stack">
    <PageHeader eyebrow="Entrar numa sala" title="Qual é o código?" />
    <p class="muted">São 6 letras e números. Quem organiza a sala encontra o código na página dela.</p>

    <form class="stack" @submit.prevent="lookup">
      <CodeInput v-model="code" mode="alnum" label="Código da sala" :error="error" :autofocus="!code" @complete="lookup" />
      <BaseButton v-if="!preview" type="submit" size="lg" block :loading="loading" :disabled="code.length < 6" icon-end="arrow-right">
        Procurar sala
      </BaseButton>
    </form>

    <Transition name="pop">
      <article v-if="preview" class="ticket" :style="{ '--room': preview.accent }">
        <div class="ticket-top">
          <span class="label">Convite</span>
          <CodeTiles :code="preview.code" />
        </div>
        <h2 class="ticket-name">{{ preview.name }}</h2>
        <p v-if="preview.description" class="muted">{{ preview.description }}</p>
        <ul v-if="preview.sports.length" class="chips" role="list">
          <li v-for="s in preview.sports" :key="s" class="chip">{{ s }}</li>
        </ul>
        <dl class="facts">
          <div><dt class="label">Organiza</dt><dd>{{ preview.owner_name }}</dd></div>
          <div><dt class="label">Na sala</dt><dd>{{ plural(preview.member_count, 'pessoa', 'pessoas') }}</dd></div>
          <div><dt class="label">Times</dt><dd>{{ preview.team_count }}</dd></div>
        </dl>
        <BaseButton v-if="preview.is_member" size="lg" block variant="ink" icon-end="arrow-right" @click="open">Você já está aqui · abrir</BaseButton>
        <BaseButton v-else size="lg" block :loading="joining" icon="check" @click="join">Entrar na sala</BaseButton>
      </article>
    </Transition>
  </div>
</template>

<style scoped>
@layer components {
  .ticket {
    position: relative;
    display: grid;
    gap: var(--space-4);
    padding: var(--space-6) var(--space-5);
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-lg);
    box-shadow: 5px 5px 0 var(--room);
  }
  /* picote do ingresso */
  .ticket::before {
    content: "";
    position: absolute;
    inset-inline: var(--space-5);
    inset-block-start: 3.6rem;
    border-block-start: 2px dashed var(--color-line);
  }
  .ticket-top { display: flex; justify-content: space-between; align-items: center; padding-block-end: var(--space-3); }
  .ticket-name { font-size: var(--text-2xl); }
  .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .chip { padding: var(--space-1) var(--space-3); font-size: var(--text-xs); font-weight: 700; border: var(--line); border-radius: var(--radius-full); }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-3); }
  .facts dd { margin: 0; font-weight: 700; }
  .pop-enter-active { transition: opacity var(--dur-base) var(--ease-out), transform var(--dur-slow) var(--ease-out); }
  .pop-enter-from { opacity: 0; transform: translateY(1rem) rotate(-1deg); }
}
</style>

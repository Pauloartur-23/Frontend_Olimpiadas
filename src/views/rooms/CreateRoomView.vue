<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import ColorPicker from '@/components/ui/ColorPicker.vue'
import TextField from '@/components/ui/TextField.vue'
import { ROOM_COLORS } from '@/data/colors'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'

const router = useRouter()
const name = ref('')
const description = ref('')
const accent = ref(ROOM_COLORS[0])
const errors = ref<Record<string, string>>({})
const loading = ref(false)

const ideas = ['Interclasse 2027', 'Olimpíada da Firma', 'Copa do Bairro', 'Torneio de Xadrez']

async function create() {
  errors.value = {}
  if (!name.value.trim()) {
    errors.value = { name: 'Dê um nome para a sala.' }
    return
  }
  loading.value = true
  try {
    const room = await roomsApi.create({ name: name.value.trim(), description: description.value.trim(), accent: accent.value })
    router.replace({ name: 'room-setup', params: { id: room.id }, query: { new: '1' } })
  } catch (e) {
    if (e instanceof ApiError) {
      errors.value = Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]]))
      if (!Object.keys(errors.value).length) errors.value = { form: e.message }
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="app-col stack">
    <PageHeader eyebrow="Nova sala" title="Que campeonato é esse?" back="/" />
    <form class="stack form" novalidate @submit.prevent="create">
      <TextField v-model="name" label="Nome da sala" :maxlength="80" :error="errors.name" required />
      <div class="ideas" aria-label="Sugestões de nome">
        <button v-for="i in ideas" :key="i" type="button" class="idea" @click="name = i">{{ i }}</button>
      </div>
      <div class="field">
        <label class="field-label" for="desc">Descrição <span class="muted">(opcional)</span></label>
        <textarea id="desc" v-model="description" class="textarea" maxlength="600" placeholder="Onde é, para quem é, regras da casa…" />
      </div>
      <ColorPicker v-model="accent" :colors="ROOM_COLORS" label="Cor da sala" />
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon-end="arrow-right">Criar e montar</BaseButton>
      <p class="muted small">Depois você cadastra locais, horários, modalidades e times. O código de entrada sai na hora.</p>
    </form>
  </div>
</template>

<style scoped>
@layer components {
  .form { --stack-gap: var(--space-5); }
  .ideas { display: flex; gap: var(--space-2); overflow-x: auto; margin-block-start: calc(-1 * var(--space-3)); padding-block: var(--space-1); scrollbar-width: none; }
  .idea {
    flex: none;
    min-block-size: 2.25rem;
    padding-inline: var(--space-3);
    font-size: var(--text-xs);
    font-weight: 600;
    border: 1px dashed var(--color-line-strong);
    border-radius: var(--radius-full);
  }
  @media (hover: hover) { .idea:hover { background: var(--color-surface-2); } }
  .small { font-size: var(--text-sm); }
}
</style>

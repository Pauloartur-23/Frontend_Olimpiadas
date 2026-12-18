<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import RoomCard from '@/components/rooms/RoomCard.vue'
import AppIcon from '@/components/ui/AppIcon.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { ApiError } from '@/services/api'
import { roomsApi } from '@/services/rooms'
import { useAuthStore } from '@/stores/auth'
import type { Room } from '@/types'

const auth = useAuthStore()
const router = useRouter()
const rooms = ref<Room[]>([])
const loading = ref(true)
const error = ref('')
const code = ref('')

const mine = computed(() => rooms.value.filter((r) => r.my_role !== 'member'))
const joined = computed(() => rooms.value.filter((r) => r.my_role === 'member'))
const hello = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    rooms.value = (await roomsApi.list()).results
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Não deu para carregar as salas.'
  } finally {
    loading.value = false
  }
}

function goJoin() {
  const clean = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
  router.push({ name: 'join', query: clean ? { code: clean } : {} })
}

onMounted(load)
</script>

<template>
  <div class="app-col">
    <PageHeader :eyebrow="`${hello}, ${auth.firstName}`" title="Suas salas">
      <form class="quick" role="search" @submit.prevent="goJoin">
        <label class="visually-hidden" for="quick-code">Código da sala</label>
        <AppIcon name="ticket" class="quick-icon" />
        <input
          id="quick-code"
          v-model="code"
          class="quick-input"
          placeholder="Tem um código? Digite aqui"
          autocapitalize="characters"
          autocomplete="off"
          maxlength="9"
        />
        <button class="quick-go" type="submit" aria-label="Entrar com o código">
          <AppIcon name="arrow-right" />
        </button>
      </form>
    </PageHeader>

    <SkeletonBlock v-if="loading" height="7.5rem" :count="2" />

    <div v-else-if="error" class="stack">
      <p class="field-error">{{ error }}</p>
      <BaseButton variant="ghost" icon="refresh" @click="load">Tentar de novo</BaseButton>
    </div>

    <EmptyState
      v-else-if="!rooms.length"
      title="Nenhuma sala ainda"
      text="Crie a sala do seu campeonato ou entre numa com o código que alguém te mandou."
    >
      <BaseButton :to="{ name: 'room-new' }" icon="plus">Criar sala</BaseButton>
      <BaseButton :to="{ name: 'join' }" variant="ghost" icon="ticket">Entrar com código</BaseButton>
    </EmptyState>

    <div v-else class="stack lists">
      <section v-if="mine.length" class="stack" aria-labelledby="h-mine">
        <h2 id="h-mine" class="label">Você organiza · {{ mine.length }}</h2>
        <RoomCard v-for="r in mine" :key="r.id" :room="r" />
      </section>
      <section v-if="joined.length" class="stack" aria-labelledby="h-joined">
        <h2 id="h-joined" class="label">Você participa · {{ joined.length }}</h2>
        <RoomCard v-for="r in joined" :key="r.id" :room="r" />
      </section>
    </div>

    <BaseButton v-if="rooms.length" class="fab" :to="{ name: 'room-new' }" icon="plus" size="lg">Nova sala</BaseButton>
  </div>
</template>

<style scoped>
@layer components {
  .quick {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding-inline-start: var(--space-3);
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-full);
  }
  .quick-icon { color: var(--color-text-muted); }
  .quick-input {
    flex: 1;
    min-inline-size: 0;
    min-block-size: var(--touch);
    font: 700 var(--text-md) / 1 var(--font-mono);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    background: none;
    border: 0;
  }
  .quick-input::placeholder { font-family: var(--font-text); font-weight: 500; letter-spacing: 0; text-transform: none; color: var(--color-text-muted); }
  .quick-input:focus-visible { outline: none; }
  .quick:focus-within { box-shadow: var(--shadow-stamp); }
  .quick-go {
    display: grid;
    place-items: center;
    inline-size: var(--touch);
    block-size: var(--touch);
    margin: -1.5px;
    color: var(--color-invert-text);
    background: var(--color-invert-bg);
    border-radius: 50%;
  }
  .lists { --stack-gap: var(--space-8); }
  .lists > section { --stack-gap: var(--space-3); }
  .fab {
    position: fixed;
    inset-inline-end: var(--gutter);
    inset-block-end: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + var(--space-4));
    z-index: var(--z-header);
  }
  @media (width >= 64rem) { .fab { inset-block-end: var(--space-8); } }
}
</style>

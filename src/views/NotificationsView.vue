<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import AppIcon, { type IconName } from '@/components/ui/AppIcon.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SkeletonBlock from '@/components/ui/SkeletonBlock.vue'
import { unread } from '@/composables/useUnread'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { notificationsApi } from '@/services/notifications'
import type { AppNotification } from '@/types'
import { relativeTime } from '@/utils'

const router = useRouter()
const toast = useToast()
const items = ref<AppNotification[]>([])
const loading = ref(true)
const marking = ref(false)

const hasUnread = computed(() => items.value.some((n) => !n.is_read))

const ICONS: Record<string, IconName> = {
  'room.member_joined': 'users',
  'room.schedule_ready': 'calendar',
}
function icon(n: AppNotification): IconName {
  return ICONS[String(n.data.event ?? '')] ?? 'bell'
}

function refreshCount() {
  unread.value = items.value.filter((n) => !n.is_read).length
}

async function load() {
  try {
    items.value = (await notificationsApi.list()).results
    refreshCount()
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu para carregar os avisos.')
  } finally {
    loading.value = false
  }
}

async function open(n: AppNotification) {
  if (!n.is_read) {
    n.is_read = true
    refreshCount()
    notificationsApi.read(n.id).catch(() => {
      n.is_read = false
      refreshCount()
    })
  }
  const roomId = n.data.room_id
  if (typeof roomId === 'string') {
    const tab = n.data.event === 'room.member_joined' ? 'people' : 'games'
    router.push({ name: 'room', params: { id: roomId }, query: { tab } })
  }
}

async function readAll() {
  marking.value = true
  try {
    await notificationsApi.readAll()
    items.value.forEach((n) => (n.is_read = true))
    refreshCount()
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Não deu para marcar como lidos.')
  } finally {
    marking.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="app-col page">
    <PageHeader title="Avisos" eyebrow="O que rolou nas suas salas">
      <template #actions>
        <BaseButton v-if="hasUnread" variant="quiet" size="sm" icon="check" :loading="marking" @click="readAll">
          Ler todos
        </BaseButton>
      </template>
    </PageHeader>

    <SkeletonBlock v-if="loading" height="4.25rem" :count="4" />

    <EmptyState
      v-else-if="!items.length"
      title="Nada por aqui ainda"
      text="Quando alguém entrar na sua sala ou a tabela de jogos ficar pronta, o aviso aparece aqui."
    >
      <BaseButton to="/" variant="ghost">Ver minhas salas</BaseButton>
    </EmptyState>

    <ul v-else class="list" role="list">
      <li v-for="n in items" :key="n.id">
        <button type="button" class="item" :data-unread="!n.is_read || undefined" @click="open(n)">
          <span class="ico"><AppIcon :name="icon(n)" :size="20" /></span>
          <span class="body">
            <span class="title">{{ n.title }}</span>
            <span v-if="n.message" class="msg">{{ n.message }}</span>
          </span>
          <span class="meta">
            <time class="when" :datetime="n.created_at">{{ relativeTime(n.created_at) }}</time>
            <span v-if="!n.is_read" class="dot"><span class="visually-hidden">não lido</span></span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
@layer components {
  .page { padding-block-end: var(--space-12); }
  .list { display: grid; gap: var(--space-2); }
  .item {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: start;
    gap: var(--space-3);
    inline-size: 100%;
    padding: var(--space-3) var(--space-4);
    text-align: start;
    background: var(--color-surface);
    border: var(--line);
    border-radius: var(--radius-md);
    transition: border-color var(--dur-fast) var(--ease-ui);
  }
  .item[data-unread] { border-color: var(--color-line-strong); box-shadow: var(--shadow-stamp); }
  .ico {
    display: grid;
    place-items: center;
    inline-size: 2.5rem;
    block-size: 2.5rem;
    border-radius: var(--radius-sm);
    background: var(--color-surface-2);
  }
  .item[data-unread] .ico { background: var(--color-accent); color: var(--color-on-accent); }
  .body { display: grid; gap: var(--space-1); min-inline-size: 0; }
  .title { font-weight: 700; line-height: var(--leading-snug); }
  .item:not([data-unread]) .title { font-weight: 600; }
  .msg { font-size: var(--text-sm); color: var(--color-text-muted); }
  .meta { display: grid; justify-items: end; gap: var(--space-2); }
  .when { font: 500 0.7rem / 1 var(--font-mono); color: var(--color-text-muted); white-space: nowrap; }
  .dot { inline-size: 0.6rem; block-size: 0.6rem; border-radius: 50%; background: var(--color-accent); }
  @media (hover: hover) { .item:hover { border-color: var(--color-line-strong); } }
}
</style>

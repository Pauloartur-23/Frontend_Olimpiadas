<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import AppIcon, { type IconName } from '@/components/ui/AppIcon.vue'
import { notificationsApi } from '@/services/notifications'
import { unread } from '@/composables/useUnread'

const tabs: { to: string; label: string; icon: IconName; name: string }[] = [
  { to: '/', label: 'Salas', icon: 'rooms', name: 'rooms' },
  { to: '/entrar-na-sala', label: 'Entrar', icon: 'ticket', name: 'join' },
  { to: '/avisos', label: 'Avisos', icon: 'bell', name: 'notifications' },
  { to: '/perfil', label: 'Perfil', icon: 'user', name: 'profile' },
]
const ready = ref(false)

onMounted(async () => {
  try {
    const page = await notificationsApi.list()
    unread.value = page.results.filter((n) => !n.is_read).length
  } catch {
    /* o contador é só um detalhe */
  }
  ready.value = true
})
</script>

<template>
  <div class="shell">
    <a class="skip" href="#conteudo">Pular para o conteúdo</a>
    <main id="conteudo" class="main">
      <RouterView v-slot="{ Component, route }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>
    <nav class="tabbar" aria-label="Navegação principal">
      <RouterLink
        v-for="t in tabs"
        :key="t.to"
        :to="t.to"
        class="tab"
        :class="{ 'is-active': $route.meta.tab === t.name }"
        :aria-current="$route.meta.tab === t.name ? 'page' : undefined"
      >
        <span class="tab-icon">
          <AppIcon :name="t.icon" :size="22" />
          <span v-if="t.name === 'notifications' && ready && unread > 0" class="badge">{{ unread > 9 ? '9+' : unread }}</span>
        </span>
        <span class="tab-label">{{ t.label }}</span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
@layer components {
  .shell { min-block-size: 100dvh; }
  .skip {
    position: absolute;
    inset-inline-start: var(--space-2);
    inset-block-start: -4rem;
    z-index: var(--z-toast);
    padding: var(--space-2) var(--space-4);
    background: var(--color-invert-bg);
    color: var(--color-invert-text);
    border-radius: var(--radius-md);
  }
  .skip:focus { inset-block-start: var(--space-2); }
  .main { padding-block-end: calc(var(--tabbar-h) + env(safe-area-inset-bottom) + var(--space-8)); }
  .tabbar {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: var(--z-tabbar);
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    padding-block-end: env(safe-area-inset-bottom);
    background: var(--color-surface);
    border-block-start: var(--line-strong);
  }
  .tab {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.15rem;
    min-block-size: var(--tabbar-h);
    color: var(--color-text-muted);
    text-decoration: none;
    font-size: var(--text-xs);
    font-weight: 700;
  }
  .tab-icon {
    position: relative;
    display: grid;
    place-items: center;
    inline-size: 3.25rem;
    block-size: 2rem;
    border-radius: var(--radius-full);
    transition: background-color var(--dur-fast) var(--ease-ui);
  }
  .tab.is-active { color: var(--color-text); }
  .tab.is-active .tab-icon { background: var(--color-accent); color: var(--color-on-accent); }
  .badge {
    position: absolute;
    inset-block-start: -0.15rem;
    inset-inline-end: 0.25rem;
    min-inline-size: 1.1rem;
    padding-inline: 0.25rem;
    font: 700 0.65rem / 1.1rem var(--font-mono);
    text-align: center;
    color: var(--chalk-50);
    background: var(--color-live);
    border-radius: var(--radius-full);
  }
  @media (width >= 64rem) {
    .tabbar {
      inset-block: 0;
      inset-inline-end: auto;
      inline-size: 6rem;
      grid-template-columns: none;
      grid-auto-rows: 5rem;
      align-content: center;
      border-block-start: 0;
      border-inline-end: var(--line-strong);
    }
    .main { padding-inline-start: 6rem; padding-block-end: var(--space-12); }
  }
  .page-enter-active, .page-leave-active { transition: opacity var(--dur-fast) var(--ease-ui), transform var(--dur-base) var(--ease-out); }
  .page-enter-from { opacity: 0; transform: translateY(0.5rem); }
  .page-leave-to { opacity: 0; }
}
</style>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'

/** Google Identity Services: o Google devolve um "credential" (ID token) que o
 *  back-end confere em POST login/google/. Sem VITE_GOOGLE_CLIENT_ID o botão só avisa. */
const emit = defineEmits<{ credential: [value: string] }>()
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const slot = ref<HTMLDivElement | null>(null)
const ready = ref(false)
const toast = useToast()

interface GoogleId {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void
  renderButton(el: HTMLElement, o: Record<string, unknown>): void
}
declare global {
  interface Window { google?: { accounts: { id: GoogleId } } }
}

function loadScript(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('gsi'))
    document.head.appendChild(s)
  })
}

onMounted(async () => {
  if (!clientId) return
  try {
    await loadScript()
    const g = window.google!.accounts.id
    g.initialize({ client_id: clientId, callback: (r) => emit('credential', r.credential) })
    if (slot.value) {
      g.renderButton(slot.value, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        locale: 'pt-BR',
        width: Math.min(slot.value.clientWidth || 320, 400),
      })
      ready.value = true
    }
  } catch {
    ready.value = false
  }
})

function notConfigured() {
  toast.info('O login com Google ainda não foi configurado neste ambiente.')
}
</script>

<template>
  <div class="google">
    <div v-show="ready" ref="slot" class="gsi" />
    <button v-if="!ready" type="button" class="fake" @click="notConfigured">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h6a5.1 5.1 0 0 1-2.2 3.4v2.8h3.6c2-1.9 3.2-4.7 3.2-8.2z" />
        <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1a6.4 6.4 0 0 1-6-4.4H2.3v2.9A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M6 14.2a6.6 6.6 0 0 1 0-4.3V7H2.3a11 11 0 0 0 0 10z" />
        <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.3 7L6 9.9a6.4 6.4 0 0 1 6-4.5z" />
      </svg>
      Continuar com Google
    </button>
  </div>
</template>

<style scoped>
@layer components {
  .google { inline-size: 100%; }
  .gsi { display: flex; justify-content: center; min-block-size: var(--touch); }
  .fake {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    inline-size: 100%;
    min-block-size: var(--touch);
    font-weight: 700;
    font-size: var(--text-sm);
    background: var(--color-surface);
    border: var(--line-strong);
    border-radius: var(--radius-full);
  }
  @media (hover: hover) { .fake:hover { background: var(--color-surface-2); } }
}
</style>

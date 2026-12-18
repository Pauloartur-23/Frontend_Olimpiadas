<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/layout/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import TextField from '@/components/ui/TextField.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { authApi } from '@/services/auth'
import { useAuthStore } from '@/stores/auth'
import { initials } from '@/utils'

const auth = useAuthStore()
const router = useRouter()
const toast = useToast()

const name = ref(auth.user?.name ?? '')
const error = ref('')
const saving = ref(false)
const leaving = ref(false)

watch(
  () => auth.user?.name,
  (v) => (name.value = v ?? ''),
)

const changed = computed(() => name.value.trim() !== (auth.user?.name ?? '') && name.value.trim().length > 0)
const since = computed(() =>
  auth.user ? new Date(auth.user.created_at).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : '',
)

async function save() {
  error.value = ''
  if (!name.value.trim()) {
    error.value = 'Escreva como você quer aparecer para os outros.'
    return
  }
  saving.value = true
  try {
    auth.user = await authApi.updateMe({ name: name.value.trim() })
    toast.success('Nome atualizado.')
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : 'Não deu para salvar. Tente de novo.'
  } finally {
    saving.value = false
  }
}

async function logout() {
  leaving.value = true
  await auth.logout()
  router.replace({ name: 'login' })
}
</script>

<template>
  <div class="app-col page">
    <PageHeader title="Perfil" eyebrow="Sua conta" />

    <section v-if="auth.user" class="card id-card" aria-label="Seus dados">
      <span class="avatar" aria-hidden="true">{{ initials(auth.user.name) }}</span>
      <div class="who">
        <p class="name">{{ auth.user.name }}</p>
        <p class="email">{{ auth.user.email }}</p>
        <p class="label since">Jogando desde {{ since }}</p>
      </div>
    </section>

    <form class="card stack" novalidate @submit.prevent="save">
      <h2 class="card-title">Como você aparece</h2>
      <TextField
        v-model="name"
        label="Nome"
        autocomplete="name"
        :maxlength="150"
        hint="É o nome que os outros veem na lista de pessoas da sala."
        :error="error"
      />
      <BaseButton type="submit" variant="ink" :loading="saving" :disabled="!changed">Salvar nome</BaseButton>
    </form>

    <div class="out">
      <BaseButton variant="ghost" icon="logout" :loading="leaving" block @click="logout">Sair da conta</BaseButton>
    </div>
  </div>
</template>

<style scoped>
@layer components {
  .page { display: grid; gap: var(--space-4); align-content: start; padding-block-end: var(--space-12); }
  .card { padding: var(--space-5) var(--space-4); background: var(--color-surface); border: var(--line); border-radius: var(--radius-lg); }
  .id-card {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    border: var(--line-strong);
    box-shadow: var(--shadow-stamp);
  }
  .avatar {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 4rem;
    block-size: 4rem;
    font: 800 1.6rem / 1 var(--font-display);
    color: var(--color-on-accent);
    background: var(--color-accent);
    border-radius: var(--radius-md);
    rotate: -3deg;
  }
  .who { display: grid; gap: var(--space-1); min-inline-size: 0; }
  .name { font: 800 var(--text-lg) / 1.1 var(--font-display); text-transform: uppercase; overflow-wrap: anywhere; }
  .email { font-size: var(--text-sm); color: var(--color-text-muted); overflow-wrap: anywhere; }
  .since { margin-block-start: var(--space-1); font-size: 0.62rem; }
  .card-title { font-weight: 700; font-size: var(--text-md); }
  .out { padding-block-start: var(--space-4); }
}
</style>

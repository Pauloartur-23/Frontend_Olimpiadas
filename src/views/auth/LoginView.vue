<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import GoogleButton from '@/components/auth/GoogleButton.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import TextField from '@/components/ui/TextField.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const layout = ref<InstanceType<typeof AuthLayout>>()
const router = useRouter()
const route = useRoute()
const toast = useToast()
// o destino (ex.: convite de sala) acompanha a troca entre as telas de conta
const nextQ = route.query.next ? { next: route.query.next as string } : {}

// o e-mail vem no estado do histórico, não no endereço (não fica em log nem no histórico visível)
const email = ref((history.state?.email as string) || '')
const password = ref('')
const error = ref('')
const loading = ref(false)

// já entrou, mas a página não carregou (sem internet): entrar de novo tenta outra vez
const PAGE_FAIL = 'Você entrou, mas a página não carregou. Confira a internet e tente de novo.'

async function goNext() {
  await layout.value?.leave((route.query.next as string) || '/')
  router.replace((route.query.next as string) || '/')
}

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    await goNext()
  } catch (e) {
    if (e instanceof ApiError) {
      // senha errada: o texto padrão do servidor é técnico demais
      error.value = e.status === 401 || e.status === 403 ? 'E-mail ou senha incorretos.' : e.message
    } else error.value = auth.isLogged ? PAGE_FAIL : 'Não foi possível entrar agora.'
  } finally {
    loading.value = false
  }
}

async function google(credential: string) {
  try {
    await auth.loginWithGoogle(credential)
    await goNext()
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : auth.isLogged ? PAGE_FAIL : 'O Google não confirmou a entrada.')
  }
}
</script>

<template>
  <AuthLayout ref="layout" eyebrow="Bem-vindo de volta" title="Bora pro jogo" lead="Entre para ver suas salas, a tabela e os placares.">
    <form class="stack" novalidate @submit.prevent="submit">
      <TextField v-model="email" label="E-mail" type="email" inputmode="email" autocomplete="email" required />
      <TextField v-model="password" label="Senha" type="password" autocomplete="current-password" required />
      <div class="row">
        <RouterLink class="link" :to="{ name: 'reset', query: nextQ, state: email ? { email } : {} }">Esqueci minha senha</RouterLink>
      </div>
      <p v-if="error" class="field-error" role="alert">{{ error }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon-end="arrow-right">Entrar</BaseButton>
    </form>
    <div class="or" role="separator"><span class="label">ou</span></div>
    <GoogleButton @credential="google" />
    <template #foot>
      Primeira vez aqui?
      <RouterLink class="link strong" :to="{ name: 'register', query: nextQ }">Criar conta</RouterLink>
    </template>
  </AuthLayout>
</template>

<style scoped>
@layer components {
  .row { display: flex; justify-content: flex-end; margin-block-start: calc(-1 * var(--space-2)); }
  .link { font-size: var(--text-sm); font-weight: 600; color: var(--color-text-muted); }
  .link.strong { color: var(--color-accent-text); font-weight: 800; }
  .or { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--space-3); }
  .or::before, .or::after { content: ""; border-block-start: var(--line); }
}
</style>

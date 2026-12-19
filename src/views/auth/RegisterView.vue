<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import GoogleButton from '@/components/auth/GoogleButton.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CodeInput from '@/components/ui/CodeInput.vue'
import TextField from '@/components/ui/TextField.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { authApi } from '@/services/auth'
import { useAuthStore } from '@/stores/auth'
import StepDots from './StepDots.vue'

const auth = useAuthStore()
const layout = ref<InstanceType<typeof AuthLayout>>()
const router = useRouter()
const route = useRoute()
const toast = useToast()

const step = ref(1)
const email = ref('')
const code = ref('')
const name = ref('')
const password = ref('')
const errors = ref<Record<string, string>>({})
const loading = ref(false)

const titles = ['Crie sua conta', 'Confira seu e-mail', 'Quase lá']
const leads = computed(() => [
  'Com a conta você cria salas e entra nas dos outros pelo código.',
  `Mandamos 6 números para ${email.value}. Vale por 15 minutos.`,
  'Seu nome aparece para quem estiver nas mesmas salas que você.',
])

function fail(e: unknown) {
  if (e instanceof ApiError) {
    const f: Record<string, string> = {}
    for (const [k, v] of Object.entries(e.fields)) f[k] = v[0]
    errors.value = Object.keys(f).length ? f : { form: e.message }
  } else errors.value = { form: 'Algo deu errado. Tente de novo.' }
}

async function run(fn: () => Promise<void>) {
  errors.value = {}
  loading.value = true
  try {
    await fn()
  } catch (e) {
    fail(e)
  } finally {
    loading.value = false
  }
}

const sendEmail = () =>
  run(async () => {
    await authApi.registerRequest(email.value.trim())
    step.value = 2
  })

const checkCode = () =>
  run(async () => {
    await authApi.registerVerify(email.value.trim(), code.value)
    step.value = 3
  })

const finish = () =>
  run(async () => {
    await authApi.registerConfirm(email.value.trim(), code.value, name.value.trim(), password.value)
    await auth.login(email.value, password.value)
    await layout.value?.leave((route.query.next as string) || '/')
    toast.success(`Conta criada. Bem-vindo, ${auth.firstName}!`)
    router.replace((route.query.next as string) || '/')
  })

async function resend() {
  await run(async () => {
    await authApi.registerRequest(email.value.trim())
    toast.info('Enviamos um código novo.')
  })
}

async function google(credential: string) {
  try {
    await auth.loginWithGoogle(credential)
    await layout.value?.leave((route.query.next as string) || '/')
    router.replace((route.query.next as string) || '/')
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'O Google não confirmou a entrada.')
  }
}
</script>

<template>
  <AuthLayout ref="layout" :eyebrow="`Passo ${step} de 3`" :title="titles[step - 1]" :lead="leads[step - 1]">
    <StepDots :step="step" :total="3" />

    <form v-if="step === 1" class="stack" novalidate @submit.prevent="sendEmail">
      <TextField v-model="email" label="E-mail" type="email" inputmode="email" autocomplete="email" :error="errors.email" required />
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon-end="arrow-right">Receber código</BaseButton>
      <div class="or" role="separator"><span class="label">ou</span></div>
      <GoogleButton @credential="google" />
    </form>

    <form v-else-if="step === 2" class="stack" novalidate @submit.prevent="checkCode">
      <CodeInput v-model="code" label="Código do e-mail" :error="errors.code || errors.form" autofocus @complete="checkCode" />
      <BaseButton type="submit" size="lg" block :loading="loading" :disabled="code.length < 6">Confirmar</BaseButton>
      <div class="cluster between">
        <BaseButton variant="quiet" size="sm" icon="arrow-left" @click="step = 1">Trocar e-mail</BaseButton>
        <BaseButton variant="quiet" size="sm" icon="refresh" :disabled="loading" @click="resend">Mandar de novo</BaseButton>
      </div>
    </form>

    <form v-else class="stack" novalidate @submit.prevent="finish">
      <TextField v-model="name" label="Seu nome" autocomplete="name" :error="errors.name" required />
      <TextField
        v-model="password"
        label="Crie uma senha"
        type="password"
        autocomplete="new-password"
        hint="Pelo menos 9 caracteres, sem ser só números."
        :error="errors.password"
        required
      />
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon-end="check">Criar conta</BaseButton>
    </form>

    <template #foot>
      Já tem conta? <RouterLink class="link" :to="{ name: 'login', query: route.query.next ? { next: route.query.next } : {} }">Entrar</RouterLink>
    </template>
  </AuthLayout>
</template>

<style scoped>
@layer components {
  .between { justify-content: space-between; }
  .link { color: var(--color-accent-text); font-weight: 800; }
  .or { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: var(--space-3); }
  .or::before, .or::after { content: ""; border-block-start: var(--line); }
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/components/auth/AuthLayout.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import CodeInput from '@/components/ui/CodeInput.vue'
import TextField from '@/components/ui/TextField.vue'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/services/api'
import { authApi } from '@/services/auth'
import StepDots from './StepDots.vue'

const route = useRoute()
const router = useRouter()
const toast = useToast()

const step = ref(1)
const email = ref((history.state?.email as string) || '')
const code = ref('')
const password = ref('')
const errors = ref<Record<string, string>>({})
const loading = ref(false)

const titles = ['Esqueceu a senha?', 'Confira seu e-mail', 'Senha nova']
const leads = computed(() => [
  'Mandamos um código para o seu e-mail e você escolhe uma senha nova.',
  `Se ${email.value} tiver conta, o código chega em instantes.`,
  'Escolha uma senha que você não usa em outro lugar.',
])

async function run(fn: () => Promise<void>) {
  errors.value = {}
  loading.value = true
  try {
    await fn()
  } catch (e) {
    if (e instanceof ApiError) {
      const f: Record<string, string> = {}
      for (const [k, v] of Object.entries(e.fields)) f[k] = v[0]
      errors.value = Object.keys(f).length ? f : { form: e.message }
    } else errors.value = { form: 'Algo deu errado. Tente de novo.' }
  } finally {
    loading.value = false
  }
}

const send = () =>
  run(async () => {
    await authApi.resetRequest(email.value.trim())
    step.value = 2
  })
const verify = () =>
  run(async () => {
    await authApi.resetVerify(email.value.trim(), code.value)
    step.value = 3
  })
const save = () =>
  run(async () => {
    await authApi.resetConfirm(email.value.trim(), code.value, password.value)
    toast.success('Senha trocada. Entre com a senha nova.')
    router.replace({ name: 'login', query: route.query.next ? { next: route.query.next as string } : {}, state: { email: email.value.trim() } })
  })
</script>

<template>
  <AuthLayout :eyebrow="`Recuperar senha · ${step}/3`" :title="titles[step - 1]" :lead="leads[step - 1]">
    <StepDots :step="step" :total="3" />
    <form v-if="step === 1" class="stack" novalidate @submit.prevent="send">
      <TextField v-model="email" label="E-mail da conta" type="email" inputmode="email" autocomplete="email" :error="errors.email" required />
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon="mail">Mandar código</BaseButton>
    </form>
    <form v-else-if="step === 2" class="stack" novalidate @submit.prevent="verify">
      <CodeInput v-model="code" label="Código do e-mail" :error="errors.code || errors.form" autofocus @complete="verify" />
      <BaseButton type="submit" size="lg" block :loading="loading" :disabled="code.length < 6">Confirmar</BaseButton>
      <BaseButton variant="quiet" size="sm" icon="refresh" :disabled="loading" @click="send">Mandar de novo</BaseButton>
    </form>
    <form v-else class="stack" novalidate @submit.prevent="save">
      <TextField
        v-model="password"
        label="Senha nova"
        type="password"
        autocomplete="new-password"
        hint="Pelo menos 9 caracteres, sem ser só números."
        :error="errors.new_password || errors.password"
        required
      />
      <p v-if="errors.form" class="field-error" role="alert">{{ errors.form }}</p>
      <BaseButton type="submit" size="lg" block :loading="loading" icon-end="check">Salvar senha</BaseButton>
    </form>
    <template #foot>
      Lembrou? <RouterLink class="link" :to="{ name: 'login', query: route.query.next ? { next: route.query.next } : {} }">Voltar para entrar</RouterLink>
    </template>
  </AuthLayout>
</template>

<style scoped>
@layer components {
  .link { color: var(--color-accent-text); font-weight: 800; }
}
</style>

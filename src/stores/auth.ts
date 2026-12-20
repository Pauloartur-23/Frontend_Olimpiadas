import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ApiError } from '@/services/api'
import { resetIntro } from '@/composables/useIntro'
import { authApi } from '@/services/auth'
import type { User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const checked = ref(false)
  const isLogged = computed(() => user.value !== null)
  const firstName = computed(() => user.value?.name.split(' ')[0] ?? '')

  async function load(): Promise<User | null> {
    try {
      user.value = await authApi.me()
    } catch (e) {
      if (!(e instanceof ApiError) || e.status === 401 || e.status === 403) user.value = null
    } finally {
      checked.value = true
    }
    return user.value
  }

  async function ensure(): Promise<User | null> {
    if (!checked.value) await load()
    return user.value
  }

  async function login(email: string, password: string) {
    await authApi.login(email.trim(), password)
    await load()
  }

  async function loginWithGoogle(credential: string) {
    await authApi.google(credential)
    await load()
  }

  async function logout() {
    try {
      await authApi.logout()
    } finally {
      user.value = null
      resetIntro()
    }
  }

  return { user, checked, isLogged, firstName, load, ensure, login, loginWithGoogle, logout }
})

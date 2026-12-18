import type { User } from '@/types'
import { api } from './api'

export const authApi = {
  me: () => api.get<User>('/users/me/'),
  login: (email: string, password: string) => api.post('/login/', { email, password }),
  google: (credential: string) => api.post('/login/google/', { credential }),
  logout: () => api.post('/me/logout/'),
  registerRequest: (email: string) => api.post('/registration/request/', { email }),
  registerVerify: (email: string, code: string) => api.post('/registration/verify/', { email, code }),
  registerConfirm: (email: string, code: string, name: string, password: string) =>
    api.post('/registration/confirm/', { email, code, name, password }),
  resetRequest: (email: string) => api.post('/password-reset/request/', { email }),
  resetVerify: (email: string, code: string) => api.post('/password-reset/verify/', { email, code }),
  resetConfirm: (email: string, code: string, new_password: string) =>
    api.post('/password-reset/confirm/', { email, code, new_password }),
  updateMe: (data: Partial<Pick<User, 'name' | 'bio'>>) => api.patch<User>('/users/me/update/', data),
}

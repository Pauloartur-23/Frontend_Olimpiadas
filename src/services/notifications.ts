import type { AppNotification, Page } from '@/types'
import { api } from './api'

export const notificationsApi = {
  list: () => api.get<Page<AppNotification>>('/notifications/'),
  read: (id: string) => api.post(`/notifications/${id}/read/`),
  readAll: () => api.post('/notifications/read-all/'),
}

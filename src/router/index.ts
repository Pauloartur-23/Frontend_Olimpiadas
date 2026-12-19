import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '@/components/layout/AppShell.vue'
import { useAuthStore } from '@/stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    guest?: boolean
    /** Abre com ou sem login (páginas de teste). */
    public?: boolean
    tab?: 'rooms' | 'join' | 'notifications' | 'profile'
    title?: string
  }
}

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/abertura-teste', name: 'intro-test', component: () => import('@/views/IntroTesteView.vue'), meta: { public: true, title: 'Teste da abertura' } },
    {
      // moldura única das telas de conta: a bola não some ao trocar entre elas
      path: '/conta',
      redirect: '/entrar',
      component: () => import('@/components/auth/AuthShell.vue'),
      meta: { guest: true },
      children: [
        { path: '/entrar', name: 'login', component: () => import('@/views/auth/LoginView.vue'), meta: { title: 'Entrar' } },
        { path: '/criar-conta', name: 'register', component: () => import('@/views/auth/RegisterView.vue'), meta: { title: 'Criar conta' } },
        { path: '/recuperar-senha', name: 'reset', component: () => import('@/views/auth/ResetView.vue'), meta: { title: 'Recuperar senha' } },
      ],
    },
    { path: '/c/:code', redirect: (to) => ({ path: '/entrar-na-sala', query: { code: String(to.params.code) } }) },
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', name: 'rooms', component: () => import('@/views/rooms/RoomsView.vue'), meta: { tab: 'rooms', title: 'Salas' } },
        { path: 'entrar-na-sala', name: 'join', component: () => import('@/views/rooms/JoinView.vue'), meta: { tab: 'join', title: 'Entrar numa sala' } },
        { path: 'salas/nova', name: 'room-new', component: () => import('@/views/rooms/CreateRoomView.vue'), meta: { tab: 'rooms', title: 'Nova sala' } },
        { path: 'salas/:id', name: 'room', component: () => import('@/views/rooms/RoomView.vue'), meta: { tab: 'rooms', title: 'Sala' } },
        { path: 'salas/:id/montar', name: 'room-setup', component: () => import('@/views/rooms/SetupView.vue'), meta: { tab: 'rooms', title: 'Montar campeonato' } },
        { path: 'salas/:id/jogos/:matchId', name: 'match', component: () => import('@/views/rooms/MatchView.vue'), meta: { tab: 'rooms', title: 'Jogo' } },
        { path: 'avisos', name: 'notifications', component: () => import('@/views/NotificationsView.vue'), meta: { tab: 'notifications', title: 'Avisos' } },
        { path: 'perfil', name: 'profile', component: () => import('@/views/ProfileView.vue'), meta: { tab: 'profile', title: 'Perfil' } },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach(async (to) => {
  if (to.meta.public) return true
  const auth = useAuthStore()
  const user = await auth.ensure()
  if (to.meta.guest && user) return (to.query.next as string) || '/'
  if (!to.meta.guest && !user) return { name: 'login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Jogos` : 'Jogos'
})

export default router

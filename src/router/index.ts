import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/sxyz',
    },
    {
      path: '/sxyz',
      name: 'sxyz',
      component: () => import('@/views/Sxyz/index.vue'),
    },
  ],
})

export default router

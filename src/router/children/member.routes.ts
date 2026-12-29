import type { RouteRecordRaw } from 'vue-router'
import { Bell, ChefHat } from 'lucide-vue-next'
import { AuthMember } from '@/shared/enums/role.enum'

export const MemberRoutes: RouteRecordRaw[] = [
  {
    path: 'member/recipes',
    name: 'member-recipes',
    component: () => import('@/pages/member/MemberRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthMember,
      breadcrumb: 'My Recipes',
      navLabel: 'My Recipes (CRUD)',
      navIcon: ChefHat,
      navOrder: 2,
      showInProfileNav: true,
    },
  },
  {
    path: 'recipes/:id/edits',
    name: 'recipe-edit',
    component: () => import('@/pages/member/RecipeEditPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthMember,
      breadcrumb: 'Edit Recipe',
    },
  },
  {
    path: 'member/notifications',
    name: 'member-notifications',
    component: () => import('@/pages/member/MemberNotificationsPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthMember,
      breadcrumb: 'Notifications',
      navLabel: 'Notifications (CRUD)',
      navIcon: Bell,
      navOrder: 3,
      showInProfileNav: true,
    },
  },
]

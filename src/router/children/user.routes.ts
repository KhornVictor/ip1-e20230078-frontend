import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'
import { HelpCircle, MessageSquare, Settings, ShieldCheck, User } from 'lucide-vue-next'
import type { UserRole } from '@/api/types'
import { AuthUserOnly } from '@/shared/enums/role.enum'
import { MemberRoutes } from './member.routes'

export interface ProfileNavItem {
  to: string
  label: string
  icon: Component
  roles?: UserRole[]
  order: number
}

const settingsChildren: RouteRecordRaw[] = [
  { path: '', redirect: '/settings/info' },
  {
    path: 'info',
    name: 'settings-info',
    component: () => import('@/pages/account/PersonalInfoPage.vue'),
    meta: {
      breadcrumb: 'Personal Information',
      navLabel: 'Personal Information',
      navIcon: User,
      navOrder: 1,
      showInProfileNav: true,
    },
  },
  {
    path: 'security',
    name: 'settings-security',
    component: () => import('@/pages/account/PrivacySecurityPage.vue'),
    meta: {
      breadcrumb: 'Privacy & Security',
      navLabel: 'Privacy & Security',
      navIcon: ShieldCheck,
      navOrder: 4,
      showInProfileNav: true,
    },
  },
  {
    path: 'settings',
    name: 'settings-account',
    component: () => import('@/pages/account/AccountSettingsPage.vue'),
    meta: {
      breadcrumb: 'Personal Settings',
      navLabel: 'Personal Settings',
      navIcon: Settings,
      navOrder: 5,
      showInProfileNav: true,
    },
  },
  {
    path: 'feedback',
    name: 'settings-feedback',
    component: () => import('@/pages/account/SupportFeedbackPage.vue'),
    meta: {
      breadcrumb: 'Report & Feedback',
      navLabel: 'Report & Feedback',
      navIcon: MessageSquare,
      navOrder: 6,
      showInProfileNav: true,
    },
  },
  {
    path: 'support',
    name: 'settings-support',
    component: () => import('@/pages/account/SupportFeedbackPage.vue'),
    meta: {
      breadcrumb: 'Help & Support',
      navLabel: 'Help & Support',
      navIcon: HelpCircle,
      navOrder: 7,
      showInProfileNav: true,
    },
  },
]

function toProfileNavItems(routeList: RouteRecordRaw[], basePath = ''): ProfileNavItem[] {
  return routeList.flatMap((route) => {
    if (!route.meta?.showInProfileNav || !route.meta.navIcon) return []
    const fullPath = route.path.startsWith('/')
      ? route.path
      : `${basePath}/${route.path}`.replace(/\/+/g, '/')
    return [
      {
        to: fullPath,
        label: route.meta.navLabel ?? route.meta.breadcrumb ?? route.path,
        icon: route.meta.navIcon,
        roles: route.meta.roles,
        order: route.meta.navOrder ?? Number.MAX_SAFE_INTEGER,
      },
    ]
  })
}

export const profileNavItems: ProfileNavItem[] = [
  ...toProfileNavItems(settingsChildren, '/settings'),
  ...toProfileNavItems(MemberRoutes),
].sort((a, b) => a.order - b.order)

export const UserRoutes: RouteRecordRaw[] = [
  {
    path: 'saved',
    name: 'saved-recipes',
    component: () => import('@/pages/user/SavedRecipesPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthUserOnly,
      breadcrumb: 'Saved Recipes',
    },
  },
  {
    path: 'settings',
    component: () => import('@/pages/account/ProfileLayoutPage.vue'),
    meta: {
      requiresAuth: true,
      roles: AuthUserOnly,
      breadcrumb: 'Settings',
    },
    children: settingsChildren,
  },
]

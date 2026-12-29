import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import type { AdminUserDetail, AdminUserRecord } from '@/api/types'
import { invalidateCache } from '@/hooks/useQueryCache'
import AdminUserDetailsPage from '@/pages/admin/AdminUserDetailsPage.vue'
import { adminApiService } from '@/services/admin.service'

const userId = '11111111-1111-4111-8111-111111111001'

const mockDetail: AdminUserDetail = {
  id: userId,
  email: 'victor.khorn@student.itc.edu.kh',
  name: 'Victor Khorn',
  role: 'MEMBER',
  avatarFileId: '99999999-9999-4999-8999-999999999101',
  avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
  createdAt: '2026-11-28T04:22:39.215Z',
  updatedAt: '2026-12-12T05:38:53.500Z',
  stats: {
    recipeCount: 15,
    publishedRecipeCount: 14,
    hiddenRecipeCount: 1,
    followerCount: 28,
    followingCount: 6,
    reviewCount: 9,
    favoriteCount: 11,
    reportCount: 0,
  },
  recentRecipes: [
    {
      id: '22222222-2222-4222-8222-222222222001',
      title: 'Khmer Fish Amok',
      status: 'PUBLISHED',
      difficulty: 'MEDIUM',
      cookingTimeMinutes: 45,
      imageUrl: null,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
  ],
}

const mockListItem: AdminUserRecord = {
  id: userId,
  email: mockDetail.email,
  name: mockDetail.name,
  role: mockDetail.role,
  avatarUrl: mockDetail.avatarUrl,
  createdAt: mockDetail.createdAt,
  updatedAt: mockDetail.updatedAt,
}

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/user/details', component: AdminUserDetailsPage },
      { path: '/admin/users', component: { template: '<div>User Table</div>' } },
      { path: '/chefs/:id', component: { template: '<div>Public Chef</div>' } },
      { path: '/recipes/:id', component: { template: '<div>Recipe</div>' } },
    ],
  })
  await router.push(path)
  await router.isReady()

  const wrapper = mount(AdminUserDetailsPage, {
    global: {
      plugins: [createPinia(), router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('AdminUserDetailsPage', () => {
  beforeEach(() => {
    invalidateCache()
    vi.restoreAllMocks()
  })

  it('shows picker state when no user id query parameter is provided', async () => {
    vi.spyOn(adminApiService, 'getUserDetail').mockResolvedValue(mockDetail)
    vi.spyOn(adminApiService, 'listUsers').mockResolvedValue({
      items: [mockListItem],
      meta: {
        totalItems: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
        hasPrev: false,
        hasNext: false,
      },
    })

    const { wrapper, router } = await mountAt('/admin/user/details')
    expect(wrapper.text()).toContain('Select a user to manage')
    expect(wrapper.text()).toContain('Victor Khorn')

    const manageBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().trim() === 'Manage')
    await manageBtn!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      `/admin/user/details?id=${userId}`,
    )
  })

  it('loads user details, displays stats & recent recipes, and saves updates via PATCH', async () => {
    const getSpy = vi
      .spyOn(adminApiService, 'getUserDetail')
      .mockResolvedValue(mockDetail)
    const updateSpy = vi
      .spyOn(adminApiService, 'updateUser')
      .mockResolvedValue({
        ...mockDetail,
        name: 'Chef Victor',
        role: 'ADMIN',
      })

    const { wrapper, router } = await mountAt(
      `/admin/user/details?id=${userId}`,
    )

    expect(getSpy).toHaveBeenCalledWith(userId)
    expect(wrapper.text()).toContain('Victor Khorn')
    expect(wrapper.text()).toContain('14 pub · 1 hidden')
    expect(wrapper.text()).toContain('28')
    expect(wrapper.text()).toContain('Khmer Fish Amok')

    await wrapper.get('#admin-user-name').setValue('Chef Victor')
    await wrapper.get('#admin-user-role').setValue('ADMIN')
    await wrapper.get('form').trigger('submit.prevent')
    await flushPromises()

    expect(updateSpy).toHaveBeenCalledWith(userId, {
      name: 'Chef Victor',
      role: 'ADMIN',
    })
    expect(wrapper.text()).toContain('Chef Victor')

    const inspectBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Inspect Public Profile'))
    await inspectBtn!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(`/chefs/${userId}`)
  })
})

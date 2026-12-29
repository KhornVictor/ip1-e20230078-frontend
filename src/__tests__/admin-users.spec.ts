import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import type { AdminUserRecord, PaginatedData } from '@/api/types'
import { invalidateCache } from '@/hooks/useQueryCache'
import AdminUsersPage from '@/pages/admin/AdminUsersPage.vue'
import { adminApiService } from '@/services/admin.service'

const mockUsers: AdminUserRecord[] = [
  {
    id: '11111111-1111-4111-8111-111111111001',
    email: 'victor.khorn@student.itc.edu.kh',
    name: 'Victor Khorn',
    role: 'MEMBER',
    avatarFileId: '99999999-9999-4999-8999-999999999101',
    avatarUrl: '/api/v1/file/users/seed-user-001.jpg',
    recipeCount: 14,
    followerCount: 28,
    createdAt: '2026-11-28T04:22:39.215Z',
    updatedAt: '2026-12-12T05:38:53.500Z',
  },
]

function makeResponse(page = 1, totalItems = 45): PaginatedData<AdminUserRecord> {
  return {
    items: mockUsers,
    meta: {
      totalItems,
      page,
      limit: 30,
      totalPages: Math.max(1, Math.ceil(totalItems / 30)),
      hasPrev: page > 1,
      hasNext: page < Math.ceil(totalItems / 30),
    },
  }
}

async function mountPage() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/users', component: AdminUsersPage },
      {
        path: '/admin/user/details',
        component: { template: '<div>Admin User Details</div>' },
      },
      { path: '/chefs/:id', component: { template: '<div>Chef Profile</div>' } },
    ],
  })
  await router.push('/admin/users')
  await router.isReady()

  const wrapper = mount(AdminUsersPage, {
    global: {
      plugins: [createPinia(), router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('AdminUsersPage', () => {
  beforeEach(() => {
    invalidateCache()
    vi.restoreAllMocks()
  })

  it('loads 30 users per page and displays recipe count, follower count, and actions', async () => {
    const listSpy = vi
      .spyOn(adminApiService, 'listUsers')
      .mockResolvedValue(makeResponse(1, 45))

    const { wrapper, router } = await mountPage()

    expect(listSpy).toHaveBeenCalledWith({
      q: undefined,
      role: undefined,
      page: 1,
      limit: 30,
    })

    const text = wrapper.text()
    expect(text).toContain('Victor Khorn')
    expect(text).toContain('Recipes')
    expect(text).toContain('Followers')
    expect(text).toContain('Actions')
    expect(text).toContain('14')
    expect(text).toContain('28')
    expect(text).toContain('Prev')
    expect(text).toContain('Next')

    await wrapper
      .get('button[aria-label="Manage details for Victor Khorn"]')
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/admin/user/details?id=11111111-1111-4111-8111-111111111001',
    )

    await wrapper
      .get('button[aria-label="Inspect public profile for Victor Khorn"]')
      .trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe(
      '/chefs/11111111-1111-4111-8111-111111111001',
    )
  })

  it('filters by role and search query, resets filters, and paginates with limit 30', async () => {
    const listSpy = vi
      .spyOn(adminApiService, 'listUsers')
      .mockImplementation(async (params) => makeResponse(params?.page ?? 1, 45))

    const { wrapper } = await mountPage()

    await wrapper.get('input[aria-label="Search users"]').setValue('victor')
    await wrapper.get('select[aria-label="Filter by role"]').setValue('MEMBER')
    await flushPromises()

    expect(listSpy).toHaveBeenLastCalledWith({
      q: 'victor',
      role: 'MEMBER',
      page: 1,
      limit: 30,
    })

    const nextBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().trim() === 'Next')
    expect(nextBtn).toBeDefined()
    await nextBtn!.trigger('click')
    await flushPromises()

    expect(listSpy).toHaveBeenLastCalledWith({
      q: 'victor',
      role: 'MEMBER',
      page: 2,
      limit: 30,
    })

    const resetBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Reset'))
    expect(resetBtn).toBeDefined()
    await resetBtn!.trigger('click')
    await flushPromises()

    expect(listSpy).toHaveBeenLastCalledWith({
      q: undefined,
      role: undefined,
      page: 1,
      limit: 30,
    })
  })
})

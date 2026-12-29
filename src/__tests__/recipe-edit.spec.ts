import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import type { CleanRecipeView } from '@/api/types'
import { invalidateCache } from '@/hooks/useQueryCache'
import RecipeEditPage from '@/pages/member/RecipeEditPage.vue'
import { adminApiService } from '@/services/admin.service'
import { memberApiService } from '@/services/member.service'
import { publicApiService } from '@/services/public.service'
import { useAuthStore } from '@/stores/auth'

const recipeId = '44444444-4444-4444-8444-444444440040'
const authorId = '11111111-1111-4111-8111-111111111001'

const mockRecipe: CleanRecipeView = {
  id: recipeId,
  title: 'Original Fish Amok',
  description: 'Steamed Khmer curry',
  cookingTimeMinutes: 40,
  difficulty: 'MEDIUM',
  imageUrl: '/api/v1/file/food/amok.jpg',
  status: 'PUBLISHED',
  categoryId: 'cat-1',
  authorId,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  author: { id: authorId, name: 'Victor Khorn', role: 'MEMBER' },
  category: { id: 'cat-1', name: 'Khmer Classics', description: null },
  tags: [{ id: 'tag-1', name: 'Khmer' }],
  ingredients: [{ id: 'ing-1', name: 'Fish fillet', quantity: 500, unit: 'g' }],
  steps: [{ id: 'step-1', stepNumber: 1, instruction: 'Mix kroeung paste.' }],
  averageRating: 4.8,
  reviewCount: 5,
  favoriteCount: 12,
  isFavorited: false,
}

async function mountEditor(role: 'MEMBER' | 'ADMIN', userId = authorId) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const authStore = useAuthStore()
  authStore.setSession('token', {
    id: userId,
    name: 'Test User',
    email: 'test@itc.edu.kh',
    role,
  })

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/recipes/:id/edits', component: RecipeEditPage },
      { path: '/recipes/:id', component: { template: '<div>Recipe Detail</div>' } },
      { path: '/member/recipes', component: { template: '<div>My Recipes</div>' } },
      { path: '/explore', component: { template: '<div>Explore</div>' } },
    ],
  })
  await router.push(`/recipes/${recipeId}/edits`)
  await router.isReady()

  const wrapper = mount(RecipeEditPage, {
    global: {
      plugins: [pinia, router],
    },
  })
  await flushPromises()
  return { wrapper, router }
}

describe('RecipeEditPage', () => {
  beforeEach(() => {
    invalidateCache()
    vi.restoreAllMocks()
    vi.spyOn(publicApiService, 'listCategories').mockResolvedValue([
      { id: 'cat-1', name: 'Khmer Classics', description: null },
    ])
    vi.spyOn(publicApiService, 'listTags').mockResolvedValue([
      { id: 'tag-1', name: 'Khmer' },
      { id: 'tag-2', name: 'Spicy' },
    ])
    vi.spyOn(publicApiService, 'getRecipeReviews').mockResolvedValue({
      items: [],
      reviews: [],
      averageRating: 4.8,
      reviewCount: 5,
      commentCount: 0,
    })
  })

  it('allows the owning MEMBER to update a recipe and returns to recipe detail', async () => {
    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(mockRecipe)
    const updateSpy = vi
      .spyOn(memberApiService, 'updateRecipe')
      .mockResolvedValue({ ...mockRecipe, title: 'Updated Fish Amok' })

    const { wrapper, router } = await mountEditor('MEMBER', authorId)

    expect((wrapper.get('#recipe-title').element as HTMLInputElement).value).toBe(
      'Original Fish Amok',
    )

    await wrapper.get('#recipe-title').setValue('Updated Fish Amok')
    await wrapper.get('form').trigger('submit.prevent')
    await flushPromises()

    expect(updateSpy).toHaveBeenCalledWith(
      recipeId,
      expect.objectContaining({
        title: 'Updated Fish Amok',
        categoryId: 'cat-1',
        difficulty: 'MEDIUM',
        cookingTimeMinutes: 40,
      }),
    )
    expect(router.currentRoute.value.fullPath).toBe(`/recipes/${recipeId}`)
  })

  it('allows ADMIN to edit via admin endpoint and toggle recipe visibility', async () => {
    vi.spyOn(adminApiService, 'getRecipe').mockResolvedValue(mockRecipe)
    const updateSpy = vi
      .spyOn(adminApiService, 'updateRecipe')
      .mockResolvedValue({ ...mockRecipe, title: 'Admin Edited Amok' })
    const statusSpy = vi
      .spyOn(adminApiService, 'updateRecipeStatus')
      .mockResolvedValue({ ...mockRecipe, status: 'HIDDEN' })

    const { wrapper, router } = await mountEditor('ADMIN', 'admin-user-id')

    const hideBtn = wrapper
      .findAll('button')
      .find((btn) => btn.text().includes('Hide'))
    expect(hideBtn).toBeDefined()
    await hideBtn!.trigger('click')
    await flushPromises()
    expect(statusSpy).toHaveBeenCalledWith(recipeId, 'HIDDEN')

    await wrapper.get('#recipe-title').setValue('Admin Edited Amok')
    await wrapper.get('form').trigger('submit.prevent')
    await flushPromises()
    expect(updateSpy).toHaveBeenCalledWith(
      recipeId,
      expect.objectContaining({ title: 'Admin Edited Amok' }),
    )
    expect(router.currentRoute.value.fullPath).toBe(`/recipes/${recipeId}`)
  })

  it('blocks a non-owner MEMBER from editing another chef recipe', async () => {
    vi.spyOn(publicApiService, 'getRecipe').mockResolvedValue(mockRecipe)

    const { wrapper } = await mountEditor('MEMBER', 'other-member-id')

    expect(wrapper.text()).toContain('You cannot edit this recipe')
    expect(wrapper.find('form').exists()).toBe(false)
  })
})

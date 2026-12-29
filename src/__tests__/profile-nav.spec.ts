import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { routes } from '@/router'
import { userApiService } from '@/services/user.service'
import { useAuthStore } from '@/stores/auth'

describe('ProfileLayoutPage route-derived navigation', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  it('hides MEMBER/ADMIN items for USER role and preserves settings navigation', async () => {
    const authStore = useAuthStore()
    authStore.setSession('user-token', {
      id: 'u-1',
      name: 'Nary',
      email: 'nary@cookshare.itc.kh',
      role: 'USER',
    })
    vi.spyOn(userApiService, 'getProfile').mockResolvedValue({ ...authStore.user! })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/settings/info')
    await testRouter.isReady()
    const pushSpy = vi.spyOn(testRouter, 'push')

    const wrapper = mount(RouterView, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Nary')
    expect(wrapper.text()).toContain('User Account')

    const tabs = wrapper.findAll('nav[aria-label="Account settings tabs"] button')
    const labels = tabs.map((btn) => btn.text().trim())
    expect(labels).toEqual([
      'Personal Information',
      'Privacy & Security',
      'Personal Settings',
      'Report & Feedback',
      'Help & Support',
    ])
    expect(tabs[0]!.attributes('aria-current')).toBe('page')

    const settingsBtn = tabs.find((btn) => btn.text().includes('Personal Settings'))!
    await settingsBtn.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/settings/settings')

    wrapper.unmount()
  })

  it('shows all 7 items in order for MEMBER role and links to public profile', async () => {
    const authStore = useAuthStore()
    authStore.setSession('member-token', {
      id: 'm-1',
      name: 'Chef Sokha',
      email: 'sokha@cookshare.itc.kh',
      role: 'MEMBER',
    })
    vi.spyOn(userApiService, 'getProfile').mockResolvedValue({ ...authStore.user! })

    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes,
    })
    await testRouter.push('/settings/info')
    await testRouter.isReady()
    const pushSpy = vi.spyOn(testRouter, 'push')

    const wrapper = mount(RouterView, {
      global: { plugins: [testRouter] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Member Account')

    const emailLink = wrapper
      .findAll('header button')
      .find((btn) => btn.text().includes('sokha@cookshare.itc.kh'))!
    await emailLink.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/chefs/m-1')

    const tabs = wrapper.findAll('nav[aria-label="Account settings tabs"] button')
    const labels = tabs.map((btn) => btn.text().trim())
    expect(labels).toEqual([
      'Personal Information',
      'My Recipes (CRUD)',
      'Notifications (CRUD)',
      'Privacy & Security',
      'Personal Settings',
      'Report & Feedback',
      'Help & Support',
    ])

    const recipesBtn = tabs.find((btn) => btn.text().includes('My Recipes (CRUD)'))!
    await recipesBtn.trigger('click')
    expect(pushSpy).toHaveBeenCalledWith('/member/recipes')

    wrapper.unmount()
  })
})

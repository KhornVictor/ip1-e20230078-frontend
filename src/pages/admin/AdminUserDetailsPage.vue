<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChefHat,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-vue-next'
import type {
  AdminUpdateUserPayload,
  AdminUserDetail,
  AdminUserRecord,
  UserRole,
} from '@/api/types'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { resolveMediaUrl } from '@/services/urls'
import { extractApiErrorMessage } from '@/services/unwrap'

const route = useRoute()
const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const selectedUserId = computed(() =>
  typeof route.query.id === 'string' ? route.query.id.trim() : '',
)

const userDetail = ref<AdminUserDetail | null>(null)
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')
const idCopied = ref(false)

const pickerQuery = ref('')
const pickerUsers = ref<AdminUserRecord[]>([])
const pickerLoading = ref(false)

const form = reactive<{
  name: string
  email: string
  role: UserRole
  avatarUrl: string
}>({
  name: '',
  email: '',
  role: 'USER',
  avatarUrl: '',
})

function syncFormFromDetail(detail: AdminUserDetail) {
  form.name = detail.name
  form.email = detail.email
  form.role = detail.role
  form.avatarUrl = detail.avatarUrl ?? ''
}

const isDirty = computed(() => {
  const detail = userDetail.value
  if (!detail) return false
  return (
    form.name.trim() !== detail.name ||
    form.email.trim().toLowerCase() !== detail.email.toLowerCase() ||
    form.role !== detail.role ||
    form.avatarUrl.trim() !== (detail.avatarUrl ?? '')
  )
})

const roleBadgeClass = computed(() => {
  const role = userDetail.value?.role
  if (role === 'ADMIN') return 'bg-destructive/15 text-destructive border-destructive/30'
  if (role === 'MEMBER') return 'bg-primary/15 text-primary border-primary/30'
  return 'bg-muted text-muted-foreground border-border'
})

function formatDate(iso?: string): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10)
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

async function loadUserDetail(userId: string, force = false) {
  if (!userId) {
    userDetail.value = null
    loadError.value = ''
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const detail = await adminRequests.getUserDetail(userId, force)
    userDetail.value = detail
    syncFormFromDetail(detail)
  } catch (error) {
    userDetail.value = null
    loadError.value = extractApiErrorMessage(error, 'Failed to load user details.')
  } finally {
    loading.value = false
  }
}

async function searchUsersForPicker() {
  pickerLoading.value = true
  try {
    const res = await adminRequests.listUsers(
      { q: pickerQuery.value.trim() || undefined, page: 1, limit: 10 },
      true,
    )
    pickerUsers.value = res.items
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to search users.'))
  } finally {
    pickerLoading.value = false
  }
}

function openUser(userId: string) {
  void router.push({ path: '/admin/user/details', query: { id: userId } })
}

function clearAvatar() {
  form.avatarUrl = ''
}

function resetForm() {
  if (userDetail.value) {
    syncFormFromDetail(userDetail.value)
  }
}

async function saveChanges() {
  const detail = userDetail.value
  if (!detail || !isDirty.value) return

  const cleanedName = form.name.trim()
  const cleanedEmail = form.email.trim().toLowerCase()
  const cleanedAvatar = form.avatarUrl.trim()

  if (!cleanedName) {
    notifyClientError('Display name is required.')
    return
  }
  if (!cleanedEmail) {
    notifyClientError('Email address is required.')
    return
  }

  const payload: AdminUpdateUserPayload = {}
  if (cleanedName !== detail.name) payload.name = cleanedName
  if (cleanedEmail !== detail.email.toLowerCase()) payload.email = cleanedEmail
  if (form.role !== detail.role) payload.role = form.role
  if (cleanedAvatar !== (detail.avatarUrl ?? '')) {
    payload.avatarUrl = cleanedAvatar || null
  }

  saving.value = true
  try {
    const updated = await adminRequests.updateUser(detail.id, payload)
    userDetail.value = updated
    syncFormFromDetail(updated)
    notifySuccess('User information updated.')
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to update user information.'))
  } finally {
    saving.value = false
  }
}

async function copyUserId() {
  if (!userDetail.value) return
  try {
    await navigator.clipboard.writeText(userDetail.value.id)
    idCopied.value = true
    notifySuccess('User ID copied to clipboard.')
    window.setTimeout(() => {
      idCopied.value = false
    }, 1500)
  } catch {
    notifyClientError('Could not copy user ID to clipboard.')
  }
}

watch(
  selectedUserId,
  (id) => {
    if (id) {
      void loadUserDetail(id)
    } else {
      userDetail.value = null
      loadError.value = ''
      void searchUsersForPicker()
    }
  },
  { immediate: true },
)
</script>

<template>
  <section class="mx-auto max-w-6xl px-4 sm:px-6 py-6 space-y-6">
    <!-- Top action bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <AppButton size="sm" variant="outline" @click="router.push('/admin/users')">
          <ArrowLeft class="w-3.5 h-3.5" />
          Back to User Table
        </AppButton>
        <span class="text-xs text-muted-foreground hidden sm:inline">
          Admin User Management
        </span>
      </div>

      <div v-if="userDetail" class="flex items-center gap-2">
        <AppButton
          size="sm"
          variant="outline"
          @click="router.push(`/chefs/${userDetail.id}`)"
        >
          <ExternalLink class="w-3.5 h-3.5" />
          Inspect Public Profile
        </AppButton>
        <AppButton
          size="sm"
          variant="ghost"
          :disabled="loading"
          aria-label="Refresh user details"
          @click="loadUserDetail(userDetail.id, true)"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': loading }" />
        </AppButton>
      </div>
    </div>

    <!-- No user ID selected: Picker state -->
    <div
      v-if="!selectedUserId"
      class="rounded-2xl border border-border bg-card p-6 space-y-5"
    >
      <div class="space-y-1">
        <h1 class="text-lg font-bold text-foreground">Select a user to manage</h1>
        <p class="text-xs text-muted-foreground">
          Choose an account below or open this page from the User Table to view and update user information.
        </p>
      </div>

      <form @submit.prevent="searchUsersForPicker" class="flex flex-wrap items-center gap-2 max-w-md">
        <div class="relative flex-1 min-w-52">
          <Search class="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="pickerQuery"
            type="search"
            placeholder="Search by name or email..."
            aria-label="Search users to manage"
            class="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
          />
        </div>
        <AppButton type="submit" size="sm" variant="primary" :disabled="pickerLoading">
          Search
        </AppButton>
      </form>

      <div v-if="pickerLoading" class="py-6 text-center text-xs text-muted-foreground">
        Loading users...
      </div>
      <div v-else-if="pickerUsers.length === 0" class="py-6 text-center text-xs text-muted-foreground">
        No matching users found.
      </div>
      <ul v-else class="divide-y divide-border rounded-xl border border-border overflow-hidden">
        <li
          v-for="item in pickerUsers"
          :key="item.id"
          class="flex items-center justify-between gap-3 px-4 py-3 bg-card hover:bg-muted/40 transition-colors"
        >
          <div class="flex items-center gap-3 min-w-0">
            <UserAvatar :src="item.avatarUrl" :name="item.name" size="sm" />
            <div class="min-w-0">
              <p class="text-sm font-medium text-foreground truncate">{{ item.name }}</p>
              <p class="text-xs text-muted-foreground truncate">{{ item.email }}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground">
              {{ item.role }}
            </span>
            <AppButton size="sm" variant="primary" @click="openUser(item.id)">
              Manage
            </AppButton>
          </div>
        </li>
      </ul>
    </div>

    <!-- Loading state -->
    <div
      v-else-if="loading && !userDetail"
      class="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground"
    >
      Loading user details...
    </div>

    <!-- Error state -->
    <div
      v-else-if="loadError"
      class="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3"
    >
      <h1 class="text-base font-bold text-destructive">Unable to load user details</h1>
      <p class="text-xs text-muted-foreground">{{ loadError }}</p>
      <div class="flex items-center gap-2">
        <AppButton size="sm" variant="outline" @click="loadUserDetail(selectedUserId, true)">
          Try Again
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="router.push('/admin/users')">
          Go to User Table
        </AppButton>
      </div>
    </div>

    <!-- Main detail & management content -->
    <template v-else-if="userDetail">
      <!-- Header summary card -->
      <div class="rounded-2xl border border-border bg-card p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <UserAvatar
          :src="form.avatarUrl.trim() || userDetail.avatarUrl"
          :name="form.name.trim() || userDetail.name"
          size="xl"
          class="shrink-0 ring-2 ring-border"
        />

        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-xl font-bold text-foreground truncate">{{ userDetail.name }}</h1>
            <span
              :class="roleBadgeClass"
              class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold tracking-wide"
            >
              <Shield class="w-3 h-3" />
              {{ userDetail.role }}
            </span>
          </div>
          <p class="text-sm text-muted-foreground truncate">{{ userDetail.email }}</p>

          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground pt-1">
            <button
              type="button"
              @click="copyUserId"
              class="inline-flex items-center gap-1 font-mono text-[11px] hover:text-foreground transition-colors cursor-pointer"
              title="Copy user UUID"
            >
              <Check v-if="idCopied" class="w-3.5 h-3.5 text-primary" />
              <Copy v-else class="w-3.5 h-3.5" />
              <span>{{ userDetail.id }}</span>
            </button>
            <span>Joined {{ formatDate(userDetail.createdAt) }}</span>
            <span>Updated {{ formatDate(userDetail.updatedAt) }}</span>
          </div>
        </div>
      </div>

      <!-- Activity stats grid -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ChefHat class="w-3.5 h-3.5" />
            <span>Recipes</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.recipeCount.toLocaleString() }}
          </p>
          <p class="text-[11px] text-muted-foreground tabular-nums">
            {{ userDetail.stats.publishedRecipeCount }} pub · {{ userDetail.stats.hiddenRecipeCount }} hidden
          </p>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users class="w-3.5 h-3.5" />
            <span>Followers</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.followerCount.toLocaleString() }}
          </p>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <UserCheck class="w-3.5 h-3.5" />
            <span>Following</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.followingCount.toLocaleString() }}
          </p>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessageSquare class="w-3.5 h-3.5" />
            <span>Reviews</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.reviewCount.toLocaleString() }}
          </p>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Bookmark class="w-3.5 h-3.5" />
            <span>Saved</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.favoriteCount.toLocaleString() }}
          </p>
        </div>

        <div class="rounded-xl border border-border bg-card p-4 space-y-1">
          <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Flag class="w-3.5 h-3.5" />
            <span>Reports</span>
          </div>
          <p class="text-xl font-bold tabular-nums text-foreground">
            {{ userDetail.stats.reportCount.toLocaleString() }}
          </p>
        </div>
      </div>

      <!-- Management form + Recent recipes -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          @submit.prevent="saveChanges"
          class="lg:col-span-5 rounded-2xl border border-border bg-card p-6 space-y-4"
        >
          <div class="space-y-1">
            <h2 class="text-sm font-bold text-foreground">Manage User Information</h2>
            <p class="text-xs text-muted-foreground">
              Update account details via <code class="text-[11px] bg-muted px-1 py-0.5 rounded">PATCH /api/v1/admin/users/:id</code>
            </p>
          </div>

          <div class="space-y-1.5">
            <label for="admin-user-name" class="block text-xs font-medium text-foreground">
              Display Name
            </label>
            <input
              id="admin-user-name"
              v-model="form.name"
              type="text"
              maxlength="120"
              required
              class="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div class="space-y-1.5">
            <label for="admin-user-email" class="block text-xs font-medium text-foreground">
              Email Address
            </label>
            <input
              id="admin-user-email"
              v-model="form.email"
              type="email"
              maxlength="255"
              required
              class="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div class="space-y-1.5">
            <label for="admin-user-role" class="block text-xs font-medium text-foreground">
              Account Role
            </label>
            <select
              id="admin-user-role"
              v-model="form.role"
              class="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-foreground cursor-pointer focus:outline-none focus:border-primary"
            >
              <option value="USER">USER</option>
              <option value="MEMBER">MEMBER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label for="admin-user-avatar" class="block text-xs font-medium text-foreground">
                Avatar URL
              </label>
              <button
                v-if="form.avatarUrl"
                type="button"
                @click="clearAvatar"
                class="text-[11px] font-medium text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
              >
                Clear avatar
              </button>
            </div>
            <input
              id="admin-user-avatar"
              v-model="form.avatarUrl"
              type="text"
              maxlength="500"
              placeholder="/api/v1/file/users/... or https://..."
              class="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div class="flex items-center justify-end gap-2 pt-2">
            <AppButton
              type="button"
              size="sm"
              variant="outline"
              :disabled="!isDirty || saving"
              @click="resetForm"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              Reset
            </AppButton>
            <AppButton
              type="submit"
              size="sm"
              variant="primary"
              :disabled="!isDirty || saving"
            >
              <Save class="w-3.5 h-3.5" />
              {{ saving ? 'Saving...' : 'Save Changes' }}
            </AppButton>
          </div>
        </form>

        <div class="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold text-foreground">Recent Recipes</h2>
              <p class="text-xs text-muted-foreground">
                Latest authored recipes including hidden moderation entries.
              </p>
            </div>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ userDetail.recentRecipes.length }} shown
            </span>
          </div>

          <div
            v-if="userDetail.recentRecipes.length === 0"
            class="py-10 text-center text-xs text-muted-foreground rounded-xl border border-dashed border-border"
          >
            This user has not published any recipes yet.
          </div>

          <div v-else class="divide-y divide-border rounded-xl border border-border overflow-hidden">
            <button
              v-for="recipe in userDetail.recentRecipes"
              :key="recipe.id"
              type="button"
              @click="router.push(`/recipes/${recipe.id}`)"
              class="w-full flex items-center gap-3 p-3 bg-card hover:bg-muted/40 text-left transition-colors cursor-pointer"
            >
              <div class="w-16 aspect-16/10 rounded-lg bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  v-if="resolveMediaUrl(recipe.imageUrl)"
                  :src="resolveMediaUrl(recipe.imageUrl) ?? ''"
                  :alt="recipe.title"
                  class="w-full h-full object-cover"
                />
                <Utensils v-else class="w-4 h-4 text-muted-foreground/60" />
              </div>

              <div class="min-w-0 flex-1 space-y-0.5">
                <p class="text-sm font-semibold text-foreground truncate">{{ recipe.title }}</p>
                <div class="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span class="inline-flex items-center gap-1">
                    <Clock class="w-3 h-3" />
                    {{ recipe.cookingTimeMinutes }}m
                  </span>
                  <span>·</span>
                  <span>{{ recipe.difficulty }}</span>
                  <span>·</span>
                  <span>{{ formatDate(recipe.createdAt) }}</span>
                </div>
              </div>

              <span
                :class="
                  recipe.status === 'HIDDEN'
                    ? 'bg-destructive/15 text-destructive'
                    : 'bg-secondary text-secondary-foreground'
                "
                class="px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0"
              >
                {{ recipe.status }}
              </span>
            </button>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

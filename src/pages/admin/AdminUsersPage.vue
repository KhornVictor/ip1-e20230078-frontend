<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Check, Copy, ExternalLink, RotateCcw, Search, UserCog } from 'lucide-vue-next'
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import type { AdminUserRecord, PaginationMeta, UserRole } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import DataTable, { type TableColumn } from '@/components/ui/table/DataTable.vue'
import { useNotification } from '@/composables/useNotification'
import { adminRequests } from '@/requests/admin.requests'
import { extractApiErrorMessage } from '@/services/unwrap'

const PAGE_SIZE = 30

const router = useRouter()
const { notifyClientError, notifySuccess } = useNotification()

const users = ref<AdminUserRecord[]>([])
const search = ref('')
const roleFilter = ref<'' | UserRole>('')
const page = ref(1)
const loading = ref(false)
const updatingUserId = ref<string | null>(null)
const copiedUserId = ref<string | null>(null)
const meta = ref<PaginationMeta>({
  totalItems: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 1,
  hasPrev: false,
  hasNext: false,
})

const hasActiveFilters = computed(
  () => search.value.trim().length > 0 || roleFilter.value !== '',
)

const columns: TableColumn[] = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'role', label: 'Role' },
  { key: 'recipeCount', label: 'Recipes', align: 'right' },
  { key: 'followerCount', label: 'Followers', align: 'right' },
  { key: 'createdAt', label: 'Joined' },
  { key: 'actions', label: 'Actions', align: 'right' },
]

function formatCount(value: unknown): string {
  const num = Number(value ?? 0)
  return Number.isFinite(num) ? num.toLocaleString() : '0'
}

async function loadUsers(force = false) {
  loading.value = true
  try {
    const res = await adminRequests.listUsers(
      {
        q: search.value.trim() || undefined,
        role: roleFilter.value || undefined,
        page: page.value,
        limit: PAGE_SIZE,
      },
      force,
    )
    users.value = res.items
    meta.value = res.meta
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to fetch users.'))
  } finally {
    loading.value = false
  }
}

async function applyFilters() {
  page.value = 1
  await loadUsers(true)
}

async function resetFilters() {
  search.value = ''
  roleFilter.value = ''
  page.value = 1
  await loadUsers(true)
}

async function handlePageChange(nextPage: number) {
  page.value = nextPage
  await loadUsers()
}

async function handleRoleChange(userId: string, nextRole: UserRole) {
  updatingUserId.value = userId
  try {
    await adminRequests.changeUserRole(userId, nextRole)
    notifySuccess(`Updated user role to ${nextRole}.`)
    await loadUsers(true)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error))
  } finally {
    updatingUserId.value = null
  }
}

function manageUserDetails(userId: string) {
  void router.push({ path: '/admin/user/details', query: { id: userId } })
}

function inspectPublicProfile(userId: string) {
  void router.push(`/chefs/${userId}`)
}

async function copyEmail(userId: string, email: string) {
  try {
    await navigator.clipboard.writeText(email)
    copiedUserId.value = userId
    notifySuccess('Email copied to clipboard.')
    window.setTimeout(() => {
      if (copiedUserId.value === userId) {
        copiedUserId.value = null
      }
    }, 1500)
  } catch {
    notifyClientError('Could not copy email to clipboard.')
  }
}

onMounted(() => {
  void loadUsers()
})
</script>

<template>
  <section class="space-y-4">
    <DataTable
      :columns="columns"
      :rows="users as unknown as Record<string, unknown>[]"
      :loading="loading"
      :pagination="meta"
      empty-text="No users match your current filters."
      @page-change="handlePageChange"
    >
      <template #toolbar>
        <form @submit.prevent="applyFilters" class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="search"
              type="search"
              placeholder="Search users by name or email..."
              aria-label="Search users"
              class="w-60 sm:w-64 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-input bg-card text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <select
            v-model="roleFilter"
            aria-label="Filter by role"
            @change="applyFilters"
            class="px-2.5 py-1.5 text-xs rounded-lg border border-input bg-card text-foreground cursor-pointer focus:outline-none focus:border-primary"
          >
            <option value="">All Roles</option>
            <option value="USER">USER</option>
            <option value="MEMBER">MEMBER</option>
            <option value="ADMIN">ADMIN</option>
          </select>

          <AppButton type="submit" size="sm" variant="primary" :disabled="loading">
            Search
          </AppButton>

          <AppButton
            v-if="hasActiveFilters"
            type="button"
            size="sm"
            variant="outline"
            :disabled="loading"
            @click="resetFilters"
          >
            <RotateCcw class="w-3.5 h-3.5" />
            Reset
          </AppButton>
        </form>
      </template>

      <template #cell="{ row, colKey }">
        <template v-if="colKey === 'name'">
          <div class="flex items-center gap-2.5 min-w-0">
            <UserAvatar
              :src="typeof row.avatarUrl === 'string' ? row.avatarUrl : null"
              :name="String(row.name ?? 'User')"
              size="sm"
            />
            <span class="font-medium text-foreground truncate">{{ row.name }}</span>
          </div>
        </template>
        <template v-else-if="colKey === 'role'">
          <select
            :value="String(row.role)"
            :disabled="updatingUserId === String(row.id)"
            :aria-label="`Role for ${String(row.name ?? 'user')}`"
            @change="handleRoleChange(String(row.id), ($event.target as HTMLSelectElement).value as UserRole)"
            class="px-2 py-1 text-xs rounded-lg border border-input bg-background cursor-pointer disabled:opacity-50"
          >
            <option value="USER">USER</option>
            <option value="MEMBER">MEMBER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </template>
        <template v-else-if="colKey === 'recipeCount'">
          <span class="font-medium tabular-nums text-foreground">
            {{ formatCount(row.recipeCount) }}
          </span>
        </template>
        <template v-else-if="colKey === 'followerCount'">
          <span class="font-medium tabular-nums text-foreground">
            {{ formatCount(row.followerCount) }}
          </span>
        </template>
        <template v-else-if="colKey === 'createdAt'">
          <span class="whitespace-nowrap tabular-nums">
            {{ String(row.createdAt ?? '').slice(0, 10) }}
          </span>
        </template>
        <template v-else>
          {{ row[colKey] }}
        </template>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
          <AppButton
            size="sm"
            variant="primary"
            :title="`Manage ${String(row.name ?? 'user')} details`"
            :aria-label="`Manage details for ${String(row.name ?? 'user')}`"
            @click="manageUserDetails(String(row.id))"
          >
            <UserCog class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Details</span>
          </AppButton>
          <AppButton
            size="sm"
            variant="outline"
            :title="`Inspect ${String(row.name ?? 'user')}'s public profile`"
            :aria-label="`Inspect public profile for ${String(row.name ?? 'user')}`"
            @click="inspectPublicProfile(String(row.id))"
          >
            <ExternalLink class="w-3.5 h-3.5" />
          </AppButton>
          <AppButton
            size="sm"
            variant="ghost"
            :title="`Copy email for ${String(row.name ?? 'user')}`"
            :aria-label="`Copy email for ${String(row.name ?? 'user')}`"
            @click="copyEmail(String(row.id), String(row.email ?? ''))"
          >
            <Check v-if="copiedUserId === String(row.id)" class="w-3.5 h-3.5 text-primary" />
            <Copy v-else class="w-3.5 h-3.5" />
          </AppButton>
        </div>
      </template>
    </DataTable>
  </section>
</template>

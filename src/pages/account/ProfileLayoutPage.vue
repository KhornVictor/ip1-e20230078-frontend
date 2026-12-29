<script setup lang="ts">
import UserAvatar from '@/components/ui/avatar/UserAvatar.vue'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CheckCircle2, ExternalLink } from 'lucide-vue-next'
import { useAuthSession } from '@/hooks/useAuthSession'
import { profileNavItems } from '@/router/children/user.routes'

const route = useRoute()
const router = useRouter()
const { user, role } = useAuthSession()

const roleLabel = computed(() => {
  if (role.value === 'ADMIN') return 'Admin Account'
  if (role.value === 'MEMBER') return 'Member Account'
  return 'User Account'
})

const navItems = computed(() =>
  profileNavItems.filter((item) => {
    if (!item.roles) return true
    return role.value !== 'PUBLIC' && item.roles.includes(role.value)
  }),
)

function openPublicProfile() {
  if (!user.value?.id) return
  void router.push(`/chefs/${user.value.id}`)
}
</script>

<template>
  <section class="w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 space-y-6">
    <!-- Minimal Header + Horizontal Icon Tab Bar matching reference -->
    <header class="space-y-6 border-b border-border bg-card/60 backdrop-blur-xs rounded-t-2xl pt-5 px-5 sm:px-7">
      <!-- Account Identity Row -->
      <div class="flex items-center gap-4 min-w-0">
        <div class="w-13 h-13 sm:w-14 sm:h-14 rounded-full overflow-hidden ring-2 ring-border bg-card shrink-0 shadow-xs">
          <UserAvatar
            :src="user?.avatarUrl"
            :name="user?.name"
            size="full"
            shape="circle"
            variant="matcha"
            class="text-lg! border-0!"
          />
        </div>

        <div class="min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground leading-tight truncate">
              {{ user?.name || 'My Account' }}
            </h1>
            <span
              class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-border bg-background/80 text-xs font-medium text-foreground/85 shrink-0"
            >
              <CheckCircle2 class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <span>{{ roleLabel }}</span>
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <button
              v-if="user?.id"
              type="button"
              @click="openPublicProfile"
              class="inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer truncate max-w-full"
            >
              <ExternalLink class="w-3.5 h-3.5 shrink-0" />
              <span class="truncate">{{ user?.email || 'View public profile' }}</span>
            </button>
            <span v-else class="truncate">{{ user?.email }}</span>
          </div>
        </div>
      </div>

      <!-- Horizontal Icon + Label Underline Tabs -->
      <nav
        aria-label="Account settings tabs"
        class="flex items-center gap-6 sm:gap-7 overflow-x-auto thin-scrollbar -mb-px"
      >
        <button
          v-for="item in navItems"
          :key="item.to"
          type="button"
          :aria-current="route.path === item.to ? 'page' : undefined"
          @click="router.push(item.to)"
          :class="
            route.path === item.to
              ? 'text-primary border-primary font-semibold'
              : 'text-muted-foreground border-transparent hover:text-foreground hover:border-border font-medium'
          "
          class="group inline-flex items-center gap-2 pb-3 pt-1 border-b-2 text-xs sm:text-sm whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:rounded-t-md"
        >
          <component
            :is="item.icon"
            class="w-4 h-4 shrink-0 transition-colors duration-200"
            :class="
              route.path === item.to
                ? 'text-primary'
                : 'text-muted-foreground/80 group-hover:text-foreground'
            "
          />
          <span>{{ item.label }}</span>
        </button>
      </nav>
    </header>

    <!-- Full-Width Active Tab Content -->
    <div class="w-full min-w-0">
      <router-view v-slot="{ Component }">
        <Transition name="settings-view" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
      </router-view>
    </div>
  </section>
</template>

<style scoped>
.settings-view-enter-active {
  transition:
    opacity 220ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-view-leave-active {
  transition:
    opacity 150ms ease-in,
    transform 150ms ease-in;
}

.settings-view-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.settings-view-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (prefers-reduced-motion: reduce) {
  .settings-view-enter-active,
  .settings-view-leave-active {
    transition: none !important;
  }
}
</style>

<script setup lang="ts">
import {
  Bookmark,
  Eye,
  EyeOff,
  Flag,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-vue-next'
import AppButton from './AppButton.vue'

export interface ButtonProps {
  isShowingFollowButton: boolean
  isShowingSaveButton: boolean
  isShowingReportButton: boolean
  isShowingEditButton: boolean
  isShowingDeleteButton: boolean
  isShowingHideButton: boolean
}

interface Props {
  buttons: ButtonProps
  isFollowing: boolean
  isSaved: boolean
  actionBusy?: boolean
  recipeStatus: string
}

withDefaults(defineProps<Props>(), {
  actionBusy: false,
})

const emit = defineEmits<{
  (e: 'toggleFollow'): void
  (e: 'toggleSave'): void
  (e: 'toggleReport'): void
  (e: 'editRecipe'): void
  (e: 'deleteRecipe'): void
  (e: 'toggleHide'): void
}>()

function matchaActionClass(active = false): string {
  const base =
    'w-8! h-8! p-0! rounded-full! shrink-0 transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95'
  if (active) {
    return `${base} bg-background! text-primary! border-transparent! hover:bg-secondary! hover:text-secondary-foreground!`
  }
  return `${base} border-primary-foreground/25! bg-primary-foreground/15! text-primary-foreground! hover:bg-primary-foreground/25! hover:text-primary-foreground!`
}
</script>

<template>
  <div class="flex items-center gap-2 flex-wrap">
    <AppButton
      v-if="buttons.isShowingFollowButton"
      size="sm"
      :disabled="actionBusy"
      :variant="isFollowing ? 'secondary' : 'transparent'"
      :class="matchaActionClass(isFollowing)"
      :title="isFollowing ? 'Following' : 'Follow'"
      :aria-label="isFollowing ? 'Following' : 'Follow'"
      @click="emit('toggleFollow')"
    >
      <component :is="isFollowing ? UserCheck : UserPlus" class="w-4 h-4" />
    </AppButton>
    <AppButton
      v-if="buttons.isShowingSaveButton"
      size="sm"
      :disabled="actionBusy"
      :variant="isSaved ? 'secondary' : 'ghost'"
      :class="matchaActionClass(isSaved)"
      :title="isSaved ? 'Saved' : 'Save'"
      :aria-label="isSaved ? 'Saved' : 'Save'"
      @click="emit('toggleSave')"
    >
      <Bookmark
        class="w-4 h-4 transition-transform duration-200"
        :class="isSaved ? 'fill-current scale-110' : ''"
      />
    </AppButton>
    <AppButton
      v-if="buttons.isShowingReportButton"
      size="sm"
      :disabled="actionBusy"
      variant="transparent"
      :class="matchaActionClass()"
      title="Report"
      aria-label="Report"
      @click="emit('toggleReport')"
    >
      <Flag class="w-4 h-4 text-rose-200" />
    </AppButton>
    <AppButton
      v-if="buttons.isShowingEditButton"
      size="sm"
      :disabled="actionBusy"
      variant="transparent"
      :class="matchaActionClass()"
      title="Edit"
      aria-label="Edit"
      @click="emit('editRecipe')"
    >
      <Pencil class="w-4 h-4" />
    </AppButton>
    <AppButton
      v-if="buttons.isShowingHideButton"
      size="sm"
      :disabled="actionBusy"
      variant="ghost"
      :class="matchaActionClass()"
      :title="recipeStatus === 'PUBLISHED' ? 'Hide' : 'Publish'"
      :aria-label="recipeStatus === 'PUBLISHED' ? 'Hide' : 'Publish'"
      @click="emit('toggleHide')"
    >
      <component :is="recipeStatus === 'PUBLISHED' ? EyeOff : Eye" class="w-4 h-4" />
    </AppButton>
    <AppButton
      v-if="buttons.isShowingDeleteButton"
      size="sm"
      :disabled="actionBusy"
      variant="danger"
      title="Delete"
      aria-label="Delete"
      class="w-8! h-8! p-0! rounded-full! shrink-0 border-primary-foreground/20! transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95"
      @click="emit('deleteRecipe')"
    >
      <Trash2 class="w-4 h-4" />
    </AppButton>

  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  ImageOff,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Utensils,
} from 'lucide-vue-next'
import type {
  Category,
  CleanRecipeView,
  CreateRecipePayload,
  Difficulty,
  RecipeStatus,
  Tag,
} from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'
import { useNotification } from '@/composables/useNotification'
import { useAuthSession } from '@/hooks/useAuthSession'
import { adminRequests } from '@/requests/admin.requests'
import { recipeRequests } from '@/requests/recipe.requests'
import { resolveMediaUrl } from '@/services/urls'
import { extractApiErrorMessage } from '@/services/unwrap'

interface EditableIngredient {
  name: string
  quantity: number
  unit: string
}

const route = useRoute()
const router = useRouter()
const { role, user } = useAuthSession()
const { notifyClientError, notifySuccess } = useNotification()

const recipeId = computed(() => String(route.params.id ?? '').trim())

const loading = ref(true)
const saving = ref(false)
const togglingStatus = ref(false)
const loadError = ref('')
const formError = ref('')
const imgFailed = ref(false)

const recipe = ref<CleanRecipeView | null>(null)
const categories = ref<Category[]>([])
const tags = ref<Tag[]>([])

const form = reactive<{
  title: string
  description: string
  imageUrl: string
  categoryId: string
  difficulty: Difficulty
  cookingTimeMinutes: number
  ingredients: EditableIngredient[]
  steps: string[]
  tagIds: string[]
}>({
  title: '',
  description: '',
  imageUrl: '',
  categoryId: '',
  difficulty: 'EASY',
  cookingTimeMinutes: 30,
  ingredients: [{ name: '', quantity: 1, unit: 'tbsp' }],
  steps: [''],
  tagIds: [],
})

const canEditRecipe = computed(() => {
  if (!recipe.value || !user.value) return false
  if (role.value === 'ADMIN') return true
  return role.value === 'MEMBER' && recipe.value.authorId === user.value.id
})

const previewImageUrl = computed(() => resolveMediaUrl(form.imageUrl))

watch(
  () => form.imageUrl,
  () => {
    imgFailed.value = false
  },
)

function syncFormFromRecipe(source: CleanRecipeView) {
  formError.value = ''
  form.title = source.title
  form.description = source.description ?? ''
  form.imageUrl = source.imageUrl ?? ''
  form.categoryId = source.categoryId
  form.difficulty = source.difficulty
  form.cookingTimeMinutes = source.cookingTimeMinutes
  form.ingredients = source.ingredients.length
    ? source.ingredients.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
      }))
    : [{ name: '', quantity: 1, unit: 'tbsp' }]
  form.steps = source.steps.length
    ? [...source.steps]
        .sort((a, b) => a.stepNumber - b.stepNumber)
        .map((step) => step.instruction)
    : ['']
  form.tagIds = source.tags.map((tag) => tag.id)
}

async function loadRecipeEditor(force = true) {
  if (!recipeId.value) {
    recipe.value = null
    loadError.value = 'Missing recipe ID.'
    loading.value = false
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const [detailResult, taxonomy] = await Promise.all([
      recipeRequests.getDetail(recipeId.value, role.value, force),
      recipeRequests.listTaxonomy(),
    ])
    recipe.value = detailResult.recipe
    categories.value = taxonomy.categories
    tags.value = taxonomy.tags
    syncFormFromRecipe(detailResult.recipe)
  } catch (error) {
    recipe.value = null
    loadError.value = extractApiErrorMessage(error, 'Failed to load recipe for editing.')
  } finally {
    loading.value = false
  }
}

function toggleTag(tagId: string) {
  if (form.tagIds.includes(tagId)) {
    form.tagIds = form.tagIds.filter((id) => id !== tagId)
  } else {
    form.tagIds = [...form.tagIds, tagId]
  }
}

function addIngredient() {
  form.ingredients.push({ name: '', quantity: 1, unit: 'g' })
}

function removeIngredient(idx: number) {
  if (form.ingredients.length > 1) {
    form.ingredients.splice(idx, 1)
  }
}

function addStep() {
  form.steps.push('')
}

function removeStep(idx: number) {
  if (form.steps.length > 1) {
    form.steps.splice(idx, 1)
  }
}

function moveStep(idx: number, direction: -1 | 1) {
  const targetIdx = idx + direction
  if (targetIdx < 0 || targetIdx >= form.steps.length) return
  const next = [...form.steps]
  const current = next[idx]!
  next[idx] = next[targetIdx]!
  next[targetIdx] = current
  form.steps = next
}

function resetForm() {
  if (recipe.value) {
    syncFormFromRecipe(recipe.value)
  }
}

function buildPayload(): CreateRecipePayload | null {
  const validIngredients = form.ingredients
    .filter((item) => item.name.trim())
    .map((item) => ({
      name: item.name.trim(),
      quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
      unit: item.unit.trim() || 'g',
    }))
  const validSteps = form.steps.map((step) => step.trim()).filter(Boolean)

  if (!form.title.trim()) {
    formError.value = 'Recipe title is required.'
    return null
  }
  if (!form.categoryId) {
    formError.value = 'Please select a category.'
    return null
  }
  if (!validIngredients.length) {
    formError.value = 'Add at least one ingredient.'
    return null
  }
  if (!validSteps.length) {
    formError.value = 'Add at least one instruction step.'
    return null
  }

  formError.value = ''
  return {
    title: form.title.trim(),
    description: form.description.trim() || null,
    imageUrl: form.imageUrl.trim() || null,
    categoryId: form.categoryId,
    difficulty: form.difficulty,
    cookingTimeMinutes: Math.max(1, Math.min(1440, Number(form.cookingTimeMinutes) || 20)),
    ingredients: validIngredients,
    steps: validSteps.map((instruction, idx) => ({
      stepNumber: idx + 1,
      instruction,
    })),
    tagIds: form.tagIds,
  }
}

async function handleSubmit() {
  if (!recipe.value || !canEditRecipe.value || saving.value) return
  const payload = buildPayload()
  if (!payload) return

  saving.value = true
  try {
    const updated =
      role.value === 'ADMIN'
        ? await adminRequests.updateRecipe(recipe.value.id, payload)
        : await recipeRequests.updateMemberRecipe(recipe.value.id, payload)
    if (updated) {
      recipe.value = updated
    }
    notifySuccess('Recipe updated successfully.')
    void router.push(`/recipes/${recipe.value.id}`)
  } catch (error) {
    formError.value = extractApiErrorMessage(error, 'Failed to update recipe.')
    notifyClientError(formError.value)
  } finally {
    saving.value = false
  }
}

async function handleToggleStatus() {
  if (!recipe.value || role.value !== 'ADMIN' || togglingStatus.value) return
  const nextStatus: RecipeStatus = recipe.value.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED'
  togglingStatus.value = true
  try {
    const updated = await adminRequests.setRecipeStatus(recipe.value.id, nextStatus)
    recipe.value = { ...recipe.value, status: updated?.status ?? nextStatus }
    notifySuccess(`Recipe status updated to ${recipe.value.status}.`)
  } catch (error) {
    notifyClientError(extractApiErrorMessage(error, 'Failed to update recipe status.'))
  } finally {
    togglingStatus.value = false
  }
}

watch(recipeId, () => {
  void loadRecipeEditor(true)
}, { immediate: true })
</script>

<template>
  <section class="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
    <!-- Top action bar -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 flex-wrap">
        <AppButton
          size="sm"
          variant="outline"
          @click="recipe ? router.push(`/recipes/${recipe.id}`) : router.push('/explore')"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Back to Recipe
        </AppButton>
        <AppButton
          size="sm"
          variant="ghost"
          @click="router.push('/member/recipes')"
        >
          My Recipes
        </AppButton>
      </div>

      <div v-if="recipe && canEditRecipe" class="flex items-center gap-2">
        <span
          :class="
            recipe.status === 'HIDDEN'
              ? 'bg-destructive/15 text-destructive border-destructive/30'
              : 'bg-secondary text-secondary-foreground border-border'
          "
          class="px-2.5 py-0.5 rounded-full border text-[11px] font-bold"
        >
          {{ recipe.status }}
        </span>
        <AppButton
          v-if="role === 'ADMIN'"
          size="sm"
          variant="outline"
          :disabled="togglingStatus || saving"
          @click="handleToggleStatus"
        >
          <component :is="recipe.status === 'PUBLISHED' ? EyeOff : Eye" class="w-3.5 h-3.5" />
          {{ recipe.status === 'PUBLISHED' ? 'Hide' : 'Publish' }}
        </AppButton>
      </div>
    </div>

    <!-- Loading skeleton -->
    <div
      v-if="loading"
      role="status"
      aria-busy="true"
      aria-label="Loading recipe editor"
      class="space-y-5 animate-pulse"
    >
      <div class="h-10 w-1/2 rounded-xl bg-muted" />
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-5 h-72 rounded-2xl border border-border bg-card" />
        <div class="lg:col-span-7 h-72 rounded-2xl border border-border bg-card" />
      </div>
      <div class="h-56 rounded-2xl border border-border bg-card" />
    </div>

    <!-- Load error state -->
    <div
      v-else-if="loadError || !recipe"
      class="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3"
    >
      <h1 class="text-base font-bold text-destructive">Unable to load recipe</h1>
      <p class="text-xs text-muted-foreground">{{ loadError || 'Recipe not found.' }}</p>
      <div class="flex items-center justify-center gap-2">
        <AppButton size="sm" variant="outline" @click="loadRecipeEditor(true)">
          Try Again
        </AppButton>
        <AppButton size="sm" variant="ghost" @click="router.push('/explore')">
          Back to Explore
        </AppButton>
      </div>
    </div>

    <!-- Ownership / permission guard -->
    <div
      v-else-if="!canEditRecipe"
      class="rounded-2xl border border-border bg-card p-8 text-center space-y-3"
    >
      <div class="w-11 h-11 mx-auto rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
        <ShieldAlert class="w-5 h-5" />
      </div>
      <h1 class="text-base font-bold text-foreground">You cannot edit this recipe</h1>
      <p class="text-xs text-muted-foreground">
        Only the recipe author or an administrator can update this recipe.
      </p>
      <AppButton size="sm" variant="primary" @click="router.push(`/recipes/${recipe.id}`)">
        Return to Recipe
      </AppButton>
    </div>

    <!-- Full recipe editor form -->
    <form v-else @submit.prevent="handleSubmit" class="space-y-6">
      <div class="space-y-1">
        <h1 class="text-2xl font-extrabold tracking-tight text-foreground">Edit Recipe</h1>
        <p class="text-xs text-muted-foreground">
          Update recipe details, ingredients, tags, and cooking instructions.
        </p>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- Cover image card -->
        <div class="lg:col-span-5 rounded-2xl border border-border bg-card p-5 space-y-4">
          <div class="aspect-16/10 w-full rounded-xl overflow-hidden bg-muted border border-border flex items-center justify-center">
            <img
              v-if="previewImageUrl && !imgFailed"
              :src="previewImageUrl"
              :alt="form.title || recipe.title"
              @error="imgFailed = true"
              class="w-full h-full object-cover"
            />
            <div v-else-if="previewImageUrl && imgFailed" class="flex flex-col items-center gap-1.5 text-muted-foreground">
              <ImageOff class="w-6 h-6" />
              <span class="text-xs">Image preview unavailable</span>
            </div>
            <div v-else class="flex flex-col items-center gap-1.5 text-muted-foreground">
              <Utensils class="w-6 h-6 opacity-60" />
              <span class="text-xs">No cover image</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <label for="recipe-image-url" class="text-xs font-semibold text-foreground">
                Cover Image URL
              </label>
              <button
                v-if="form.imageUrl"
                type="button"
                @click="form.imageUrl = ''"
                class="text-[11px] font-medium text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
              >
                Clear image
              </button>
            </div>
            <input
              id="recipe-image-url"
              v-model="form.imageUrl"
              type="text"
              maxlength="500"
              placeholder="/api/v1/file/food/... or https://..."
              class="w-full px-3 py-2 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <!-- Basic info card -->
        <div class="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 class="text-sm font-bold text-foreground">Basic Information</h2>

          <div class="space-y-1.5">
            <label for="recipe-title" class="block text-xs font-semibold text-foreground">
              Title *
            </label>
            <input
              id="recipe-title"
              v-model="form.title"
              type="text"
              maxlength="200"
              required
              placeholder="e.g. Coconut Fish Amok"
              class="w-full px-3 py-2 text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div class="space-y-1.5">
            <label for="recipe-description" class="block text-xs font-semibold text-foreground">
              Description
            </label>
            <textarea
              id="recipe-description"
              v-model="form.description"
              rows="3"
              placeholder="Short dish overview..."
              class="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="space-y-1.5">
              <label for="recipe-category" class="block text-xs font-semibold text-foreground">
                Category *
              </label>
              <select
                id="recipe-category"
                v-model="form.categoryId"
                class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background text-foreground cursor-pointer focus:outline-none focus:border-primary"
              >
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                  {{ cat.name }}
                </option>
              </select>
            </div>

            <div class="space-y-1.5">
              <label for="recipe-difficulty" class="block text-xs font-semibold text-foreground">
                Difficulty
              </label>
              <select
                id="recipe-difficulty"
                v-model="form.difficulty"
                class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background text-foreground cursor-pointer focus:outline-none focus:border-primary"
              >
                <option value="EASY">EASY</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HARD">HARD</option>
              </select>
            </div>

            <div class="space-y-1.5">
              <label for="recipe-cook-time" class="block text-xs font-semibold text-foreground">
                Cook Time (mins)
              </label>
              <input
                id="recipe-cook-time"
                v-model.number="form.cookingTimeMinutes"
                type="number"
                min="1"
                max="1440"
                class="w-full px-2.5 py-2 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div v-if="tags.length > 0" class="space-y-2 pt-1">
            <span class="block text-xs font-semibold text-foreground">Dietary Tags</span>
            <div class="flex flex-wrap gap-1.5">
              <button
                v-for="tag in tags"
                :key="tag.id"
                type="button"
                @click="toggleTag(tag.id)"
                :class="
                  form.tagIds.includes(tag.id)
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-foreground border-input hover:bg-muted'
                "
                class="px-2.5 py-1 text-[11px] font-medium rounded-full border transition-colors cursor-pointer"
              >
                #{{ tag.name }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Ingredients & Steps -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-5 rounded-2xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
            <h2 class="text-sm font-bold text-foreground">Ingredients *</h2>
            <button
              type="button"
              @click="addIngredient"
              class="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              Add Ingredient
            </button>
          </div>

          <div class="space-y-2">
            <div
              v-for="(ing, idx) in form.ingredients"
              :key="`ing-${idx}`"
              class="flex items-center gap-1.5"
            >
              <input
                v-model="ing.name"
                type="text"
                placeholder="Ingredient"
                aria-label="Ingredient name"
                class="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
              />
              <input
                v-model.number="ing.quantity"
                type="number"
                step="0.5"
                min="0.1"
                aria-label="Ingredient quantity"
                class="w-16 px-2 py-1.5 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
              />
              <input
                v-model="ing.unit"
                type="text"
                placeholder="unit"
                aria-label="Ingredient unit"
                class="w-16 px-2 py-1.5 text-xs rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
              />
              <button
                v-if="form.ingredients.length > 1"
                type="button"
                @click="removeIngredient(idx)"
                aria-label="Remove ingredient"
                class="p-1.5 text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 rounded-2xl border border-border bg-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b border-border/70">
            <h2 class="text-sm font-bold text-foreground">Instructions *</h2>
            <button
              type="button"
              @click="addStep"
              class="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              Add Step
            </button>
          </div>

          <div class="space-y-2.5">
            <div
              v-for="(_, idx) in form.steps"
              :key="`step-${idx}`"
              class="flex items-start gap-2"
            >
              <span class="w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-1.5">
                {{ idx + 1 }}
              </span>
              <textarea
                v-model="form.steps[idx]"
                rows="2"
                :aria-label="`Step ${idx + 1} instruction`"
                placeholder="Describe this cooking step..."
                class="flex-1 min-w-0 px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-input bg-background text-foreground focus:outline-none focus:border-primary"
              />
              <div class="flex flex-col gap-0.5 shrink-0 pt-0.5">
                <button
                  type="button"
                  :disabled="idx === 0"
                  @click="moveStep(idx, -1)"
                  aria-label="Move step up"
                  class="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowUp class="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  :disabled="idx === form.steps.length - 1"
                  @click="moveStep(idx, 1)"
                  aria-label="Move step down"
                  class="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowDown class="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                v-if="form.steps.length > 1"
                type="button"
                @click="removeStep(idx)"
                aria-label="Remove step"
                class="p-1.5 mt-1 text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <p v-if="formError" class="text-xs font-medium text-destructive">{{ formError }}</p>

      <!-- Submit bar -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
        <AppButton
          type="button"
          size="sm"
          variant="outline"
          :disabled="saving"
          @click="resetForm"
        >
          <RotateCcw class="w-3.5 h-3.5" />
          Reset Changes
        </AppButton>

        <div class="flex items-center gap-2">
          <AppButton
            type="button"
            size="sm"
            variant="ghost"
            :disabled="saving"
            @click="router.push(`/recipes/${recipe.id}`)"
          >
            Cancel
          </AppButton>
          <AppButton
            type="submit"
            size="sm"
            variant="primary"
            :disabled="saving"
          >
            <Save class="w-3.5 h-3.5" />
            {{ saving ? 'Saving...' : 'Save Changes' }}
          </AppButton>
        </div>
      </div>
    </form>
  </section>
</template>

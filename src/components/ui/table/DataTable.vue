<script setup lang="ts">
import { computed } from 'vue'
import type { PaginationMeta } from '@/api/types'
import AppButton from '@/components/ui/button/AppButton.vue'

export interface TableColumn {
  key: string
  label: string
  align?: 'left' | 'center' | 'right'
}

const props = withDefaults(
  defineProps<{
    columns: TableColumn[]
    rows: Record<string, unknown>[]
    loading?: boolean
    emptyText?: string
    pagination?: PaginationMeta
    rowKey?: string
  }>(),
  {
    loading: false,
    emptyText: 'No records found.',
    rowKey: 'id',
  },
)

const emit = defineEmits<{
  'page-change': [page: number]
}>()

function alignClass(align?: TableColumn['align']) {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

function getRowKey(row: Record<string, unknown>, idx: number): string | number {
  const candidate = row[props.rowKey]
  if (typeof candidate === 'string' || typeof candidate === 'number') {
    return candidate
  }
  return idx
}

const pageItems = computed<Array<number | 'ellipsis'>>(() => {
  if (!props.pagination) return []
  const total = props.pagination.totalPages
  const current = props.pagination.page
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }

  const pages = new Set<number>([1, total, current - 1, current, current + 1])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const items: Array<number | 'ellipsis'> = []
  for (let i = 0; i < sorted.length; i++) {
    const value = sorted[i]!
    const prev = sorted[i - 1]
    if (prev !== undefined && value - prev > 1) {
      items.push('ellipsis')
    }
    items.push(value)
  }
  return items
})

function goToPage(nextPage: number) {
  if (!props.pagination || props.loading) return
  if (nextPage < 1 || nextPage > props.pagination.totalPages) return
  if (nextPage === props.pagination.page) return
  emit('page-change', nextPage)
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="$slots.toolbar" class="flex flex-wrap items-center justify-between gap-3">
      <slot name="toolbar" />
    </div>

    <div class="overflow-x-auto rounded-xl border border-border bg-card">
      <table class="w-full text-left text-sm border-collapse">
        <thead class="bg-muted text-foreground border-b border-border">
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              :class="[
                'px-4 py-3 font-semibold text-xs uppercase tracking-wider border-r last:border-r-0 border-border whitespace-nowrap',
                alignClass(col.align),
              ]"
            >
              {{ col.label }}
            </th>
          </tr>
        </thead>
        <tbody :class="{ 'opacity-60 transition-opacity': loading }">
          <tr v-if="loading && rows.length === 0">
            <td :colspan="columns.length" class="px-4 py-8 text-center text-muted-foreground text-xs">
              Loading records...
            </td>
          </tr>
          <tr v-else-if="rows.length === 0">
            <td :colspan="columns.length" class="px-4 py-8 text-center text-muted-foreground text-xs">
              {{ emptyText }}
            </td>
          </tr>
          <tr
            v-for="(row, idx) in rows"
            :key="getRowKey(row, idx)"
            class="border-b last:border-b-0 border-border even:bg-muted/30 hover:bg-muted/40 transition-colors"
          >
            <td
              v-for="col in columns"
              :key="col.key"
              :class="[
                'px-4 py-3 text-xs sm:text-sm border-r last:border-r-0 border-border align-middle',
                alignClass(col.align),
              ]"
            >
              <slot v-if="col.key === 'actions' && $slots.actions" name="actions" :row="row" />
              <slot v-else name="cell" :row="row" :col-key="col.key">
                {{ row[col.key] ?? '—' }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="pagination"
      class="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground"
    >

      <div v-if="pagination.totalPages > 1" class="flex items-center gap-1.5" role="navigation" aria-label="Pagination">
        <AppButton
          size="sm"
          variant="outline"
          :disabled="!pagination.hasPrev || loading"
          @click="goToPage(pagination.page - 1)"
        >
          Prev
        </AppButton>

        <template v-for="(item, idx) in pageItems" :key="`${item}-${idx}`">
          <span v-if="item === 'ellipsis'" class="px-1.5 text-muted-foreground select-none">…</span>
          <AppButton
            v-else
            size="sm"
            :variant="item === pagination.page ? 'primary' : 'outline'"
            :disabled="loading"
            :aria-current="item === pagination.page ? 'page' : undefined"
            @click="goToPage(item)"
          >
            {{ item }}
          </AppButton>
        </template>

        <AppButton
          size="sm"
          variant="outline"
          :disabled="!pagination.hasNext || loading"
          @click="goToPage(pagination.page + 1)"
        >
          Next
        </AppButton>
      </div>
    </div>
  </div>
</template>

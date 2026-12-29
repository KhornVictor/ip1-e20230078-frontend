<script setup lang="ts">
import { computed } from 'vue'

export type ButtonVariant =
  | 'primary'
  | 'outline'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'transparent'

interface Props {
  variant?: ButtonVariant | '' | null
  size?: 'sm' | 'md'
  active?: boolean
  type?: 'button' | 'submit'
  disabled?: boolean
  fallbackClass?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'md',
  active: false,
  type: 'button',
  disabled: false,
  fallbackClass: '',
})

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-foreground border border-primary hover:bg-primary-hover',
  outline:
    'bg-card text-foreground border border-input hover:bg-accent hover:text-accent-foreground',
  secondary: 'bg-secondary text-secondary-foreground border border-border hover:bg-accent',
  danger: 'bg-destructive text-destructive-foreground border border-destructive hover:opacity-90',
  ghost: 'bg-transparent text-foreground border border-transparent hover:bg-muted',
  transparent: 'bg-transparent text-foreground border border-transparent hover:text-accent-foreground',
}

const DEFAULT_FALLBACK_CLASS =
  'bg-muted/60 text-foreground border border-border/80 hover:bg-muted hover:border-primary/40 hover:text-foreground'

const classes = computed(() => {
  const sizes = props.size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
  if (props.active) {
    return `${sizes} ${variantClasses.primary}`
  }
  if (props.variant && props.variant in variantClasses) {
    return `${sizes} ${variantClasses[props.variant]}`
  }
  return `${sizes} ${props.fallbackClass.trim() || DEFAULT_FALLBACK_CLASS}`
})
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    :class="classes"
    class="inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
  >
    <slot />
  </button>
</template>

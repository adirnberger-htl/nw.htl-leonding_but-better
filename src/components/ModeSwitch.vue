<script setup lang="ts">
import type { ResolvedTheme } from '@/lib/prefs';

defineProps<{
  enabled: boolean;
  theme: ResolvedTheme;
}>();

const emit = defineEmits<{
  (e: 'change', enabled: boolean): void;
}>();
</script>

<template>
  <div
    class="nw-mode-root inline-flex items-center rounded-lg border p-0.5 text-xs font-medium select-none shadow-sm"
    :class="
      theme === 'light'
        ? 'bg-[#fffbf6]/95 border-[#5c3a1c]/20 text-[#5e4736]'
        : 'bg-[#17171f]/95 border-white/15 text-[#a1a1b2]'
    "
    role="group"
    aria-label="Interface mode"
  >
    <button
      type="button"
      class="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
      :class="
        enabled
          ? theme === 'light'
            ? 'bg-[#b45309] text-white shadow-xs'
            : 'bg-indigo-500 text-white shadow-xs'
          : theme === 'light'
            ? 'hover:text-[#2a1d14]'
            : 'hover:text-white'
      "
      :aria-pressed="enabled"
      @click="emit('change', true)"
    >
      Modern
    </button>
    <button
      type="button"
      class="px-2.5 py-1 rounded-md transition-colors cursor-pointer"
      :class="
        !enabled
          ? theme === 'light'
            ? 'bg-[#2a1d14] text-[#faf5ee] shadow-xs'
            : 'bg-white/15 text-white shadow-xs'
          : theme === 'light'
            ? 'hover:text-[#2a1d14]'
            : 'hover:text-white'
      "
      :aria-pressed="!enabled"
      @click="emit('change', false)"
    >
      Original
    </button>
  </div>
</template>

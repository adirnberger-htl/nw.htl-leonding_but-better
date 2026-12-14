<script setup lang="ts">
import { AlertTriangle, Info } from '@lucide/vue';
import type { CalloutData } from '@/lib/parsers/structuredLecture';

defineProps<{
  data: CalloutData;
}>();
</script>

<template>
  <div
    class="flex items-start gap-2.5 rounded-lg border border-l-3 px-3 py-2 text-sm"
    :style="
      data.tone === 'warning'
        ? 'border-color: var(--nw-warning-border); border-left-color: var(--nw-warning-text); background: color-mix(in srgb, var(--nw-warning-bg) 65%, transparent);'
        : 'border-color: var(--nw-info-border); border-left-color: var(--nw-accent); background: color-mix(in srgb, var(--nw-info-bg) 65%, transparent);'
    "
    role="note"
  >
    <AlertTriangle
      v-if="data.tone === 'warning'"
      class="mt-0.5 h-4 w-4 shrink-0"
      style="color: var(--nw-warning-text);"
    />
    <Info
      v-else
      class="mt-0.5 h-4 w-4 shrink-0"
      style="color: var(--nw-accent);"
    />

    <div class="min-w-0 leading-snug">
      <span
        class="mr-1.5 text-xs font-semibold uppercase tracking-wider"
        :style="
          data.tone === 'warning'
            ? 'color: var(--nw-warning-text);'
            : 'color: var(--nw-accent);'
        "
      >
        {{ data.title }}:
      </span>
      <span style="color: var(--nw-text);">{{ data.text }}</span>
    </div>
  </div>
</template>

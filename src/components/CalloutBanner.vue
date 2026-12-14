<script setup lang="ts">
import { AlertTriangle, Info } from '@lucide/vue';
import type { CalloutData } from '@/lib/parsers/structuredLecture';

defineProps<{
  data: CalloutData;
}>();
</script>

<template>
  <div
    class="flex items-start gap-3 rounded-xl border px-4 py-3.5"
    :style="
      data.tone === 'warning'
        ? 'background: var(--nw-warning-bg); border-color: var(--nw-warning-border);'
        : 'background: var(--nw-info-bg); border-color: var(--nw-info-border);'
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

    <div class="min-w-0 text-sm leading-relaxed">
      <div
        class="text-xs font-semibold uppercase tracking-wider mb-0.5"
        :style="
          data.tone === 'warning'
            ? 'color: var(--nw-warning-text);'
            : 'color: var(--nw-accent);'
        "
      >
        {{ data.title }}
      </div>
      <div style="color: var(--nw-text);">{{ data.text }}</div>
    </div>
  </div>
</template>

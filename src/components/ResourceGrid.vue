<script setup lang="ts">
import {
  Archive,
  Code2,
  Download,
  Eye,
  FileText,
  Presentation,
  Sheet,
} from '@lucide/vue';
import type { ResourceItem } from '@/lib/parsers/structuredLecture';

defineProps<{
  items: ResourceItem[];
  pdfPreview: boolean;
}>();

const emit = defineEmits<{
  (e: 'preview-pdf', url: string, title: string): void;
}>();

function iconForClass(cls: string) {
  if (cls === 'nw-badge-zip') return Archive;
  if (cls === 'nw-badge-code') return Code2;
  if (cls === 'nw-badge-ppt') return Presentation;
  if (cls === 'nw-badge-xls') return Sheet;
  return FileText;
}
</script>

<template>
  <div
    class="overflow-hidden rounded-lg border divide-y"
    style="background: var(--nw-surface); border-color: var(--nw-border);"
  >
    <div
      v-for="item in items"
      :key="item.id"
      class="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
      style="border-color: var(--nw-border);"
    >
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <component
          :is="iconForClass(item.meta.cls)"
          class="h-4 w-4 shrink-0"
          style="color: var(--nw-text-muted);"
        />
        <a
          :href="item.href"
          class="truncate text-sm font-medium no-underline hover:underline"
          style="color: var(--nw-text);"
          :title="item.label"
        >
          {{ item.label }}
        </a>
        <span class="nw-file-badge !ml-0 shrink-0" :class="item.meta.cls">
          {{ item.meta.label }}
        </span>
        <span
          class="hidden md:inline truncate text-[11px] font-mono"
          style="color: var(--nw-text-muted);"
        >
          {{ item.filename }}
        </span>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <button
          v-if="item.meta.isPdf && pdfPreview"
          type="button"
          class="nw-preview-btn !ml-0 py-1 px-2 text-xs"
          @click="emit('preview-pdf', item.href, item.label)"
        >
          <Eye class="h-3.5 w-3.5" />
          <span>Preview</span>
        </button>

        <a
          :href="item.href"
          download
          class="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium no-underline transition-colors"
          style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
        >
          <Download class="h-3 w-3" />
          <span>Download</span>
        </a>
      </div>
    </div>
  </div>
</template>

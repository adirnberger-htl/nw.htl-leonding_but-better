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
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <div
      v-for="item in items"
      :key="item.id"
      class="group flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors"
      style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
    >
      <div class="flex items-start gap-3 min-w-0">
        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
          style="background: var(--nw-surface-elevated); border-color: var(--nw-border); color: var(--nw-accent);"
        >
          <component :is="iconForClass(item.meta.cls)" class="h-4 w-4" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="nw-file-badge !ml-0" :class="item.meta.cls">
              {{ item.meta.label }}
            </span>
          </div>
          <a
            :href="item.href"
            class="mt-1 block truncate text-sm font-semibold no-underline hover:underline"
            style="color: var(--nw-text);"
            :title="item.label"
          >
            {{ item.label }}
          </a>
          <div class="truncate text-[11px] font-mono" style="color: var(--nw-text-muted);">
            {{ item.filename }}
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2 pt-1">
        <button
          v-if="item.meta.isPdf && pdfPreview"
          type="button"
          class="nw-preview-btn !ml-0 flex-1 justify-center py-1.5 text-xs"
          @click="emit('preview-pdf', item.href, item.label)"
        >
          <Eye class="h-3.5 w-3.5" />
          <span>Preview</span>
        </button>

        <a
          :href="item.href"
          download
          class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium no-underline transition-colors"
          style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
        >
          <Download class="h-3.5 w-3.5" />
          <span>Download</span>
        </a>
      </div>
    </div>
  </div>
</template>

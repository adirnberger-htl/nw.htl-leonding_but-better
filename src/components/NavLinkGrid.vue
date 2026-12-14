<script setup lang="ts">
import { computed } from 'vue';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Eye,
  FileText,
  Folder,
  Globe,
} from '@lucide/vue';
import { isSpaNavigableUrl } from '@/lib/fileMeta';
import type { NavCardItem } from '@/lib/parsers/structuredLecture';

const props = defineProps<{
  items: NavCardItem[];
  currentUrl: string;
  pdfPreview: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
}>();

const gridClass = computed(() => {
  if (props.items.length === 1) return 'grid-cols-1';
  if (props.items.length === 2) return 'grid-cols-1 sm:grid-cols-2';
  return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
});

function iconAccentStyle(item: NavCardItem): string {
  if (item.isDir) {
    return 'background: rgba(129, 140, 248, 0.14); border-color: rgba(129, 140, 248, 0.28); color: var(--nw-accent);';
  }
  if (item.isExternal) {
    return 'background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.28); color: #38bdf8;';
  }
  if (item.fileMeta?.isPdf) {
    return 'background: rgba(239, 68, 68, 0.12); border-color: rgba(239, 68, 68, 0.28); color: #f87171;';
  }
  if (item.fileMeta) {
    return 'background: rgba(245, 158, 11, 0.12); border-color: rgba(245, 158, 11, 0.28); color: #fbbf24;';
  }
  return 'background: rgba(52, 211, 153, 0.12); border-color: rgba(52, 211, 153, 0.26); color: #34d399;';
}

function handleCardClick(e: MouseEvent, item: NavCardItem) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || item.isExternal) return;
  if (item.fileMeta?.isPdf && props.pdfPreview) {
    e.preventDefault();
    emit('preview-pdf', item.href, item.label);
    return;
  }
  if (isSpaNavigableUrl(item.href, props.currentUrl)) {
    e.preventDefault();
    emit('navigate', item.href);
  }
}
</script>

<template>
  <div class="nw-nav-grid grid gap-3" :class="gridClass">
    <a
      v-for="item in items"
      :key="item.id"
      :href="item.href"
      :target="item.isExternal ? '_blank' : undefined"
      :rel="item.isExternal ? 'noopener noreferrer' : undefined"
      class="nw-nav-card group flex flex-col justify-between gap-3.5 rounded-xl border p-4 no-underline transition-all"
      style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong);"
      @click="handleCardClick($event, item)"
    >
      <div class="flex items-start gap-3.5 min-w-0">
        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
          :style="iconAccentStyle(item)"
        >
          <Folder v-if="item.isDir" class="h-5 w-5" />
          <Globe v-else-if="item.isExternal" class="h-5 w-5" />
          <FileText v-else-if="item.fileMeta" class="h-5 w-5" />
          <BookOpen v-else class="h-5 w-5" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span
              v-if="item.category"
              class="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
              style="background: var(--nw-surface); color: var(--nw-text-muted);"
            >
              {{ item.category }}
            </span>
            <span
              v-if="item.fileMeta"
              class="nw-file-badge !ml-0"
              :class="item.fileMeta.cls"
            >
              {{ item.fileMeta.label }}
            </span>
          </div>

          <div
            class="mt-0.5 text-sm font-semibold leading-snug"
            style="color: var(--nw-text);"
          >
            {{ item.label }}
          </div>

          <p
            v-if="item.description"
            class="mt-1 line-clamp-2 text-xs leading-relaxed"
            style="color: var(--nw-text-secondary);"
          >
            {{ item.description }}
          </p>
        </div>
      </div>

      <div
        class="flex items-center justify-between gap-2 border-t pt-2.5 text-[11px]"
        style="border-color: var(--nw-border);"
      >
        <span class="truncate font-mono" style="color: var(--nw-text-muted);">
          {{ item.pathHint || (item.isExternal ? item.domain : 'Open') }}
        </span>

        <span
          class="inline-flex shrink-0 items-center gap-1 font-medium"
          style="color: var(--nw-accent);"
        >
          <span>{{ item.isExternal ? 'Visit' : item.isDir ? 'Browse' : item.fileMeta?.isPdf ? 'Preview' : 'Open' }}</span>
          <Eye v-if="item.fileMeta?.isPdf && pdfPreview" class="h-3.5 w-3.5" />
          <ArrowUpRight
            v-else-if="item.isExternal"
            class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
          <ArrowRight
            v-else
            class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </div>
    </a>
  </div>
</template>

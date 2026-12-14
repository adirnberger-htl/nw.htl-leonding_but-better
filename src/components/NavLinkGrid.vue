<script setup lang="ts">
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
  compact?: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
}>();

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
  <!-- Compact pill strip for dynamic portal actions (e.g. /abgaben/ tabs) -->
  <div
    v-if="compact"
    class="nw-nav-grid flex flex-wrap items-center gap-1.5"
  >
    <a
      v-for="item in items"
      :key="item.id"
      :href="item.href"
      :target="item.isExternal ? '_blank' : undefined"
      :rel="item.isExternal ? 'noopener noreferrer' : undefined"
      class="nw-nav-card inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium no-underline transition-colors"
      style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text);"
      @click="handleCardClick($event, item)"
    >
      <Folder v-if="item.isDir" class="h-3.5 w-3.5 opacity-70" />
      <Globe v-else-if="item.isExternal" class="h-3.5 w-3.5 opacity-70" />
      <FileText v-else-if="item.fileMeta" class="h-3.5 w-3.5 opacity-70" />
      <span>{{ item.label }}</span>
      <ArrowUpRight v-if="item.isExternal" class="h-3 w-3 opacity-55" />
    </a>
  </div>

  <!-- Clean compact grouped link list (one shared container, no card-per-link clutter) -->
  <div
    v-else
    class="nw-nav-grid overflow-hidden rounded-lg border divide-y"
    style="background: var(--nw-surface); border-color: var(--nw-border);"
  >
    <a
      v-for="item in items"
      :key="item.id"
      :href="item.href"
      :target="item.isExternal ? '_blank' : undefined"
      :rel="item.isExternal ? 'noopener noreferrer' : undefined"
      class="nw-nav-card group flex items-center justify-between gap-3 px-3 py-2 no-underline transition-colors"
      style="border-color: var(--nw-border);"
      @click="handleCardClick($event, item)"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <Folder v-if="item.isDir" class="h-4 w-4 shrink-0" style="color: var(--nw-accent);" />
        <Globe v-else-if="item.isExternal" class="h-4 w-4 shrink-0" style="color: var(--nw-accent);" />
        <FileText v-else-if="item.fileMeta" class="h-4 w-4 shrink-0" style="color: var(--nw-accent);" />
        <BookOpen v-else class="h-4 w-4 shrink-0" style="color: var(--nw-accent);" />

        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <span class="text-sm font-medium truncate" style="color: var(--nw-text);">
            {{ item.label }}
          </span>
          <span
            v-if="item.fileMeta"
            class="nw-file-badge !ml-0"
            :class="item.fileMeta.cls"
          >
            {{ item.fileMeta.label }}
          </span>
          <span
            v-if="item.description"
            class="truncate text-xs"
            style="color: var(--nw-text-secondary);"
          >
            {{ item.description }}
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2 text-xs">
        <span class="hidden sm:inline truncate max-w-44 font-mono text-[11px]" style="color: var(--nw-text-muted);">
          {{ item.isExternal ? item.domain : item.pathHint }}
        </span>
        <Eye v-if="item.fileMeta?.isPdf && pdfPreview" class="h-3.5 w-3.5" style="color: var(--nw-accent);" />
        <ArrowUpRight
          v-else-if="item.isExternal"
          class="h-3.5 w-3.5 opacity-60 group-hover:opacity-100"
          style="color: var(--nw-accent);"
        />
        <ArrowRight
          v-else
          class="h-3.5 w-3.5 opacity-60 group-hover:opacity-100"
          style="color: var(--nw-accent);"
        />
      </div>
    </a>
  </div>
</template>

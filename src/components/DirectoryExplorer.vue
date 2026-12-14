<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Archive,
  Code2,
  Download,
  Eye,
  File,
  FileText,
  FolderOpen,
  LayoutGrid,
  LayoutList,
  Search,
} from '@lucide/vue';
import type { ApacheEntry } from '@/lib/parsers/apache';
import { getFileMeta } from '@/lib/fileMeta';

type CategoryFilter = 'all' | 'pdf' | 'docs' | 'code' | 'archives';

const props = defineProps<{
  title: string;
  entries: ApacheEntry[];
  currentUrl: string;
  pdfPreview: boolean;
}>();

const emit = defineEmits<{
  (e: 'preview-pdf', url: string, title: string): void;
}>();

const query = ref('');
const activeFilter = ref<CategoryFilter>('all');
const viewMode = ref<'list' | 'grid'>('list');

// Only downloadable files live in the main area — internal folders & HTML pages are navigated via the left sidebar!
const downloadableFiles = computed(() =>
  props.entries.filter((e) => !e.isDir && !e.isParent && Boolean(getFileMeta(e.href)))
);

const topicCount = computed(() =>
  props.entries.filter((e) => !e.isParent && (e.isDir || !getFileMeta(e.href))).length
);

const cleanPathTitle = computed(() => {
  const m = props.title.match(/^Index of\s+(.+)$/i);
  return m?.[1] || props.title;
});

function matchesCategory(item: ApacheEntry, cat: CategoryFilter): boolean {
  if (cat === 'all') return true;
  const meta = getFileMeta(item.href);
  if (!meta) return false;
  if (cat === 'pdf') return meta.isPdf;
  if (cat === 'archives') return meta.cls === 'nw-badge-zip' || meta.cls === 'nw-badge-pkt';
  if (cat === 'code') return meta.cls === 'nw-badge-code';
  if (cat === 'docs') {
    return ['nw-badge-doc', 'nw-badge-ppt', 'nw-badge-xls', 'nw-badge-txt'].includes(meta.cls);
  }
  return true;
}

const visibleFiles = computed(() => {
  const q = query.value.trim().toLowerCase();
  return downloadableFiles.value.filter((f) => {
    if (!matchesCategory(f, activeFilter.value)) return false;
    if (!q) return true;
    return f.name.toLowerCase().includes(q);
  });
});

const categories: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pdf', label: 'PDFs' },
  { id: 'docs', label: 'Docs & Slides' },
  { id: 'code', label: 'Code' },
  { id: 'archives', label: 'ZIP & Packet Tracer' },
];

function iconForFile(href: string) {
  const meta = getFileMeta(href);
  if (!meta) return File;
  if (meta.cls === 'nw-badge-zip') return Archive;
  if (meta.cls === 'nw-badge-code') return Code2;
  return FileText;
}
</script>

<template>
  <section class="w-full space-y-5">
    <!-- Folder Files Header -->
    <header
      class="nw-dir-header rounded-2xl border p-6"
      style="background: linear-gradient(180deg, var(--nw-surface-elevated) 0%, var(--nw-surface) 100%); border-color: var(--nw-border-strong);"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-3.5 min-w-0">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style="background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 30%, transparent); color: var(--nw-accent);"
          >
            <FolderOpen class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <h1 class="nw-dir-title truncate text-2xl font-bold tracking-tight" style="color: var(--nw-text);">
              {{ cleanPathTitle }}
            </h1>
            <p class="mt-0.5 text-xs" style="color: var(--nw-text-secondary);">
              {{ downloadableFiles.length }} {{ downloadableFiles.length === 1 ? 'file' : 'files' }}
              <span v-if="topicCount > 0"> · Select subtopics from the left sidebar</span>
            </p>
          </div>
        </div>

        <div v-if="downloadableFiles.length > 0" class="flex items-center gap-2">
          <div
            class="flex items-center gap-2 rounded-xl border px-3 py-2 flex-1 sm:w-60"
            style="background: var(--nw-bg); border-color: var(--nw-border-strong);"
          >
            <Search class="h-4 w-4 shrink-0" style="color: var(--nw-text-muted);" />
            <input
              v-model="query"
              type="search"
              class="nw-dir-search w-full bg-transparent text-sm outline-none"
              style="color: var(--nw-text);"
              placeholder="Filter files..."
              aria-label="Filter files"
            />
          </div>

          <div
            class="inline-flex rounded-xl border p-1"
            style="background: var(--nw-bg); border-color: var(--nw-border-strong);"
          >
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors"
              :style="
                viewMode === 'list'
                  ? 'background: var(--nw-accent-soft); color: var(--nw-accent);'
                  : 'color: var(--nw-text-muted);'
              "
              title="List view"
              aria-label="List view"
              @click="viewMode = 'list'"
            >
              <LayoutList class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors"
              :style="
                viewMode === 'grid'
                  ? 'background: var(--nw-accent-soft); color: var(--nw-accent);'
                  : 'color: var(--nw-text-muted);'
              "
              title="Grid view"
              aria-label="Grid view"
              @click="viewMode = 'grid'"
            >
              <LayoutGrid class="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Category Filter Pills -->
      <div
        v-if="downloadableFiles.length > 0"
        class="mt-4 flex flex-wrap items-center gap-1.5 border-t pt-3"
        style="border-color: var(--nw-border);"
      >
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer"
          :style="
            activeFilter === cat.id
              ? 'background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 45%, transparent); color: var(--nw-accent);'
              : 'background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-secondary);'
          "
          @click="activeFilter = cat.id"
        >
          {{ cat.label }}
        </button>
      </div>
    </header>

    <!-- Downloadable Files -->
    <div v-if="downloadableFiles.length === 0" class="rounded-2xl border p-8 text-center" style="background: var(--nw-surface); border-color: var(--nw-border);">
      <p class="text-sm" style="color: var(--nw-text-secondary);">
        Pick a topic from the left sidebar to open its lecture notes.
      </p>
    </div>

    <template v-else>
      <!-- List View -->
      <div
        v-if="viewMode === 'list'"
        class="nw-dir-list overflow-hidden rounded-xl border"
        style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
      >
        <div
          class="nw-dir-row nw-dir-head grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider"
          style="background: var(--nw-surface-elevated); border-color: var(--nw-border); color: var(--nw-text-muted);"
        >
          <span>File</span>
          <span class="nw-dir-date hidden sm:inline w-36 text-right">Modified</span>
          <span class="nw-dir-size w-16 text-right">Size</span>
        </div>

        <div
          v-if="visibleFiles.length === 0"
          class="px-4 py-10 text-center text-sm"
          style="color: var(--nw-text-muted);"
        >
          No files match current filter.
        </div>

        <div
          v-for="item in visibleFiles"
          :key="item.href"
          class="nw-dir-row grid grid-cols-[1fr_auto_auto] items-center gap-4 border-b px-4 py-3 text-sm last:border-b-0 transition-colors"
          style="border-color: var(--nw-border);"
        >
          <div class="nw-dir-name flex items-center gap-2.5 min-w-0">
            <component
              :is="iconForFile(item.href)"
              class="h-4 w-4 shrink-0"
              style="color: var(--nw-text-muted);"
            />

            <a
              :href="item.resolvedUrl"
              download
              class="truncate font-medium no-underline hover:underline"
              style="color: var(--nw-text);"
            >
              {{ item.name }}
            </a>

            <template v-if="getFileMeta(item.href)">
              <span
                class="nw-file-badge shrink-0"
                :class="getFileMeta(item.href)?.cls"
              >
                {{ getFileMeta(item.href)?.label }}
              </span>

              <button
                v-if="pdfPreview && getFileMeta(item.href)?.isPdf"
                type="button"
                class="nw-preview-btn shrink-0"
                title="Quick preview PDF"
                @click.prevent="emit('preview-pdf', item.resolvedUrl, item.name)"
              >
                <Eye class="h-3 w-3" />
                <span>Preview</span>
              </button>
            </template>
          </div>

          <div
            class="nw-dir-date hidden sm:block w-36 text-right font-mono text-xs"
            style="color: var(--nw-text-muted);"
          >
            {{ item.date || '-' }}
          </div>

          <div
            class="nw-dir-size w-16 text-right font-mono text-xs font-medium"
            style="color: var(--nw-text-secondary);"
          >
            {{ item.size || '-' }}
          </div>
        </div>
      </div>

      <!-- Grid View -->
      <div v-else class="nw-dir-list grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div
          v-for="item in visibleFiles"
          :key="item.href"
          class="flex flex-col justify-between gap-3 rounded-xl border p-4"
          style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
        >
          <div class="flex items-start gap-3 min-w-0">
            <div
              class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
              style="background: var(--nw-surface-elevated); border-color: var(--nw-border); color: var(--nw-accent);"
            >
              <component :is="iconForFile(item.href)" class="h-4 w-4" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span
                  v-if="getFileMeta(item.href)"
                  class="nw-file-badge !ml-0"
                  :class="getFileMeta(item.href)?.cls"
                >
                  {{ getFileMeta(item.href)?.label }}
                </span>
                <span class="text-[11px] font-mono" style="color: var(--nw-text-muted);">
                  {{ item.size || '-' }}
                </span>
              </div>
              <a
                :href="item.resolvedUrl"
                download
                class="mt-1 block truncate text-sm font-semibold no-underline hover:underline"
                style="color: var(--nw-text);"
              >
                {{ item.name }}
              </a>
              <div class="text-[11px] font-mono" style="color: var(--nw-text-muted);">
                {{ item.date || '-' }}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              v-if="pdfPreview && getFileMeta(item.href)?.isPdf"
              type="button"
              class="nw-preview-btn !ml-0 flex-1 justify-center py-1.5 text-xs"
              @click.prevent="emit('preview-pdf', item.resolvedUrl, item.name)"
            >
              <Eye class="h-3.5 w-3.5" />
              <span>Preview</span>
            </button>
            <a
              :href="item.resolvedUrl"
              download
              class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium no-underline"
              style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
            >
              <Download class="h-3.5 w-3.5" />
              <span>Download</span>
            </a>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

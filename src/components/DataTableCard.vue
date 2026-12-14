<script setup lang="ts">
import { computed, onMounted, ref, watch, type ComponentPublicInstance } from 'vue';
import { Search, Table2 } from '@lucide/vue';
import { copyText } from '@/lib/ai';
import { isSafeMediaUrl, isSpaNavigableUrl } from '@/lib/fileMeta';
import type { TableBlockData } from '@/lib/parsers/structuredLecture';

const props = defineProps<{
  data: TableBlockData;
  currentUrl: string;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
  (e: 'toast', message: string): void;
}>();

const filterQuery = ref('');
const layoutHostRef = ref<HTMLElement | null>(null);

const filteredRows = computed(() => {
  const q = filterQuery.value.trim().toLowerCase();
  if (!q) return props.data.rows;
  return props.data.rows.filter((row) => row.searchText.includes(q));
});

function mountCellNode(el: Element | ComponentPublicInstance | null, node: HTMLDivElement) {
  if (!el || !(el instanceof HTMLElement)) return;
  if (el.firstChild !== node) {
    el.replaceChildren(node);
  }
}

function mountLayoutTable() {
  if (props.data.isData || !layoutHostRef.value) return;
  layoutHostRef.value.replaceChildren(props.data.htmlNode);
}

async function handleTableClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  if (!target) return;

  const inlineCode = target.closest<HTMLElement>('[data-nw-inline-copy]');
  if (inlineCode) {
    const text = (inlineCode.textContent || '').trim();
    if (text && (await copyText(text))) {
      emit('toast', `Copied: ${text.slice(0, 36)}`);
    }
    return;
  }

  const previewBtn = target.closest<HTMLButtonElement>('[data-nw-preview-url]');
  if (previewBtn) {
    e.preventDefault();
    e.stopPropagation();
    const url = previewBtn.getAttribute('data-nw-preview-url') || '';
    const title = previewBtn.getAttribute('data-nw-preview-title') || 'PDF Preview';
    if (isSafeMediaUrl(url)) {
      emit('preview-pdf', url, title);
    }
    return;
  }

  const link = target.closest<HTMLAnchorElement>('a[href]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.getAttribute('target') === '_blank') return;

  const href = link.getAttribute('href') || '';
  if (isSpaNavigableUrl(href, props.currentUrl)) {
    e.preventDefault();
  }
}

watch(() => props.data, mountLayoutTable);
onMounted(mountLayoutTable);
</script>

<template>
  <div
    v-if="data.isData"
    class="nw-table-wrap overflow-hidden rounded-xl border"
    style="background: var(--nw-bg-subtle); border-color: var(--nw-border-strong);"
    @click="handleTableClick"
  >
    <div
      v-if="data.rows.length >= 6"
      class="flex items-center justify-between gap-3 border-b px-4 py-2.5"
      style="background: var(--nw-surface-elevated); border-color: var(--nw-border);"
    >
      <div class="flex items-center gap-2 text-xs font-medium" style="color: var(--nw-text-secondary);">
        <Table2 class="h-3.5 w-3.5" style="color: var(--nw-accent);" />
        <span>{{ filteredRows.length }} rows</span>
      </div>
      <div
        class="flex items-center gap-2 rounded-lg border px-2.5 py-1"
        style="background: var(--nw-bg); border-color: var(--nw-border);"
      >
        <Search class="h-3.5 w-3.5" style="color: var(--nw-text-muted);" />
        <input
          v-model="filterQuery"
          type="search"
          placeholder="Filter rows..."
          class="w-40 bg-transparent text-xs outline-none"
          style="color: var(--nw-text);"
        />
      </div>
    </div>

    <div class="overflow-x-auto">
      <table class="nw-data-table w-full border-collapse text-left text-sm">
        <thead v-if="data.headers.length > 0">
          <tr
            class="border-b"
            style="background: var(--nw-surface-elevated); border-color: var(--nw-border);"
          >
            <th
              v-for="(header, hIdx) in data.headers"
              :key="hIdx"
              class="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider"
              style="color: var(--nw-text-secondary);"
            >
              {{ header }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(row, rIdx) in filteredRows"
            :key="rIdx"
            class="border-b last:border-b-0 transition-colors"
            style="border-color: var(--nw-border);"
          >
            <td
              v-for="(cellNode, cIdx) in row.cells"
              :key="cIdx"
              class="px-4 py-3 align-top text-[13.5px]"
              :class="cIdx === 0 ? 'font-medium' : ''"
              :style="cIdx === 0 ? 'color: var(--nw-text);' : 'color: var(--nw-text-secondary);'"
            >
              <div :ref="(el) => mountCellNode(el, cellNode)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

  <div v-else ref="layoutHostRef" class="w-full" @click="handleTableClick" />
</template>

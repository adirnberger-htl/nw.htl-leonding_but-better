<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { FileText, Hash, Link2, Navigation, Search } from '@lucide/vue';
import type { SearchItem } from '@/lib/parsers/lecture';

const props = defineProps<{
  items: SearchItem[];
}>();

const emit = defineEmits<{
  (e: 'select', item: SearchItem): void;
  (e: 'close'): void;
}>();

const query = ref('');
const selectedIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const results = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return props.items.slice(0, 40);
  return props.items
    .filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.kind.toLowerCase().includes(q)
    )
    .slice(0, 40);
});

watch(query, () => {
  selectedIndex.value = 0;
});

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (results.value.length > 0) {
      selectedIndex.value = (selectedIndex.value + 1) % results.value.length;
    }
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (results.value.length > 0) {
      selectedIndex.value = (selectedIndex.value - 1 + results.value.length) % results.value.length;
    }
    return;
  }
  if (e.key === 'Enter') {
    const active = results.value[selectedIndex.value];
    if (active) {
      e.preventDefault();
      emit('select', active);
    }
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  await nextTick();
  inputRef.value?.focus();
});

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <div
    class="nw-modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/65 pt-[12vh] px-4 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
    aria-label="Quick search"
    @click.self="emit('close')"
  >
    <div
      class="w-full max-w-xl overflow-hidden rounded-2xl border shadow-2xl"
      style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong);"
    >
      <div
        class="flex items-center gap-3 border-b px-4 py-3"
        style="border-color: var(--nw-border);"
      >
        <Search class="h-4 w-4 shrink-0" style="color: var(--nw-text-muted);" />
        <input
          ref="inputRef"
          v-model="query"
          type="search"
          placeholder="Search headings, files, or navigation…"
          class="w-full bg-transparent text-sm outline-none"
          style="color: var(--nw-text);"
        />
        <kbd
          class="rounded border px-1.5 py-0.5 text-[10px] font-mono"
          style="border-color: var(--nw-border-strong); color: var(--nw-text-muted);"
        >
          ESC
        </kbd>
      </div>

      <div class="max-h-80 overflow-y-auto p-2">
        <div
          v-if="results.length === 0"
          class="py-10 text-center text-sm"
          style="color: var(--nw-text-muted);"
        >
          No matching results.
        </div>

        <button
          v-for="(item, idx) in results"
          :key="item.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors cursor-pointer"
          :style="
            idx === selectedIndex
              ? 'background: var(--nw-accent-soft); color: var(--nw-text);'
              : 'color: var(--nw-text-secondary);'
          "
          @mouseenter="selectedIndex = idx"
          @click="emit('select', item)"
        >
          <span class="flex items-center gap-2.5 min-w-0">
            <Hash v-if="item.kind === 'Heading'" class="h-3.5 w-3.5 shrink-0 opacity-70" />
            <FileText v-else-if="item.kind === 'File'" class="h-3.5 w-3.5 shrink-0 opacity-70" />
            <Navigation v-else-if="item.kind === 'Navigation'" class="h-3.5 w-3.5 shrink-0 opacity-70" />
            <Link2 v-else class="h-3.5 w-3.5 shrink-0 opacity-70" />
            <span class="truncate">{{ item.label }}</span>
          </span>
          <span
            class="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
            style="background: var(--nw-surface); color: var(--nw-text-muted);"
          >
            {{ item.source }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

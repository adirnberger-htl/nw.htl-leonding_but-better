<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import { Download, ExternalLink, X } from '@lucide/vue';

defineProps<{
  url: string;
  title: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close');
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    class="nw-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
    :aria-label="title"
    @click.self="emit('close')"
  >
    <div
      class="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
      style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
    >
      <div
        class="flex items-center justify-between gap-3 border-b px-4 py-3"
        style="border-color: var(--nw-border);"
      >
        <div class="truncate text-sm font-semibold" style="color: var(--nw-text);">
          {{ title }}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <a
            :href="url"
            download
            class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium no-underline transition-colors"
            style="border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
          >
            <Download class="h-3.5 w-3.5" />
            Download
          </a>
          <a
            :href="url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium no-underline transition-colors"
            style="border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
          >
            <ExternalLink class="h-3.5 w-3.5" />
            New tab
          </a>
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer"
            style="border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
            aria-label="Close PDF preview"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
      </div>

      <iframe
        :src="url"
        :title="title"
        class="h-full w-full flex-1 border-0 bg-white"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { Moon, Sun, X } from '@lucide/vue';

const props = defineProps<{
  origSrc: string;
  darkSrc: string | null;
  alt: string;
  preferDark: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const showDark = ref(props.preferDark && Boolean(props.darkSrc));
const activeSrc = computed(() => (showDark.value && props.darkSrc ? props.darkSrc : props.origSrc));

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close');
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    class="nw-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    role="dialog"
    aria-modal="true"
    :aria-label="alt || 'Image preview'"
    @click.self="emit('close')"
  >
    <div
      class="flex max-h-[92vh] max-w-[92vw] flex-col overflow-hidden rounded-2xl border shadow-2xl"
      style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
    >
      <div
        class="flex items-center justify-between gap-4 border-b px-4 py-2.5"
        style="border-color: var(--nw-border);"
      >
        <div class="truncate text-xs font-medium" style="color: var(--nw-text-secondary);">
          {{ alt || 'Diagram preview' }}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button
            v-if="darkSrc"
            type="button"
            class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer"
            style="border-color: var(--nw-border-strong); color: var(--nw-text);"
            @click="showDark = !showDark"
          >
            <Sun v-if="showDark" class="h-3.5 w-3.5" />
            <Moon v-else class="h-3.5 w-3.5" />
            {{ showDark ? 'Original colors' : 'Dark adapted' }}
          </button>
          <button
            type="button"
            class="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer"
            style="border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
            aria-label="Close image preview"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
        </div>
      </div>

      <div class="overflow-auto p-4 flex items-center justify-center">
        <img
          :src="activeSrc"
          :alt="alt"
          class="max-h-[78vh] max-w-full rounded-lg object-contain"
        />
      </div>
    </div>
  </div>
</template>

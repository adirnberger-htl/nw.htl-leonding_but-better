<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { Check, Copy, Terminal } from '@lucide/vue';
import { copyText } from '@/lib/ai';
import type { CodeBlockData } from '@/lib/parsers/structuredLecture';

const props = defineProps<{
  data: CodeBlockData;
}>();

const emit = defineEmits<{
  (e: 'toast', message: string): void;
}>();

const copied = ref(false);
const preHostRef = ref<HTMLElement | null>(null);

function mountPre() {
  const host = preHostRef.value;
  if (!host) return;
  host.replaceChildren(props.data.preNode);
}

async function handleCopy() {
  if (await copyText(props.data.code)) {
    copied.value = true;
    emit('toast', 'Copied to clipboard');
    window.setTimeout(() => {
      copied.value = false;
    }, 1500);
  }
}

watch(() => props.data.preNode, mountPre);
onMounted(mountPre);
</script>

<template>
  <div
    class="nw-code-wrap overflow-hidden rounded-lg border"
    style="background: var(--nw-code-bg); border-color: var(--nw-border);"
  >
    <!-- Minimal header bar so Copy button never overlaps wide ASCII diagrams/headers -->
    <div
      class="flex items-center justify-between gap-3 border-b px-3 py-1.5"
      style="background: var(--nw-surface); border-color: var(--nw-border);"
    >
      <div class="flex items-center gap-1.5 text-[11px] font-medium" style="color: var(--nw-text-muted);">
        <Terminal class="h-3 w-3" style="color: var(--nw-accent);" />
        <span>{{ data.language }}</span>
      </div>

      <button
        type="button"
        class="nw-copy-btn inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer"
        :class="copied ? 'nw-copied' : ''"
        :style="copied ? 'color: #34d399;' : 'color: var(--nw-text-secondary);'"
        aria-label="Copy code snippet"
        @click="handleCopy"
      >
        <Check v-if="copied" class="h-3 w-3" />
        <Copy v-else class="h-3 w-3" />
        <span>{{ copied ? 'Copied' : 'Copy' }}</span>
      </button>
    </div>

    <!-- Verbatim original <pre> preserving exact spaces, tabs, <br>, and emphasis -->
    <div ref="preHostRef" class="nw-pre-scroll overflow-x-auto px-3.5 py-2.5" />
  </div>
</template>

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
    class="nw-code-wrap overflow-hidden rounded-xl border"
    style="background: var(--nw-code-bg); border-color: var(--nw-border-strong);"
  >
    <!-- Minimal header bar so Copy button never overlaps wide ASCII diagrams/headers -->
    <div
      class="flex items-center justify-between gap-3 border-b px-3.5 py-2"
      style="background: var(--nw-surface); border-color: var(--nw-border);"
    >
      <div class="flex items-center gap-2 text-xs font-medium" style="color: var(--nw-text-secondary);">
        <Terminal class="h-3.5 w-3.5" style="color: var(--nw-accent);" />
        <span>{{ data.language }}</span>
      </div>

      <button
        type="button"
        class="nw-copy-btn inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer"
        :class="copied ? 'nw-copied' : ''"
        style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong);"
        :style="copied ? 'color: #34d399; border-color: rgba(52, 211, 153, 0.45);' : 'color: var(--nw-text-secondary);'"
        aria-label="Copy code snippet"
        @click="handleCopy"
      >
        <Check v-if="copied" class="h-3.5 w-3.5" />
        <Copy v-else class="h-3.5 w-3.5" />
        <span>{{ copied ? 'Copied' : 'Copy' }}</span>
      </button>
    </div>

    <!-- Verbatim original <pre> preserving exact spaces, tabs, <br>, and emphasis -->
    <div ref="preHostRef" class="nw-pre-scroll overflow-x-auto px-4 py-3.5" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Image as ImageIcon, Maximize2, Moon, Sun } from '@lucide/vue';
import { buildDarkAdaptedDataUrl } from '@/lib/imageAdapt';
import type { FigureBlockData } from '@/lib/parsers/structuredLecture';
import type { ResolvedTheme } from '@/lib/prefs';

const props = defineProps<{
  data: FigureBlockData;
  resolvedTheme: ResolvedTheme;
}>();

const emit = defineEmits<{
  (e: 'open-lightbox', payload: { origSrc: string; darkSrc: string | null; alt: string }): void;
}>();

const imgRef = ref<HTMLImageElement | null>(null);
const svgHostRef = ref<HTMLElement | null>(null);
const darkSrc = ref<string | null>(null);
const imgKind = ref<'recolored' | 'dark-native' | 'color-soft' | 'pending'>('pending');
const forceOriginal = ref(false);

const displaySrc = computed(() => {
  if (props.data.kind !== 'img') return '';
  if (props.resolvedTheme === 'dark' && !forceOriginal.value && darkSrc.value) {
    return darkSrc.value;
  }
  return props.data.src || '';
});

function processLoadedImg() {
  const img = imgRef.value;
  if (!img || props.data.kind !== 'img') return;
  if (imgKind.value !== 'pending') return;

  try {
    const result = buildDarkAdaptedDataUrl(img);
    if (result.kind === 'recolored' && result.dataUrl) {
      darkSrc.value = result.dataUrl;
      imgKind.value = 'recolored';
    } else if (result.kind === 'dark-native') {
      imgKind.value = 'dark-native';
    } else {
      imgKind.value = 'color-soft';
    }
  } catch {
    imgKind.value = 'color-soft';
  }
}

function mountSvg() {
  if (props.data.kind !== 'svg' || !svgHostRef.value || !props.data.svgNode) return;
  svgHostRef.value.replaceChildren(props.data.svgNode);
}

watch(() => props.data, mountSvg);

onMounted(() => {
  mountSvg();
  if (imgRef.value?.complete && imgRef.value.naturalWidth > 0) {
    processLoadedImg();
  }
});
</script>

<template>
  <figure
    class="overflow-hidden rounded-xl border"
    style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
  >
    <!-- Header bar -->
    <div
      class="flex items-center justify-between gap-3 border-b px-3.5 py-2"
      style="background: var(--nw-surface-elevated); border-color: var(--nw-border);"
    >
      <div class="flex items-center gap-2 min-w-0 text-xs font-medium" style="color: var(--nw-text-secondary);">
        <ImageIcon class="h-3.5 w-3.5 shrink-0" style="color: var(--nw-accent);" />
        <span class="truncate">{{ data.alt || 'Diagram' }}</span>
      </div>

      <div v-if="data.kind === 'img'" class="flex items-center gap-1.5 shrink-0">
        <button
          v-if="darkSrc && resolvedTheme === 'dark'"
          type="button"
          class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
          style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
          @click="forceOriginal = !forceOriginal"
        >
          <Sun v-if="!forceOriginal" class="h-3 w-3" />
          <Moon v-else class="h-3 w-3" />
          <span>{{ forceOriginal ? 'Dark' : 'Original' }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
          style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
          title="Zoom diagram"
          @click="emit('open-lightbox', { origSrc: data.src || '', darkSrc, alt: data.alt })"
        >
          <Maximize2 class="h-3 w-3" />
          <span>Zoom</span>
        </button>
      </div>
    </div>

    <!-- Media canvas -->
    <div class="flex items-center justify-center p-4" style="background: var(--nw-bg-subtle);">
      <img
        v-if="data.kind === 'img'"
        ref="imgRef"
        :src="displaySrc"
        :alt="data.alt"
        :width="data.width"
        :height="data.height"
        :data-nw-orig-src="data.src"
        :data-nw-dark-src="darkSrc || undefined"
        class="nw-diagram-img nw-zoomable max-h-[520px] object-contain"
        :class="{
          'nw-img-recolored': imgKind === 'recolored',
          'nw-img-dark-native': imgKind === 'dark-native',
          'nw-img-color-soft': imgKind === 'color-soft',
        }"
        @load="processLoadedImg"
        @click="emit('open-lightbox', { origSrc: data.src || '', darkSrc, alt: data.alt })"
      />

      <div v-else ref="svgHostRef" class="flex items-center justify-center" />
    </div>
  </figure>
</template>

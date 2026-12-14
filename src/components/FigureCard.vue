<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { Maximize2, Moon, Sun } from '@lucide/vue';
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
  <figure class="my-2 inline-flex max-w-full flex-col gap-1.5">
    <div
      class="inline-flex items-center justify-center rounded-lg border p-2.5"
      style="background: var(--nw-surface); border-color: var(--nw-border);"
    >
      <img
        v-if="data.kind === 'img'"
        ref="imgRef"
        :src="displaySrc"
        :alt="data.alt"
        :width="data.width"
        :height="data.height"
        :data-nw-orig-src="data.src"
        :data-nw-dark-src="darkSrc || undefined"
        class="nw-diagram-img nw-zoomable max-h-[520px] rounded object-contain"
        :class="{
          'nw-img-recolored': imgKind === 'recolored',
          'nw-img-dark-native': imgKind === 'dark-native',
          'nw-img-color-soft': imgKind === 'color-soft',
        }"
        @load="processLoadedImg"
        @click="emit('open-lightbox', { origSrc: data.src || '', darkSrc, alt: data.alt })"
      />

      <div v-else ref="svgHostRef" class="inline-flex items-center" />
    </div>

    <figcaption
      v-if="data.kind === 'img' || data.alt"
      class="flex flex-wrap items-center gap-3 text-xs"
      style="color: var(--nw-text-muted);"
    >
      <span v-if="data.alt" class="truncate">{{ data.alt }}</span>

      <div v-if="data.kind === 'img'" class="inline-flex items-center gap-2">
        <button
          v-if="darkSrc && resolvedTheme === 'dark'"
          type="button"
          class="inline-flex items-center gap-1 cursor-pointer transition-colors hover:underline"
          style="color: var(--nw-text-secondary);"
          @click="forceOriginal = !forceOriginal"
        >
          <Sun v-if="!forceOriginal" class="h-3 w-3" />
          <Moon v-else class="h-3 w-3" />
          <span>{{ forceOriginal ? 'Dark' : 'Original' }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-1 cursor-pointer transition-colors hover:underline"
          style="color: var(--nw-text-secondary);"
          title="Zoom diagram"
          @click="emit('open-lightbox', { origSrc: data.src || '', darkSrc, alt: data.alt })"
        >
          <Maximize2 class="h-3 w-3" />
          <span>Zoom</span>
        </button>
      </div>
    </figcaption>
  </figure>
</template>

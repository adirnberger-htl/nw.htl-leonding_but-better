<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { copyText } from '@/lib/ai';
import { isSafeMediaUrl, isSpaNavigableUrl } from '@/lib/fileMeta';
import { enhanceImagesInRoot, syncAdaptedImages } from '@/lib/imageAdapt';
import type { ResolvedTheme } from '@/lib/prefs';

const props = defineProps<{
  node: HTMLDivElement;
  currentUrl: string;
  resolvedTheme: ResolvedTheme;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'scroll-to', id: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
  (e: 'open-lightbox', payload: { origSrc: string; darkSrc: string | null; alt: string }): void;
  (e: 'toast', message: string): void;
}>();

const hostRef = ref<HTMLElement | null>(null);

function mountNode() {
  const host = hostRef.value;
  if (!host) return;
  host.replaceChildren(props.node);
  enhanceImagesInRoot(host, () => props.resolvedTheme);
  syncAdaptedImages(host, props.resolvedTheme);
}

async function handleClick(e: MouseEvent) {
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

  const img = target.closest<HTMLImageElement>('img.nw-zoomable');
  if (img && !img.closest('a[href]')) {
    e.preventDefault();
    const origSrc = img.dataset.nwOrigSrc || img.src;
    const darkSrc = img.dataset.nwDarkSrc || null;
    if (isSafeMediaUrl(origSrc, true)) {
      emit('open-lightbox', { origSrc, darkSrc, alt: img.alt || '' });
    }
    return;
  }

  const link = target.closest<HTMLAnchorElement>('a[href]');
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.getAttribute('target') === '_blank') return;

  const href = link.getAttribute('href') || '';
  if (href.startsWith('#')) {
    e.preventDefault();
    emit('scroll-to', href.slice(1));
    return;
  }

  // Internal cross-page links are handled exclusively by the left sidebar (keep outside links & downloads active!)
  if (isSpaNavigableUrl(href, props.currentUrl)) {
    e.preventDefault();
  }
}

watch(() => props.node, mountNode);
watch(
  () => props.resolvedTheme,
  (theme) => syncAdaptedImages(hostRef.value, theme)
);
onMounted(mountNode);
</script>

<template>
  <div ref="hostRef" class="w-full" @click="handleClick" />
</template>

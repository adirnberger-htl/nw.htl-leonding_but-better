<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ArrowUpRight, ChevronDown, Copy, Hash, Sparkles } from '@lucide/vue';
import type { AiProvider } from '@/lib/ai';
import type { StructuredLecture } from '@/lib/parsers/structuredLecture';
import type { ResolvedTheme } from '@/lib/prefs';
import CalloutBanner from './CalloutBanner.vue';
import CodeBlockCard from './CodeBlockCard.vue';
import DataTableCard from './DataTableCard.vue';
import FigureCard from './FigureCard.vue';
import NavLinkGrid from './NavLinkGrid.vue';
import ProseFragment from './ProseFragment.vue';
import ResourceGrid from './ResourceGrid.vue';

const props = defineProps<{
  lecture: StructuredLecture;
  currentUrl: string;
  resolvedTheme: ResolvedTheme;
  pdfPreview: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
  (e: 'open-lightbox', payload: { origSrc: string; darkSrc: string | null; alt: string }): void;
  (e: 'ask-ai', provider: AiProvider): void;
  (e: 'toast', message: string): void;
}>();

const articleRef = ref<HTMLElement | null>(null);
const tocListRef = ref<HTMLElement | null>(null);
const activeHeadingId = ref<string>(props.lecture.headings[0]?.id || '');
const markerTop = ref(0);
const markerHeight = ref(0);
const markerVisible = ref(false);
const aiMenuOpen = ref(false);
const aiWrapRef = ref<HTMLElement | null>(null);

function onDocClick(e: MouseEvent) {
  if (!aiMenuOpen.value) return;
  const path = e.composedPath();
  if (aiWrapRef.value && !path.includes(aiWrapRef.value)) {
    aiMenuOpen.value = false;
  }
}

function onDocKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && aiMenuOpen.value) {
    aiMenuOpen.value = false;
  }
}

function handleAi(provider: AiProvider) {
  aiMenuOpen.value = false;
  emit('ask-ai', provider);
}

function updateTocMarker() {
  const listEl = tocListRef.value;
  if (!listEl || !activeHeadingId.value) {
    markerVisible.value = false;
    return;
  }
  const activeBtn = listEl.querySelector<HTMLElement>(
    `[data-toc-id="${CSS.escape(activeHeadingId.value)}"]`
  );
  if (!activeBtn) {
    markerVisible.value = false;
    return;
  }
  markerTop.value = activeBtn.offsetTop + 4;
  markerHeight.value = Math.max(16, activeBtn.offsetHeight - 8);
  markerVisible.value = true;
}

function syncActiveHeadingOnScroll() {
  const root = articleRef.value;
  const headings = props.lecture.headings;
  if (!root || headings.length === 0) return;

  const threshold = 110;
  let currentId = headings[0]!.id;

  for (const h of headings) {
    const el = root.querySelector<HTMLElement>(`#${CSS.escape(h.id)}`);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= threshold) {
      currentId = h.id;
    } else {
      break;
    }
  }

  if (currentId !== activeHeadingId.value) {
    activeHeadingId.value = currentId;
  }
  updateTocMarker();
}

function scrollToHeading(id: string) {
  const root = articleRef.value;
  if (!root || !id) return;
  activeHeadingId.value = id;
  updateTocMarker();
  const escaped = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
  const target = root.querySelector(`#${escaped}`) || root.querySelector(`[name="${escaped}"]`);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

watch(
  () => props.lecture,
  async (nextLecture) => {
    aiMenuOpen.value = false;
    activeHeadingId.value = nextLecture.headings[0]?.id || '';
    await nextTick();
    updateTocMarker();
  }
);

watch(activeHeadingId, () => {
  nextTick(updateTocMarker);
});

onMounted(async () => {
  window.addEventListener('scroll', syncActiveHeadingOnScroll, { passive: true });
  window.addEventListener('resize', updateTocMarker, { passive: true });
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKeydown);
  await nextTick();
  updateTocMarker();
});

onUnmounted(() => {
  window.removeEventListener('scroll', syncActiveHeadingOnScroll);
  window.removeEventListener('resize', updateTocMarker);
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onDocKeydown);
});

defineExpose({
  scrollToHeading,
  getContentElement: () => props.lecture.rawMarkdownRoot,
});
</script>

<template>
  <div class="flex items-start gap-12">
    <!-- Open Editorial Reading Column (no trapping outer boxes) -->
    <article ref="articleRef" class="nw-lecture-article min-w-0 flex-1 pb-16">
      <!-- Open Page Header -->
      <header class="border-b pb-4 mb-6" style="border-color: var(--nw-border);">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div
              class="text-[11px] font-semibold uppercase tracking-wider"
              style="color: var(--nw-accent);"
            >
              {{ lecture.eyebrow }}
            </div>

            <h1
              class="mt-1 text-2xl sm:text-3xl font-bold tracking-tight leading-tight"
              style="color: var(--nw-text);"
            >
              {{ lecture.title }}
            </h1>

            <p
              v-if="lecture.subtitle"
              class="mt-1 text-sm"
              style="color: var(--nw-text-secondary);"
            >
              {{ lecture.subtitle }}
            </p>
          </div>

          <div v-if="lecture.isContentPage" ref="aiWrapRef" class="relative shrink-0 sm:pt-1">
            <button
              type="button"
              class="nw-btn nw-btn-ai inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all cursor-pointer"
              aria-haspopup="menu"
              :aria-expanded="aiMenuOpen"
              @click="aiMenuOpen = !aiMenuOpen"
            >
              <Sparkles class="h-3.5 w-3.5" />
              <span>Ask AI</span>
              <ChevronDown
                class="h-3.5 w-3.5 opacity-80 transition-transform"
                :class="aiMenuOpen ? 'rotate-180' : ''"
              />
            </button>

            <div
              class="nw-ai-menu absolute left-0 sm:left-auto sm:right-0 z-20 mt-1.5 w-52 rounded-xl border p-1.5 shadow-2xl transition-all"
              :class="
                aiMenuOpen
                  ? 'opacity-100 pointer-events-auto translate-y-0'
                  : 'opacity-0 pointer-events-none -translate-y-1'
              "
              style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong);"
              role="menu"
            >
              <button
                type="button"
                class="nw-ai-item nw-ai-item-claude flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
                style="color: var(--nw-text);"
                role="menuitem"
                @click="handleAi('claude')"
              >
                <span class="flex items-center gap-2">
                  <span class="nw-ai-dot-claude h-2 w-2 rounded-full shrink-0" />
                  <span>Ask Claude</span>
                </span>
                <ArrowUpRight class="h-3.5 w-3.5 opacity-60" />
              </button>
              <button
                type="button"
                class="nw-ai-item nw-ai-item-gemini flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
                style="color: var(--nw-text);"
                role="menuitem"
                @click="handleAi('gemini')"
              >
                <span class="flex items-center gap-2">
                  <span class="nw-ai-dot-gemini h-2 w-2 rounded-full shrink-0" />
                  <span>Ask Gemini</span>
                </span>
                <ArrowUpRight class="h-3.5 w-3.5 opacity-60" />
              </button>
              <div class="my-1 border-t" style="border-color: var(--nw-border);" />
              <button
                type="button"
                class="nw-ai-item flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
                style="color: var(--nw-text-secondary);"
                role="menuitem"
                @click="handleAi('copy')"
              >
                <Copy class="h-3.5 w-3.5" />
                <span>Copy page markdown</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <!-- Mobile / Tablet Clay-style Collapsible "On this page" -->
      <details
        v-if="lecture.headings.length >= 2"
        class="xl:hidden mb-8 rounded-xl border text-sm"
        style="border-color: var(--nw-border-strong); background: var(--nw-surface);"
      >
        <summary
          class="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 font-semibold"
          style="color: var(--nw-text);"
        >
          <span>On this page</span>
          <ChevronDown class="h-4 w-4 opacity-60" />
        </summary>
        <div class="px-4 pb-3 pt-1">
          <nav aria-label="On this page" class="relative text-sm">
            <div class="absolute inset-y-0 left-0 w-px" style="background: var(--nw-border-strong);" />
            <ul class="m-0 list-none p-0 space-y-0.5">
              <li v-for="h in lecture.headings" :key="h.id">
                <button
                  type="button"
                  class="block w-full truncate py-1 text-left transition-opacity cursor-pointer"
                  :class="h.level === 3 ? 'pl-6' : 'pl-3'"
                  :style="
                    activeHeadingId === h.id
                      ? 'color: var(--nw-accent); font-weight: 500; opacity: 1;'
                      : 'color: var(--nw-text-secondary); opacity: 0.75;'
                  "
                  @click="scrollToHeading(h.id)"
                >
                  {{ h.text }}
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </details>

      <!-- Open Flowing Sections (no outer boxes) -->
      <div class="space-y-7">
        <section
          v-for="sec in lecture.sections"
          :key="sec.id"
          class="space-y-3.5"
        >
          <div
            v-if="sec.heading"
            :id="sec.heading.anchorId"
            class="scroll-mt-20 border-b pb-1.5"
            style="border-color: var(--nw-border);"
          >
            <h2
              class="group flex items-center gap-2 text-lg sm:text-xl font-bold tracking-tight"
              style="color: var(--nw-text);"
            >
              <span>{{ sec.heading.text }}</span>
              <Hash class="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-40" />
            </h2>
          </div>

          <div class="space-y-3.5">
            <template v-for="block in sec.blocks" :key="block.id">
              <div
                v-if="block.type === 'heading'"
                :id="block.anchorId"
                class="scroll-mt-20 pt-2"
              >
                <h3
                  v-if="block.level === 3"
                  class="text-lg font-semibold tracking-tight"
                  style="color: var(--nw-text);"
                >
                  {{ block.text }}
                </h3>
                <h4
                  v-else
                  class="text-base font-semibold"
                  style="color: var(--nw-text);"
                >
                  {{ block.text }}
                </h4>
              </div>

              <CalloutBanner
                v-else-if="block.type === 'callout'"
                :data="block.data"
              />

              <NavLinkGrid
                v-else-if="
                  block.type === 'navGrid' &&
                  (lecture.isDynamicApp ||
                    block.items.some((i) => i.isExternal || i.isDynamicApp || Boolean(i.fileMeta)))
                "
                :items="
                  lecture.isDynamicApp
                    ? block.items
                    : block.items.filter((i) => i.isExternal || i.isDynamicApp || Boolean(i.fileMeta))
                "
                :current-url="currentUrl"
                :pdf-preview="pdfPreview"
                :compact="lecture.isDynamicApp"
                @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
              />

              <ResourceGrid
                v-else-if="block.type === 'resources'"
                :items="block.items"
                :pdf-preview="pdfPreview"
                @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
              />

              <CodeBlockCard
                v-else-if="block.type === 'code'"
                :data="block.data"
                @toast="emit('toast', $event)"
              />

              <DataTableCard
                v-else-if="block.type === 'table'"
                :data="block.data"
                :current-url="currentUrl"
                @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
                @toast="emit('toast', $event)"
              />

              <FigureCard
                v-else-if="block.type === 'figure'"
                :data="block.data"
                :resolved-theme="resolvedTheme"
                @open-lightbox="emit('open-lightbox', $event)"
              />

              <ProseFragment
                v-else-if="block.type === 'prose'"
                :node="block.node"
                :current-url="currentUrl"
                :resolved-theme="resolvedTheme"
                @scroll-to="scrollToHeading($event)"
                @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
                @open-lightbox="emit('open-lightbox', $event)"
                @toast="emit('toast', $event)"
              />
            </template>
          </div>
        </section>
      </div>
    </article>

    <!-- Clay-style Borderless Right "On this page" Rail with Sliding Accent Bar -->
    <aside
      v-if="lecture.headings.length >= 2"
      class="nw-outline-rail hidden xl:block w-56 shrink-0 ml-auto sticky top-20"
    >
      <nav aria-label="On this page" class="text-sm">
        <p class="mb-2.5 font-semibold text-[13px]" style="color: var(--nw-text);">
          On this page
        </p>

        <div class="relative">
          <!-- 1px vertical track line -->
          <div
            class="absolute inset-y-0 left-0 w-px"
            style="background: var(--nw-border-strong);"
          />

          <!-- Sliding 2px accent indicator -->
          <div
            class="absolute left-[-0.5px] w-0.5 rounded-full transition-[top,height,opacity] duration-300 ease-out"
            :style="{
              top: `${markerTop}px`,
              height: `${markerHeight}px`,
              opacity: markerVisible ? 1 : 0,
              background: 'var(--nw-accent)',
            }"
          />

          <ul ref="tocListRef" class="m-0 list-none p-0">
            <li v-for="h in lecture.headings" :key="h.id">
              <button
                type="button"
                :data-toc-id="h.id"
                class="block w-full truncate py-1.5 text-left text-[13px] leading-snug transition-[color,opacity] duration-200 cursor-pointer hover:opacity-100"
                :class="h.level === 3 ? 'pl-6' : 'pl-3.5'"
                :style="
                  activeHeadingId === h.id
                    ? 'color: var(--nw-accent); opacity: 1; font-weight: 500;'
                    : 'color: var(--nw-text-secondary); opacity: 0.7;'
                "
                @click="scrollToHeading(h.id)"
              >
                {{ h.text }}
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </aside>
  </div>
</template>

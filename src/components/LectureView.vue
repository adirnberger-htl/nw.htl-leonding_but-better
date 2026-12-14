<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronDown, Hash, Sparkles } from '@lucide/vue';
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
  await nextTick();
  updateTocMarker();
});

onUnmounted(() => {
  window.removeEventListener('scroll', syncActiveHeadingOnScroll);
  window.removeEventListener('resize', updateTocMarker);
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
      <header class="border-b pb-6 mb-8" style="border-color: var(--nw-border);">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0">
            <div
              class="text-xs font-semibold uppercase tracking-wider"
              style="color: var(--nw-accent);"
            >
              {{ lecture.eyebrow }}
            </div>

            <h1
              class="mt-2 text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
              style="color: var(--nw-text);"
            >
              {{ lecture.title }}
            </h1>

            <p
              v-if="lecture.subtitle"
              class="mt-2 text-base"
              style="color: var(--nw-text-secondary);"
            >
              {{ lecture.subtitle }}
            </p>
          </div>

          <div v-if="lecture.isContentPage" class="flex items-center gap-2 shrink-0 sm:pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style="background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 30%, transparent); color: var(--nw-accent);"
              @click="emit('ask-ai', 'claude')"
            >
              <Sparkles class="h-3.5 w-3.5" />
              <span>Explain with Claude</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors"
              style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
              @click="emit('ask-ai', 'gemini')"
            >
              <span>Gemini</span>
            </button>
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
      <div class="space-y-10">
        <section
          v-for="sec in lecture.sections"
          :key="sec.id"
          class="space-y-5"
        >
          <div
            v-if="sec.heading"
            :id="sec.heading.anchorId"
            class="scroll-mt-20 border-b pb-2"
            style="border-color: var(--nw-border);"
          >
            <h2
              class="group flex items-center gap-2 text-xl sm:text-2xl font-bold tracking-tight"
              style="color: var(--nw-text);"
            >
              <span>{{ sec.heading.text }}</span>
              <Hash class="h-4 w-4 opacity-0 transition-opacity group-hover:opacity-40" />
            </h2>
          </div>

          <div class="space-y-5">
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
                v-else-if="block.type === 'navGrid' && block.items.some((i) => i.isExternal || Boolean(i.fileMeta))"
                :items="block.items.filter((i) => i.isExternal || Boolean(i.fileMeta))"
                :current-url="currentUrl"
                :pdf-preview="pdfPreview"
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

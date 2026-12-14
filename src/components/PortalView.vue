<script setup lang="ts">
import { computed } from 'vue';
import {
  ArrowUpRight,
  Bug,
  Code2,
  FolderUp,
  Keyboard,
  Search,
  ShieldCheck,
  Sparkles,
} from '@lucide/vue';
import type { LectureBlock, LectureSection, StructuredLecture } from '@/lib/parsers/structuredLecture';
import type { ResolvedTheme } from '@/lib/prefs';
import CalloutBanner from './CalloutBanner.vue';
import CodeBlockCard from './CodeBlockCard.vue';
import DataTableCard from './DataTableCard.vue';
import FigureCard from './FigureCard.vue';
import NavLinkGrid from './NavLinkGrid.vue';
import ProseFragment from './ProseFragment.vue';
import ResourceGrid from './ResourceGrid.vue';

const REPO_URL = 'https://github.com/adirnberger-htl/nw.htl-leonding_but-better';
const ISSUES_URL = `${REPO_URL}/issues`;

const props = defineProps<{
  lecture: StructuredLecture;
  currentUrl: string;
  resolvedTheme: ResolvedTheme;
  pdfPreview: boolean;
  isHome: boolean;
}>();

const emit = defineEmits<{
  (e: 'open-search'): void;
  (e: 'preview-pdf', url: string, title: string): void;
  (e: 'open-lightbox', payload: { origSrc: string; darkSrc: string | null; alt: string }): void;
  (e: 'toast', message: string): void;
}>();

const filteredSections = computed<LectureSection[]>(() => {
  const out: LectureSection[] = [];
  for (const sec of props.lecture.sections) {
    const blocks: LectureBlock[] = [];
    for (const blk of sec.blocks) {
      if (blk.type === 'navGrid') {
        const externalOrFiles = blk.items.filter(
          (i) => i.isExternal || i.isDynamicApp || Boolean(i.fileMeta)
        );
        if (externalOrFiles.length > 0) {
          blocks.push({ ...blk, items: externalOrFiles });
        }
        continue;
      }
      blocks.push(blk);
    }
    if (blocks.length > 0) {
      out.push({ ...sec, blocks });
    }
  }
  return out;
});
</script>

<template>
  <div class="nw-portal-view w-full space-y-10 pb-16">
    <!-- Open Editorial Hero (no heavy card trap) -->
    <header class="border-b pb-8" style="border-color: var(--nw-border);">
      <div class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div class="min-w-0 max-w-2xl space-y-3">
          <div
            class="text-xs font-semibold uppercase tracking-wider"
            style="color: var(--nw-accent);"
          >
            {{ isHome ? 'NW Leonding · Modern Wrapper' : lecture.eyebrow }}
          </div>

          <h1
            class="text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
            style="color: var(--nw-text);"
          >
            {{ lecture.title }}
          </h1>

          <p class="text-base leading-relaxed" style="color: var(--nw-text-secondary);">
            <template v-if="isHome">
              A clean, local-only Vue 3 interface for HTL Leonding's Netzwerktechnik portal.
              Pick any topic from the left sidebar or press
              <kbd
                class="rounded border px-1.5 py-0.5 text-xs font-mono"
                style="border-color: var(--nw-border-strong); color: var(--nw-text);"
              >Ctrl+K</kbd>
              to jump straight to a chapter.
            </template>
            <template v-else>
              Select any topic from the left sidebar or press Ctrl+K to search.
            </template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            class="inline-flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors"
            style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
            @click="emit('open-search')"
          >
            <Search class="h-4 w-4" style="color: var(--nw-accent);" />
            <span>Search topics...</span>
            <kbd
              class="rounded border px-1.5 py-0.5 text-[10px] font-mono"
              style="border-color: var(--nw-border-strong); color: var(--nw-text-muted);"
            >
              Ctrl K
            </kbd>
          </button>

          <a
            href="https://nw.htl-leonding.ac.at/abgaben/index.php"
            class="nw-shortcut-card inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold no-underline transition-colors"
            style="background: var(--nw-accent-strong); color: #ffffff;"
          >
            <FolderUp class="h-4 w-4" />
            <span>Abgaben</span>
            <ArrowUpRight class="h-4 w-4 opacity-80" />
          </a>
        </div>
      </div>
    </header>

    <!-- Open Feature Columns + Minimal GitHub Section -->
    <template v-if="isHome">
      <div class="grid gap-8 md:grid-cols-3">
        <div class="space-y-2">
          <div class="inline-flex items-center gap-2 text-sm font-semibold" style="color: var(--nw-text);">
            <ShieldCheck class="h-4 w-4" style="color: #34d399;" />
            <span>100% Local &amp; Private</span>
          </div>
          <p class="text-sm leading-relaxed" style="color: var(--nw-text-secondary);">
            Runs inside your browser over live <span class="font-mono text-xs">nw.htl-leonding.ac.at</span>.
            Zero proxy servers or tracking — your Basic Auth login and downloads stay untouched.
          </p>
        </div>

        <div class="space-y-2">
          <div class="inline-flex items-center gap-2 text-sm font-semibold" style="color: var(--nw-text);">
            <Sparkles class="h-4 w-4" style="color: var(--nw-accent);" />
            <span>Built for Studying</span>
          </div>
          <p class="text-sm leading-relaxed" style="color: var(--nw-text-secondary);">
            Dark-adapted Packet Tracer diagrams, verbatim code &amp; subnetting blocks with 1-click copy,
            inline PDF previews, and Ask AI on lecture pages.
          </p>
        </div>

        <div class="space-y-2">
          <div class="inline-flex items-center gap-2 text-sm font-semibold" style="color: var(--nw-text);">
            <Keyboard class="h-4 w-4" style="color: #38bdf8;" />
            <span>Fast Nav &amp; Original Switch</span>
          </div>
          <p class="text-sm leading-relaxed" style="color: var(--nw-text-secondary);">
            All modules from <span class="font-mono text-xs">/script/</span> live in the sidebar.
            Need the unmodified legacy page? Flip <strong>Original</strong> in the top right anytime.
          </p>
        </div>
      </div>

      <!-- Clean Open-Source Repository Row -->
      <section
        class="nw-repo-card flex flex-col gap-4 border-y py-5 sm:flex-row sm:items-center sm:justify-between"
        style="border-color: var(--nw-border);"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-sm font-semibold" style="color: var(--nw-text);">
              Open Source on GitHub
            </h2>
            <span
              class="rounded-full border px-2 py-0.5 text-[10px] font-mono"
              style="border-color: var(--nw-border-strong); color: var(--nw-text-muted);"
            >
              MIT License
            </span>
          </div>
          <p class="mt-0.5 text-sm" style="color: var(--nw-text-secondary);">
            Source code, release updates, and issue tracker for broken HTL page layouts.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            :href="ISSUES_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium no-underline transition-colors"
            style="background: var(--nw-surface); border-color: var(--nw-border-strong); color: var(--nw-text-secondary);"
          >
            <Bug class="h-3.5 w-3.5" />
            <span>Report Issue</span>
            <ArrowUpRight class="h-3.5 w-3.5 opacity-60" />
          </a>

          <a
            :href="REPO_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold no-underline transition-colors"
            style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong); color: var(--nw-text);"
          >
            <Code2 class="h-3.5 w-3.5" style="color: var(--nw-accent);" />
            <span>GitHub Repo</span>
            <ArrowUpRight class="h-3.5 w-3.5 opacity-70" />
          </a>
        </div>
      </section>
    </template>

    <!-- Open Page Announcements, External Links & Downloadable Files -->
    <section
      v-for="sec in filteredSections"
      :key="sec.id"
      class="space-y-4"
    >
      <div
        v-if="sec.heading"
        :id="sec.heading.anchorId"
        class="border-b pb-2"
        style="border-color: var(--nw-border);"
      >
        <h2 class="text-lg font-bold tracking-tight" style="color: var(--nw-text);">
          {{ sec.heading.text }}
        </h2>
      </div>

      <div class="space-y-4">
        <template v-for="block in sec.blocks" :key="block.id">
          <h3
            v-if="block.type === 'heading'"
            :id="block.anchorId"
            class="pt-1 text-base font-semibold"
            style="color: var(--nw-text);"
          >
            {{ block.text }}
          </h3>

          <CalloutBanner
            v-else-if="block.type === 'callout'"
            :data="block.data"
          />

          <NavLinkGrid
            v-else-if="block.type === 'navGrid'"
            :items="block.items"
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
            @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
            @open-lightbox="emit('open-lightbox', $event)"
            @toast="emit('toast', $event)"
          />
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  ArrowUpRight,
  ChevronRight,
  Copy,
  Moon,
  PanelLeft,
  Search,
  Sparkles,
  Sun,
} from '@lucide/vue';
import type { AiProvider } from '@/lib/ai';
import type { ResolvedTheme } from '@/lib/prefs';
import ModeSwitch from './ModeSwitch.vue';

const props = defineProps<{
  pathname: string;
  pageTitle: string;
  resolvedTheme: ResolvedTheme;
  hasSidebar: boolean;
  sidebarOpen: boolean;
  canAskAi: boolean;
  loading: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggle-sidebar'): void;
  (e: 'open-search'): void;
  (e: 'toggle-theme'): void;
  (e: 'ask-ai', provider: AiProvider): void;
  (e: 'mode-change', enabled: boolean): void;
}>();

const aiMenuOpen = ref(false);
const aiWrapRef = ref<HTMLElement | null>(null);

const trailSegments = computed<string[]>(() => {
  const parts = (props.pathname || '/').split('/').filter(Boolean);
  if (parts.length === 0) return ['Home'];
  return parts.map((raw, idx) => {
    const isLast = idx === parts.length - 1;
    const decoded = decodeURIComponent(raw);
    if (isLast && props.pageTitle) {
      const cleaned = props.pageTitle.replace(/\s+/g, ' ').trim();
      if (cleaned && cleaned.length <= 44) return cleaned;
    }
    return isLast ? decoded.replace(/\.(html?|php)$/i, '') : decoded;
  });
});

function onDocClick(e: MouseEvent) {
  if (!aiMenuOpen.value) return;
  const path = e.composedPath();
  if (aiWrapRef.value && !path.includes(aiWrapRef.value)) {
    aiMenuOpen.value = false;
  }
}

function handleAi(provider: AiProvider) {
  aiMenuOpen.value = false;
  emit('ask-ai', provider);
}

onMounted(() => document.addEventListener('click', onDocClick));
onUnmounted(() => document.removeEventListener('click', onDocClick));
</script>

<template>
  <header
    class="nw-topbar sticky top-0 z-30 flex h-12 w-full items-center justify-between gap-3 border-b px-3.5 backdrop-blur-md"
    style="background: color-mix(in srgb, var(--nw-bg) 92%, transparent); border-color: var(--nw-border);"
  >
    <!-- Left: sidebar toggle + static brand + non-navigable location trail -->
    <div class="flex min-w-0 items-center gap-2.5">
      <button
        v-if="hasSidebar"
        type="button"
        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer"
        style="border-color: var(--nw-border); background: var(--nw-surface); color: var(--nw-text-secondary);"
        :aria-label="sidebarOpen ? 'Hide sidebar' : 'Show sidebar'"
        title="Toggle navigation sidebar"
        @click="emit('toggle-sidebar')"
      >
        <PanelLeft class="h-4 w-4" />
      </button>

      <div class="flex shrink-0 items-center gap-2 select-none">
        <span
          class="inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold"
          style="background: var(--nw-accent-soft); color: var(--nw-accent);"
        >
          NW
        </span>
        <span class="hidden sm:inline text-sm font-semibold tracking-tight" style="color: var(--nw-text);">
          NW Leonding
        </span>
      </div>

      <!-- Read-only path indicator (not clickable nav) -->
      <div
        class="nw-crumb-slot hidden md:flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap border-l pl-3 text-xs select-none"
        style="border-color: var(--nw-border); color: var(--nw-text-muted);"
        aria-label="Current location"
      >
        <template v-for="(seg, idx) in trailSegments" :key="`${seg}-${idx}`">
          <ChevronRight v-if="idx > 0" class="h-3 w-3 shrink-0 opacity-45" />
          <span
            class="truncate"
            :class="idx === trailSegments.length - 1 ? 'nw-crumb-current font-medium max-w-64' : 'max-w-36'"
            :style="idx === trailSegments.length - 1 ? 'color: var(--nw-text-secondary);' : ''"
          >
            {{ seg }}
          </span>
        </template>
      </div>
    </div>

    <!-- Right: utilities only (Search, contextual Ask AI, Width, Theme, Mode) -->
    <div class="flex shrink-0 items-center gap-1.5">
      <span
        v-if="loading"
        class="mr-1 text-[11px] font-medium"
        style="color: var(--nw-accent);"
      >
        Loading...
      </span>

      <div v-if="canAskAi" ref="aiWrapRef" class="relative">
        <button
          type="button"
          class="nw-btn nw-btn-ai inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer"
          style="background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 35%, transparent); color: var(--nw-accent);"
          aria-haspopup="menu"
          :aria-expanded="aiMenuOpen"
          @click="aiMenuOpen = !aiMenuOpen"
        >
          <Sparkles class="h-3.5 w-3.5" />
          <span>Ask AI</span>
        </button>

        <div
          class="nw-ai-menu absolute right-0 mt-1.5 w-52 rounded-xl border p-1.5 shadow-2xl transition-all"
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
            class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
            style="color: var(--nw-text);"
            role="menuitem"
            @click="handleAi('claude')"
          >
            <span>Ask Claude</span>
            <ArrowUpRight class="h-3.5 w-3.5 opacity-60" />
          </button>
          <button
            type="button"
            class="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
            style="color: var(--nw-text);"
            role="menuitem"
            @click="handleAi('gemini')"
          >
            <span>Ask Gemini</span>
            <ArrowUpRight class="h-3.5 w-3.5 opacity-60" />
          </button>
          <div class="my-1 border-t" style="border-color: var(--nw-border);" />
          <button
            type="button"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer"
            style="color: var(--nw-text-secondary);"
            role="menuitem"
            @click="handleAi('copy')"
          >
            <Copy class="h-3.5 w-3.5" />
            <span>Copy page markdown</span>
          </button>
        </div>
      </div>

      <button
        type="button"
        class="nw-btn inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer"
        style="background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-secondary);"
        title="Quick Search (Ctrl+K)"
        @click="emit('open-search')"
      >
        <Search class="h-3.5 w-3.5" />
        <span class="hidden sm:inline">Search</span>
        <kbd
          class="hidden lg:inline rounded border px-1.5 py-0.5 text-[10px] font-mono leading-none"
          style="border-color: var(--nw-border-strong); color: var(--nw-text-muted);"
        >
          Ctrl K
        </kbd>
      </button>

      <button
        type="button"
        class="nw-btn inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer"
        style="background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-secondary);"
        :title="resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'"
        aria-label="Toggle color theme"
        @click="emit('toggle-theme')"
      >
        <Sun v-if="resolvedTheme === 'dark'" class="h-3.5 w-3.5" />
        <Moon v-else class="h-3.5 w-3.5" />
      </button>

      <ModeSwitch
        :enabled="true"
        :theme="resolvedTheme"
        @change="emit('mode-change', $event)"
      />
    </div>
  </header>
</template>

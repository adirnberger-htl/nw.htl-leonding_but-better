<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDown, ExternalLink, Loader2 } from '@lucide/vue';
import { isSpaNavigableUrl } from '@/lib/fileMeta';
import type { TreeNode } from '@/lib/siteTree';

const props = defineProps<{
  node: TreeNode;
  depth: number;
  currentUrl: string;
  expandedIds: Set<string>;
  loadingIds: Set<string>;
  forceExpand: boolean;
}>();

const emit = defineEmits<{
  (e: 'toggle', node: TreeNode): void;
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
}>();

const isExpanded = computed(() => {
  if (props.forceExpand) return true;
  if (!props.node.expandable) return false;
  if (!props.node.loaded) return false;
  return props.expandedIds.has(props.node.id);
});

const isLoading = computed(() => props.loadingIds.has(props.node.id));

const isSectionGroup = computed(
  () => props.depth === 0 && (props.node.kind === 'folder' || props.node.kind === 'group') && props.node.expandable
);

const isActive = computed(() => {
  if (!props.node.resolvedUrl) return false;
  try {
    const a = new URL(props.node.resolvedUrl);
    const b = new URL(props.currentUrl);
    return a.pathname === b.pathname && (a.hash ? a.hash === b.hash : true);
  } catch {
    return props.node.resolvedUrl === props.currentUrl;
  }
});

function handleClick(e: MouseEvent) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

  // Section header or nested expandable folder -> toggle expand/load on single row click (no tiny chevron hunting!)
  if (props.node.expandable && (props.node.kind === 'group' || props.node.kind === 'folder')) {
    e.preventDefault();
    emit('toggle', props.node);
    // If folder has downloadable files directly or user clicks an empty folder, also allow viewing its files if already loaded with no sub-pages
    if (
      props.node.resolvedUrl &&
      props.node.loaded &&
      props.node.children.length === 0 &&
      isSpaNavigableUrl(props.node.resolvedUrl, props.currentUrl)
    ) {
      emit('navigate', props.node.resolvedUrl);
    }
    return;
  }

  if (props.node.isExternal) return;

  if (props.node.fileMeta?.isPdf) {
    e.preventDefault();
    emit('preview-pdf', props.node.resolvedUrl, props.node.label);
    return;
  }

  if (props.node.resolvedUrl && isSpaNavigableUrl(props.node.resolvedUrl, props.currentUrl)) {
    e.preventDefault();
    emit('navigate', props.node.resolvedUrl);
  }
}
</script>

<template>
  <!-- Top-level Module Section (Clean Docs Group, Open by Default -> 1-Click Topics!) -->
  <div v-if="isSectionGroup" class="nw-tree-section mb-4">
    <button
      type="button"
      class="group flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer"
      style="color: var(--nw-text-muted);"
      :aria-expanded="isExpanded"
      @click="handleClick"
    >
      <span class="truncate group-hover:text-[var(--nw-text)] transition-colors">
        {{ node.label }}
      </span>
      <Loader2 v-if="isLoading" class="h-3.5 w-3.5 shrink-0 animate-spin" style="color: var(--nw-accent);" />
      <ChevronDown
        v-else
        class="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-150"
        :class="isExpanded ? '' : '-rotate-90'"
      />
    </button>

    <div
      v-if="isExpanded && node.children.length > 0"
      class="mt-1 ml-2 border-l pl-2 space-y-0.5"
      style="border-color: var(--nw-border);"
    >
      <NavTreeItem
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        :current-url="currentUrl"
        :expanded-ids="expandedIds"
        :loading-ids="loadingIds"
        :force-expand="forceExpand"
        @toggle="emit('toggle', $event)"
        @navigate="emit('navigate', $event)"
        @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
      />
    </div>
  </div>

  <!-- Topic / Page / Nested Subfolder Row -->
  <div v-else class="nw-tree-node">
    <component
      :is="node.resolvedUrl && !node.expandable ? 'a' : 'button'"
      :href="node.resolvedUrl && !node.expandable ? node.resolvedUrl : undefined"
      :type="node.resolvedUrl && !node.expandable ? undefined : 'button'"
      :target="node.isExternal ? '_blank' : undefined"
      :rel="node.isExternal ? 'noopener noreferrer' : undefined"
      :aria-current="isActive ? 'page' : undefined"
      class="group flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] leading-snug no-underline transition-colors cursor-pointer"
      :style="
        isActive
          ? 'background: var(--nw-accent-soft); color: var(--nw-accent); font-weight: 600;'
          : 'color: var(--nw-text-secondary);'
      "
      @click="handleClick"
    >
      <span class="truncate">{{ node.label }}</span>

      <span class="flex shrink-0 items-center gap-1">
        <span
          v-if="node.fileMeta"
          class="nw-file-badge !ml-0"
          :class="node.fileMeta.cls"
        >
          {{ node.fileMeta.label }}
        </span>
        <ExternalLink
          v-else-if="node.isExternal"
          class="h-3 w-3 opacity-50"
        />
        <Loader2
          v-else-if="isLoading"
          class="h-3.5 w-3.5 animate-spin"
          style="color: var(--nw-accent);"
        />
        <ChevronDown
          v-else-if="node.expandable"
          class="h-3.5 w-3.5 opacity-55 transition-transform duration-150"
          :class="isExpanded ? '' : '-rotate-90'"
        />
      </span>
    </component>

    <div
      v-if="node.expandable && isExpanded && node.children.length > 0"
      class="mt-0.5 ml-3 border-l pl-2 space-y-0.5"
      style="border-color: var(--nw-border);"
    >
      <NavTreeItem
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        :current-url="currentUrl"
        :expanded-ids="expandedIds"
        :loading-ids="loadingIds"
        :force-expand="forceExpand"
        @toggle="emit('toggle', $event)"
        @navigate="emit('navigate', $event)"
        @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
      />
    </div>
  </div>
</template>

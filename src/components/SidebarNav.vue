<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  ArrowUpRight,
  FolderUp,
  Home,
  RefreshCw,
  Search,
  X,
} from '@lucide/vue';
import type { TreeNode } from '@/lib/siteTree';
import NavTreeItem from './NavTreeItem.vue';

const props = defineProps<{
  title: string;
  nodes: TreeNode[];
  currentUrl: string;
  focusPath?: string | null;
  open: boolean;
  loadingTree: boolean;
}>();

const emit = defineEmits<{
  (e: 'navigate', url: string): void;
  (e: 'preview-pdf', url: string, title: string): void;
  (e: 'expand-node', node: TreeNode): void;
  (e: 'refresh-tree'): void;
  (e: 'close'): void;
}>();

const filterQuery = ref('');
const expandedIds = reactive(new Set<string>());
const initializedIds = new Set<string>();
const loadingIds = reactive(new Set<string>());

const isFiltering = computed(() => filterQuery.value.trim().length > 0);

function filterTree(nodes: TreeNode[], q: string): TreeNode[] {
  const result: TreeNode[] = [];
  for (const node of nodes) {
    const selfMatch = node.label.toLowerCase().includes(q);
    const filteredChildren = node.children.length > 0 ? filterTree(node.children, q) : [];
    if (selfMatch || filteredChildren.length > 0) {
      result.push({
        ...node,
        children: selfMatch ? node.children : filteredChildren,
      });
    }
  }
  return result;
}

const visibleNodes = computed(() => {
  const q = filterQuery.value.trim().toLowerCase();
  if (!q) return props.nodes;
  return filterTree(props.nodes, q);
});

const currentPathname = computed(() => {
  try {
    return new URL(props.currentUrl).pathname || '/';
  } catch {
    return '/';
  }
});

const effectiveFocusPathname = computed(() => props.focusPath || currentPathname.value);

function normalizePathname(p: string): string {
  const cleaned = p.replace(/\/+$/, '').toLowerCase();
  return cleaned || '/';
}

function nodeMatchesPath(node: TreeNode, targetPathname: string): boolean {
  if (!node.resolvedUrl) return false;
  try {
    const nodePath = normalizePathname(new URL(node.resolvedUrl).pathname);
    const target = normalizePathname(targetPathname);
    if (nodePath === '/' || nodePath === '/script') return false;
    return target === nodePath || target.startsWith(`${nodePath}/`);
  } catch {
    return false;
  }
}

function nodeContainsPath(node: TreeNode, pathname: string): boolean {
  if (nodeMatchesPath(node, pathname)) return true;
  return node.children.some((child) => nodeContainsPath(child, pathname));
}

function expandMatchingDescendants(node: TreeNode, pathname: string): boolean {
  if (!node.expandable) return false;
  expandedIds.add(node.id);
  if (!node.loaded) {
    if (!loadingIds.has(node.id)) {
      loadingIds.add(node.id);
      emit('expand-node', node);
    }
    return true; // waiting on lazy load
  }
  let waiting = false;
  for (const child of node.children) {
    if (child.expandable && nodeContainsPath(child, pathname)) {
      if (expandMatchingDescendants(child, pathname)) waiting = true;
    }
  }
  return waiting;
}

function isDefaultOpenSection(node: TreeNode): boolean {
  return /grundlagen/i.test(node.label) || /\/m?grundlagen(\/|$)/i.test(node.resolvedUrl);
}

function isTopLevelNode(id: string): boolean {
  return props.nodes.some((n) => n.id === id);
}

function collapseOtherTopLevel(keepId: string) {
  for (const top of props.nodes) {
    if (top.id !== keepId) {
      expandedIds.delete(top.id);
    }
  }
}

const appliedFocusTarget = ref<string>('');
const waitingFocusLoad = ref<boolean>(false);

// Accordion default: ONLY ONE top-level section open at a time.
// Opens the folder matching focusPath (from nav-only auto-route) or currentPathname; otherwise ONLY Grundlagen.
watch(
  () => [props.nodes, effectiveFocusPathname.value] as const,
  ([nodes, pathname]) => {
    if (nodes.length === 0) return;

    const normPath = normalizePathname(pathname);
    const activeTop =
      normPath !== '/' && normPath !== '/script'
        ? nodes.find((n) => n.expandable && nodeContainsPath(n, pathname))
        : undefined;

    if (activeTop) {
      const isNewFocus = appliedFocusTarget.value !== normPath;
      if (isNewFocus) {
        collapseOtherTopLevel(activeTop.id);
        appliedFocusTarget.value = normPath;
        waitingFocusLoad.value = expandMatchingDescendants(activeTop, pathname);
      } else if (waitingFocusLoad.value) {
        waitingFocusLoad.value = expandMatchingDescendants(activeTop, pathname);
      }
      for (const n of nodes) initializedIds.add(n.id);
      return;
    }

    const hasUninit = nodes.some((n) => !initializedIds.has(n.id));
    if (hasUninit) {
      for (const n of nodes) initializedIds.add(n.id);
      const grundlagen = nodes.find((n) => n.expandable && isDefaultOpenSection(n));
      if (grundlagen) {
        collapseOtherTopLevel(grundlagen.id);
        expandedIds.add(grundlagen.id);
      }
    }
  },
  { immediate: true, deep: true }
);

function handleToggle(node: TreeNode) {
  const topLevel = isTopLevelNode(node.id);

  if (!node.loaded) {
    if (topLevel) collapseOtherTopLevel(node.id);
    expandedIds.add(node.id);
    loadingIds.add(node.id);
    emit('expand-node', node);
    return;
  }

  if (expandedIds.has(node.id)) {
    expandedIds.delete(node.id);
  } else {
    if (topLevel) collapseOtherTopLevel(node.id);
    expandedIds.add(node.id);
  }
}

function markNodeLoaded(id: string) {
  loadingIds.delete(id);
}

defineExpose({ markNodeLoaded });
</script>

<template>
  <aside
    v-if="open"
    class="nw-shell-sidebar flex w-68 shrink-0 flex-col border-r sticky top-12 h-[calc(100vh-3rem)]"
    style="background: var(--nw-bg-subtle); border-color: var(--nw-border);"
  >
    <!-- Search Filter & Refresh -->
    <div class="p-3 pb-2 space-y-2.5">
      <div class="flex items-center gap-1.5">
        <div
          class="flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5"
          style="background: var(--nw-surface); border-color: var(--nw-border-strong);"
        >
          <Search class="h-3.5 w-3.5 shrink-0" style="color: var(--nw-text-muted);" />
          <input
            v-model="filterQuery"
            type="search"
            placeholder="Find topic..."
            class="w-full bg-transparent text-xs outline-none"
            style="color: var(--nw-text);"
          />
        </div>

        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border cursor-pointer transition-colors"
          style="background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-muted);"
          title="Refresh topics"
          aria-label="Refresh topics"
          @click="emit('refresh-tree')"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="loadingTree ? 'animate-spin' : ''" />
        </button>

        <button
          type="button"
          class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border md:hidden cursor-pointer"
          style="background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-muted);"
          aria-label="Close sidebar"
          @click="emit('close')"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Compact Primary Links -->
      <div class="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
          :style="
            currentPathname === '/'
              ? 'background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 35%, transparent); color: var(--nw-accent);'
              : 'background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-secondary);'
          "
          @click="emit('navigate', '/')"
        >
          <Home class="h-3.5 w-3.5" />
          <span>Home</span>
        </button>

        <a
          href="https://nw.htl-leonding.ac.at/abgaben/index.php"
          class="nw-shortcut-card flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium no-underline transition-colors"
          :style="
            currentPathname.toLowerCase().startsWith('/abgaben')
              ? 'background: var(--nw-accent-soft); border-color: color-mix(in srgb, var(--nw-accent) 35%, transparent); color: var(--nw-accent);'
              : 'background: var(--nw-surface); border-color: var(--nw-border); color: var(--nw-text-secondary);'
          "
          title="Open Abgaben portal"
        >
          <FolderUp class="h-3.5 w-3.5" />
          <span>Abgaben</span>
          <ArrowUpRight class="h-3 w-3 opacity-60" />
        </a>
      </div>
    </div>

    <div class="mx-3 border-t" style="border-color: var(--nw-border);" />

    <!-- Clean 1-Click Topics Tree -->
    <nav class="nw-nav-tree flex-1 overflow-y-auto px-3 py-3" aria-label="Site navigation">
      <div
        v-if="loadingTree && visibleNodes.length === 0"
        class="px-2 py-8 text-center text-xs"
        style="color: var(--nw-text-muted);"
      >
        Loading topics...
      </div>

      <NavTreeItem
        v-for="node in visibleNodes"
        :key="node.id"
        :node="node"
        :depth="0"
        :current-url="currentUrl"
        :expanded-ids="expandedIds"
        :loading-ids="loadingIds"
        :force-expand="isFiltering"
        @toggle="handleToggle"
        @navigate="emit('navigate', $event)"
        @preview-pdf="(url, title) => emit('preview-pdf', url, title)"
      />

      <div
        v-if="!loadingTree && visibleNodes.length === 0"
        class="px-2 py-8 text-center text-xs"
        style="color: var(--nw-text-muted);"
      >
        {{ isFiltering ? 'No matching topics.' : 'No topics found.' }}
      </div>
    </nav>
  </aside>
</template>

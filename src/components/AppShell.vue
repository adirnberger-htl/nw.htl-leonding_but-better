<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { launchAskAi, type AiProvider } from '@/lib/ai';
import { fetchPageDocument, type PageKind } from '@/lib/fetcher';
import { getFileMeta, isSpaNavigableUrl } from '@/lib/fileMeta';
import { parseApacheEntries, type ApacheEntry } from '@/lib/parsers/apache';
import {
  collectFramesetSpec,
  harvestLiveFrameMenu,
  type FramesetSpec,
} from '@/lib/parsers/frameset';
import { isHomePath, type SearchItem } from '@/lib/parsers/lecture';
import {
  isNavigationOnlyDirectory,
  isNavigationOnlyLecture,
  isScriptRootPath,
  parseStructuredLecture,
  type StructuredLecture,
} from '@/lib/parsers/structuredLecture';
import {
  applyRootAttributes,
  savePrefs,
  subscribePrefs,
  type Prefs,
  type ResolvedTheme,
} from '@/lib/prefs';
import {
  fetchTreeChildren,
  flattenTreeNodes,
  loadGlobalScriptTree,
  parseHtmlDocToTreeNodes,
  resolveFirstTopicFileUrl,
  type TreeNode,
} from '@/lib/siteTree';
import CommandPalette from './CommandPalette.vue';
import DirectoryExplorer from './DirectoryExplorer.vue';
import ImageLightbox from './ImageLightbox.vue';
import LectureView from './LectureView.vue';
import PdfPreviewModal from './PdfPreviewModal.vue';
import PortalView from './PortalView.vue';
import SidebarNav from './SidebarNav.vue';
import TopBar from './TopBar.vue';

export interface InitialSnapshot {
  url: string;
  kind: PageKind;
  title: string;
  doc: Document;
  framesetSpec?: FramesetSpec;
}

const props = defineProps<{
  initialPrefs: Prefs;
  snapshot: InitialSnapshot;
}>();

const prefs = ref<Prefs>({ ...props.initialPrefs });
const systemDark = ref(
  typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
);

const resolvedTheme = computed<ResolvedTheme>(() => {
  if (prefs.value.theme === 'dark' || prefs.value.theme === 'light') {
    return prefs.value.theme;
  }
  return systemDark.value ? 'dark' : 'light';
});

const currentUrl = ref(props.snapshot.url);
const viewKind = ref<'lecture' | 'dir'>('lecture');
const pageTitle = ref(props.snapshot.title);
const structuredLecture = shallowRef<StructuredLecture | null>(null);
const pageSearchItems = ref<SearchItem[]>([]);
const dirEntries = ref<ApacheEntry[]>([]);

const sidebarTitle = ref('Course Script');
const treeNodes = ref<TreeNode[]>([]);
const loadingTree = ref(false);
const sidebarFromFrameset = ref(false);
const sidebarFocusPath = ref<string | null>(null);
const sidebarOpen = ref(true);
const hasSidebar = computed(() => treeNodes.value.length > 0 || loadingTree.value);

const loading = ref(false);
const errorMessage = ref<string | null>(null);
const searchOpen = ref(false);
const pdfModal = ref<{ url: string; title: string } | null>(null);
const lightboxModal = ref<{ origSrc: string; darkSrc: string | null; alt: string } | null>(null);
const toastMessage = ref<string | null>(null);

const lectureViewRef = ref<InstanceType<typeof LectureView> | null>(null);
const sidebarRef = ref<InstanceType<typeof SidebarNav> | null>(null);
const mainContainerRef = ref<HTMLElement | null>(null);

let toastTimer: number | null = null;
let unsubscribePrefs: (() => void) | null = null;

const currentPathname = computed(() => {
  try {
    return new URL(currentUrl.value).pathname || '/';
  } catch {
    return '/';
  }
});

const onHome = computed(() => isHomePath(currentPathname.value));

// Ask AI ONLY enabled on actual lecture content pages (never homepage, portals, or directory listings)
const canAskAi = computed(
  () => viewKind.value === 'lecture' && Boolean(structuredLecture.value?.isContentPage)
);

const allSearchItems = computed<SearchItem[]>(() => {
  const combined: SearchItem[] = [...pageSearchItems.value];
  const seen = new Set(combined.map((i) => `${i.label}|${i.href || i.headingId || ''}`));

  if (viewKind.value === 'dir') {
    for (const entry of dirEntries.value) {
      if (entry.isParent) continue;
      const key = `${entry.name}|${entry.resolvedUrl}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const meta = entry.isDir ? null : getFileMeta(entry.href);
      combined.push({
        id: `dir-${entry.href}`,
        label: entry.name,
        kind: entry.isDir ? 'Navigation' : 'File',
        source: entry.isDir ? 'Folder' : meta?.label || 'File',
        href: entry.resolvedUrl,
      });
    }
  }

  for (const node of flattenTreeNodes(treeNodes.value)) {
    const key = `${node.label}|${node.resolvedUrl}`;
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({
      id: `tree-${node.id}`,
      label: node.label,
      kind: node.fileMeta ? 'File' : 'Navigation',
      source: node.kind === 'folder' ? 'Module' : 'Script',
      href: node.resolvedUrl,
      isExternal: node.isExternal,
    });
  }

  return combined;
});

function showToast(msg: string) {
  toastMessage.value = msg;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage.value = null;
  }, 1800);
}

function setDocumentRole(role: 'shell' | 'dir' | 'standalone' | 'portal') {
  document.documentElement.setAttribute('data-nw-role', role);
}

async function initGlobalScriptTree(forceRefresh = false) {
  loadingTree.value = true;
  try {
    const origin = new URL(currentUrl.value).origin;
    const res = await loadGlobalScriptTree(origin, forceRefresh);
    if (res && res.nodes.length > 0) {
      sidebarTitle.value = res.title;
      treeNodes.value = res.nodes;
    }
  } catch {
    // /script/ unavailable on this origin
  } finally {
    loadingTree.value = false;
  }
}

async function handleExpandTreeNode(node: TreeNode) {
  if (!node.resolvedUrl || node.loaded) {
    sidebarRef.value?.markNodeLoaded(node.id);
    return;
  }
  try {
    const children = await fetchTreeChildren(node.resolvedUrl);
    node.children = children;
    node.loaded = true;
  } catch {
    node.loaded = true;
  } finally {
    sidebarRef.value?.markNodeLoaded(node.id);
  }
}

function getUrlPathname(url: string): string {
  try {
    return new URL(url).pathname || '/';
  } catch {
    return '/';
  }
}

function applyDocumentView(
  doc: Document,
  url: string,
  kind: 'lecture' | 'dir',
  allowNavOnlyRedirect = true
): boolean {
  const pathname = getUrlPathname(url);
  currentUrl.value = url;
  errorMessage.value = null;

  if (kind === 'dir') {
    const entries = parseApacheEntries(doc, url);
    if (entries.length > 0) {
      if (allowNavOnlyRedirect && isNavigationOnlyDirectory(entries, pathname)) {
        return true;
      }
      viewKind.value = 'dir';
      dirEntries.value = entries;
      structuredLecture.value = null;
      pageSearchItems.value = [];
      pageTitle.value = (doc.querySelector('h1')?.textContent || doc.title || 'Directory').trim();
      document.title = pageTitle.value;
      if (!sidebarFromFrameset.value) setDocumentRole('dir');
      return false;
    }
  }

  const parsed = parseStructuredLecture(doc, url, {
    pdfPreview: prefs.value.pdfPreview,
  });
  if (allowNavOnlyRedirect && isNavigationOnlyLecture(parsed, pathname)) {
    return true;
  }

  viewKind.value = 'lecture';
  dirEntries.value = [];
  structuredLecture.value = parsed;
  pageSearchItems.value = parsed.searchItems;
  pageTitle.value = parsed.title;
  document.title = parsed.title;
  if (!sidebarFromFrameset.value) {
    setDocumentRole(parsed.pageMode === 'portal' ? 'portal' : 'standalone');
  }
  return false;
}

async function routeNavOnlyToHome(sourceUrl: string, focusPathname: string) {
  const wasFromFrameset = sidebarFromFrameset.value;
  sidebarFromFrameset.value = false;

  // Ensure the full global /script/ tree is loaded so we can select the very top file in the matching topic
  if (treeNodes.value.length === 0 || wasFromFrameset) {
    await initGlobalScriptTree();
  }

  try {
    const topFileUrl = await resolveFirstTopicFileUrl(treeNodes.value, focusPathname, sourceUrl);
    if (topFileUrl && getUrlPathname(topFileUrl) !== focusPathname) {
      const fetched = await fetchPageDocument(topFileUrl);
      if (fetched.kind !== 'frameset') {
        sidebarFocusPath.value = null;
        applyDocumentView(
          fetched.doc,
          fetched.url,
          fetched.kind === 'dir' ? 'dir' : 'lecture',
          false
        );
        try {
          window.history.replaceState({ nwSpaUrl: fetched.url }, '', fetched.url);
        } catch {
          // ignore history restrictions
        }
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        return;
      }
    }
  } catch {
    // Fall back to homepage below if top file fetch fails
  }

  sidebarFocusPath.value = focusPathname;
  const origin = new URL(sourceUrl).origin;
  const homeUrl = `${origin}/`;

  try {
    const homePage = await fetchPageDocument(homeUrl);
    if (homePage.kind !== 'frameset') {
      applyDocumentView(homePage.doc, homeUrl, 'lecture', false);
    } else {
      const fallbackDoc = document.implementation.createHTMLDocument('NW Leonding');
      applyDocumentView(fallbackDoc, homeUrl, 'lecture', false);
    }
  } catch {
    const fallbackDoc = document.implementation.createHTMLDocument('NW Leonding');
    applyDocumentView(fallbackDoc, homeUrl, 'lecture', false);
  }

  try {
    window.history.replaceState({ nwSpaUrl: homeUrl, nwFocusPath: focusPathname }, '', homeUrl);
  } catch {
    // ignore history restrictions
  }
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

async function bootInitialSnapshot() {
  const snap = props.snapshot;

  if (snap.kind === 'frameset' && snap.framesetSpec) {
    sidebarFromFrameset.value = true;
    setDocumentRole('shell');
    loading.value = true;
    loadingTree.value = true;
    try {
      const { topFrame, sidebarFrame, mainFrame } = snap.framesetSpec;
      const mergedNodes: TreeNode[] = [];
      const seenKeys = new Set<string>();
      const addNodes = (nodes: TreeNode[]) => {
        for (const n of nodes) {
          const key = `${n.label}|${n.resolvedUrl}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          mergedNodes.push(n);
        }
      };

      const loadFrameTree = async (frameUrl: string, updateTitle: boolean) => {
        try {
          const menuPage = await fetchPageDocument(frameUrl);
          let nodes = parseHtmlDocToTreeNodes(menuPage.doc, menuPage.url);
          if (nodes.length === 0 && menuPage.doc.querySelector('script')) {
            const harvested = await harvestLiveFrameMenu(menuPage.url);
            nodes = harvested.items.map((item, idx) => {
              const isDir = !item.isExternal && !item.fileMeta && item.resolvedUrl.endsWith('/');
              return {
                id: `jsmenu-${idx}`,
                label: item.label,
                href: item.href,
                resolvedUrl: item.resolvedUrl,
                kind: isDir ? 'folder' : item.fileMeta ? 'file' : 'page',
                fileMeta: item.fileMeta,
                isExternal: item.isExternal,
                expandable: isDir,
                loaded: !isDir,
                children: [],
              };
            });
          }
          if (updateTitle) {
            const heading = menuPage.doc.querySelector('h1, h2, h3, h4')?.textContent?.trim();
            if (heading) sidebarTitle.value = heading;
          }
          addNodes(nodes);
        } catch {
          // Frame menu load failed gracefully
        }
      };

      let mainWasNavOnly = isScriptRootPath(getUrlPathname(snap.url));
      const tasks: Promise<void>[] = [];
      if (topFrame?.resolvedUrl && topFrame.resolvedUrl !== 'about:blank') {
        tasks.push(loadFrameTree(topFrame.resolvedUrl, false));
      }
      if (sidebarFrame?.resolvedUrl && sidebarFrame.resolvedUrl !== 'about:blank') {
        tasks.push(loadFrameTree(sidebarFrame.resolvedUrl, true));
      }
      if (mainFrame?.resolvedUrl && mainFrame.resolvedUrl !== 'about:blank') {
        tasks.push(
          fetchPageDocument(mainFrame.resolvedUrl).then((mainPage) => {
            if (mainPage.kind === 'frameset') {
              window.location.assign(mainPage.url);
              return;
            }
            const isNavOnly = applyDocumentView(
              mainPage.doc,
              mainPage.url,
              mainPage.kind === 'dir' ? 'dir' : 'lecture'
            );
            if (isNavOnly) mainWasNavOnly = true;
          })
        );
      } else {
        mainWasNavOnly = true;
      }

      await Promise.all(tasks);
      if (mergedNodes.length > 0) {
        treeNodes.value = mergedNodes;
      } else {
        await initGlobalScriptTree();
      }

      if (mainWasNavOnly) {
        await routeNavOnlyToHome(snap.url, getUrlPathname(snap.url));
      }
    } catch (err) {
      errorMessage.value = err instanceof Error ? err.message : 'Failed to load frameset content.';
    } finally {
      loading.value = false;
      loadingTree.value = false;
      document.documentElement.setAttribute('data-nw-ready', 'true');
    }
    return;
  }

  const initialPath = getUrlPathname(snap.url);
  const initialIsNavOnly = applyDocumentView(
    snap.doc,
    snap.url,
    snap.kind === 'dir' ? 'dir' : 'lecture'
  );
  if (initialIsNavOnly) {
    await routeNavOnlyToHome(snap.url, initialPath);
    document.documentElement.setAttribute('data-nw-ready', 'true');
    return;
  }
  document.documentElement.setAttribute('data-nw-ready', 'true');

  // Always load the global /script/ navigation tree on EVERY page (including /!)
  void initGlobalScriptTree();
}

async function navigate(rawUrl: string, pushHistory = true) {
  let targetUrl: URL;
  try {
    targetUrl = new URL(rawUrl, currentUrl.value);
  } catch {
    window.location.assign(rawUrl);
    return;
  }

  try {
    const current = new URL(currentUrl.value);
    if (
      targetUrl.origin === current.origin &&
      targetUrl.pathname === current.pathname &&
      targetUrl.hash
    ) {
      lectureViewRef.value?.scrollToHeading(targetUrl.hash.slice(1));
      return;
    }
  } catch {
    // proceed to fetch
  }

  if (!isSpaNavigableUrl(targetUrl.href, currentUrl.value)) {
    window.location.assign(targetUrl.href);
    return;
  }

  loading.value = true;
  errorMessage.value = null;
  sidebarFocusPath.value = null;

  try {
    const fetched = await fetchPageDocument(targetUrl.href);
    if (fetched.kind === 'frameset') {
      const spec = collectFramesetSpec(fetched.doc, fetched.url);
      if (spec.mainFrame?.resolvedUrl && spec.mainFrame.resolvedUrl !== 'about:blank') {
        const mainPage = await fetchPageDocument(spec.mainFrame.resolvedUrl);
        if (mainPage.kind !== 'frameset') {
          const isNavOnly = applyDocumentView(
            mainPage.doc,
            mainPage.url,
            mainPage.kind === 'dir' ? 'dir' : 'lecture'
          );
          if (isNavOnly) {
            await routeNavOnlyToHome(targetUrl.href, targetUrl.pathname);
            return;
          }
          if (pushHistory) {
            try {
              window.history.pushState({ nwSpaUrl: mainPage.url }, '', targetUrl.href);
            } catch {
              // ignore
            }
          }
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          return;
        }
      }
      window.location.assign(targetUrl.href);
      return;
    }

    const isNavOnly = applyDocumentView(
      fetched.doc,
      fetched.url,
      fetched.kind === 'dir' ? 'dir' : 'lecture'
    );
    if (isNavOnly) {
      await routeNavOnlyToHome(targetUrl.href, targetUrl.pathname);
      return;
    }

    if (pushHistory) {
      try {
        window.history.pushState({ nwSpaUrl: fetched.url }, '', targetUrl.href);
      } catch {
        // Ignore history state restrictions
      }
    }

    if (targetUrl.hash) {
      window.setTimeout(() => {
        lectureViewRef.value?.scrollToHeading(targetUrl.hash.slice(1));
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : `Failed to load ${targetUrl.pathname}`;
    showToast('Opening page directly...');
    window.location.assign(targetUrl.href);
  } finally {
    loading.value = false;
  }
}

async function handleToggleTheme() {
  const nextTheme = resolvedTheme.value === 'dark' ? 'light' : 'dark';
  prefs.value = await savePrefs({ theme: nextTheme });
  applyRootAttributes(prefs.value);
}

async function handleModeChange(enabled: boolean) {
  if (enabled === prefs.value.enabled) return;
  prefs.value = await savePrefs({ enabled });
  applyRootAttributes(prefs.value);
  window.location.reload();
}

async function handleAskAi(provider: AiProvider) {
  if (!canAskAi.value) return;
  const contentEl = lectureViewRef.value?.getContentElement() || mainContainerRef.value;
  const msg = await launchAskAi(provider, pageTitle.value, currentUrl.value, contentEl);
  showToast(msg);
}

function handleSearchSelect(item: SearchItem) {
  searchOpen.value = false;
  if (item.headingId) {
    lectureViewRef.value?.scrollToHeading(item.headingId);
    return;
  }
  if (!item.href) return;
  if (item.isExternal) {
    window.open(item.href, '_blank', 'noopener,noreferrer');
    return;
  }
  const meta = getFileMeta(item.href);
  if (meta?.isPdf && prefs.value.pdfPreview) {
    pdfModal.value = { url: item.href, title: item.label };
    return;
  }
  navigate(item.href);
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    searchOpen.value = !searchOpen.value;
  }
}

function onPopState() {
  navigate(window.location.href, false);
}

let mediaQuery: MediaQueryList | null = null;
function onSchemeChange(e: MediaQueryListEvent) {
  systemDark.value = e.matches;
  applyRootAttributes(prefs.value);
}

onMounted(() => {
  applyRootAttributes(prefs.value);
  bootInitialSnapshot();

  window.addEventListener('keydown', onGlobalKeydown);
  window.addEventListener('popstate', onPopState);

  if (window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', onSchemeChange);
  }

  unsubscribePrefs = subscribePrefs((updated) => {
    const enabledChanged = updated.enabled !== prefs.value.enabled;
    prefs.value = updated;
    applyRootAttributes(updated);
    if (enabledChanged) {
      window.location.reload();
    }
  });
});

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown);
  window.removeEventListener('popstate', onPopState);
  mediaQuery?.removeEventListener('change', onSchemeChange);
  unsubscribePrefs?.();
  if (toastTimer) window.clearTimeout(toastTimer);
});
</script>

<template>
  <div
    class="nw-root flex min-h-screen w-full flex-col"
    :data-theme="resolvedTheme"
  >
    <TopBar
      :pathname="currentPathname"
      :page-title="pageTitle"
      :resolved-theme="resolvedTheme"
      :has-sidebar="hasSidebar"
      :sidebar-open="sidebarOpen"
      :loading="loading"
      @toggle-sidebar="sidebarOpen = !sidebarOpen"
      @open-search="searchOpen = true"
      @toggle-theme="handleToggleTheme"
      @mode-change="handleModeChange"
    />

    <div class="nw-shell flex flex-1 min-h-0 w-full">
      <SidebarNav
        v-if="hasSidebar"
        ref="sidebarRef"
        :title="sidebarTitle"
        :nodes="treeNodes"
        :current-url="currentUrl"
        :focus-path="sidebarFocusPath"
        :open="sidebarOpen"
        :loading-tree="loadingTree"
        @navigate="navigate($event)"
        @preview-pdf="(url, title) => (pdfModal = { url, title })"
        @expand-node="handleExpandTreeNode"
        @refresh-tree="initGlobalScriptTree(true)"
        @close="sidebarOpen = false"
      />

      <main class="nw-shell-main flex-1 min-w-0 px-5 py-6 sm:px-8">
        <div
          ref="mainContainerRef"
          class="nw-main mx-auto w-full space-y-5"
        >
          <div
            v-if="errorMessage"
            class="rounded-xl border px-4 py-3 text-sm"
            style="background: rgba(239, 68, 68, 0.1); border-color: rgba(239, 68, 68, 0.3); color: #f87171;"
          >
            {{ errorMessage }}
          </div>

          <DirectoryExplorer
            v-if="viewKind === 'dir'"
            :title="pageTitle"
            :entries="dirEntries"
            :current-url="currentUrl"
            :pdf-preview="prefs.pdfPreview"
            @preview-pdf="(url, title) => (pdfModal = { url, title })"
          />

          <PortalView
            v-else-if="structuredLecture && structuredLecture.pageMode === 'portal'"
            :lecture="structuredLecture"
            :current-url="currentUrl"
            :resolved-theme="resolvedTheme"
            :pdf-preview="prefs.pdfPreview"
            :is-home="onHome"
            @open-search="searchOpen = true"
            @preview-pdf="(url, title) => (pdfModal = { url, title })"
            @open-lightbox="lightboxModal = $event"
            @toast="showToast"
          />

          <LectureView
            v-else-if="structuredLecture"
            ref="lectureViewRef"
            :lecture="structuredLecture"
            :current-url="currentUrl"
            :resolved-theme="resolvedTheme"
            :pdf-preview="prefs.pdfPreview"
            @navigate="navigate($event)"
            @preview-pdf="(url, title) => (pdfModal = { url, title })"
            @open-lightbox="lightboxModal = $event"
            @ask-ai="handleAskAi"
            @toast="showToast"
          />
        </div>
      </main>
    </div>

    <CommandPalette
      v-if="searchOpen"
      :items="allSearchItems"
      @select="handleSearchSelect"
      @close="searchOpen = false"
    />

    <PdfPreviewModal
      v-if="pdfModal"
      :url="pdfModal.url"
      :title="pdfModal.title"
      @close="pdfModal = null"
    />

    <ImageLightbox
      v-if="lightboxModal"
      :orig-src="lightboxModal.origSrc"
      :dark-src="lightboxModal.darkSrc"
      :alt="lightboxModal.alt"
      :prefer-dark="resolvedTheme === 'dark'"
      @close="lightboxModal = null"
    />

    <div
      v-if="toastMessage"
      class="nw-toast fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border px-4 py-2 text-xs font-medium shadow-xl"
      style="background: var(--nw-surface-elevated); border-color: var(--nw-border-strong); color: var(--nw-text);"
      role="status"
    >
      {{ toastMessage }}
    </div>
  </div>
</template>

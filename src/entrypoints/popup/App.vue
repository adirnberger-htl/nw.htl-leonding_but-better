<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ArrowUpRight } from '@lucide/vue';
import {
  DEFAULT_PREFS,
  loadPrefs,
  savePrefs,
  type Prefs,
  type ThemeMode,
} from '@/lib/prefs';

const state = ref<Prefs>({ ...DEFAULT_PREFS });

async function update(partial: Partial<Prefs>) {
  state.value = await savePrefs(partial);
}

const themes: Array<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'Auto' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

onMounted(async () => {
  state.value = await loadPrefs();
});
</script>

<template>
  <div class="w-80 bg-[#0c0c0f] text-[#ededf2] p-4 select-none">
    <!-- Header -->
    <header class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span
          class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-400"
        >
          NW
        </span>
        <div>
          <div class="text-sm font-semibold leading-tight">NW Leonding</div>
          <div class="text-[11px] text-[#8a8a9e]">Modern Vue wrapper</div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        :aria-checked="state.enabled"
        aria-label="Enable or disable modern UI"
        class="relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors"
        :class="state.enabled ? 'bg-indigo-500' : 'bg-white/15'"
        @click="update({ enabled: !state.enabled })"
      >
        <span
          class="inline-block h-4 w-4 transform rounded-full bg-white transition-transform"
          :class="state.enabled ? 'translate-x-5' : 'translate-x-1'"
        />
      </button>
    </header>

    <div class="my-3.5 border-t border-white/10" />

    <!-- Controls -->
    <section
      class="space-y-4 transition-opacity"
      :class="state.enabled ? 'opacity-100' : 'pointer-events-none opacity-40'"
    >
      <div>
        <div class="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[#8a8a9e]">
          Appearance
        </div>
        <div
          class="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#131318] p-1"
          role="radiogroup"
          aria-label="Theme"
        >
          <button
            v-for="item in themes"
            :key="item.value"
            type="button"
            class="rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer"
            :class="
              state.theme === item.value
                ? 'bg-indigo-500 text-white'
                : 'text-[#a1a1b2] hover:text-white'
            "
            @click="update({ theme: item.value })"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-3 pt-0.5">
        <div>
          <div class="text-xs font-medium text-[#ededf2]">Inline PDF preview</div>
          <div class="text-[11px] text-[#8a8a9e]">Quick preview button beside PDFs</div>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="state.pdfPreview"
          aria-label="Toggle inline PDF preview"
          class="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors"
          :class="state.pdfPreview ? 'bg-indigo-500' : 'bg-white/15'"
          @click="update({ pdfPreview: !state.pdfPreview })"
        >
          <span
            class="inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform"
            :class="state.pdfPreview ? 'translate-x-4.5' : 'translate-x-1'"
          />
        </button>
      </div>
    </section>

    <div class="my-3.5 border-t border-white/10" />

    <!-- Footer -->
    <footer class="flex items-center justify-between text-[11px]">
      <a
        href="https://nw.htl-leonding.ac.at/"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1 font-medium text-indigo-400 no-underline hover:text-indigo-300"
      >
        <span>Open nw.htl-leonding.ac.at</span>
        <ArrowUpRight class="h-3 w-3" />
      </a>
      <span class="font-mono text-[#717184]">Ctrl+K / ⌘K</span>
    </footer>
  </div>
</template>

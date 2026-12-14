import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

/**
 * Vue 3's runtime-dom includes `nodeOps.insertStaticContent` which assigns to
 * `templateContainer.innerHTML`. Even with `hoistStatic: false` (so static
 * vnodes are never emitted), `web-ext lint` / AMO static analysis flags that
 * assignment as `UNSAFE_VAR_ASSIGNMENT`. Rewrite it to use `DOMParser` instead.
 */
function vueSafeStaticContentPlugin(): Plugin {
  const targetPattern =
    /templateContainer\.innerHTML\s*=\s*unsafeToTrustedHTML\(\s*namespace\s*===\s*["']svg["']\s*\?\s*`<svg>\$\{content\}<\/svg>`\s*:\s*namespace\s*===\s*["']mathml["']\s*\?\s*`<math>\$\{content\}<\/math>`\s*:\s*content\s*\);\s*const template\s*=\s*templateContainer\.content;\s*if\s*\(namespace\s*===\s*["']svg["']\s*\|\|\s*namespace\s*===\s*["']mathml["']\)\s*\{\s*const wrapper\s*=\s*template\.firstChild;\s*while\s*\(wrapper\.firstChild\)\s*\{\s*template\.appendChild\(wrapper\.firstChild\);\s*\}\s*template\.removeChild\(wrapper\);\s*\}\s*parent\.insertBefore\(template,\s*anchor\);/;

  const safeReplacement = `const markup = namespace === "svg" ? \`<svg>\${content}</svg>\` : namespace === "mathml" ? \`<math>\${content}</math>\` : content;
      const parsed = new DOMParser().parseFromString(\`<template>\${markup}</template>\`, "text/html");
      const parsedTpl = parsed.head.firstChild || parsed.body.firstChild;
      const template = parsedTpl && "content" in parsedTpl ? parsedTpl.content : parsed.body;
      if (namespace === "svg" || namespace === "mathml") {
        const wrapper = template.firstChild;
        if (wrapper) {
          while (wrapper.firstChild) {
            template.appendChild(wrapper.firstChild);
          }
          template.removeChild(wrapper);
        }
      }
      const doc = parent.ownerDocument || document;
      const frag = doc.createDocumentFragment();
      while (template.firstChild) {
        frag.appendChild(doc.importNode(template.firstChild, true));
        template.removeChild(template.firstChild);
      }
      parent.insertBefore(frag, anchor);`;

  return {
    name: 'vue-safe-static-content',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('@vue/runtime-dom') && !id.includes('runtime-dom')) {
        return null;
      }
      if (!targetPattern.test(code)) {
        return null;
      }
      return {
        code: code.replace(targetPattern, safeReplacement),
        map: null,
      };
    },
  };
}

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-vue'],
  vue: {
    vite: {
      template: {
        compilerOptions: {
          hoistStatic: false,
        },
      },
    },
  },
  vite: () => ({
    plugins: [vueSafeStaticContentPlugin(), tailwindcss()],
    build: {
      sourcemap: false,
    },
  }),
  zip: {
    artifactTemplate: 'nw-leonding-modern-{{version}}-{{browser}}.zip',
    sourcesTemplate: 'nw-leonding-modern-{{version}}-sources.zip',
    excludeSources: ['dist/**', 'docs/screenshots/**'],
  },
  manifest: ({ browser }) => {
    const base = {
      name: 'NW Leonding — Modern',
      description:
        'Wraps nw.htl-leonding.ac.at in a clean, minimal Linear/Notion-inspired interface with dark mode, instant search, and file previews.',
      permissions: ['storage'],
      icons: {
        48: 'icons/icon-48.png',
        128: 'icons/icon-128.png',
      },
      action: {
        default_title: 'NW Leonding — Modern',
        default_icon: {
          48: 'icons/icon-48.png',
          128: 'icons/icon-128.png',
        },
      },
    };

    if (browser === 'firefox') {
      return {
        ...base,
        browser_specific_settings: {
          gecko: {
            id: 'nw-leonding-modern@adirnberger-htl.github.io',
            strict_min_version: '140.0',
            data_collection_permissions: {
              required: ['websiteContent'],
            },
          },
          gecko_android: {
            strict_min_version: '142.0',
          },
        },
      };
    }

    return base;
  },
});

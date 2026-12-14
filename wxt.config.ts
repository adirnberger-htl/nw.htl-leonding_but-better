import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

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
    plugins: [tailwindcss()],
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

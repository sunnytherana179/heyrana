import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://heyrana.in',
  trailingSlash: 'never',
  build: { inlineStylesheets: 'always' },
  compressHTML: true,
  integrations: [sitemap()],
});

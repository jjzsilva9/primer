// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeBaseLinks from './src/lib/rehype-base-links.mjs';
import siteConfig from './site.config.mjs';

// Base path: GitHub Pages project sites are served from /<repo-name>/.
// Override with BASE_PATH (e.g. BASE_PATH=/ for a user site or custom domain).
const base = process.env.BASE_PATH ?? siteConfig.basePath ?? '/';
const site = process.env.SITE_URL ?? siteConfig.siteUrl;

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [react(), mdx()],
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex, [rehypeBaseLinks, { base }]],
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: false,
    },
  },
});

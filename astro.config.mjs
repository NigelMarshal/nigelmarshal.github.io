import { defineConfig } from 'astro/config';

export default defineConfig({
  build: { inlineStylesheets: 'always' }, // the styles in the page itself: one trip less before the first paint
  // For older browsers too. Without this the build writes (width>=760px), and joins rules with :has() to others: a browser that does not know these drops them whole.
  vite: { build: { cssTarget: ['chrome100', 'firefox100', 'safari15.4'] } },
});

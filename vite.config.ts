import { defineConfig } from 'vite';

export default defineConfig({
  // Relative links, so the build works under https://<you>.github.io/<repository>/ whatever the repository is called.
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'designs.html'] } },
});
